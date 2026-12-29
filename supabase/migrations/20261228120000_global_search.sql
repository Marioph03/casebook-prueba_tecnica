-- Normaliza también entradas Unicode descompuestas y mayúsculas acentuadas en colaciones C.
create function lexdesk_private.global_search_text(value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select btrim(lexdesk_private.normalize_client_text(
    translate(normalize(value), 'ÁÉÍÓÚÜÑ', 'áéíóúüñ')
  ))
$$;

revoke all on function lexdesk_private.global_search_text(text) from public, anon, authenticated;
grant execute on function lexdesk_private.global_search_text(text) to authenticated;

-- Puntúa el texto normalizado. strpos interpreta los caracteres de la consulta de forma literal.
create function lexdesk_private.global_search_score(value text, query text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when normalized.value = query then 100
    when starts_with(normalized.value, query) then 90
    when strpos(normalized.value, query) > 0 then 80
    when not exists (
      select 1
      from unnest(string_to_array(query, ' ')) as term(word)
      where strpos(normalized.value, term.word) = 0
    ) then 70
    else 0
  end
  from (select lexdesk_private.global_search_text(coalesce(value, '')) as value) as normalized
$$;

revoke all on function lexdesk_private.global_search_score(text, text) from public, anon, authenticated;
grant execute on function lexdesk_private.global_search_score(text, text) to authenticated;

-- Una consulta devuelve hasta seis filas por categoría. La sesión conserva los permisos de lectura
-- de las tablas originales y la membresía se comprueba antes de buscar.
create function public.search_workspace(p_org_id uuid, p_query text, p_category text)
returns table (
  kind text,
  id uuid,
  title text,
  context text,
  reference text,
  classification text,
  status text,
  excerpt text,
  page_number integer,
  content_match boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with term as materialized (
    select
      lexdesk_private.global_search_text(p_query) as q,
      case when p_query ~ '^[0-9+() .-]+$'
        then nullif(regexp_replace(p_query, '[^0-9]', '', 'g'), '')
      end as digits,
      plainto_tsquery('pg_catalog.spanish'::regconfig, p_query) as body_query
    where char_length(p_query) <= 120
      and char_length(lexdesk_private.global_search_text(p_query)) >= 2
      and p_category in ('all', 'client', 'case', 'document')
      and lexdesk_private.is_member(p_org_id)
  ), client_hits as (
    select c.id, c.name, c.city, c.type, c.status, scores.score
    from public.clients c cross join term t
    cross join lateral (
      select greatest(
        lexdesk_private.global_search_score(c.name, t.q),
        lexdesk_private.global_search_score(c.email, t.q) / 2,
        lexdesk_private.global_search_score(c.tax_id, t.q) / 2,
        lexdesk_private.global_search_score(c.phone, t.q) / 2,
        case when length(t.digits) >= 2 then
          lexdesk_private.global_search_score(regexp_replace(c.phone, '[^0-9]', '', 'g'), t.digits) / 2
        end
      ) as score
    ) scores
    where p_category in ('all', 'client')
      and c.org_id = p_org_id and c.archived_at is null and scores.score > 0
    order by scores.score desc, c.name, c.id
    limit 6
  ), case_hits as (
    select c.id, c.title, cl.name as client_name, c.reference, c.jurisdiction, c.status, scores.score
    from public.cases c
    join public.clients cl on cl.org_id = c.org_id and cl.id = c.client_id
    cross join term t
    cross join lateral (
      select greatest(
        lexdesk_private.global_search_score(c.reference, t.q),
        lexdesk_private.global_search_score(c.title, t.q),
        lexdesk_private.global_search_score(cl.name, t.q) / 2,
        lexdesk_private.global_search_score(c.subject, t.q) / 2,
        lexdesk_private.global_search_score(
          case c.jurisdiction
            when 'labor' then 'Laboral'
            when 'criminal' then 'Penal'
            when 'commercial' then 'Mercantil'
            when 'administrative_litigation' then 'Contencioso-administrativo'
            when 'administrative' then 'Administrativo'
            when 'other' then 'Otros'
            else c.jurisdiction::text
          end, t.q
        ) / 2
      ) as score
    ) scores
    where p_category in ('all', 'case')
      and c.org_id = p_org_id and c.archived_at is null and scores.score > 0
    order by scores.score desc, c.title, c.id
    limit 6
  ), visible_documents as not materialized (
    select d.id, d.display_name, d.category, d.description, d.reading_status,
           cl.name as client_name, cs.reference, cs.title as case_title
    from public.documents d
    join public.clients cl on cl.org_id = d.org_id and cl.id = d.client_id
    left join public.cases cs on cs.org_id = d.org_id and cs.id = d.case_id
    where p_category in ('all', 'document')
      and d.org_id = p_org_id and d.storage_status = 'stored' and d.archived_at is null
  ), metadata_hits as (
    select d.id, d.display_name, d.client_name, d.reference, d.category, d.reading_status, scores.score,
           null::uuid as chunk_id, 0::real as rank
    from visible_documents d cross join term t
    cross join lateral (
      select greatest(
        lexdesk_private.global_search_score(d.display_name, t.q),
        lexdesk_private.global_search_score(d.description, t.q) / 2,
        lexdesk_private.global_search_score(d.client_name, t.q) / 2,
        lexdesk_private.global_search_score(d.reference, t.q) / 2,
        lexdesk_private.global_search_score(d.case_title, t.q) / 2,
        lexdesk_private.global_search_score(
          case d.category
            when 'contract' then 'Contrato'
            when 'communication' then 'Comunicación'
            when 'identification' then 'Identificación'
            when 'ruling' then 'Resolución judicial'
            when 'pleading' then 'Escrito jurídico'
            when 'evidence' then 'Prueba documental'
            else 'Otros'
          end, t.q
        ) / 2
      ) as score
    ) scores
    where scores.score > 0
    order by scores.score desc, d.display_name, d.id
    limit 6
  ), best_chunks as (
    -- El índice de texto en español ya existe. Se elige el mejor fragmento de cada documento antes
    -- de limitar los resultados, para que muchas páginas de un archivo no desplacen a los demás.
    select distinct on (d.id)
           d.id, d.display_name, d.client_name, d.reference, d.category, d.reading_status,
           10 as score, ch.id as chunk_id, ts_rank_cd(ch.search_vector, t.body_query) as rank
    from public.document_chunks ch
    join visible_documents d on d.id = ch.document_id
    cross join term t
    where ch.org_id = p_org_id and d.reading_status in ('indexed', 'partial')
      and ch.search_vector @@ t.body_query
    order by d.id, rank desc, ch.chunk_index
  ), document_hits as (
    select best.* from (
      select distinct on (matches.id) matches.*
      from (
        select * from metadata_hits
        union all
        select * from best_chunks
      ) as matches
      order by matches.id, matches.score desc, matches.rank desc
    ) as best
    order by best.score desc, best.rank desc, best.display_name, best.id
    limit 6
  ), combined as (
    select 'client' as kind, c.id, c.name as title, c.city as context, null::text as reference,
           c.type::text as classification, c.status::text as status, null::text as excerpt,
           null::integer as page_number, false as content_match, 1 as section, c.score, 0::real as rank
    from client_hits c
    union all
    select 'case', c.id, c.title, c.client_name, c.reference, c.jurisdiction::text, c.status::text,
           null, null, false, 2, c.score, 0::real
    from case_hits c
    union all
    select 'document', d.id, d.display_name, d.client_name, d.reference, d.category::text,
           d.reading_status::text,
           -- En un fragmento muy corto mostramos solo el origen y la página.
           case when char_length(ch.content) >= 120 then
             left(nullif(preview.excerpt, regexp_replace(btrim(ch.content), '[[:space:]]+', ' ', 'g')), 260)
           end,
           ch.page_number, ch.id is not null, 3, d.score, d.rank
    from document_hits d cross join term t
    left join public.document_chunks ch on ch.org_id = p_org_id and ch.id = d.chunk_id
    cross join lateral (
      select regexp_replace(btrim(replace(ts_headline(
        'pg_catalog.spanish'::regconfig, ch.content, t.body_query,
        'StartSel=‡, StopSel=‡, MaxFragments=1, MaxWords=18, MinWords=5'
      ), '‡', '')), '[[:space:]]+', ' ', 'g') as excerpt
    ) as preview
  )
  select c.kind, c.id, c.title, c.context, c.reference, c.classification,
         c.status, c.excerpt, c.page_number, c.content_match
  from combined c
  order by c.section, c.score desc, c.rank desc, c.title, c.id
$$;

revoke all on function public.search_workspace(uuid, text, text) from public, anon, authenticated;
grant execute on function public.search_workspace(uuid, text, text) to authenticated;

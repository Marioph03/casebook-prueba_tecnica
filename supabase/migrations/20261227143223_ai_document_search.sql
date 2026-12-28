-- Permite recuperar fragmentos de documentos mediante búsqueda de texto completo para usarlos como
-- fuentes del asistente.

create function public.search_document_chunks(
  p_org_id uuid,
  p_case_id uuid,
  p_query text,
  p_limit integer default 8
)
returns table (
  chunk_id uuid,
  document_id uuid,
  document_name text,
  page_number integer,
  chunk_index integer,
  content text,
  reading_status text,
  relevance real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with search_terms as (
    select websearch_to_tsquery(
      'pg_catalog.spanish'::regconfig,
      left(coalesce(p_query, ''), 500)
    ) as query
  )

  select
    c.id as chunk_id,
    d.id as document_id,
    d.display_name as document_name,
    c.page_number,
    c.chunk_index,
    c.content,
    d.reading_status::text,
    ts_rank_cd(
      c.search_vector,
      s.query
    ) as relevance

  from public.document_chunks c

  join public.documents d
    on d.org_id = c.org_id
    and d.id = c.document_id

  cross join search_terms s

  where
    c.org_id = p_org_id

    and lexdesk_private.is_member(p_org_id)

    and (
      p_case_id is null
      or d.case_id = p_case_id
    )

    and d.storage_status = 'stored'

    and d.archived_at is null

    and d.reading_status in (
      'indexed',
      'partial'
    )

    and c.search_vector @@ s.query

  order by
    relevance desc,
    c.document_id,
    c.chunk_index

  limit greatest(
    1,
    least(coalesce(p_limit, 8), 12)
  );
$$;

-- La búsqueda se concede a sesiones autenticadas y dentro de la función se vuelve a comprobar la
-- membresía.
revoke all on function public.search_document_chunks(
  uuid,
  uuid,
  text,
  integer
)
from public, anon, authenticated;

grant execute on function public.search_document_chunks(
  uuid,
  uuid,
  text,
  integer
)
to authenticated;
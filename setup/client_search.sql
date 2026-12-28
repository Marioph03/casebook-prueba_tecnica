-- Contiene las funciones de búsqueda de clientes para instalaciones que utilizan el SQL de
-- configuración manual. La migración de clientes incluye el mismo flujo para instalaciones gestionadas
-- por Supabase.

-- Apply as a NEW timestamped Supabase migration, after initial_schema.
-- Queries execute as caller and obey existing RLS; no service key required.

-- La búsqueda compara texto en minúsculas, sin los acentos previstos y con espacios simples.
create function lexdesk_private.normalize_client_text(value text)
returns text language sql immutable strict set search_path = ''
as $$
  select regexp_replace(translate(lower(btrim(value)), 'áéíóúüñ', 'aeiouun'), '[[:space:]]+', ' ', 'g')
$$;
revoke all on function lexdesk_private.normalize_client_text(text) from public, anon, authenticated;
grant execute on function lexdesk_private.normalize_client_text(text) to authenticated, service_role;

-- Filtra los clientes del despacho y devuelve en una sola respuesta las filas de la página y el total.
create function public.search_clients(
  p_org_id uuid, p_query text, p_type public.client_type, p_status public.client_status,
  p_archived boolean, p_page integer, p_sort text
)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with term as (
    select lexdesk_private.normalize_client_text(left(coalesce(p_query, ''), 150)) as q,
           regexp_replace(coalesce(p_query, ''), '[^0-9]', '', 'g') as digits
  ), matches as (
    select c.id, c.name, c.type, c.email, c.phone, c.status, c.archived_at, c.updated_at
    from public.clients c cross join term t
    where c.org_id = p_org_id and lexdesk_private.is_member(p_org_id)
      and (c.archived_at is not null) = p_archived
      and (p_type is null or c.type = p_type)
      and (p_status is null or c.status = p_status)
      and (t.q = ''
        or strpos(lexdesk_private.normalize_client_text(c.name), t.q) > 0
        or strpos(lexdesk_private.normalize_client_text(coalesce(c.email, '')), t.q) > 0
        or strpos(lexdesk_private.normalize_client_text(coalesce(c.tax_id, '')), t.q) > 0
        or strpos(lexdesk_private.normalize_client_text(coalesce(c.phone, '')), t.q) > 0
        or (t.digits <> '' and t.q ~ '^[0-9+() .-]+$'
            and strpos(regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g'), t.digits) > 0))
  ), windowed as (
    select m.*,
      (select count(*) from public.cases cs
       where cs.org_id = p_org_id and cs.client_id = m.id and cs.archived_at is null) as case_count,
      row_number() over (
        order by case when p_sort = 'updated' then m.updated_at end desc nulls last,
        lexdesk_private.normalize_client_text(m.name), m.id
      ) as position
    from matches m
    order by position
    limit 25 offset ((greatest(1, least(coalesce(p_page,1),100000))-1)::bigint * 25)
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'rows', coalesce((select jsonb_agg(to_jsonb(w) - 'position' order by w.position) from windowed w), '[]'::jsonb)
  )
$$;

-- Compara nombre y datos de contacto antes de guardar. Durante una edición excluye la ficha que se está cambiando.
create function public.find_client_duplicates(
  p_org_id uuid, p_exclude uuid, p_name text, p_email text, p_phone text, p_tax_id text
)
returns table(id uuid, name text, archived_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.name, c.archived_at
  from public.clients c
  where c.org_id = p_org_id and lexdesk_private.is_member(p_org_id)
    and (p_exclude is null or c.id <> p_exclude)
    and (
      lexdesk_private.normalize_client_text(c.name) = lexdesk_private.normalize_client_text(p_name)
      or (nullif(btrim(p_email), '') is not null and lower(btrim(c.email)) = lower(btrim(p_email)))
      or (regexp_replace(coalesce(p_phone,''), '[^0-9]', '', 'g') <> ''
          and regexp_replace(coalesce(c.phone,''), '[^0-9]', '', 'g') =
              regexp_replace(coalesce(p_phone,''), '[^0-9]', '', 'g'))
      or (nullif(btrim(p_tax_id), '') is not null and
          lexdesk_private.normalize_client_text(c.tax_id) = lexdesk_private.normalize_client_text(p_tax_id))
    )
  order by c.name, c.id
  limit 5
$$;

-- Las búsquedas se habilitan para sesiones autenticadas y conservan los permisos por fila de cada usuario.
revoke all on function public.search_clients(uuid,text,public.client_type,public.client_status,boolean,integer,text)
from public, anon, authenticated;
grant execute on function public.search_clients(uuid,text,public.client_type,public.client_status,boolean,integer,text)
to authenticated, service_role;
revoke all on function public.find_client_duplicates(uuid,uuid,text,text,text,text)
from public, anon, authenticated;
grant execute on function public.find_client_duplicates(uuid,uuid,text,text,text,text)
to authenticated, service_role;

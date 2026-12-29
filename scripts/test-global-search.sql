-- Ejecutar con psql en una base local vacía llamada lexdesk_search_test.
-- Los esquemas mínimos imitan Auth y Storage para ejecutar las migraciones reales bajo RLS.
\set ON_ERROR_STOP on
select current_database() = 'lexdesk_search_test'
       and inet_server_addr() = '127.0.0.1'::inet as isolated \gset
\if :isolated
\else
  \echo 'Este script requiere una base local aislada llamada lexdesk_search_test.'
  \quit 1
\endif

begin;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated, anon, service_role;
create schema storage;
create table storage.buckets (
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (bucket_id text, name text);
alter table storage.objects enable row level security;

\ir ../supabase/migrations/20261223091233_initial_schema.sql
\ir ../supabase/migrations/20261223100652_client_search.sql
\ir ../supabase/migrations/20261225172922_document_indexing.sql
\ir ../supabase/migrations/20261227143223_ai_document_search.sql
\ir ../supabase/migrations/20261228120000_global_search.sql

-- Solo desactivamos triggers al preparar los registros ficticios. La búsqueda se prueba con RLS.
set local session_replication_role = replica;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
insert into public.organizations (id, name) values
  ('00000000-0000-0000-0000-000000000011', 'Despacho uno'),
  ('00000000-0000-0000-0000-000000000012', 'Despacho dos');
insert into public.profiles (user_id, display_name) select id, 'Usuario de prueba' from auth.users;
insert into public.memberships (org_id, user_id) values
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000002');
insert into public.clients (id, org_id, name, email, phone, tax_id, archived_at) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000011', 'Daniel Romero Vidal', 'daniel@example.com', '+34 600 000 123', 'DEMO-123', null),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000011', 'Daniel', null, null, null, null),
  ('00000000-0000-0000-0000-000000000023', '00000000-0000-0000-0000-000000000011', 'Alicia Robles García', null, null, null, null),
  ('00000000-0000-0000-0000-000000000024', '00000000-0000-0000-0000-000000000011', 'Daniel archivado', null, null, null, now()),
  ('00000000-0000-0000-0000-000000000025', '00000000-0000-0000-0000-000000000012', 'Daniel Romero externo', null, null, null, null);
insert into public.cases (id, org_id, client_id, reference, title, jurisdiction, subject, status, closed_on, archived_at, created_by, updated_by) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000021', 'EXP-2026-001', 'Reclamación por despido', 'labor', 'Relación laboral', 'closed', current_date, null, '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000032', '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000021', 'EXP-2026-002', 'Despido archivado', 'labor', null, 'closed', current_date, now(), '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001');
insert into public.documents (
  id, org_id, client_id, case_id, display_name, category, description, mime_type,
  size_bytes, storage_key, sha256, storage_status, reading_status, archived_at, created_by
)
select
  ('00000000-0000-0000-0000-0000000000' || d.suffix)::uuid,
  '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000021',
  '00000000-0000-0000-0000-000000000031', d.title, d.category::public.document_category,
  d.description, 'application/pdf', 100, d.suffix, repeat('a', 64),
  d.storage::public.storage_status, d.reading::public.reading_status, d.archived,
  '00000000-0000-0000-0000-000000000001'
from (values
  ('41', 'Contrato', 'contract', 'Versión firmada', 'stored', 'unprocessed', null::timestamptz),
  ('42', 'Informe de prueba', 'evidence', null, 'stored', 'partial', null),
  ('43', 'Reclamación de prueba', 'other', null, 'stored', 'indexed', null),
  ('44', 'Contrato archivado', 'contract', null, 'stored', 'indexed', now()),
  ('45', 'Contrato pendiente', 'contract', null, 'pending', 'unprocessed', null),
  ('46', 'Contrato con error', 'contract', null, 'error', 'unprocessed', null)
) as d(suffix, title, category, description, storage, reading, archived);
insert into public.document_chunks (org_id, document_id, chunk_index, page_number, content)
select '00000000-0000-0000-0000-000000000011',
       ('00000000-0000-0000-0000-0000000000' || ch.suffix)::uuid,
       ch.position, ch.position + 1,
       case ch.suffix when '42' then
         'El contrato ficticio de prueba tiene varias cláusulas acordadas. La indemnización por retrasos figura en las condiciones específicas del servicio. Este material se utiliza exclusivamente para una prueba sin datos reales.'
       else 'El contrato de prueba cubre la indemnización por retrasos.'
       end
from (select '42' as suffix, generate_series(0, 15) as position
      union all select '43', 0
      union all select '44', 0) as ch;
set local session_replication_role = origin;

-- El rol autenticado y el identificador de sesión activan las mismas políticas de lectura
-- que intervienen cuando el buscador llega a PostgreSQL.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
declare
  org constant uuid := '00000000-0000-0000-0000-000000000011';
  other_org constant uuid := '00000000-0000-0000-0000-000000000012';
  names text[];
begin
  select array(select title from public.search_workspace(org, '  DANIEL  ', 'client')) into names;
  assert names = array['Daniel', 'Daniel Romero Vidal'], 'Orden exacto, prefijos y cliente archivado';
  assert (select count(*) from public.search_workspace(org, 'Romero    Daniel', 'all')) = 5, 'Palabras y relaciones';
  assert exists (select 1 from public.search_workspace(org, 'ALICIA Robles GARCIA', 'client')), 'Nombre sin tilde';
  assert exists (select 1 from public.search_workspace(org, 'ALICIA Robles GARCÍA', 'client')), 'Nombre con tilde';
  assert exists (select 1 from public.search_workspace(org, 'daniel@example.com', 'client')), 'Correo';
  assert exists (select 1 from public.search_workspace(org, '600000123', 'client')), 'Teléfono';
  assert exists (select 1 from public.search_workspace(org, 'DEMO-123', 'client')), 'Identificación fiscal';
  assert (select count(*) from public.search_workspace(org, 'EXP-2026-00', 'case') where status = 'closed') = 1, 'Referencia parcial y cierre';
  assert exists (select 1 from public.search_workspace(org, 'Laboral', 'case')), 'Jurisdicción';
  assert (select count(*) from public.search_workspace(org, 'Despido', 'case')) = 1, 'Título y expediente archivado';
  assert exists (select 1 from public.search_workspace(org, 'version firmada', 'document')), 'Descripción sin tildes';
  select array(select title from public.search_workspace(org, 'contrato', 'document')) into names;
  assert cardinality(names) = 3 and names[1] = 'Contrato', 'Metadatos antes del texto y archivo disponible';
  assert (select count(*) from public.search_workspace(org, 'indemnización', 'document')) = 2, 'Deduplicación antes del límite';
  assert exists (
    select 1 from public.search_workspace(org, 'indemnización', 'document')
    where content_match and status = 'partial' and page_number = 1
      and excerpt like '%indemnización%' and char_length(excerpt) <= 260
  ), 'Fragmento real, página y lectura parcial';
  assert exists (
    select 1 from public.search_workspace(org, 'indemnización', 'document')
    where title = 'Reclamación de prueba' and content_match and excerpt is null
  ), 'Un documento corto conserva la coincidencia sin devolver su texto completo';
  assert not exists (select 1 from public.search_workspace(org, '%_()"', 'all')), 'Consulta literal';
  assert not exists (select 1 from public.search_workspace(org, 'inexistente', 'all')), 'Sin coincidencias';
  assert not exists (select 1 from public.search_workspace(other_org, 'Daniel', 'all')), 'Aislamiento de organización';
  assert not has_function_privilege('anon', 'public.search_workspace(uuid,text,text)', 'execute'), 'Permisos anónimos';
  assert not exists (select 1 from public.search_workspace(org, 'd', 'all')), 'Longitud mínima';
end;
$$;
reset role;
insert into public.clients (org_id, name) select '00000000-0000-0000-0000-000000000011', 'Daniel prueba ' || n
from generate_series(1, 8) as n;
set local role authenticated;
do $$
begin
  assert (
    select count(*) from public.search_workspace('00000000-0000-0000-0000-000000000011', 'daniel', 'client')
  ) = 6, 'Límite independiente por categoría';
end;
$$;
-- La prueba revierte tanto los datos ficticios como los objetos instalados durante esta ejecución.
rollback;
\echo 'Pruebas de búsqueda global superadas.'

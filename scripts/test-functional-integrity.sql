-- Ejecutar después de test-ai-security.sql en la misma base desechable local.
\set ON_ERROR_STOP on
select current_database() = 'casebook_ai_security_test'
       and inet_server_addr() = '127.0.0.1'::inet as isolated \gset
\if :isolated
\else
  \echo 'Usa la base temporal local de las pruebas de seguridad.'
  \quit 1
\endif

\ir ../supabase/migrations/20261229130000_guard_archived_client_metadata.sql

set role authenticated;
select set_config('request.jwt.claim.sub', qa_id(1)::text, false);
do $$
declare
  client uuid;
  starting_version integer;
  archived_version integer;
  archived_updated_at timestamptz;
  affected integer;
begin
  insert into public.clients (org_id, name) values (qa_id(10), 'Cliente de prueba')
  returning id, version into client, starting_version;

  update public.clients set name = 'Cliente editado' where id = client;
  assert (select version = starting_version + 1 and name = 'Cliente editado' from public.clients where id = client);

  update public.clients set archived_at = now() where id = client
  returning version, updated_at into archived_version, archived_updated_at;
  assert archived_version = starting_version + 2;
  assert archived_updated_at = now();

  assert qa_rejected(format('update public.clients set notes = %L where id = %L', 'Edición archivada', client), 'ARCHIVED_CLIENT_READ_ONLY');
  assert qa_rejected(format('update public.clients set archived_at = null, name = %L where id = %L', 'Edición al restaurar', client), 'ARCHIVED_CLIENT_READ_ONLY');
  assert (select version = archived_version and archived_at is not null and name = 'Cliente editado'
    from public.clients where id = client);

  update public.clients set archived_at = null where id = client;
  assert (select archived_at is null and version = archived_version + 1 and updated_at = now()
    from public.clients where id = client);
  update public.clients set notes = 'Permitido tras restaurar' where id = client;
  assert (select notes = 'Permitido tras restaurar' and version = archived_version + 2
    from public.clients where id = client);

  assert not exists (select 1 from public.clients where id = qa_id(21));
  update public.clients set notes = 'Cambio que RLS debe excluir' where id = qa_id(21);
  get diagnostics affected = row_count;
  assert affected = 0;
  assert qa_rejected('update public.clients set archived_at = now() where id = qa_id(11)', 'Client has active cases');
  assert (select array_agg(action order by action) = array['archived','created','restored','updated','updated']
    from public.audit_events where resource_type = 'clients' and resource_id = client and actor_id = qa_id(1));
end;
$$;
reset role;
\echo 'Edición, archivo, restauración, RLS, versionado y auditoría de clientes OK.'

-- Conservamos los triggers reales de reservas. El binario y las llamadas a Storage se prueban aparte.
insert into public.documents (
  id, org_id, client_id, case_id, display_name, mime_type, size_bytes, created_by, storage_key
)
select qa_id(n), qa_id(10), qa_id(11), qa_id(101), 'Documento ficticio ' || n, 'text/plain', 100, qa_id(1), 'derivada por el trigger'
from generate_series(301, 303) as n;

-- La primera sesión mantiene bloqueada la fila mientras la segunda intenta la misma transición.
create function public.qa_document_race(n integer, first_status text, second_status text)
returns integer language plpgsql as $$
declare
  conn text := format('host=127.0.0.1 port=%s user=%s dbname=%s',
    inet_server_port(), current_user, current_database());
  transition constant text :=
    'update public.documents set storage_status = %L, sha256 = %L where id = public.qa_id(%s)
     and org_id = public.qa_id(10) and created_by = public.qa_id(1) and storage_status = ''pending''';
  first_sql text := format(transition, first_status, case when first_status = 'stored' then repeat('a',64) end, n);
  second_sql text := format(transition, second_status, case when second_status = 'stored' then repeat('a',64) end, n);
  affected integer;
begin
  perform dblink_connect('document_first', conn);
  perform dblink_connect('document_second', conn);
  perform dblink_exec('document_first', 'set role service_role');
  perform dblink_exec('document_second', 'set role service_role');
  perform dblink_exec('document_first', 'begin');
  assert dblink_exec('document_first', first_sql) = 'UPDATE 1';
  perform dblink_send_query('document_second',
    'with changed as (' || second_sql || ' returning 1) select count(*)::int from changed');
  perform pg_sleep(0.1);
  perform dblink_exec('document_first', 'commit');
  select rows_changed into affected from dblink_get_result('document_second') as result(rows_changed integer);
  perform dblink_disconnect('document_first');
  perform dblink_disconnect('document_second');
  return affected;
end;
$$;

select qa_document_race(301, 'stored', 'stored') as second_finalization \gset
select qa_document_race(302, 'stored', 'error') as late_discard \gset
select qa_document_race(303, 'error', 'stored') as late_finalization \gset
select :second_finalization = 0 and :late_discard = 0 and :late_finalization = 0 as results_ok \gset
\if :results_ok
\else
  \quit 1
\endif

do $$
begin
  assert (select count(*) = 2 from public.documents where id in (qa_id(301), qa_id(302))
    and storage_status = 'stored' and sha256 = repeat('a', 64));
  assert (select storage_status = 'error' from public.documents where id = qa_id(303));
  assert (select count(*) = 3 from public.audit_events where resource_id in (qa_id(301),qa_id(302),qa_id(303))
    and resource_type = 'documents' and action = 'storage_status_changed');
  assert (select count(*) = 2 from public.case_events where case_id = qa_id(101)
    and event_type = 'documents.storage_status_changed');
end;
$$;
\echo 'Concurrencia de finalización y descarte, estados terminales, auditoría y cronología OK.'

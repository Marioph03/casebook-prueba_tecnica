-- Ejecutar con psql como administrador de una instancia temporal e inicialmente vacía.
-- dblink abre dos sesiones locales para comprobar los límites con escrituras simultáneas.
\set ON_ERROR_STOP on
select current_database() = 'casebook_ai_security_test'
       and inet_server_addr() = '127.0.0.1'::inet as isolated \gset
\if :isolated
\else
  \echo 'Usa una base desechable local llamada casebook_ai_security_test.'
  \quit 1
\endif

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
end;
$$;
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
\ir ../supabase/migrations/20261223113622_case_manual_events.sql
\ir ../supabase/migrations/20261225162000_tasks.sql
\ir ../supabase/migrations/20261225172922_document_indexing.sql
\ir ../supabase/migrations/20261227143223_ai_document_search.sql
\ir ../supabase/migrations/20261227144015_ai_rate_limit.sql
\ir ../supabase/migrations/20261227144500_ai_daily_limit_150.sql
\ir ../supabase/migrations/20261227153032_ai_task_proposals.sql
\ir ../supabase/migrations/20261227153033_create_ai_task_proposal.sql
\ir ../supabase/migrations/20261227153034_mark_ai_task_origin.sql
\ir ../supabase/migrations/20261227153035_confirm_ai_task_proposal.sql
\ir ../supabase/migrations/20261227153036_discard_ai_task_proposal.sql
\ir ../supabase/migrations/20261227161420_pre_release_hardening.sql
\ir ../supabase/migrations/20261228120000_global_search.sql

\if :{?fresh_install}
  \ir ../supabase/migrations/20261229120000_ai_security_hardening.sql
  \ir ../supabase/migrations/20261229130000_guard_archived_client_metadata.sql
  \echo 'Cadena completa instalada en una base sin datos OK.'
  \quit
\endif

-- Identificadores cortos en las aserciones, independientes de los que genera la aplicación.
create function public.qa_id(n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function public.qa_rejected(statement text, expected text) returns boolean language plpgsql as $$
begin
  execute statement;
  return false;
exception when others then
  return sqlerrm = expected;
end;
$$;

insert into auth.users select qa_id(n) from generate_series(1, 4) as n;
insert into public.profiles select id, 'Usuario ficticio' from auth.users;
insert into public.organizations (id, name) values (qa_id(10), 'Despacho uno'), (qa_id(20), 'Despacho dos');
insert into public.memberships (org_id, user_id, role, active) values
  (qa_id(10), qa_id(1), 'admin', true), (qa_id(10), qa_id(2), 'lawyer', true),
  (qa_id(10), qa_id(3), 'lawyer', false), (qa_id(20), qa_id(4), 'admin', true);
insert into public.clients (id, org_id, name) values
  (qa_id(11), qa_id(10), 'Cliente uno'), (qa_id(12), qa_id(10), 'Cliente archivado'),
  (qa_id(21), qa_id(20), 'Cliente dos');
insert into public.cases (id, org_id, client_id, title, jurisdiction, assigned_to, created_by, updated_by)
select qa_id(n), qa_id(org), qa_id(client), 'Expediente ficticio ' || n, 'civil', qa_id(actor), qa_id(actor), qa_id(actor)
from (values (101,10,11,1), (102,10,11,1), (103,10,11,1), (104,10,12,1), (201,20,21,4)) as c(n,org,client,actor);
update public.cases set status = 'closed', transition_reason = 'Cierre de prueba' where id in (qa_id(102), qa_id(103));
update public.cases set archived_at = now() where id = qa_id(103);
-- Simula una ficha histórica inconsistente para probar específicamente la comprobación del cliente.
set session_replication_role = replica;
update public.clients set archived_at = now() where id = qa_id(12);
set session_replication_role = origin;

set role authenticated;
select set_config('request.jwt.claim.sub', qa_id(1)::text, false);
select public.consume_ai_request(qa_id(10));
select public.create_ai_task_proposal(qa_id(10), qa_id(101), 'Borrador histórico', null, 'medium', 'task', null, null);
select public.confirm_ai_task_proposal(public.create_ai_task_proposal(
  qa_id(10), qa_id(101), 'Tarea histórica', null, 'medium', 'task', null, null
));
reset role;
select set_config('request.jwt.claim.sub', '', false);

\ir ../supabase/migrations/20261229120000_ai_security_hardening.sql

do $$
declare
  privileged_signatures integer;
begin
  assert not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('consume_ai_request', 'create_ai_task_proposal')
      and (has_function_privilege('anon', p.oid, 'execute')
           or has_function_privilege('authenticated', p.oid, 'execute'))
  ), 'Ninguna sobrecarga ejecutable por roles cliente';

  select count(*) into privileged_signatures
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('consume_ai_request', 'create_ai_task_proposal')
    and has_function_privilege('service_role', p.oid, 'execute');
  assert privileged_signatures = 2, 'Solo dos RPC privilegiadas';
  assert has_function_privilege('authenticated', 'public.confirm_ai_task_proposal(uuid)', 'execute');
  assert has_function_privilege('authenticated', 'public.discard_ai_task_proposal(uuid)', 'execute');
  assert not has_column_privilege('authenticated', 'public.tasks', 'origin', 'insert,update');
  assert (select request_count = 1 from lexdesk_private.ai_usage where org_id = qa_id(10));
  assert not exists (select 1 from lexdesk_private.ai_user_usage);
  assert exists (select 1 from lexdesk_private.ai_task_proposals where title = 'Borrador histórico' and status = 'discarded');
  assert exists (select 1 from public.tasks where title = 'Tarea histórica' and origin = 'ai_confirmed');
end;
$$;
\echo 'Permisos anon/authenticated/service_role, cuotas previas y borradores antiguos OK.'

set role service_role;
do $$
begin
  assert auth.uid() is null, 'La identidad del actor llega como parámetro explícito';
  assert public.consume_ai_request(qa_id(10), qa_id(1)) = 'allowed';
  assert qa_rejected('select public.consume_ai_request(qa_id(10), qa_id(3))', 'AI_ACCESS_DENIED');
  assert qa_rejected('select public.consume_ai_request(qa_id(10), qa_id(99))', 'AI_ACCESS_DENIED');
  assert qa_rejected('select public.consume_ai_request(qa_id(20), qa_id(1))', 'AI_ACCESS_DENIED');
  for i in 2..50 loop
    assert public.consume_ai_request(qa_id(10), qa_id(1)) = 'allowed';
  end loop;
  assert public.consume_ai_request(qa_id(10), qa_id(1)) = 'user_limit';
end;
$$;
reset role;
do $$
begin
  assert (select request_count = 51 from lexdesk_private.ai_usage where org_id = qa_id(10));
  assert (select request_count = 50 from lexdesk_private.ai_user_usage where user_id = qa_id(1));
  assert (select count(*) = 1 from lexdesk_private.ai_user_usage);
end;
$$;
\echo 'Cuota individual de 50, membresías y rechazo sin incremento OK.'

-- Completa el escenario con consumo histórico de otras cuentas, sin alterar el contador individual.
update lexdesk_private.ai_usage set request_count = 149 where org_id = qa_id(10);
set role service_role;
do $$
begin
  assert public.consume_ai_request(qa_id(10), qa_id(2)) = 'allowed';
  assert public.consume_ai_request(qa_id(10), qa_id(2)) = 'organization_limit';
end;
$$;
reset role;
do $$
begin
  assert (select request_count = 150 from lexdesk_private.ai_usage where org_id = qa_id(10));
  assert (select request_count = 1 from lexdesk_private.ai_user_usage where user_id = qa_id(2));
end;
$$;
\echo 'Cuota de 150 por despacho y rechazo sin incremento OK.'

set role service_role;
do $$
declare
  registration constant text := 'select public.create_ai_task_proposal(qa_id(10), qa_id(1), qa_id(%s), ''QA'', null, ''medium'', ''task'', null, null)';
  registration_case integer;
begin
  foreach registration_case in array array[201,102,103,104] loop
    assert qa_rejected(format(registration, registration_case), 'CASE_NOT_AVAILABLE');
  end loop;
  assert qa_rejected('select public.create_ai_task_proposal(qa_id(10), qa_id(3), qa_id(101), ''QA'', null, ''medium'', ''task'', null, null)', 'AI_ACCESS_DENIED');
  assert qa_rejected('select public.create_ai_task_proposal(qa_id(10), qa_id(1), qa_id(101), ''QA'', null, ''medium'', ''task'', null, ''10:00'')', 'INVALID_PROPOSAL_TIME');
  for i in 1..5 loop
    perform public.create_ai_task_proposal(qa_id(10), qa_id(1), qa_id(101), 'Borrador ' || i, null, 'medium', 'task', null, null);
  end loop;
  assert qa_rejected(format(registration, 101), 'AI_PENDING_PROPOSAL_LIMIT');
end;
$$;
reset role;
update lexdesk_private.ai_task_proposals set expires_at = now() - interval '1 minute' where title = 'Borrador 3';
select set_config('qa.confirm', (select id::text from lexdesk_private.ai_task_proposals where title = 'Borrador 1'), false);
select set_config('qa.discard', (select id::text from lexdesk_private.ai_task_proposals where title = 'Borrador 2'), false);
select set_config('qa.expired', (select id::text from lexdesk_private.ai_task_proposals where title = 'Borrador 3'), false);
select set_config('qa.legacy', (select id::text from lexdesk_private.ai_task_proposals where title = 'Borrador histórico'), false);

-- Un borrador no acreditado que llegara después de la invalidación tampoco puede confirmarse.
insert into lexdesk_private.ai_task_proposals (id, org_id, case_id, user_id, title, priority, type)
values (qa_id(901), qa_id(10), qa_id(101), qa_id(2), 'Borrador no acreditado', 'medium', 'task');

set role authenticated;
select set_config('request.jwt.claim.sub', qa_id(2)::text, false);
do $$
begin
  assert qa_rejected('select public.confirm_ai_task_proposal(current_setting(''qa.confirm'')::uuid)', 'PROPOSAL_NOT_AVAILABLE');
  assert qa_rejected('select public.confirm_ai_task_proposal(qa_id(901))', 'PROPOSAL_ORIGIN_UNVERIFIED');
end;
$$;
select set_config('request.jwt.claim.sub', qa_id(1)::text, false);
do $$
declare
  task_id uuid;
begin
  assert qa_rejected('select public.confirm_ai_task_proposal(current_setting(''qa.expired'')::uuid)', 'PROPOSAL_EXPIRED');
  assert qa_rejected('select public.confirm_ai_task_proposal(current_setting(''qa.legacy'')::uuid)', 'PROPOSAL_NOT_PENDING');
  task_id := public.confirm_ai_task_proposal(current_setting('qa.confirm')::uuid);
  assert task_id = public.confirm_ai_task_proposal(current_setting('qa.confirm')::uuid);
  assert (select origin = 'ai_confirmed' from public.tasks where id = task_id);
  assert public.discard_ai_task_proposal(current_setting('qa.discard')::uuid);
  assert not exists (select 1 from public.tasks where title = 'Borrador 2');
  assert (select count(*) = 1 from public.audit_events where resource_id = task_id and action = 'ai_confirmed' and actor_id = qa_id(1));
  assert (select count(*) = 1 from public.case_events where case_id = qa_id(101) and event_type = 'ai.task_confirmed'
    and description = 'Borrador 1' and actor_id = qa_id(1) and source = 'ai_confirmed');
  insert into public.tasks (org_id, case_id, assigned_to, title) values (qa_id(10), qa_id(101), qa_id(1), 'Tarea manual');
  assert (select origin = 'human' from public.tasks where title = 'Tarea manual');
end;
$$;
reset role;
select set_config('request.jwt.claim.sub', '', false);
\echo 'Ámbito, vigencia, propiedad, confirmación, descarte, procedencia y trazabilidad OK.'

do $$
begin
  -- Al completar con borradores ya resueltos, la prueba alcanza solo el límite por hora.
  insert into lexdesk_private.ai_task_proposals (org_id, case_id, user_id, title, priority, type, status)
  select qa_id(10), qa_id(101), qa_id(1), 'Borrador resuelto', 'medium', 'task', 'discarded'
  from generate_series(1, 30 - (
    select count(*) from lexdesk_private.ai_task_proposals where user_id = qa_id(1)
  ));
end;
$$;
set role service_role;
do $$
begin
  assert qa_rejected('select public.create_ai_task_proposal(qa_id(10), qa_id(1), qa_id(101), ''QA'', null, ''medium'', ''task'', null, null)', 'AI_HOURLY_PROPOSAL_LIMIT');
end;
$$;
reset role;
\echo 'Límites de borradores pendientes y por hora OK.'

create extension dblink;
create function public.qa_parallel_quota(user_one integer, user_two integer)
returns text[] language plpgsql as $$
declare
  connection text := format('host=127.0.0.1 port=%s user=%s dbname=%s',
    inet_server_port(), current_user, current_database());
  first_result text;
  second_result text;
begin
  perform dblink_connect('quota_one', connection);
  perform dblink_connect('quota_two', connection);
  perform dblink_exec('quota_one', 'set role service_role');
  perform dblink_exec('quota_two', 'set role service_role');

  perform dblink_send_query('quota_one', format(
    'select public.consume_ai_request(qa_id(10), qa_id(%s)), pg_sleep(0.25)', user_one));
  perform dblink_send_query('quota_two', format(
    'select public.consume_ai_request(qa_id(10), qa_id(%s))', user_two));
  select result into first_result from dblink_get_result('quota_one') as q(result text, pause text);
  select result into second_result from dblink_get_result('quota_two') as q(result text);

  perform dblink_disconnect('quota_one');
  perform dblink_disconnect('quota_two');
  return array[first_result, second_result];
end;
$$;

update lexdesk_private.ai_usage set request_count = 100 where org_id = qa_id(10);
update lexdesk_private.ai_user_usage set request_count = 49 where org_id = qa_id(10) and user_id = qa_id(1);
do $$
declare
  results text[];
begin
  results := qa_parallel_quota(1, 1);
  assert results @> array['allowed','user_limit'], 'Límite individual concurrente';
  assert (select request_count = 101 from lexdesk_private.ai_usage where org_id = qa_id(10));
  assert (select request_count = 50 from lexdesk_private.ai_user_usage where user_id = qa_id(1));
end;
$$;

update lexdesk_private.ai_usage set request_count = 149 where org_id = qa_id(10);
update lexdesk_private.ai_user_usage set request_count = 1 where org_id = qa_id(10) and user_id = qa_id(1);
do $$
declare
  results text[];
begin
  results := qa_parallel_quota(1, 2);
  assert results @> array['allowed','organization_limit'], 'Límite compartido concurrente';
  assert (select request_count = 150 from lexdesk_private.ai_usage where org_id = qa_id(10));
  assert (select sum(request_count) = 3 from lexdesk_private.ai_user_usage where org_id = qa_id(10));
end;
$$;
\echo 'Concurrencia en los límites por usuario y despacho OK.'

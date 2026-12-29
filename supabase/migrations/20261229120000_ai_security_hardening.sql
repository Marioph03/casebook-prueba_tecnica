begin;

-- Las firmas históricas quedan inactivas. Las nuevas exigen la identidad que resolvió el servidor.
revoke all on function public.consume_ai_request(uuid)
from public, anon, authenticated, service_role;

revoke all on function public.create_ai_task_proposal(
  uuid, uuid, text, text, public.task_priority, public.task_type, date, time
) from public, anon, authenticated, service_role;

create table lexdesk_private.ai_user_usage (
  org_id uuid not null,
  user_id uuid not null,
  usage_day date not null,
  request_count integer not null check (request_count > 0),
  primary key (org_id, user_id, usage_day),
  foreign key (org_id, user_id)
    references public.memberships(org_id, user_id) on delete cascade
);

alter table lexdesk_private.ai_user_usage enable row level security;
revoke all on lexdesk_private.ai_user_usage from public, anon, authenticated, service_role;

create function public.consume_ai_request(p_org_id uuid, p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  daily_org_limit constant integer := 150;
  daily_user_limit constant integer := 50;
  usage_date date;
  org_count integer;
  user_count integer;
begin
  perform 1 from public.memberships m
  where m.org_id = p_org_id and m.user_id = p_user_id and m.active
  for share;

  if not found then
    raise exception 'AI_ACCESS_DENIED';
  end if;

  usage_date := (clock_timestamp() at time zone 'Europe/Madrid')::date;

  -- El mismo bloqueo cubre el primer consumo del día, cuando aún no hay filas que bloquear.
  -- Solo serializa operaciones del mismo despacho y día durante esta transacción.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'ai-quota:' || p_org_id::text || ':' || (usage_date - date '2000-01-01')::text, 0
  ));

  select u.request_count into org_count
  from lexdesk_private.ai_usage u where u.org_id = p_org_id and u.usage_day = usage_date;

  if coalesce(org_count, 0) >= daily_org_limit then
    return 'organization_limit';
  end if;

  select u.request_count into user_count
  from lexdesk_private.ai_user_usage u
  where u.org_id = p_org_id and u.user_id = p_user_id and u.usage_day = usage_date;

  if coalesce(user_count, 0) >= daily_user_limit then
    return 'user_limit';
  end if;

  -- Se conserva lo ya consumido por el despacho. El desglose individual empieza con esta migración.
  insert into lexdesk_private.ai_usage as usage (org_id, usage_day, request_count)
  values (p_org_id, usage_date, 1)
  on conflict (org_id, usage_day) do update set request_count = usage.request_count + 1;

  insert into lexdesk_private.ai_user_usage as usage (org_id, user_id, usage_day, request_count)
  values (p_org_id, p_user_id, usage_date, 1)
  on conflict (org_id, user_id, usage_day) do update set request_count = usage.request_count + 1;

  return 'allowed';
end;
$$;

revoke all on function public.consume_ai_request(uuid, uuid) from public, anon, authenticated;
grant execute on function public.consume_ai_request(uuid, uuid) to service_role;

alter table lexdesk_private.ai_task_proposals
  add column registered_by_server boolean not null default false;

-- Se conserva el historial. Solo quedan cancelados los borradores cuya procedencia es incierta.
update lexdesk_private.ai_task_proposals
set status = 'discarded'
where status = 'pending';

create function lexdesk_private.require_trusted_ai_proposal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- También protege frente a un registro antiguo que estuviera en curso al activar la migración.
  if new.status = 'confirmed' and old.status <> 'confirmed' and not old.registered_by_server then
    raise exception 'PROPOSAL_ORIGIN_UNVERIFIED';
  end if;
  return new;
end;
$$;

create trigger require_trusted_ai_proposal
before update of status on lexdesk_private.ai_task_proposals
for each row execute function lexdesk_private.require_trusted_ai_proposal();

revoke all on function lexdesk_private.require_trusted_ai_proposal()
from public, anon, authenticated, service_role;

create function public.create_ai_task_proposal(
  p_org_id uuid,
  p_user_id uuid,
  p_case_id uuid,
  p_title text,
  p_description text,
  p_priority public.task_priority,
  p_type public.task_type,
  p_due_date date,
  p_due_time time
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal_id uuid;
begin
  perform 1 from public.memberships m
  where m.org_id = p_org_id and m.user_id = p_user_id and m.active
  for share;

  if not found then
    raise exception 'AI_ACCESS_DENIED';
  end if;

  -- El cliente y el expediente pueden haber cambiado mientras respondía el proveedor.
  perform 1 from public.cases c
  join public.clients cl on cl.org_id = c.org_id and cl.id = c.client_id
  where c.org_id = p_org_id and c.id = p_case_id
    and c.status <> 'closed' and c.archived_at is null and cl.archived_at is null
  for share of c, cl;

  if not found then
    raise exception 'CASE_NOT_AVAILABLE';
  end if;

  if p_due_time is not null and (p_due_date is null or p_due_time >= time '24:00'
    or extract(second from p_due_time) <> 0) then
    raise exception 'INVALID_PROPOSAL_TIME';
  end if;

  -- La tabla valida los demás campos y su trigger mantiene los límites de borradores.
  insert into lexdesk_private.ai_task_proposals (
    org_id, case_id, user_id, title, description, priority, type, due_date, due_time, registered_by_server
  )
  values (
    p_org_id, p_case_id, p_user_id, btrim(p_title), nullif(btrim(p_description), ''),
    p_priority, p_type, p_due_date, p_due_time, true
  )
  returning id into proposal_id;

  return proposal_id;
end;
$$;

revoke all on function public.create_ai_task_proposal(
  uuid, uuid, uuid, text, text, public.task_priority, public.task_type, date, time
) from public, anon, authenticated;

grant execute on function public.create_ai_task_proposal(
  uuid, uuid, uuid, text, text, public.task_priority, public.task_type, date, time
) to service_role;

commit;

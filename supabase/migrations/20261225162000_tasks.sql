-- Crea las tareas y reuniones vinculadas a expedientes. Define su ciclo, los permisos de acceso y los
-- eventos que genera cada cambio.

-- La tarea siempre tiene un expediente y una persona asignada del mismo despacho. La hora solo tiene
-- sentido cuando hay fecha.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  case_id uuid not null,
  assigned_to uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text check (char_length(description) <= 2000),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  type text not null default 'task' check (type in ('task', 'meeting', 'important_date')),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  due_date date,
  due_time time(0) without time zone check (due_time is null or (due_date is not null and due_time < time '24:00')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1),
  foreign key (org_id, case_id) references public.cases (org_id, id) on delete restrict,
  foreign key (org_id, assigned_to) references public.memberships (org_id, user_id) on delete restrict
);

create index tasks_org_due_idx on public.tasks (org_id, due_date, due_time, id);
create index tasks_org_case_idx on public.tasks (org_id, case_id);
create index tasks_org_assignee_idx on public.tasks (org_id, assigned_to);

-- El expediente se bloquea para que un cierre concurrente no invalide la comprobación.
create function lexdesk_private.guard_task()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.cases c
    where c.org_id = new.org_id and c.id = new.case_id
      and c.archived_at is null and c.status <> 'closed'
    for share;
  if not found then
    raise exception 'Case is read only or unavailable';
  end if;

  new.title := btrim(new.title);
  new.description := nullif(btrim(new.description), '');

  -- El alta empieza en pendiente. Los demás estados se alcanzan mediante transiciones posteriores.
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then raise exception 'New tasks must be pending'; end if;
    return new;
  end if;

  if old.status in ('completed', 'cancelled') then
    raise exception 'Task is read only';
  end if;

  if new.status is distinct from old.status and not (
    (old.status = 'pending' and new.status in ('in_progress', 'completed', 'cancelled')) or
    (old.status = 'in_progress' and new.status in ('completed', 'cancelled'))
  ) then
    raise exception 'Invalid task transition';
  end if;

  new.updated_at := now();
  new.version := old.version + 1;
  return new;
end;
$$;

-- La cronología y el registro técnico se guardan en la misma transacción que la tarea.
create function lexdesk_private.log_task_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  verb text;
  label text;
  event_details jsonb := jsonb_build_object('case_id', new.case_id);
begin
  if tg_op = 'INSERT' then
    verb := 'created';
    label := 'Tarea creada';
  elsif new.status is distinct from old.status then
    verb := 'status_changed';
    label := 'Estado de la tarea actualizado';
    event_details := event_details || jsonb_build_object('from', old.status, 'to', new.status);
  else
    verb := 'updated';
    label := 'Tarea actualizada';
  end if;

  insert into public.case_events (org_id, case_id, actor_id, event_type, title, description)
    values (new.org_id, new.case_id, actor, 'tasks.' || verb, label, new.title);

  insert into public.audit_events (org_id, actor_id, resource_type, resource_id, action, details)
    values (new.org_id, actor, 'tasks', new.id, verb, event_details);

  return new;
end;
$$;

revoke all on function lexdesk_private.guard_task() from public, anon, authenticated;
revoke all on function lexdesk_private.log_task_change() from public, anon, authenticated;

create trigger tasks_guard before insert or update on public.tasks
  for each row execute function lexdesk_private.guard_task();
create trigger tasks_audit after insert or update on public.tasks
  for each row execute function lexdesk_private.log_task_change();

-- Los permisos de columna y las políticas de fila actúan juntos sobre las operaciones de cada usuario.
alter table public.tasks enable row level security;
revoke all on public.tasks from public, anon, authenticated;
grant select on public.tasks to authenticated;
grant insert (org_id, case_id, assigned_to, title, description, priority, type, due_date, due_time)
  on public.tasks to authenticated;
grant update (title, description, priority, type, due_date, due_time, status)
  on public.tasks to authenticated;
grant all on public.tasks to service_role;

create policy tasks_read on public.tasks for select to authenticated
  using (lexdesk_private.is_member(org_id));

create policy tasks_insert on public.tasks for insert to authenticated
  with check (lexdesk_private.is_member(org_id) and assigned_to = (select auth.uid()));

create policy tasks_update on public.tasks for update to authenticated
  using (lexdesk_private.is_member(org_id))
  with check (lexdesk_private.is_member(org_id));

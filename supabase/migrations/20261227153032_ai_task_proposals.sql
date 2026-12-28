-- Crea las propuestas de tareas como registros privados separados de las tareas. Cada propuesta
-- conserva su creador, su vigencia y, si se confirma, la tarea creada.

-- La propuesta utiliza los mismos valores de prioridad y tipo que espera la tarea al confirmarse.
create type public.task_priority as enum ('low', 'medium', 'high');
create type public.task_type as enum ('task', 'meeting', 'important_date');

create table lexdesk_private.ai_task_proposals (
  id uuid primary key default gen_random_uuid(),

  org_id uuid not null
    references public.organizations(id),

  case_id uuid not null,

  user_id uuid not null,

  title text not null
    check (char_length(btrim(title)) between 1 and 160),

  description text
    check (char_length(description) <= 2000),

  priority public.task_priority not null,

  type public.task_type not null,

  due_date date,

  due_time time(0),

  -- El estado deja distinguir el borrador activo de una propuesta ya confirmada o descartada.
  status text not null default 'pending'
    check (
      status in (
        'pending',
        'confirmed',
        'discarded'
      )
    ),

  task_id uuid unique,

  created_at timestamptz not null default now(),

  expires_at timestamptz not null
    default (now() + interval '15 minutes'),

  confirmed_at timestamptz,

  foreign key (org_id, case_id)
    references public.cases(org_id, id),

  foreign key (org_id, user_id)
    references public.memberships(org_id, user_id),

  check (
    due_time is null
    or due_date is not null
  )
);

-- La tabla es privada. Las operaciones expuestas comprueban quién está autorizado a leer o cambiar cada
-- propuesta.
alter table lexdesk_private.ai_task_proposals
enable row level security;

revoke all on lexdesk_private.ai_task_proposals
from public, anon, authenticated;

create index ai_task_proposals_user_idx
on lexdesk_private.ai_task_proposals (
  org_id,
  user_id,
  created_at desc
);

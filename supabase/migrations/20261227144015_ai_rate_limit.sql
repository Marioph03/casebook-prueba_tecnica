-- Introduce el contador diario de consultas del asistente por organización y hace que el consumo sea
-- atómico.

-- El registro se agrupa por despacho y día para compartir la cuota entre sus usuarios.
create table lexdesk_private.ai_usage (
  org_id uuid not null,
  usage_day date not null,
  request_count integer not null default 0
    check (request_count >= 0),

  primary key (org_id, usage_day),

  foreign key (org_id)
    references public.organizations(id)
    on delete cascade
);

alter table lexdesk_private.ai_usage
enable row level security;

revoke all on lexdesk_private.ai_usage
from public, anon, authenticated;

create function public.consume_ai_request(
  p_org_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_day date;
  updated_count integer;
begin

  if auth.uid() is null
    or not lexdesk_private.is_member(p_org_id)
  then
    raise exception 'Access denied';
  end if;

  current_day :=
    (now() at time zone 'Europe/Madrid')::date;

  insert into lexdesk_private.ai_usage (
    org_id,
    usage_day,
    request_count
  )
  values (
    p_org_id,
    current_day,
    1
  )
  -- El contador se actualiza aun cuando dos consultas llegan a la vez. La condición de la actualización
  -- hace cumplir la cuota.
  on conflict (org_id, usage_day)
  do update
    set request_count =
      lexdesk_private.ai_usage.request_count + 1

    where
      lexdesk_private.ai_usage.request_count < 30

  returning request_count
  into updated_count;

  return updated_count is not null;

end;
$$;

revoke all on function public.consume_ai_request(uuid)
from public, anon, authenticated;

grant execute on function public.consume_ai_request(uuid)
to authenticated;
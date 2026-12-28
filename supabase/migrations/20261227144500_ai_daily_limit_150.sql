-- Eleva a 150 el máximo diario de consultas por despacho. Conserva la comprobación de membresía y la
-- actualización atómica del contador.

-- Se amplía la cuota del despacho sin reiniciar el contador del día.
create or replace function public.consume_ai_request(p_org_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_day date;
  updated_count integer;
begin
  if auth.uid() is null or not lexdesk_private.is_member(p_org_id) then
    raise exception 'Access denied';
  end if;

  current_day := (now() at time zone 'Europe/Madrid')::date;

  insert into lexdesk_private.ai_usage (org_id, usage_day, request_count)
  values (p_org_id, current_day, 1)
  -- La cuota se consume con una única operación condicional sobre el contador del día.
  on conflict (org_id, usage_day) do update
    set request_count = lexdesk_private.ai_usage.request_count + 1
    where lexdesk_private.ai_usage.request_count < 150
  returning request_count into updated_count;

  return updated_count is not null;
end;
$$;

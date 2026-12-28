-- Registra un borrador de actuación para un expediente que admite cambios. El registro queda pendiente
-- de la confirmación de su creador.

create function public.create_ai_task_proposal(
  p_org_id uuid,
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
  if auth.uid() is null
    or not lexdesk_private.is_member(p_org_id)
  then
    raise exception 'ACCESS_DENIED';
  end if;

  -- Antes de guardar se comprueba que el cliente esté disponible y que el expediente siga abierto a
  -- actuaciones.
  if not exists (
    select 1
    from public.cases c
    join public.clients cl
      on cl.org_id = c.org_id
      and cl.id = c.client_id
    where c.org_id = p_org_id
      and c.id = p_case_id
      and c.status <> 'closed'
      and c.archived_at is null
      and cl.archived_at is null
  ) then
    raise exception 'CASE_NOT_AVAILABLE';
  end if;

  -- La propuesta guarda como dueño al usuario autenticado y recibe su estado inicial de la tabla.
  insert into lexdesk_private.ai_task_proposals (
    org_id,
    case_id,
    user_id,
    title,
    description,
    priority,
    type,
    due_date,
    due_time
  )
  values (
    p_org_id,
    p_case_id,
    auth.uid(),
    btrim(p_title),
    nullif(btrim(p_description), ''),
    p_priority,
    p_type,
    p_due_date,
    p_due_time
  )
  returning id into proposal_id;

  return proposal_id;
end;
$$;

revoke all on function public.create_ai_task_proposal(
  uuid, uuid, text, text, public.task_priority, public.task_type, date, time
) from public, anon, authenticated;

grant execute on function public.create_ai_task_proposal(
  uuid, uuid, text, text, public.task_priority, public.task_type, date, time
) to authenticated;

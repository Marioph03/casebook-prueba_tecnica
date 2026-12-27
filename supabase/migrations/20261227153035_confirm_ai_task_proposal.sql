create function public.confirm_ai_task_proposal(
  p_proposal_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal lexdesk_private.ai_task_proposals%rowtype;
  new_task_id uuid;
begin
  if auth.uid() is null then
    raise exception 'ACCESS_DENIED';
  end if;

  select *
  into proposal
  from lexdesk_private.ai_task_proposals
  where id = p_proposal_id
    and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'PROPOSAL_NOT_AVAILABLE';
  end if;

  if not lexdesk_private.is_member(proposal.org_id) then
    raise exception 'ACCESS_DENIED';
  end if;

  -- Si la propuesta ya se confirmó, devolvemos la tarea original.
  if proposal.status = 'confirmed' then
    return proposal.task_id;
  end if;

  if proposal.status <> 'pending' then
    raise exception 'PROPOSAL_NOT_PENDING';
  end if;

  if proposal.expires_at <= clock_timestamp() then
    raise exception 'PROPOSAL_EXPIRED';
  end if;

  -- El expediente o el cliente pueden haber cambiado desde que se creó la propuesta.
  perform 1
  from public.cases c
  join public.clients cl
    on cl.org_id = c.org_id
    and cl.id = c.client_id
  where c.org_id = proposal.org_id
    and c.id = proposal.case_id
    and c.status <> 'closed'
    and c.archived_at is null
    and cl.archived_at is null
  for share of c, cl;

  if not found then
    raise exception 'CASE_NOT_AVAILABLE';
  end if;

  new_task_id := gen_random_uuid();

  -- El trigger de tareas necesita ver la propuesta confirmada al insertar.
  update lexdesk_private.ai_task_proposals
  set
    status = 'confirmed',
    task_id = new_task_id,
    confirmed_at = clock_timestamp()
  where id = proposal.id;

  insert into public.tasks (
    id,
    org_id,
    case_id,
    title,
    description,
    assigned_to,
    priority,
    type,
    due_date,
    due_time
  )
  values (
    new_task_id,
    proposal.org_id,
    proposal.case_id,
    proposal.title,
    proposal.description,
    auth.uid(),
    proposal.priority::text,
    proposal.type::text,
    proposal.due_date,
    proposal.due_time
  );

  insert into public.audit_events (
    org_id,
    actor_id,
    resource_type,
    resource_id,
    action,
    details
  )
  values (
    proposal.org_id,
    auth.uid(),
    'tasks',
    new_task_id,
    'ai_confirmed',
    jsonb_build_object(
      'proposal_id', proposal.id,
      'origin', 'ai_confirmed'
    )
  );

  insert into public.case_events (
    org_id,
    case_id,
    actor_id,
    event_type,
    title,
    description,
    source
  )
  values (
    proposal.org_id,
    proposal.case_id,
    auth.uid(),
    'ai.task_confirmed',
    'Actuación propuesta por LexDesk AI',
    proposal.title,
    'ai_confirmed'
  );

  return new_task_id;
end;
$$;

revoke all on function public.confirm_ai_task_proposal(uuid)
from public, anon, authenticated;

grant execute on function public.confirm_ai_task_proposal(uuid)
to authenticated;

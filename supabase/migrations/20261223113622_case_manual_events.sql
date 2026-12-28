-- Incorpora actuaciones manuales a un expediente y registra la auditoría en la misma operación.

create or replace function public.add_case_event(
  p_org_id uuid,
  p_case_id uuid,
  p_event_type text,
  p_title text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_event_id uuid;
  v_case_status text;
  v_archived_at timestamptz;
begin
  -- La autoría sale de la sesión y la membresía debe corresponder con el despacho del expediente.
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if not lexdesk_private.is_member(p_org_id) then
    raise exception 'Access denied';
  end if;

  if p_event_type is null or p_event_type not in (
    'manual.note',
    'manual.call',
    'manual.meeting',
    'manual.email',
    'manual.hearing',
    'manual.communication',
    'manual.other'
  ) then
    raise exception 'Invalid event type';
  end if;

  if p_title is null
    or char_length(btrim(p_title)) not between 1 and 160
  then
    raise exception 'Invalid event title';
  end if;

  if char_length(coalesce(p_description, '')) > 4000 then
    raise exception 'Description too long';
  end if;

  -- Bloquea la fila del expediente mientras se comprueba que todavía admite actuaciones manuales.
  select c.status::text, c.archived_at
    into v_case_status, v_archived_at
  from public.cases c
  where c.id = p_case_id
    and c.org_id = p_org_id
  for update;

  if not found then
    raise exception 'Case not found';
  end if;

  if v_archived_at is not null
    or v_case_status = 'closed'
  then
    raise exception 'Case is read only';
  end if;

  -- Primero se genera el identificador del evento y se usa después para enlazar su entrada de
  -- auditoría.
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
    p_org_id,
    p_case_id,
    v_actor,
    p_event_type,
    btrim(p_title),
    nullif(btrim(p_description), ''),
    'human'
  )
  returning id into v_event_id;

  insert into public.audit_events (
    org_id,
    actor_id,
    resource_type,
    resource_id,
    action,
    details
  )
  values (
    p_org_id,
    v_actor,
    'case_events',
    v_event_id,
    'created',
    jsonb_build_object(
      'case_id', p_case_id,
      'event_type', p_event_type
    )
  );

  return v_event_id;
end;
$$;

revoke all on function public.add_case_event(
  uuid, uuid, text, text, text
) from public, anon, authenticated;

grant execute on function public.add_case_event(
  uuid, uuid, text, text, text
) to authenticated;
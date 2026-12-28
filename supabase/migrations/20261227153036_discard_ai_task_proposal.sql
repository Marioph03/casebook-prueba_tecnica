-- Cambia a descartada una propuesta pendiente cuando su creador sigue perteneciendo al despacho.

create function public.discard_ai_task_proposal(
  p_proposal_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'ACCESS_DENIED';
  end if;

  -- La condición del estado impide descartar una propuesta que se acaba de confirmar.
  update lexdesk_private.ai_task_proposals
  set status = 'discarded'
  where id = p_proposal_id
    and user_id = auth.uid()
    and status = 'pending'
    and lexdesk_private.is_member(org_id);

  return found;
end;
$$;

revoke all on function public.discard_ai_task_proposal(uuid)
from public, anon, authenticated;

grant execute on function public.discard_ai_task_proposal(uuid)
to authenticated;

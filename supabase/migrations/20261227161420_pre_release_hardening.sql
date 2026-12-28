-- Protege los metadatos de documentos archivados y limita la acumulación de propuestas de IA por
-- usuario y despacho.

begin;

create or replace function
lexdesk_private.guard_archived_document_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

  -- Se protegen los campos descriptivos de los documentos que ya están archivados.
  if old.archived_at is not null
    and (
      new.display_name is distinct from old.display_name
      or new.category is distinct from old.category
      or new.description is distinct from old.description
      or new.document_date is distinct from old.document_date
    )
  then
    raise exception 'ARCHIVED_DOCUMENT_READ_ONLY';
  end if;

  return new;

end;
$$;

create trigger guard_archived_document_metadata
before update on public.documents
for each row
execute function
lexdesk_private.guard_archived_document_metadata();

revoke all on function
lexdesk_private.guard_archived_document_metadata()
from public, anon, authenticated;

commit;

begin;

create or replace function
lexdesk_private.guard_ai_proposal_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare

  pending_count integer;

  recent_count integer;

begin

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      new.org_id::text || ':' || new.user_id::text,
      0
    )
  );

  select count(*)
  into pending_count
  from lexdesk_private.ai_task_proposals
  where org_id = new.org_id
    and user_id = new.user_id
    and status = 'pending'
    and expires_at > now();

  -- El límite de pendientes cuenta las propuestas que todavía están vigentes.
  if pending_count >= 5 then
    raise exception 'AI_PENDING_PROPOSAL_LIMIT';
  end if;

  select count(*)
  into recent_count
  from lexdesk_private.ai_task_proposals
  where org_id = new.org_id
    and user_id = new.user_id
    and created_at >= now() - interval '1 hour';

  -- El límite temporal cuenta las propuestas creadas durante la última hora, aunque alguna ya se haya
  -- resuelto.
  if recent_count >= 30 then
    raise exception 'AI_HOURLY_PROPOSAL_LIMIT';
  end if;

  return new;

end;
$$;

create trigger guard_ai_proposal_limits
before insert on lexdesk_private.ai_task_proposals
for each row
execute function
lexdesk_private.guard_ai_proposal_limits();

revoke all on function
lexdesk_private.guard_ai_proposal_limits()
from public, anon, authenticated;

commit;
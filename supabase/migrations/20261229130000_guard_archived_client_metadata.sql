begin;

create function lexdesk_private.guard_archived_client_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- La decisión depende del estado anterior. Restaurar la ficha y editarla son pasos distintos.
  if old.archived_at is not null and (
    new.type is distinct from old.type
    or new.name is distinct from old.name
    or new.tax_id is distinct from old.tax_id
    or new.email is distinct from old.email
    or new.phone is distinct from old.phone
    or new.address is distinct from old.address
    or new.city is distinct from old.city
    or new.status is distinct from old.status
    or new.notes is distinct from old.notes
  ) then
    raise exception 'ARCHIVED_CLIENT_READ_ONLY';
  end if;

  return new;
end;
$$;

create trigger archived_client_metadata_guard
before update on public.clients
for each row
execute function lexdesk_private.guard_archived_client_metadata();

revoke all on function lexdesk_private.guard_archived_client_metadata()
from public, anon, authenticated, service_role;

commit;

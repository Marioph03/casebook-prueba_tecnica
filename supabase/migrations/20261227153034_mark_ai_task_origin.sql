alter table public.tasks
  add column origin text not null default 'human'
    check (origin in ('human', 'ai_confirmed'));

create function lexdesk_private.mark_ai_task_origin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from lexdesk_private.ai_task_proposals p
    where p.task_id = new.id
      and p.org_id = new.org_id
      and p.case_id = new.case_id
      and p.user_id = auth.uid()
      and p.status = 'confirmed'
  ) then
    new.origin := 'ai_confirmed';
  else
    new.origin := 'human';
  end if;

  return new;
end;
$$;

-- PostgreSQL ejecuta los triggers BEFORE INSERT por nombre. Este va después de tasks_guard.
create trigger zz_mark_ai_task_origin
before insert on public.tasks
for each row
execute function lexdesk_private.mark_ai_task_origin();

revoke all
on function lexdesk_private.mark_ai_task_origin()
from public, anon, authenticated;

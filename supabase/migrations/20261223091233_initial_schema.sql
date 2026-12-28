-- Crea el modelo base de LexDesk. Las organizaciones aíslan sus clientes, expedientes y documentos, y
-- las operaciones relevantes dejan rastro en la cronología o la auditoría.

-- LexDesk / migration 001: authenticated workspace, customers, cases and files.
-- For an empty Supabase project. Apply once with Supabase CLI.
-- No credentials, real customer data or demonstration accounts in this file.
-- PostgreSQL identifiers and enum values are in English; UI translates them.
-- Future migration: tasks, document indexing, AI and proposals.

-- Este esquema reúne funciones internas y el contador de expedientes, fuera de la API de datos.
create schema if not exists lexdesk_private;
revoke all on schema lexdesk_private from public, anon, authenticated;
grant usage on schema lexdesk_private to authenticated, service_role;

-- Los tipos enumerados acotan los roles y estados que podrán guardar las tablas del despacho.
create type public.member_role as enum ('admin', 'lawyer');
create type public.client_type as enum ('individual', 'company');
create type public.client_status as enum ('prospect', 'active', 'inactive');
create type public.case_status as enum ('open', 'in_progress', 'on_hold', 'closed');
create type public.jurisdiction as enum
  ('civil', 'labor', 'criminal', 'commercial', 'administrative_litigation', 'administrative', 'other');
create type public.document_category as enum
  ('contract', 'communication', 'identification', 'ruling', 'pleading', 'evidence', 'other');
create type public.storage_status as enum ('pending', 'stored', 'error');
create type public.reading_status as enum
  ('unprocessed', 'processing', 'indexed', 'partial', 'no_text', 'error');

-- La organización identifica al despacho. Las membresías indican a qué despacho pertenece cada usuario y con qué rol.
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  created_at timestamptz not null default now()
);
-- El perfil pertenece a la cuenta de Auth y guarda la información visible que usa LexDesk.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- La membresía enlaza un usuario con un despacho, su rol y si puede acceder en este momento.
create table public.memberships (
  org_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(user_id) on delete restrict,
  role public.member_role not null default 'lawyer',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id, active, org_id);

-- La ficha guarda datos de contacto y una marca de archivo para ocultarla del listado habitual sin borrarla.
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  type public.client_type not null default 'individual',
  name text not null check (char_length(btrim(name)) between 1 and 150),
  tax_id text check (char_length(tax_id) <= 32),
  email text check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  phone text check (char_length(phone) <= 25),
  address text check (char_length(address) <= 250),
  city text check (char_length(city) <= 100),
  status public.client_status not null default 'active',
  notes text check (char_length(notes) <= 4000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1),
  unique (org_id, id)
);
create index clients_org_status_idx on public.clients(org_id, archived_at, status);
create index clients_org_name_idx on public.clients(org_id, lower(name));
create index clients_org_updated_idx on public.clients(org_id, updated_at desc);

-- Not exposed via the Data API. Transactional, organization/year-scoped sequence.
create table lexdesk_private.case_counters (
  org_id uuid not null references public.organizations(id) on delete restrict,
  year integer not null check (year between 2000 and 9999),
  last_number bigint not null check (last_number > 0),
  primary key (org_id, year)
);
-- Cada expediente pertenece a un cliente y una organización, y conserva su referencia durante todo el trámite.
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  client_id uuid not null,
  reference text not null,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  jurisdiction public.jurisdiction not null,
  subject text check (char_length(subject) <= 120),
  description text check (char_length(description) <= 8000),
  assigned_to uuid default auth.uid(),
  status public.case_status not null default 'open',
  phase text check (char_length(phase) <= 120),
  opposing_party text check (char_length(opposing_party) <= 150),
  court text check (char_length(court) <= 150),
  court_case_number text check (char_length(court_case_number) <= 80),
  nig text check (char_length(nig) <= 80),
  opened_on date not null default (now() at time zone 'Europe/Madrid')::date,
  closed_on date,
  transition_reason text check (char_length(btrim(transition_reason)) between 1 and 500),
  archived_at timestamptz,
  created_by uuid not null default auth.uid(),
  updated_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1),
  unique (org_id, id),
  unique (org_id, client_id, id),
  unique (org_id, reference),
  foreign key (org_id, client_id) references public.clients(org_id, id) on delete restrict,
  foreign key (org_id, assigned_to) references public.memberships(org_id, user_id) on delete restrict,
  foreign key (org_id, created_by) references public.memberships(org_id, user_id) on delete restrict,
  foreign key (org_id, updated_by) references public.memberships(org_id, user_id) on delete restrict,
  check ((status = 'closed') = (closed_on is not null)),
  check (closed_on is null or closed_on >= opened_on),
  check (archived_at is null or status = 'closed')
);
create index cases_org_client_idx on public.cases(org_id, client_id);
create index cases_org_status_idx on public.cases(org_id, archived_at, status);
create index cases_org_assigned_idx on public.cases(org_id, assigned_to);
create index cases_org_updated_idx on public.cases(org_id, updated_at desc);

-- La tabla guarda los datos del documento y su estado. El archivo físico se guarda en Storage.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  client_id uuid not null,
  case_id uuid,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 180),
  category public.document_category not null default 'other',
  description text check (char_length(description) <= 2000),
  document_date date,
  mime_type text not null check (mime_type in ('application/pdf', 'text/plain')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  storage_key text not null unique,
  storage_status public.storage_status not null default 'pending',
  reading_status public.reading_status not null default 'unprocessed',
  pages_processed integer not null default 0 check (pages_processed >= 0),
  pages_total integer check (pages_total > 0 and pages_total >= pages_processed),
  reading_error text check (char_length(reading_error) <= 500),
  archived_at timestamptz,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1),
  unique (org_id, id),
  foreign key (org_id, client_id) references public.clients(org_id, id) on delete restrict,
  foreign key (org_id, client_id, case_id) references public.cases(org_id, client_id, id) on delete restrict,
  foreign key (org_id, created_by) references public.memberships(org_id, user_id) on delete restrict,
  check (storage_status <> 'stored' or sha256 is not null),
  check (archived_at is null or storage_status = 'stored')
);
create index documents_org_client_idx on public.documents(org_id, client_id);
create index documents_org_case_idx on public.documents(org_id, case_id);
create index documents_org_status_idx on public.documents(org_id, storage_status, archived_at);
create index documents_org_hash_idx on public.documents(org_id, client_id, sha256);
create index documents_org_created_idx on public.documents(org_id, created_at desc);

-- Initial, immutable technical activity. Manual notes and tasks follow in migration 002.
create table public.case_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  case_id uuid not null,
  actor_id uuid,
  event_type text not null check (char_length(event_type) between 1 and 80),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text check (char_length(description) <= 4000),
  source text not null default 'system' check (source in ('system', 'human', 'ai_confirmed')),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (org_id, case_id) references public.cases(org_id, id) on delete restrict,
  foreign key (org_id, actor_id) references public.memberships(org_id, user_id) on delete restrict
);
create index case_events_case_idx on public.case_events(org_id, case_id, occurred_at desc);
-- La auditoría técnica guarda la acción y su referencia por separado de la cronología que ve el
-- abogado.
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  actor_id uuid,
  resource_type text not null,
  resource_id uuid not null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (org_id, actor_id) references public.memberships(org_id, user_id) on delete restrict
);
create index audit_org_date_idx on public.audit_events(org_id, created_at desc);

-- Membership checks use a non-exposed schema to avoid recursive RLS.
-- Functions are owned by the migration role, use qualified names and no dynamic SQL.
create function lexdesk_private.is_member(target_org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = target_org and m.user_id = (select auth.uid()) and m.active
  );
$$;
-- Las políticas pueden comprobar el rol administrativo usando la misma membresía activa que identifica
-- al despacho.
create function lexdesk_private.is_admin(target_org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = target_org and m.user_id = (select auth.uid())
      and m.active and m.role = 'admin'
  );
$$;

-- Las tablas que no llevan versionado solo necesitan refrescar la fecha de modificación.
create function lexdesk_private.touch_simple()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_touch before update on public.profiles
for each row execute function lexdesk_private.touch_simple();
create trigger memberships_touch before update on public.memberships
for each row execute function lexdesk_private.touch_simple();

-- Al guardar una ficha se normaliza el nombre y el correo. El archivo queda sujeto al estado de sus expedientes.
create function lexdesk_private.guard_client()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  new.email := nullif(lower(btrim(new.email)), '');
  if tg_op = 'INSERT' then
    new.archived_at := null;
    return new;
  end if;
  if new.org_id is distinct from old.org_id or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Immutable client identity';
  end if;
  if old.archived_at is null and new.archived_at is not null then
    if exists (select 1 from public.cases c where c.org_id = old.org_id
               and c.client_id = old.id and c.archived_at is null and c.status <> 'closed') then
      raise exception 'Client has active cases';
    end if;
    new.archived_at := now();
  elsif old.archived_at is not null and new.archived_at is not null then
    new.archived_at := old.archived_at;
  end if;
  new.updated_at := now();
  new.version := old.version + 1;
  return new;
end;
$$;
create trigger clients_guard before insert or update on public.clients
for each row execute function lexdesk_private.guard_client();

-- La base genera la referencia al dar de alta y valida qué cambios se pueden hacer después.
create function lexdesk_private.guard_case()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  current_year integer;
  sequence_number bigint;
  today date := (now() at time zone 'Europe/Madrid')::date;
  parent_archived timestamptz;
  actor uuid := auth.uid();
begin
  -- Se normaliza el título antes de validar el alta o la edición del expediente.
  new.title := btrim(new.title);
  if new.opened_on > today then raise exception 'Opening date cannot be in the future'; end if;
  if tg_op = 'INSERT' then
    if actor is not null and not lexdesk_private.is_member(new.org_id) then
      raise exception 'Access denied';
    end if;
    select c.archived_at into parent_archived from public.clients c
      where c.org_id = new.org_id and c.id = new.client_id for update;
    if not found or parent_archived is not null then raise exception 'Client unavailable'; end if;
    if new.status <> 'open' or new.archived_at is not null or new.closed_on is not null then
      raise exception 'New cases must be open';
    end if;
    if actor is not null then new.created_by := actor; new.updated_by := actor; end if;
    current_year := extract(year from today)::integer;
    insert into lexdesk_private.case_counters as ctr(org_id, year, last_number)
    values (new.org_id, current_year, 1)
    on conflict (org_id, year) do update set last_number = ctr.last_number + 1
    returning last_number into sequence_number;
    new.reference := 'EXP-' || current_year::text || '-' ||
      lpad(sequence_number::text, greatest(4, length(sequence_number::text)), '0');
    new.transition_reason := null;
    if new.assigned_to is not null and not exists (
      select 1 from public.memberships m where m.org_id = new.org_id
      and m.user_id = new.assigned_to and m.active
    ) then raise exception 'Assignee unavailable'; end if;
    return new;
  end if;
  if new.id is distinct from old.id or new.org_id is distinct from old.org_id
    or new.client_id is distinct from old.client_id or new.reference is distinct from old.reference
    or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'Immutable case identity';
  end if;
  if new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null and not exists (
      select 1 from public.memberships m where m.org_id = new.org_id
      and m.user_id = new.assigned_to and m.active
  ) then raise exception 'Assignee unavailable'; end if;
  -- Archived cases must be restored separately, then explicitly reopened.
  if old.archived_at is not null and new.status <> old.status then
    raise exception 'Restore archived case before changing status';
  end if;
  -- Closed cases are read-only for substantive fields, including on the reopening request.
  if old.status = 'closed' and
    (to_jsonb(new) - array['status','transition_reason','closed_on','archived_at','updated_at','updated_by','version'])
    is distinct from
    (to_jsonb(old) - array['status','transition_reason','closed_on','archived_at','updated_at','updated_by','version'])
    then raise exception 'Reopen closed case before editing'; end if;
  -- Los saltos de estado se comprueban en la base para que cualquier canal de escritura respete las
  -- mismas reglas.
  if new.status is distinct from old.status then
    if not (
      (old.status = 'open' and new.status in ('in_progress','on_hold','closed')) or
      (old.status = 'in_progress' and new.status in ('on_hold','closed')) or
      (old.status = 'on_hold' and new.status in ('in_progress','closed')) or
      (old.status = 'closed' and new.status = 'in_progress')
    ) then raise exception 'Invalid case transition'; end if;
    if new.status = 'closed' or old.status = 'closed' then
      if new.transition_reason is null or new.transition_reason is not distinct from old.transition_reason or btrim(new.transition_reason) = ''
         or char_length(btrim(new.transition_reason)) > 500 then
        raise exception 'Transition reason required';
      end if;
      new.transition_reason := btrim(new.transition_reason);
    else new.transition_reason := null;
    end if;
    -- El sistema fija la fecha de cierre al cerrar y la limpia si se reabre el expediente.
    if new.status = 'closed' then
      new.closed_on := today;
    elsif old.status = 'closed' then
      select c.archived_at into parent_archived from public.clients c
        where c.org_id = new.org_id and c.id = new.client_id for update;
      if not found or parent_archived is not null then raise exception 'Restore client before reopening'; end if;
      new.closed_on := null;
    end if;
  else
    new.closed_on := old.closed_on;
    new.transition_reason := old.transition_reason;
  end if;
  if old.archived_at is null and new.archived_at is not null then
    if old.status <> 'closed' or new.status <> 'closed' then
      raise exception 'Close case before archiving';
    end if;
    new.archived_at := now();
  elsif old.archived_at is not null and new.archived_at is not null then
    new.archived_at := old.archived_at;
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(actor, old.updated_by);
  new.version := old.version + 1;
  return new;
end;
$$;
create trigger cases_guard before insert or update on public.cases
for each row execute function lexdesk_private.guard_case();

-- La base aplica las reglas que relacionan el documento con su cliente y, cuando existe, su expediente.
create function lexdesk_private.guard_document()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  parent_archived timestamptz;
  linked_case public.cases%rowtype;
begin
  new.display_name := btrim(new.display_name);
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not lexdesk_private.is_member(new.org_id) then
      raise exception 'Access denied';
    end if;
    if auth.uid() is not null then new.created_by := auth.uid(); end if;
    -- La ubicación del binario se deriva de la organización, del documento y de su tipo.
    new.storage_key := new.org_id::text || '/' || new.id::text || '/original.' ||
      case when new.mime_type = 'application/pdf' then 'pdf' else 'txt' end;
    new.storage_status := 'pending';
    new.reading_status := 'unprocessed';
    new.sha256 := null;
    new.pages_processed := 0;
    new.pages_total := null;
    new.reading_error := null;
    new.archived_at := null;
  else
    if new.id is distinct from old.id or new.org_id is distinct from old.org_id
       or new.client_id is distinct from old.client_id or new.case_id is distinct from old.case_id
       or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at
       or new.storage_key is distinct from old.storage_key or new.mime_type is distinct from old.mime_type
       or new.size_bytes is distinct from old.size_bytes then raise exception 'Immutable document identity'; end if;
    if old.storage_status = 'stored' and
      (new.storage_status is distinct from old.storage_status or new.sha256 is distinct from old.sha256)
      then raise exception 'Stored binary is immutable'; end if;
    if new.storage_status = 'stored' and old.storage_status <> 'stored'
       and old.storage_status <> 'pending' then raise exception 'Invalid document transition'; end if;
    if old.archived_at is null and new.archived_at is not null then new.archived_at := now();
    elsif old.archived_at is not null and new.archived_at is not null then new.archived_at := old.archived_at;
    end if;
    new.updated_at := now();
    new.version := old.version + 1;
    if not (old.storage_status = 'pending' and new.storage_status = 'stored') then return new; end if;
  end if;
  -- Revalidate on both reservation and verified finalization. Lock parents against archive/close.
  select c.archived_at into parent_archived from public.clients c
    where c.org_id = new.org_id and c.id = new.client_id for update;
  if not found or parent_archived is not null then raise exception 'Client unavailable'; end if;
  if new.case_id is not null then
    select * into linked_case from public.cases c
      where c.org_id = new.org_id and c.client_id = new.client_id and c.id = new.case_id for update;
    if not found or linked_case.status = 'closed' or linked_case.archived_at is not null then
      raise exception 'Case unavailable for uploads';
    end if;
  end if;
  return new;
end;
$$;
create trigger documents_guard before insert or update on public.documents
for each row execute function lexdesk_private.guard_document();

-- Atomic technical audit, no source documents, secrets or private notes in logs.
create function lexdesk_private.log_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  verb text;
  label text;
  event_details jsonb := '{}'::jsonb;
  linked_case uuid;
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    verb := 'created';
  elsif tg_table_name = 'documents' and (to_jsonb(new)->'storage_status') is distinct from (to_jsonb(old)->'storage_status') then
    verb := 'storage_status_changed';
  elsif new.archived_at is distinct from old.archived_at then
    verb := case when new.archived_at is null then 'restored' else 'archived' end;
  elsif tg_table_name = 'cases' and (to_jsonb(new)->'status') is distinct from (to_jsonb(old)->'status') then
    verb := 'status_changed';
  else verb := 'updated';
  end if;
  if tg_table_name = 'cases' then
    linked_case := new.id;
    actor := coalesce(actor, new.updated_by);
    if verb = 'status_changed' then
      event_details := jsonb_build_object('from', old.status, 'to', new.status,
        'reason', new.transition_reason);
      label := 'Estado del expediente actualizado';
    elsif verb = 'created' then label := 'Expediente creado';
    elsif verb = 'archived' then label := 'Expediente archivado';
    elsif verb = 'restored' then label := 'Expediente restaurado';
    else label := 'Expediente actualizado';
    end if;
  elsif tg_table_name = 'documents' then
    linked_case := new.case_id;
    actor := coalesce(actor, new.created_by);
    label := case when verb = 'storage_status_changed' and new.storage_status = 'stored'
      then 'Documento guardado' else 'Documento actualizado' end;
    if verb = 'storage_status_changed' then
      event_details := jsonb_build_object('from', old.storage_status, 'to', new.storage_status);
    end if;
  end if;
  insert into public.audit_events(org_id, actor_id, resource_type, resource_id, action, details)
    values (new.org_id, actor, tg_table_name, new.id, verb, event_details);
  if linked_case is not null and
     (tg_table_name = 'cases' or (tg_table_name = 'documents' and
       verb = 'storage_status_changed' and to_jsonb(new)->>'storage_status' = 'stored')) then
    insert into public.case_events(org_id, case_id, actor_id, event_type, title, description)
      values (new.org_id, linked_case, actor, tg_table_name || '.' || verb, label,
        case when tg_table_name = 'cases' and verb = 'status_changed' then event_details->>'reason' end);
  end if;
  return new;
end;
$$;
create trigger clients_audit after insert or update on public.clients
for each row execute function lexdesk_private.log_change();
create trigger cases_audit after insert or update on public.cases
for each row execute function lexdesk_private.log_change();
create trigger documents_audit after insert or update on public.documents
for each row execute function lexdesk_private.log_change();

-- Permissions. Explicit grants are important because Supabase defaults may differ.
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.clients enable row level security;
alter table public.cases enable row level security;
alter table public.documents enable row level security;
alter table public.case_events enable row level security;
alter table public.audit_events enable row level security;
alter table lexdesk_private.case_counters enable row level security;

revoke all on all functions in schema lexdesk_private from public, anon, authenticated;
grant execute on function lexdesk_private.is_member(uuid), lexdesk_private.is_admin(uuid) to authenticated, service_role;
revoke all on lexdesk_private.case_counters from public, anon, authenticated;

revoke all on public.organizations, public.profiles, public.memberships, public.clients,
  public.cases, public.documents, public.case_events, public.audit_events from public, anon, authenticated;

grant select on public.organizations, public.profiles, public.memberships, public.clients,
  public.cases, public.documents, public.case_events, public.audit_events to authenticated;
-- El perfil se puede editar solo en la columna de nombre visible mediante los permisos del usuario.
grant update (display_name) on public.profiles to authenticated;

grant insert (org_id, type, name, tax_id, email, phone, address, city, status, notes)
on public.clients to authenticated;
grant update (type, name, tax_id, email, phone, address, city, status, notes, archived_at)
on public.clients to authenticated;

grant insert (org_id, client_id, title, jurisdiction, subject, description, assigned_to, phase,
  opposing_party, court, court_case_number, nig, opened_on)
on public.cases to authenticated;
grant update (title, jurisdiction, subject, description, assigned_to, status, phase, opposing_party,
  court, court_case_number, nig, opened_on, transition_reason, archived_at)
on public.cases to authenticated;

-- An authenticated user can reserve a document, never claim the bytes are verified.
grant insert (org_id, client_id, case_id, display_name, category, description, document_date,
  mime_type, size_bytes)
on public.documents to authenticated;
grant update (display_name, category, description, document_date, archived_at)
on public.documents to authenticated;

-- service_role is only for controlled server-side operations and maintenance.
-- A future trusted finalization endpoint must authenticate the user, confirm membership,
-- reservation ownership, byte count, file signature/encoding and SHA-256 before marking stored.
-- Never use service_role for routine user queries, never expose its credential to the browser.
grant all on public.organizations, public.profiles, public.memberships, public.clients,
  public.cases, public.documents, public.case_events, public.audit_events to service_role;
grant all on lexdesk_private.case_counters to service_role;

create policy organizations_read on public.organizations for select to authenticated
using (lexdesk_private.is_member(id));

create policy memberships_read on public.memberships for select to authenticated
using ((user_id = (select auth.uid()) and active) or lexdesk_private.is_admin(org_id));

-- El perfil se consulta desde la cuenta que lo posee.
create policy profiles_read_own on public.profiles for select to authenticated
using (user_id = (select auth.uid()) and exists (
  select 1 from public.memberships m where m.user_id = (select auth.uid()) and m.active
));
create policy profiles_update_own on public.profiles for update to authenticated
using (user_id = (select auth.uid()) and exists (
  select 1 from public.memberships m where m.user_id = (select auth.uid()) and m.active
))
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.memberships m where m.user_id = (select auth.uid()) and m.active
));

-- Las políticas por fila limitan el acceso a los datos del despacho del que el usuario es miembro.
create policy clients_read on public.clients for select to authenticated
using (lexdesk_private.is_member(org_id));
create policy clients_insert on public.clients for insert to authenticated
with check (lexdesk_private.is_member(org_id));
create policy clients_update on public.clients for update to authenticated
using (lexdesk_private.is_member(org_id)) with check (lexdesk_private.is_member(org_id));

create policy cases_read on public.cases for select to authenticated
using (lexdesk_private.is_member(org_id));
create policy cases_insert on public.cases for insert to authenticated
with check (lexdesk_private.is_member(org_id) and created_by = (select auth.uid()));
create policy cases_update on public.cases for update to authenticated
using (lexdesk_private.is_member(org_id)) with check (lexdesk_private.is_member(org_id));

create policy documents_read on public.documents for select to authenticated
using (lexdesk_private.is_member(org_id) and
       (storage_status = 'stored' or created_by = (select auth.uid())));
create policy documents_insert on public.documents for insert to authenticated
with check (lexdesk_private.is_member(org_id) and created_by = (select auth.uid())
  and storage_status = 'pending');
create policy documents_update on public.documents for update to authenticated
using (lexdesk_private.is_member(org_id) and
       (storage_status = 'stored' or created_by = (select auth.uid())))
with check (lexdesk_private.is_member(org_id) and
       (storage_status = 'stored' or created_by = (select auth.uid())));

create policy case_events_read on public.case_events for select to authenticated
using (lexdesk_private.is_member(org_id));
-- Leer el historial de auditoría exige el rol administrativo dentro del mismo despacho.
create policy audit_read_admin on public.audit_events for select to authenticated
using (lexdesk_private.is_admin(org_id));

-- No DELETE policies or grants. No client-side role changes or organization creation.
-- Private storage; users may upload only to an existing reservation they own.
-- The bucket restriction is an additional check; file-content validation belongs to backend.
-- El contenedor privado acepta los formatos y el tamaño que se indican aquí. La reserva vincula la carga con un documento.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('legal-documents', 'legal-documents', false, 10485760, array['application/pdf','text/plain']);

-- La subida debe coincidir con una reserva privada y el expediente todavía debe admitir archivos.
create policy lexdesk_storage_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'legal-documents' and exists (
    select 1 from public.documents d
    join public.clients c on c.org_id = d.org_id and c.id = d.client_id
    where d.storage_key = storage.objects.name
      and d.created_by = (select auth.uid()) and d.storage_status = 'pending'
      and d.archived_at is null and c.archived_at is null
      and lexdesk_private.is_member(d.org_id)
      and (d.case_id is null or exists (
        select 1 from public.cases cs where cs.org_id = d.org_id and cs.id = d.case_id
          and cs.status <> 'closed' and cs.archived_at is null
      ))
  )
);
-- La política de Storage vincula el binario con la ficha documental y su organización.
create policy lexdesk_storage_read on storage.objects
for select to authenticated using (
  bucket_id = 'legal-documents' and exists (
    select 1 from public.documents d
    where d.storage_key = storage.objects.name
      and lexdesk_private.is_member(d.org_id)
      and (d.storage_status = 'stored' or
        (d.storage_status = 'pending' and d.created_by = (select auth.uid())))
  )
);
-- No object UPDATE/DELETE policy. No overwrites. Use upload with upsert:false.
-- A private signed read URL must be issued only after checking membership; use a short TTL.
-- End migration. Next: create fictitious Auth user(s), seed profile + membership, test isolation.
-- Crea el almacenamiento de fragmentos de texto y la operación que sustituye el índice de un documento
-- y su estado de lectura.

-- =====================================================
-- LEXDESK AI - DOCUMENT INDEXING
-- =====================================================

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),

  org_id uuid not null,

  document_id uuid not null,

  chunk_index integer not null
    check (chunk_index >= 0),

  page_number integer
    check (page_number > 0),

  content text not null
    check (
      char_length(btrim(content)) between 1 and 2000
    ),

  search_vector tsvector
    generated always as (
      to_tsvector(
        'pg_catalog.spanish'::regconfig,
        content
      )
    ) stored,

  created_at timestamptz not null default now(),

  foreign key (org_id, document_id)
    references public.documents(org_id, id)
    on delete cascade,

  unique (
    org_id,
    document_id,
    chunk_index
  )
);

-- =====================================================
-- INDEXES
-- =====================================================

create index document_chunks_document_idx
  on public.document_chunks(org_id, document_id);

create index document_chunks_search_idx
  on public.document_chunks
  using gin(search_vector);

-- =====================================================
-- SECURITY
-- =====================================================

alter table public.document_chunks
enable row level security;

revoke all on public.document_chunks
from public, anon, authenticated;

grant select on public.document_chunks
to authenticated;

grant all on public.document_chunks
to service_role;

-- El fragmento hereda las restricciones del documento al que pertenece.
create policy document_chunks_read
on public.document_chunks
for select
to authenticated
using (
  lexdesk_private.is_member(org_id)
  and exists (
    select 1
    from public.documents d
    where d.org_id = document_chunks.org_id
      and d.id = document_chunks.document_id
      and d.storage_status = 'stored'
      and d.archived_at is null
  )
);

-- =====================================================
-- ATOMIC INDEX REPLACEMENT
-- =====================================================

create function public.replace_document_index(
  p_org_id uuid,
  p_document_id uuid,
  p_actor_id uuid,
  p_expected_version integer,
  p_chunks jsonb,
  p_pages_processed integer,
  p_pages_total integer,
  p_reading_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_document public.documents%rowtype;
begin

  if not exists (
    select 1
    from public.memberships m
    where m.org_id = p_org_id
      and m.user_id = p_actor_id
      and m.active = true
  ) then
    raise exception 'Organization access denied';
  end if;

  select *
  into current_document
  from public.documents d
  where d.org_id = p_org_id
    and d.id = p_document_id
  for update;

  if not found then
    raise exception 'Document not found';
  end if;

  if current_document.storage_status <> 'stored'
    or current_document.archived_at is not null
    or current_document.version <> p_expected_version
  then
    raise exception 'Document unavailable or modified';
  end if;

  if p_reading_status not in (
    'indexed',
    'partial',
    'no_text'
  ) then
    raise exception 'Invalid reading status';
  end if;

  if jsonb_typeof(p_chunks) <> 'array' then
    raise exception 'Invalid chunks';
  end if;

  if jsonb_array_length(p_chunks) > 500 then
    raise exception 'Too many chunks';
  end if;

  if p_pages_processed < 0
    or p_pages_processed > 25
    or (
      p_pages_total is not null
      and p_pages_total < p_pages_processed
    )
  then
    raise exception 'Invalid page count';
  end if;

  if (
    p_reading_status = 'no_text'
    and jsonb_array_length(p_chunks) <> 0
  ) or (
    p_reading_status = 'indexed'
    and jsonb_array_length(p_chunks) = 0
  ) then
    raise exception 'Invalid indexing result';
  end if;

  -- El borrado del índice anterior, la inserción del nuevo y el estado de lectura quedan en la misma
  -- transacción.
  delete from public.document_chunks
  where org_id = p_org_id
    and document_id = p_document_id;

  insert into public.document_chunks (
    org_id,
    document_id,
    chunk_index,
    page_number,
    content
  )
  select
    p_org_id,
    p_document_id,
    (item.ordinality - 1)::integer,
    (item.value ->> 'page_number')::integer,
    item.value ->> 'content'
  from jsonb_array_elements(p_chunks)
    with ordinality as item(value, ordinality);

  update public.documents
  set
    reading_status = p_reading_status::public.reading_status,
    pages_processed = p_pages_processed,
    pages_total = p_pages_total,
    reading_error = null
  where org_id = p_org_id
    and id = p_document_id;

end;
$$;

revoke all on function public.replace_document_index(
  uuid,
  uuid,
  uuid,
  integer,
  jsonb,
  integer,
  integer,
  text
)
from public, anon, authenticated;

grant execute on function public.replace_document_index(
  uuid,
  uuid,
  uuid,
  integer,
  jsonb,
  integer,
  integer,
  text
)
to service_role;

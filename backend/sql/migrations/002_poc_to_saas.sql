-- Upgrades the original POC schema (documents/chunks with 'company' visibility) to the
-- multi-tenant SaaS schema. Existing documents are kept: each uploader gets a workspace
-- (as owner) and their documents move into it. Safe to run once; runs in a transaction.
begin;

create table if not exists public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_by  uuid not null,
  created_at  timestamptz not null default now()
);
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id      uuid not null,
  email        text not null,
  role         text not null check (role in ('owner', 'admin', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists workspace_members_user_idx on public.workspace_members (user_id);
create table if not exists public.workspace_invites (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email        text not null,
  role         text not null check (role in ('admin', 'member')),
  invited_by   uuid not null,
  created_at   timestamptz not null default now(),
  unique (workspace_id, email)
);
create index if not exists workspace_invites_email_idx on public.workspace_invites (email);

-- documents: new columns
alter table public.documents add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
alter table public.documents add column if not exists uploader_email text;
alter table public.documents add column if not exists status text not null default 'ready';
alter table public.documents add column if not exists error text;
alter table public.documents alter column status set default 'processing';
alter table public.documents drop constraint if exists documents_status_check;
alter table public.documents add constraint documents_status_check check (status in ('processing', 'ready', 'failed'));

-- visibility: 'company' -> 'workspace'
alter table public.documents drop constraint if exists documents_visibility_check;
alter table public.chunks    drop constraint if exists chunks_visibility_check;
update public.documents set visibility = 'workspace' where visibility = 'company';
update public.chunks    set visibility = 'workspace' where visibility = 'company';
alter table public.documents add constraint documents_visibility_check check (visibility in ('private', 'workspace'));
alter table public.chunks    add constraint chunks_visibility_check    check (visibility in ('private', 'workspace'));

alter table public.chunks add column if not exists workspace_id uuid;

-- backfill: one workspace per existing uploader
do $$
declare r record; ws uuid;
begin
  for r in
    select distinct d.owner_id, lower(u.email) as email
    from public.documents d left join auth.users u on u.id = d.owner_id
    where d.workspace_id is null
  loop
    insert into public.workspaces (name, created_by)
    values (coalesce(split_part(r.email, '@', 1), 'My') || '''s workspace', r.owner_id)
    returning id into ws;
    insert into public.workspace_members (workspace_id, user_id, email, role)
    values (ws, r.owner_id, coalesce(r.email, ''), 'owner');
    update public.documents set workspace_id = ws, uploader_email = r.email
    where owner_id = r.owner_id and workspace_id is null;
  end loop;
end $$;

update public.chunks c set workspace_id = d.workspace_id
from public.documents d where d.id = c.document_id and c.workspace_id is null;

alter table public.documents alter column workspace_id set not null;
alter table public.chunks    alter column workspace_id set not null;

drop index if exists public.documents_owner_idx;
drop index if exists public.chunks_owner_idx;
drop index if exists public.chunks_visibility_idx;
create index if not exists documents_workspace_idx on public.documents (workspace_id, created_at desc);
create index if not exists chunks_workspace_idx    on public.chunks (workspace_id);

create table if not exists public.conversations (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id      uuid not null,
  title        text not null default 'New chat',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists conversations_user_idx on public.conversations (workspace_id, user_id, updated_at desc);
create table if not exists public.messages (
  id              bigserial primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null,
  sources         jsonb not null default '[]'::jsonb,
  created_at      timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, id);

alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.conversations     enable row level security;
alter table public.messages          enable row level security;

commit;

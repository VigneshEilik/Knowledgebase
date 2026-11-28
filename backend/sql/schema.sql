-- Full schema for a FRESH Supabase project.
-- Run once: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- (Upgrading the earlier POC database? Run migrations/002_poc_to_saas.sql instead.)

create extension if not exists vector with schema extensions;

-- ---------- Tenancy ----------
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
  email        text not null,                 -- stored lower-case
  role         text not null check (role in ('admin', 'member')),
  invited_by   uuid not null,
  created_at   timestamptz not null default now(),
  unique (workspace_id, email)
);
create index if not exists workspace_invites_email_idx on public.workspace_invites (email);

-- ---------- Knowledge base ----------
create table if not exists public.documents (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  owner_id      uuid not null,                -- uploader
  uploader_email text,
  filename      text not null,
  file_type     text not null,
  visibility    text not null default 'private' check (visibility in ('private', 'workspace')),
  status        text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error         text,
  chunk_count   int  not null default 0,
  size_bytes    bigint not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists documents_workspace_idx on public.documents (workspace_id, created_at desc);

create table if not exists public.chunks (
  id           bigserial primary key,
  document_id  uuid not null references public.documents(id) on delete cascade,
  workspace_id uuid not null,
  owner_id     uuid not null,
  visibility   text not null check (visibility in ('private', 'workspace')),
  chunk_index  int  not null,
  content      text not null,
  metadata     jsonb not null default '{}'::jsonb,
  embedding    extensions.vector(384) not null,     -- must match EMBEDDING_DIM
  content_tsv  tsvector generated always as (to_tsvector('english', content)) stored
);
create index if not exists chunks_workspace_idx on public.chunks (workspace_id);
create index if not exists chunks_document_idx  on public.chunks (document_id);
create index if not exists chunks_tsv_idx       on public.chunks using gin (content_tsv);
create index if not exists chunks_embedding_idx on public.chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- ---------- Chat history ----------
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

-- ---------- LLM usage (tokens) ----------
create table if not exists public.usage_events (
  id               bigserial primary key,
  workspace_id     uuid references public.workspaces(id) on delete set null,
  user_id          uuid not null,
  conversation_id  uuid references public.conversations(id) on delete set null,
  kind             text not null check (kind in ('answer', 'rewrite')),
  model            text not null,
  input_tokens     int  not null default 0,
  output_tokens    int  not null default 0,
  reasoning_tokens int  not null default 0,   -- included in output_tokens
  created_at       timestamptz not null default now()
);
create index if not exists usage_events_workspace_idx on public.usage_events (workspace_id, created_at);
create index if not exists usage_events_user_idx      on public.usage_events (user_id, created_at);
create index if not exists usage_events_created_idx   on public.usage_events (created_at);

-- Lock every table for Supabase's public REST API: RLS on, no policies.
-- The backend connects with DATABASE_URL (postgres role, bypasses RLS) and enforces
-- workspace membership + document visibility in every query.
alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.documents         enable row level security;
alter table public.chunks            enable row level security;
alter table public.conversations     enable row level security;
alter table public.messages          enable row level security;
alter table public.usage_events      enable row level security;

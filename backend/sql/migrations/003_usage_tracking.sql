-- LLM token usage per request, for workspace and platform reporting.
-- workspace_id is kept nullable (ON DELETE SET NULL) so platform totals survive workspace deletion.
begin;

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

alter table public.usage_events enable row level security;

commit;

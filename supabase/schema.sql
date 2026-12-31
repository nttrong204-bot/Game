-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.rooms (
  code text primary key,
  version integer not null,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists rooms_updated_at on public.rooms (updated_at);

-- Phones never talk to the database. Only the website's server may.
alter table public.rooms enable row level security;
revoke all on public.rooms from anon, authenticated;
grant select, insert, update, delete on public.rooms to service_role;

-- Waqas Worker — Additive Supabase Migration & Row Level Security
-- Safe for your existing database: does NOT drop, rename, or alter existing table data.
-- Existing tables reused as-is:
--   - public.worker_tasks
--   - public.worker_earnings
--   - public.worker_assignments
--   - public.worker_submissions
--   - public.worker_profiles
-- Run this script once in your Supabase SQL Editor.

create extension if not exists pgcrypto;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. NEW: External worker automation accounts (vault/token references only — never plaintext passwords)
create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  username text not null check (char_length(trim(username)) > 0 and char_length(username) <= 120),
  platform text not null default 'instagram' check (platform in ('instagram', 'tiktok', 'youtube', 'x')),
  credential_ref text check (credential_ref is null or char_length(credential_ref) <= 255),
  status text not null default 'Active' check (status in ('Active', 'Pending', 'Failed', 'Disabled')),
  completed_tasks integer not null default 0 check (completed_tasks >= 0),
  total_earnings numeric(12, 4) not null default 0 check (total_earnings >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists workers_username_platform_uidx
  on public.workers (lower(username), platform);

create index if not exists workers_status_idx
  on public.workers (status);

drop trigger if exists workers_set_updated_at on public.workers;
create trigger workers_set_updated_at
  before update on public.workers
  for each row execute function public.set_updated_at();

-- 2. EXTEND EXISTING: Add optional automation tracking columns to public.worker_tasks
alter table public.worker_tasks
  add column if not exists assigned_worker_id uuid references public.workers(id) on delete set null,
  add column if not exists retry_count integer not null default 0 check (retry_count >= 0),
  add column if not exists last_error text;

create index if not exists worker_tasks_assigned_worker_idx
  on public.worker_tasks (assigned_worker_id);

-- Prevent duplicate external provider orders when provider_order_id is present
create unique index if not exists worker_tasks_provider_order_uidx
  on public.worker_tasks (provider, provider_order_id)
  where provider_order_id is not null;

-- 3. NEW: Automation & task audit logs
create table if not exists public.task_logs (
  id uuid primary key default gen_random_uuid(),
  level text not null default 'info' check (level in ('info', 'success', 'warn', 'error')),
  source text not null check (char_length(trim(source)) > 0 and char_length(source) <= 64),
  message text not null check (char_length(trim(message)) > 0),
  worker_id uuid references public.workers(id) on delete set null,
  task_id uuid references public.worker_tasks(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists task_logs_created_at_idx
  on public.task_logs (created_at desc);

create index if not exists task_logs_level_idx
  on public.task_logs (level);

-- 4. NEW: Singleton automation settings
create table if not exists public.automation_settings (
  id integer primary key default 1 check (id = 1),
  auto_fetch_enabled boolean not null default false,
  max_retries integer not null default 3 check (max_retries >= 0 and max_retries <= 20),
  poll_interval_seconds integer not null default 60 check (poll_interval_seconds >= 15 and poll_interval_seconds <= 3600),
  last_sync_at timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists automation_settings_set_updated_at on public.automation_settings;
create trigger automation_settings_set_updated_at
  before update on public.automation_settings
  for each row execute function public.set_updated_at();

insert into public.automation_settings (id, auto_fetch_enabled, max_retries, poll_interval_seconds)
values (1, false, 3, 60)
on conflict (id) do nothing;

-- ============================================================================
-- Row Level Security (RLS) on NEW tables only.
-- Existing table grants/policies are intentionally left untouched so no
-- existing application behavior is broken.
-- ============================================================================

alter table public.workers enable row level security;
alter table public.task_logs enable row level security;
alter table public.automation_settings enable row level security;

revoke all on table public.workers from anon, authenticated;
revoke all on table public.task_logs from anon, authenticated;
revoke all on table public.automation_settings from anon, authenticated;

grant select, insert, update, delete on table public.workers to service_role;
grant select, insert, update, delete on table public.task_logs to service_role;
grant select, insert, update, delete on table public.automation_settings to service_role;

drop policy if exists workers_service_role_all on public.workers;
create policy workers_service_role_all on public.workers
  for all to service_role using (true) with check (true);

drop policy if exists task_logs_service_role_all on public.task_logs;
create policy task_logs_service_role_all on public.task_logs
  for all to service_role using (true) with check (true);

drop policy if exists automation_settings_service_role_all on public.automation_settings;
create policy automation_settings_service_role_all on public.automation_settings
  for all to service_role using (true) with check (true);

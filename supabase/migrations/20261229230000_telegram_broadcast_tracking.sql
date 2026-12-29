create table if not exists public.telegram_broadcast_runs (
  id uuid primary key default gen_random_uuid(),
  broadcast_key text not null unique,
  title text not null,
  started_by_telegram_id bigint not null,
  status text not null default 'running' check (status in ('running','completed','completed_with_errors')),
  total_recipients integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.telegram_broadcast_deliveries (
  broadcast_id uuid not null references public.telegram_broadcast_runs(id) on delete cascade,
  telegram_id bigint not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  error_code text,
  sent_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (broadcast_id, telegram_id)
);

alter table public.telegram_broadcast_runs enable row level security;
alter table public.telegram_broadcast_deliveries enable row level security;
revoke all on public.telegram_broadcast_runs from anon, authenticated;
revoke all on public.telegram_broadcast_deliveries from anon, authenticated;
grant all on public.telegram_broadcast_runs to service_role;
grant all on public.telegram_broadcast_deliveries to service_role;

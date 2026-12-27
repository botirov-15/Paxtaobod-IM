create table if not exists public.admin_sessions (
  id uuid primary key,
  user_id uuid not null references public.app_users(id) on delete cascade,
  refresh_token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists admin_sessions_user_active_idx
  on public.admin_sessions (user_id, expires_at)
  where revoked_at is null;

alter table public.admin_sessions enable row level security;

revoke all on table public.admin_sessions from anon, authenticated;
grant all on table public.admin_sessions to service_role;

comment on table public.admin_sessions is
  'Server-managed rotating refresh sessions for super and helper administrators. Client access is denied; backend service role manages rows.';

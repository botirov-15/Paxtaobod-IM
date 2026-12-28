alter table public.app_users
  add column if not exists auth_revoked_before timestamptz;

comment on column public.app_users.auth_revoked_before is
  'Telegram initData auth_date values at or before this timestamp are rejected for student sessions.';

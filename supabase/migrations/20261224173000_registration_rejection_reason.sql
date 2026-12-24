alter table public.app_users
  add column if not exists registration_rejection_reason text;

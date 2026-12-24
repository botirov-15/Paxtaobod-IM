create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.app_users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon, authenticated;
grant all on public.platform_settings to service_role;
insert into public.platform_settings(key,value) values
  ('registration_enabled','true'::jsonb),
  ('zakovat_enabled','true'::jsonb),
  ('news_default_visibility_delay_hours','48'::jsonb)
on conflict(key) do nothing;
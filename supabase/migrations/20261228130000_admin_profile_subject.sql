alter table public.admin_accounts
  add column if not exists subject text not null default '';

comment on column public.admin_accounts.subject is
  'Administrator teaches or is responsible for this subject; editable only by the account owner through the admin profile endpoint.';

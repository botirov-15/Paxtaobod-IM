-- Student registration follows the 4-step Stitch flow and requires admin approval.
begin;

alter table public.app_users
  drop constraint if exists app_users_registration_status_check;

alter table public.app_users
  add constraint app_users_registration_status_check
  check (registration_status = any (array[
    'telegram_seen'::text,
    'registration_pending'::text,
    'registration_rejected'::text,
    'profile_completed'::text,
    'restricted'::text,
    'blocked'::text
  ]));

create index if not exists app_users_registration_status_created_at_idx
  on public.app_users (registration_status, created_at desc);

commit;

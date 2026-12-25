-- Track Telegram bot users independently from Mini App registration.
create table if not exists public.telegram_bot_activity (
  telegram_id bigint primary key,
  first_name text,
  last_name text,
  username text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_update_type text not null default 'message'
    check (last_update_type in ('message','callback_query','mini_app'))
);

create index if not exists telegram_bot_activity_last_seen_idx
  on public.telegram_bot_activity(last_seen_at desc);

alter table public.telegram_bot_activity enable row level security;
revoke all on table public.telegram_bot_activity from anon, authenticated;
grant all on table public.telegram_bot_activity to service_role;

insert into public.telegram_bot_activity(
  telegram_id, first_name, last_name, username, first_seen_at, last_seen_at, last_update_type
)
select
  telegram_id, first_name, last_name, telegram_username,
  coalesce(created_at, now()), coalesce(last_seen_at, created_at, now()), 'mini_app'
from public.app_users
where telegram_id is not null
on conflict (telegram_id) do nothing;
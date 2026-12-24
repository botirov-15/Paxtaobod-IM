-- A student may have only one active session per game at a time.
create unique index if not exists game_sessions_one_active_per_player
on public.game_sessions(game_id,created_by)
where status='active' and created_by is not null;

-- A student may have only one active session per game at a time.
update public.game_sessions set status='cancelled',finished_at=now()
where status='active' and created_by is not null;
create unique index if not exists game_sessions_one_active_per_player
on public.game_sessions(game_id,created_by)
where status='active' and created_by is not null;

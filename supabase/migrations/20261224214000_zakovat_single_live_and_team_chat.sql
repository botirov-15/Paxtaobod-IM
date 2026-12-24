create unique index if not exists zakovat_single_live_competition_idx
  on public.zakovat_competitions(status) where status='live';
create unique index if not exists zakovat_single_team_chat_idx
  on public.chat_rooms(team_id) where room_type='team' and team_id is not null;

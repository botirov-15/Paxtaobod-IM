alter table public.zakovat_team_invitations
  drop constraint if exists zakovat_team_invitations_team_id_invited_user_id_key;
create unique index if not exists zakovat_team_invitations_pending_unique
  on public.zakovat_team_invitations(team_id,invited_user_id) where status='pending';

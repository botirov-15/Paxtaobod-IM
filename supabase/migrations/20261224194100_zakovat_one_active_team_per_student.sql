-- Enforce the one-active-team-per-student rule at database level.
-- Application checks alone are not sufficient when two invitations are accepted concurrently.
create unique index if not exists zakovat_one_active_team_per_student
  on public.zakovat_team_members(user_id)
  where status = 'active';

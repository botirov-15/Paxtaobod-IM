create index if not exists idx_student_post_likes_user_id
  on public.student_post_likes (user_id);
create index if not exists idx_user_blocks_blocked_id
  on public.user_blocks (blocked_id);
create index if not exists idx_zakovat_answers_team_id
  on public.zakovat_answers (team_id);
create index if not exists idx_zakovat_results_team_id
  on public.zakovat_results (team_id);

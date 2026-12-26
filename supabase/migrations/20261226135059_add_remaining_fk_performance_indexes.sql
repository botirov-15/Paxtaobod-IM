create index if not exists idx_chat_messages_forwarded_from_id
  on public.chat_messages (forwarded_from_id);
create index if not exists idx_platform_settings_updated_by
  on public.platform_settings (updated_by);
create index if not exists idx_student_post_comments_user_id
  on public.student_post_comments (user_id);
create index if not exists idx_zakovat_answers_captain_user_id
  on public.zakovat_answers (captain_user_id);
create index if not exists idx_zakovat_answers_reviewed_by
  on public.zakovat_answers (reviewed_by);
create index if not exists idx_zakovat_question_rounds_competition_id
  on public.zakovat_question_rounds (competition_id);
create index if not exists idx_zakovat_team_invitations_invited_by
  on public.zakovat_team_invitations (invited_by);

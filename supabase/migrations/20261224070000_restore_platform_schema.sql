-- Exact schema export from paxtaobod-school; only approved reference seeds are included.

begin;

create sequence if not exists public.admin_audit_logs_id_seq;

create table public.achievements (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text,
  icon_path text,
  criteria jsonb default '{}'::jsonb not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id)
);

create table public.admin_access_requests (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  message text,
  status text default 'pending'::text not null,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))
);

create table public.admin_accounts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  role_id uuid not null,
  status text default 'pending'::text not null,
  approved_by uuid,
  approved_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'active'::text, 'rejected'::text, 'revoked'::text])),
  UNIQUE (user_id, role_id)
);

create table public.admin_audit_logs (
  id bigint default nextval('admin_audit_logs_id_seq'::regclass) not null,
  admin_user_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  old_values jsonb,
  new_values jsonb,
  reason text,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id)
);

create table public.admin_roles (
  id uuid default gen_random_uuid() not null,
  code text not null,
  title text not null,
  description text,
  permissions jsonb default '{}'::jsonb not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  CHECK (code = ANY (ARRAY['super_admin'::text, 'student_manager'::text, 'content_manager'::text, 'test_manager'::text, 'game_manager'::text, 'moderator'::text])),
  UNIQUE (code),
  PRIMARY KEY (id)
);

create table public.app_users (
  id uuid default gen_random_uuid() not null,
  telegram_id bigint not null,
  telegram_username text,
  first_name text,
  last_name text,
  nickname text,
  class_id uuid,
  avatar_path text,
  registration_status text default 'telegram_seen'::text not null,
  profile_completed_at timestamp with time zone,
  last_seen_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  UNIQUE (nickname),
  PRIMARY KEY (id),
  CHECK (registration_status = ANY (ARRAY['telegram_seen'::text, 'profile_completed'::text, 'restricted'::text, 'blocked'::text])),
  UNIQUE (telegram_id)
);

create table public.assignment_submissions (
  id uuid default gen_random_uuid() not null,
  assignment_id uuid not null,
  user_id uuid not null,
  submission_path text,
  status text default 'not_started'::text not null,
  submitted_at timestamp with time zone,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  feedback text,
  UNIQUE (assignment_id, user_id),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['not_started'::text, 'in_progress'::text, 'submitted'::text, 'reviewed'::text]))
);

create table public.assignments (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text,
  pdf_path text not null,
  subject_id uuid,
  class_id uuid,
  published_at timestamp with time zone,
  due_at timestamp with time zone,
  status text default 'draft'::text not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text]))
);

create table public.book_progress (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  book_id uuid not null,
  current_page integer default 1 not null,
  total_pages integer,
  status text default 'reading'::text not null,
  started_at timestamp with time zone default now() not null,
  completed_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null,
  CHECK (current_page > 0),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['reading'::text, 'completed'::text])),
  CHECK (total_pages IS NULL OR total_pages > 0),
  UNIQUE (user_id, book_id)
);

create table public.book_quiz_questions (
  id uuid default gen_random_uuid() not null,
  quiz_id uuid not null,
  question_text text not null,
  options jsonb not null,
  correct_option_index smallint not null,
  explanation text,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  CHECK (correct_option_index >= 0),
  PRIMARY KEY (id)
);

create table public.book_quizzes (
  id uuid default gen_random_uuid() not null,
  book_id uuid not null,
  title text not null,
  question_count integer default 5 not null,
  reward_stars integer default 0 not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (question_count > 0),
  CHECK (reward_stars >= 0)
);

create table public.books (
  id uuid default gen_random_uuid() not null,
  title text not null,
  author text,
  description text,
  cover_path text,
  pdf_path text not null,
  subject_id uuid,
  min_class_id uuid,
  max_class_id uuid,
  status text default 'draft'::text not null,
  published_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text]))
);

create table public.certificates (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  title text not null,
  description text,
  pdf_path text,
  issued_by uuid,
  issued_at timestamp with time zone default now() not null,
  revoked_at timestamp with time zone,
  revoke_reason text,
  PRIMARY KEY (id)
);

create table public.chat_members (
  room_id uuid not null,
  user_id uuid not null,
  joined_at timestamp with time zone default now() not null,
  last_read_at timestamp with time zone,
  is_muted boolean default false not null,
  PRIMARY KEY (room_id, user_id)
);

create table public.chat_messages (
  id uuid default gen_random_uuid() not null,
  room_id uuid not null,
  sender_id uuid not null,
  message_type text default 'text'::text not null,
  body text,
  file_path text,
  reply_to_id uuid,
  edited_at timestamp with time zone,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  CHECK (message_type = ANY (ARRAY['text'::text, 'image'::text, 'file'::text, 'voice'::text, 'sticker'::text, 'system'::text])),
  PRIMARY KEY (id)
);

create table public.chat_rooms (
  id uuid default gen_random_uuid() not null,
  room_type text not null,
  team_id uuid,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (room_type = ANY (ARRAY['direct'::text, 'team'::text, 'admin_support'::text]))
);

create table public.class_subjects (
  class_id uuid not null,
  subject_id uuid not null,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (class_id, subject_id)
);

create table public.classes (
  id uuid default gen_random_uuid() not null,
  name text not null,
  grade smallint not null,
  section text not null,
  is_active boolean default true not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  CHECK (grade >= 1 AND grade <= 12),
  CHECK (name ~ '^[0-9]{1,2}-[A-ZА-Я]$'::text),
  UNIQUE (name),
  PRIMARY KEY (id)
);

create table public.friend_requests (
  id uuid default gen_random_uuid() not null,
  sender_id uuid not null,
  receiver_id uuid not null,
  status text default 'pending'::text not null,
  responded_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  CHECK (sender_id <> receiver_id),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text]))
);

create table public.game_session_players (
  session_id uuid not null,
  user_id uuid not null,
  player_role text,
  score integer default 0 not null,
  outcome text,
  joined_at timestamp with time zone default now() not null,
  CHECK (outcome = ANY (ARRAY['win'::text, 'loss'::text, 'draw'::text, 'unknown'::text])),
  PRIMARY KEY (session_id, user_id)
);

create table public.game_sessions (
  id uuid default gen_random_uuid() not null,
  game_id uuid not null,
  created_by uuid,
  mode text not null,
  status text default 'waiting'::text not null,
  result jsonb default '{}'::jsonb not null,
  score integer default 0 not null,
  reward_granted boolean default false not null,
  started_at timestamp with time zone,
  finished_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  CHECK (mode = ANY (ARRAY['solo'::text, 'bot'::text, 'friend'::text, 'team'::text])),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['waiting'::text, 'active'::text, 'completed'::text, 'cancelled'::text]))
);

create table public.games (
  id uuid default gen_random_uuid() not null,
  code text not null,
  title text not null,
  description text,
  icon_path text,
  config jsonb default '{}'::jsonb not null,
  reward_config jsonb default '{}'::jsonb not null,
  is_enabled boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  UNIQUE (code),
  PRIMARY KEY (id)
);

create table public.levels (
  id uuid default gen_random_uuid() not null,
  name text not null,
  required_stars integer not null,
  badge_path text,
  sort_order smallint not null,
  is_active boolean default true not null,
  CHECK (name = ANY (ARRAY['Boshlovchi'::text, 'Izlanuvchi'::text, 'Bilimdon'::text, 'Lider'::text, 'Akademik'::text])),
  UNIQUE (name),
  PRIMARY KEY (id),
  CHECK (required_stars >= 0),
  UNIQUE (required_stars),
  UNIQUE (sort_order)
);

create table public.news_likes (
  post_id uuid not null,
  user_id uuid not null,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (post_id, user_id)
);

create table public.news_posts (
  id uuid default gen_random_uuid() not null,
  title text not null,
  body text not null,
  image_paths jsonb default '[]'::jsonb not null,
  status text default 'draft'::text not null,
  published_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'scheduled'::text, 'archived'::text]))
);

create table public.notifications (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  type text not null,
  title text not null,
  body text,
  payload jsonb default '{}'::jsonb not null,
  read_at timestamp with time zone,
  telegram_delivery_status text default 'pending'::text not null,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (telegram_delivery_status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text, 'not_required'::text]))
);

create table public.profile_change_permissions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  granted_by uuid not null,
  allowed_fields text[] not null,
  expires_at timestamp with time zone default (now() + '24:00:00'::interval) not null,
  used_at timestamp with time zone,
  revoked_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id)
);

create table public.profile_change_requests (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  requested_fields jsonb not null,
  reason text,
  status text default 'pending'::text not null,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text]))
);

create table public.reports (
  id uuid default gen_random_uuid() not null,
  reporter_id uuid not null,
  reported_user_id uuid,
  message_id uuid,
  reason text not null,
  details text,
  status text default 'pending'::text not null,
  reviewed_by uuid,
  resolution text,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'reviewing'::text, 'resolved'::text, 'rejected'::text]))
);

create table public.star_transactions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  amount integer not null,
  activity_type text not null,
  activity_id uuid,
  reason text,
  idempotency_key text,
  awarded_by uuid,
  created_at timestamp with time zone default now() not null,
  CHECK (amount <> 0),
  UNIQUE (idempotency_key),
  PRIMARY KEY (id)
);

create table public.subjects (
  id uuid default gen_random_uuid() not null,
  name text not null,
  description text,
  icon_path text,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  UNIQUE (name),
  PRIMARY KEY (id)
);

create table public.test_answers (
  id uuid default gen_random_uuid() not null,
  attempt_id uuid not null,
  question_id uuid not null,
  selected_option_index smallint,
  is_correct boolean,
  answered_at timestamp with time zone default now() not null,
  UNIQUE (attempt_id, question_id),
  PRIMARY KEY (id)
);

create table public.test_attempts (
  id uuid default gen_random_uuid() not null,
  test_id uuid not null,
  user_id uuid not null,
  attempt_number integer default 1 not null,
  score numeric(6,2) default 0 not null,
  correct_count integer default 0 not null,
  total_questions integer default 0 not null,
  started_at timestamp with time zone default now() not null,
  finished_at timestamp with time zone,
  reward_granted boolean default false not null,
  status text default 'in_progress'::text not null,
  CHECK (attempt_number > 0),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['in_progress'::text, 'completed'::text, 'abandoned'::text])),
  UNIQUE (test_id, user_id, attempt_number)
);

create table public.test_questions (
  id uuid default gen_random_uuid() not null,
  test_id uuid not null,
  question_text text not null,
  image_path text,
  options jsonb not null,
  correct_option_index smallint not null,
  explanation text,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  CHECK (correct_option_index >= 0),
  PRIMARY KEY (id)
);

create table public.tests (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text,
  subject_id uuid,
  class_id uuid,
  difficulty text,
  duration_seconds integer,
  reward_stars integer default 0 not null,
  status text default 'draft'::text not null,
  available_from timestamp with time zone,
  available_until timestamp with time zone,
  allow_retry boolean default false not null,
  show_answers_after_finish boolean default true not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  CHECK (difficulty = ANY (ARRAY['easy'::text, 'medium'::text, 'hard'::text])),
  CHECK (duration_seconds IS NULL OR duration_seconds > 0),
  PRIMARY KEY (id),
  CHECK (reward_stars >= 0),
  CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'scheduled'::text, 'expired'::text, 'archived'::text]))
);

create table public.user_achievements (
  user_id uuid not null,
  achievement_id uuid not null,
  awarded_by uuid,
  awarded_at timestamp with time zone default now() not null,
  PRIMARY KEY (user_id, achievement_id)
);

create table public.user_follows (
  follower_id uuid not null,
  followed_id uuid not null,
  created_at timestamp with time zone default now() not null,
  CHECK (follower_id <> followed_id),
  PRIMARY KEY (follower_id, followed_id)
);

create table public.zakovat_competition_teams (
  competition_id uuid not null,
  team_id uuid not null,
  score numeric(8,2) default 0 not null,
  rank integer,
  status text default 'registered'::text not null,
  PRIMARY KEY (competition_id, team_id),
  CHECK (status = ANY (ARRAY['registered'::text, 'disqualified'::text, 'completed'::text]))
);

create table public.zakovat_competitions (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text,
  starts_at timestamp with time zone,
  duration_seconds integer,
  status text default 'draft'::text not null,
  rules jsonb default '{}'::jsonb not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  CHECK (duration_seconds IS NULL OR duration_seconds > 0),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['draft'::text, 'scheduled'::text, 'live'::text, 'paused'::text, 'completed'::text, 'cancelled'::text]))
);

create table public.zakovat_leadership_history (
  id uuid default gen_random_uuid() not null,
  team_id uuid not null,
  previous_captain_id uuid,
  new_captain_id uuid not null,
  changed_by uuid not null,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id)
);

create table public.zakovat_leave_requests (
  id uuid default gen_random_uuid() not null,
  team_id uuid not null,
  user_id uuid not null,
  status text default 'pending'::text not null,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text]))
);

create table public.zakovat_questions (
  id uuid default gen_random_uuid() not null,
  competition_id uuid not null,
  question_text text not null,
  image_path text,
  answer_text text not null,
  explanation text,
  time_limit_seconds integer,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (time_limit_seconds IS NULL OR time_limit_seconds > 0)
);

create table public.zakovat_team_invites (
  id uuid default gen_random_uuid() not null,
  team_id uuid not null,
  invited_user_id uuid not null,
  invited_by uuid not null,
  status text default 'pending'::text not null,
  responded_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text, 'expired'::text]))
);

create table public.zakovat_team_members (
  id uuid default gen_random_uuid() not null,
  team_id uuid not null,
  user_id uuid not null,
  member_role text default 'member'::text not null,
  status text default 'active'::text not null,
  joined_at timestamp with time zone default now() not null,
  left_at timestamp with time zone,
  CHECK (member_role = ANY (ARRAY['captain'::text, 'member'::text])),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['active'::text, 'left'::text, 'removed'::text])),
  UNIQUE (team_id, user_id)
);

create table public.zakovat_teams (
  id uuid default gen_random_uuid() not null,
  name text not null,
  description text,
  logo_path text,
  captain_user_id uuid not null,
  status text default 'pending'::text not null,
  admin_note text,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  UNIQUE (name),
  PRIMARY KEY (id),
  CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'suspended'::text]))
);

alter table public.admin_access_requests add constraint admin_access_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.admin_access_requests add constraint admin_access_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.admin_accounts add constraint admin_accounts_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.admin_accounts add constraint admin_accounts_role_id_fkey FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE RESTRICT;

alter table public.admin_accounts add constraint admin_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.admin_audit_logs add constraint admin_audit_logs_admin_user_id_fkey FOREIGN KEY (admin_user_id) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.app_users add constraint app_users_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE RESTRICT;

alter table public.assignment_submissions add constraint assignment_submissions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE;

alter table public.assignment_submissions add constraint assignment_submissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.assignment_submissions add constraint assignment_submissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.assignments add constraint assignments_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL;

alter table public.assignments add constraint assignments_created_by_fkey FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.assignments add constraint assignments_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL;

alter table public.book_progress add constraint book_progress_book_id_fkey FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE;

alter table public.book_progress add constraint book_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.book_quiz_questions add constraint book_quiz_questions_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES book_quizzes(id) ON DELETE CASCADE;

alter table public.book_quizzes add constraint book_quizzes_book_id_fkey FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE;

alter table public.books add constraint books_created_by_fkey FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.books add constraint books_max_class_id_fkey FOREIGN KEY (max_class_id) REFERENCES classes(id) ON DELETE SET NULL;

alter table public.books add constraint books_min_class_id_fkey FOREIGN KEY (min_class_id) REFERENCES classes(id) ON DELETE SET NULL;

alter table public.books add constraint books_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL;

alter table public.certificates add constraint certificates_issued_by_fkey FOREIGN KEY (issued_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.certificates add constraint certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.chat_members add constraint chat_members_room_id_fkey FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE;

alter table public.chat_members add constraint chat_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.chat_messages add constraint chat_messages_reply_to_id_fkey FOREIGN KEY (reply_to_id) REFERENCES chat_messages(id) ON DELETE SET NULL;

alter table public.chat_messages add constraint chat_messages_room_id_fkey FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE;

alter table public.chat_messages add constraint chat_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES app_users(id) ON DELETE RESTRICT;

alter table public.chat_rooms add constraint chat_rooms_team_id_fkey FOREIGN KEY (team_id) REFERENCES zakovat_teams(id) ON DELETE CASCADE;

alter table public.class_subjects add constraint class_subjects_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE;

alter table public.class_subjects add constraint class_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE;

alter table public.friend_requests add constraint friend_requests_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.friend_requests add constraint friend_requests_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.game_session_players add constraint game_session_players_session_id_fkey FOREIGN KEY (session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;

alter table public.game_session_players add constraint game_session_players_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.game_sessions add constraint game_sessions_created_by_fkey FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.game_sessions add constraint game_sessions_game_id_fkey FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE RESTRICT;

alter table public.news_likes add constraint news_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES news_posts(id) ON DELETE CASCADE;

alter table public.news_likes add constraint news_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.news_posts add constraint news_posts_created_by_fkey FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.profile_change_permissions add constraint profile_change_permissions_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES app_users(id) ON DELETE RESTRICT;

alter table public.profile_change_permissions add constraint profile_change_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.profile_change_requests add constraint profile_change_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.profile_change_requests add constraint profile_change_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.reports add constraint reports_message_id_fkey FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE SET NULL;

alter table public.reports add constraint reports_reported_user_id_fkey FOREIGN KEY (reported_user_id) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.reports add constraint reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.reports add constraint reports_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.star_transactions add constraint star_transactions_awarded_by_fkey FOREIGN KEY (awarded_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.star_transactions add constraint star_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.test_answers add constraint test_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES test_attempts(id) ON DELETE CASCADE;

alter table public.test_answers add constraint test_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES test_questions(id) ON DELETE RESTRICT;

alter table public.test_attempts add constraint test_attempts_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE RESTRICT;

alter table public.test_attempts add constraint test_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.test_questions add constraint test_questions_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE;

alter table public.tests add constraint tests_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL;

alter table public.tests add constraint tests_created_by_fkey FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.tests add constraint tests_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL;

alter table public.user_achievements add constraint user_achievements_achievement_id_fkey FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE;

alter table public.user_achievements add constraint user_achievements_awarded_by_fkey FOREIGN KEY (awarded_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.user_achievements add constraint user_achievements_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.user_follows add constraint user_follows_followed_id_fkey FOREIGN KEY (followed_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.user_follows add constraint user_follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.zakovat_competition_teams add constraint zakovat_competition_teams_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES zakovat_competitions(id) ON DELETE CASCADE;

alter table public.zakovat_competition_teams add constraint zakovat_competition_teams_team_id_fkey FOREIGN KEY (team_id) REFERENCES zakovat_teams(id) ON DELETE RESTRICT;

alter table public.zakovat_competitions add constraint zakovat_competitions_created_by_fkey FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.zakovat_leadership_history add constraint zakovat_leadership_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES app_users(id) ON DELETE RESTRICT;

alter table public.zakovat_leadership_history add constraint zakovat_leadership_history_new_captain_id_fkey FOREIGN KEY (new_captain_id) REFERENCES app_users(id) ON DELETE RESTRICT;

alter table public.zakovat_leadership_history add constraint zakovat_leadership_history_previous_captain_id_fkey FOREIGN KEY (previous_captain_id) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.zakovat_leadership_history add constraint zakovat_leadership_history_team_id_fkey FOREIGN KEY (team_id) REFERENCES zakovat_teams(id) ON DELETE CASCADE;

alter table public.zakovat_leave_requests add constraint zakovat_leave_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES app_users(id) ON DELETE SET NULL;

alter table public.zakovat_leave_requests add constraint zakovat_leave_requests_team_id_fkey FOREIGN KEY (team_id) REFERENCES zakovat_teams(id) ON DELETE CASCADE;

alter table public.zakovat_leave_requests add constraint zakovat_leave_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.zakovat_questions add constraint zakovat_questions_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES zakovat_competitions(id) ON DELETE CASCADE;

alter table public.zakovat_team_invites add constraint zakovat_team_invites_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES app_users(id) ON DELETE RESTRICT;

alter table public.zakovat_team_invites add constraint zakovat_team_invites_invited_user_id_fkey FOREIGN KEY (invited_user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.zakovat_team_invites add constraint zakovat_team_invites_team_id_fkey FOREIGN KEY (team_id) REFERENCES zakovat_teams(id) ON DELETE CASCADE;

alter table public.zakovat_team_members add constraint zakovat_team_members_team_id_fkey FOREIGN KEY (team_id) REFERENCES zakovat_teams(id) ON DELETE CASCADE;

alter table public.zakovat_team_members add constraint zakovat_team_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

alter table public.zakovat_teams add constraint zakovat_teams_captain_user_id_fkey FOREIGN KEY (captain_user_id) REFERENCES app_users(id) ON DELETE RESTRICT;

alter table public.zakovat_teams add constraint zakovat_teams_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES app_users(id) ON DELETE SET NULL;

CREATE INDEX admin_audit_logs_created_at_idx ON public.admin_audit_logs USING btree (created_at DESC);

CREATE INDEX app_users_class_id_idx ON public.app_users USING btree (class_id);

CREATE INDEX app_users_registration_status_idx ON public.app_users USING btree (registration_status);

CREATE INDEX books_status_idx ON public.books USING btree (status);

CREATE INDEX chat_messages_room_created_idx ON public.chat_messages USING btree (room_id, created_at DESC);

CREATE INDEX notifications_user_created_idx ON public.notifications USING btree (user_id, created_at DESC);

CREATE INDEX star_transactions_user_created_idx ON public.star_transactions USING btree (user_id, created_at DESC);

CREATE INDEX test_attempts_user_test_idx ON public.test_attempts USING btree (user_id, test_id);

CREATE INDEX tests_status_idx ON public.tests USING btree (status);

CREATE INDEX zakovat_teams_status_idx ON public.zakovat_teams USING btree (status);

create or replace function public.set_updated_at()
returns trigger language plpgsql
set search_path to 'pg_catalog', 'public'
as $function$
begin new.updated_at = now(); return new; end;
$function$;

create trigger set_updated_at before update on public.admin_accounts for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.app_users for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.assignments for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.book_progress for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.book_quizzes for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.books for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.classes for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.games for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.news_posts for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.subjects for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.tests for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.zakovat_competitions for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.zakovat_teams for each row execute function public.set_updated_at();

alter table public.achievements enable row level security;

alter table public.admin_access_requests enable row level security;

alter table public.admin_accounts enable row level security;

alter table public.admin_audit_logs enable row level security;

alter table public.admin_roles enable row level security;

alter table public.app_users enable row level security;

alter table public.assignment_submissions enable row level security;

alter table public.assignments enable row level security;

alter table public.book_progress enable row level security;

alter table public.book_quiz_questions enable row level security;

alter table public.book_quizzes enable row level security;

alter table public.books enable row level security;

alter table public.certificates enable row level security;

alter table public.chat_members enable row level security;

alter table public.chat_messages enable row level security;

alter table public.chat_rooms enable row level security;

alter table public.class_subjects enable row level security;

alter table public.classes enable row level security;

alter table public.friend_requests enable row level security;

alter table public.game_session_players enable row level security;

alter table public.game_sessions enable row level security;

alter table public.games enable row level security;

alter table public.levels enable row level security;

alter table public.news_likes enable row level security;

alter table public.news_posts enable row level security;

alter table public.notifications enable row level security;

alter table public.profile_change_permissions enable row level security;

alter table public.profile_change_requests enable row level security;

alter table public.reports enable row level security;

alter table public.star_transactions enable row level security;

alter table public.subjects enable row level security;

alter table public.test_answers enable row level security;

alter table public.test_attempts enable row level security;

alter table public.test_questions enable row level security;

alter table public.tests enable row level security;

alter table public.user_achievements enable row level security;

alter table public.user_follows enable row level security;

alter table public.zakovat_competition_teams enable row level security;

alter table public.zakovat_competitions enable row level security;

alter table public.zakovat_leadership_history enable row level security;

alter table public.zakovat_leave_requests enable row level security;

alter table public.zakovat_questions enable row level security;

alter table public.zakovat_team_invites enable row level security;

alter table public.zakovat_team_members enable row level security;

alter table public.zakovat_teams enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant all on all tables in schema public to service_role;

revoke all on all sequences in schema public from anon, authenticated;

grant all on all sequences in schema public to service_role;

grant usage on schema public to anon, authenticated, service_role;

alter default privileges in schema public revoke all on tables from anon, authenticated;

alter default privileges in schema public grant all on tables to service_role;

alter default privileges in schema public revoke all on sequences from anon, authenticated;

alter default privileges in schema public grant all on sequences to service_role;

alter sequence public.admin_audit_logs_id_seq owned by public.admin_audit_logs.id;

select setval('public.admin_audit_logs_id_seq', coalesce((select max(id) from public.admin_audit_logs),1), exists(select 1 from public.admin_audit_logs));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('assignment-pdfs','assignment-pdfs',false,26214400,ARRAY['application/pdf']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('book-covers','book-covers',true,5242880,ARRAY['image/jpeg','image/png','image/webp']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('book-pdfs','book-pdfs',false,52428800,ARRAY['application/pdf']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('certificates','certificates',false,10485760,ARRAY['application/pdf']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('news-images','news-images',true,8388608,ARRAY['image/jpeg','image/png','image/webp']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('question-images','question-images',false,5242880,ARRAY['image/jpeg','image/png','image/webp']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('student-avatars','student-avatars',false,2097152,ARRAY['image/jpeg','image/png','image/webp']::text[]) on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

insert into public.classes select * from jsonb_populate_recordset(null::public.classes, '[{"id":"41cb63bb-8f67-4ee9-8a95-f19463c3cb9a","name":"5-A","grade":5,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":5,"updated_at":"2026-12-23T10:11:38.622917+00:00"},{"id":"57f0d6b4-c3c4-4230-be4b-c6f8249c8ce2","name":"6-A","grade":6,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":6,"updated_at":"2026-12-23T10:11:38.622917+00:00"},{"id":"061ea63a-8e1d-4b93-8339-b9c35d6b67ee","name":"7-A","grade":7,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":7,"updated_at":"2026-12-23T10:11:38.622917+00:00"},{"id":"d03c3635-c10f-4ef0-b3f9-8a6598c86526","name":"8-A","grade":8,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":8,"updated_at":"2026-12-23T10:11:38.622917+00:00"},{"id":"8bcfe714-7812-473b-a8b6-421d4c3052b6","name":"9-A","grade":9,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":9,"updated_at":"2026-12-23T10:11:38.622917+00:00"},{"id":"679d5454-11f8-45b6-906c-b043027b64f7","name":"10-A","grade":10,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":10,"updated_at":"2026-12-23T10:11:38.622917+00:00"},{"id":"944cddcf-727d-4294-8980-bb3b335c3300","name":"11-A","grade":11,"section":"A","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","sort_order":11,"updated_at":"2026-12-23T10:11:38.622917+00:00"}]'::jsonb);

insert into public.admin_roles select * from jsonb_populate_recordset(null::public.admin_roles, '[{"id":"0516db03-d720-409f-ace1-867619d8ac5d","code":"content_manager","title":"Content Manager","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","description":"Kitoblar, yangiliklar va materiallar","permissions":{"news":true,"books":true,"assignments":true}},{"id":"94f9e3b0-f209-4c37-9eb8-abc2fadd8792","code":"game_manager","title":"Game Manager","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","description":"O‘yinlar va Zakovat musobaqalari","permissions":{"games":true,"zakovat":true}},{"id":"2ec34c7d-4466-4b39-84c1-798a2daaaa47","code":"moderator","title":"Moderator","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","description":"Shikoyatlar va xavfsizlik moderatsiyasi","permissions":{"reports":true,"moderation":true}},{"id":"8e9b353d-a99a-4d74-a503-95ea535a52bc","code":"student_manager","title":"Student Manager","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","description":"O‘quvchilar va sinflarni boshqarish","permissions":{"classes":true,"students":true}},{"id":"8688d6a8-3f44-4237-82cc-fdcc71446169","code":"super_admin","title":"Super Admin","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","description":"Barcha modullarni boshqarish","permissions":{"all":true}},{"id":"f371929f-af94-4fda-9ede-c638470e71f3","code":"test_manager","title":"Test Manager","is_active":true,"created_at":"2026-12-23T10:11:38.622917+00:00","description":"Testlar va savollar","permissions":{"tests":true,"questions":true}}]'::jsonb);

insert into public.levels select * from jsonb_populate_recordset(null::public.levels, '[{"id":"363ecfae-ed53-4b00-9247-b5d40c9efe6f","name":"Boshlovchi","is_active":true,"badge_path":null,"sort_order":1,"required_stars":0},{"id":"82adc861-7b7c-472f-97ee-bea0cdba244b","name":"Izlanuvchi","is_active":true,"badge_path":null,"sort_order":2,"required_stars":100},{"id":"7bc6538d-8167-471a-bdda-7b0c14d13b78","name":"Bilimdon","is_active":true,"badge_path":null,"sort_order":3,"required_stars":300},{"id":"a1c40d08-31d0-44f7-91b8-1000e7cd94b0","name":"Lider","is_active":true,"badge_path":null,"sort_order":4,"required_stars":700},{"id":"72b54294-f590-45e9-9832-f2a2e30f2c23","name":"Akademik","is_active":true,"badge_path":null,"sort_order":5,"required_stars":1500}]'::jsonb);

insert into public.games select * from jsonb_populate_recordset(null::public.games, '[{"id":"d29a2e13-a0ff-4187-98cc-181d1092f3ca","code":"checkers","title":"Shashka","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Shashka o‘yini","reward_config":{}},{"id":"bc0ee828-355d-4213-9802-5e596b86e730","code":"chess","title":"Shaxmat","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Shaxmat o‘yini","reward_config":{}},{"id":"520184ff-047c-4f96-a470-2ed671c506ff","code":"geography_quiz","title":"Geografiya viktorinasi","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Geografiya savollari","reward_config":{}},{"id":"6285a806-acd6-4d1a-a7fe-a044709fb42a","code":"logic_puzzle","title":"Mantiqiy jumboqlar","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Mantiqiy topshiriqlar","reward_config":{}},{"id":"447299f3-d70c-4267-aa24-1b2bad1cf67e","code":"math_challenge","title":"Matematik tezkorlik","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Matematik savollar","reward_config":{}},{"id":"1e6dfb7b-404e-4cff-8582-f75f6475bf7f","code":"science_quiz","title":"Fan viktorinasi","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Tabiiy fanlar savollari","reward_config":{}},{"id":"8247da21-ac39-437e-b806-4f44c8d798f4","code":"sudoku","title":"Sudoku","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Mantiqiy sonlar o‘yini","reward_config":{}},{"id":"20a1aa67-43f7-4377-89a9-11d337345332","code":"word_search","title":"So‘z qidirish","config":{},"icon_path":null,"created_at":"2026-12-23T10:11:38.622917+00:00","is_enabled":true,"updated_at":"2026-12-23T10:11:38.622917+00:00","description":"Harflar orasidan so‘z topish","reward_config":{}}]'::jsonb);

commit;

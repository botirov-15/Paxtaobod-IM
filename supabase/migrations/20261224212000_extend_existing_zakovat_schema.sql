-- Extend the existing Zakovat tables without replacing historical schema.
alter table public.zakovat_competitions
  add column if not exists question_count integer not null default 0,
  add column if not exists min_teams smallint not null default 3,
  add column if not exists max_teams smallint not null default 5,
  add column if not exists current_question_order integer not null default 0,
  add column if not exists first_place_stars integer not null default 10,
  add column if not exists second_place_stars integer not null default 5,
  add column if not exists third_place_stars integer not null default 3,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz;
alter table public.zakovat_competitions drop constraint if exists zakovat_competitions_status_check;
alter table public.zakovat_competitions add constraint zakovat_competitions_status_check
  check(status = any(array['draft','registration','ready','scheduled','live','paused','completed','cancelled']::text[]));
alter table public.zakovat_competitions drop constraint if exists zakovat_competitions_team_limits_check;
alter table public.zakovat_competitions add constraint zakovat_competitions_team_limits_check
  check(min_teams between 3 and 5 and max_teams between 3 and 5 and min_teams<=max_teams);
alter table public.zakovat_competitions drop constraint if exists zakovat_competitions_question_count_check;
alter table public.zakovat_competitions add constraint zakovat_competitions_question_count_check check(question_count between 0 and 100);

alter table public.zakovat_questions
  add column if not exists correct_answer text,
  add column if not exists points integer not null default 1,
  add column if not exists answer_mode text not null default 'manual',
  add column if not exists updated_at timestamptz not null default now();
update public.zakovat_questions set correct_answer=answer_text where correct_answer is null;
alter table public.zakovat_questions alter column correct_answer set not null;
update public.zakovat_questions set time_limit_seconds=60 where time_limit_seconds is null;
alter table public.zakovat_questions alter column time_limit_seconds set default 60;
alter table public.zakovat_questions alter column time_limit_seconds set not null;
alter table public.zakovat_questions drop constraint if exists zakovat_questions_answer_mode_check;
alter table public.zakovat_questions add constraint zakovat_questions_answer_mode_check check(answer_mode in ('manual','exact'));
alter table public.zakovat_questions drop constraint if exists zakovat_questions_points_check;
alter table public.zakovat_questions add constraint zakovat_questions_points_check check(points between 1 and 100);
create unique index if not exists zakovat_questions_competition_sort_unique on public.zakovat_questions(competition_id,sort_order);

alter table public.zakovat_competition_teams
  add column if not exists joined_at timestamptz not null default now();
alter table public.zakovat_competition_teams drop constraint if exists zakovat_competition_teams_status_check;
alter table public.zakovat_competition_teams add constraint zakovat_competition_teams_status_check
  check(status = any(array['registered','joined','disqualified','completed','withdrawn']::text[]));
update public.zakovat_competition_teams set status='joined' where status='registered';
alter table public.zakovat_competition_teams alter column status set default 'joined';

create index if not exists zakovat_competitions_status_idx on public.zakovat_competitions(status,starts_at);
create index if not exists zakovat_answers_competition_idx on public.zakovat_answers(competition_id,question_id,submitted_at);

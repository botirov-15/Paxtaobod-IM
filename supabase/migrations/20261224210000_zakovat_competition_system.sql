-- Zakovat competition system: opt-in, team invitations, timed questions, captain-only answers and rewards.
create table if not exists public.zakovat_opt_ins (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.zakovat_team_invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.zakovat_teams(id) on delete cascade,
  invited_user_id uuid not null references public.app_users(id) on delete cascade,
  invited_by uuid not null references public.app_users(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique(team_id,invited_user_id)
);
create table if not exists public.zakovat_competitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  status text not null default 'draft' check(status in ('draft','registration','ready','live','completed','cancelled')),
  starts_at timestamptz,
  current_question_order integer not null default 0,
  question_count integer not null default 0 check(question_count >= 0),
  min_teams smallint not null default 3 check(min_teams between 3 and 5),
  max_teams smallint not null default 5 check(max_teams between 3 and 5),
  first_place_stars integer not null default 10 check(first_place_stars >= 0),
  second_place_stars integer not null default 5 check(second_place_stars >= 0),
  third_place_stars integer not null default 3 check(third_place_stars >= 0),
  created_by uuid not null references public.app_users(id) on delete restrict,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(min_teams <= max_teams)
);
create table if not exists public.zakovat_competition_teams (
  competition_id uuid not null references public.zakovat_competitions(id) on delete cascade,
  team_id uuid not null references public.zakovat_teams(id) on delete restrict,
  status text not null default 'joined' check(status in ('joined','withdrawn','disqualified')),
  joined_at timestamptz not null default now(),
  primary key(competition_id,team_id)
);
create table if not exists public.zakovat_questions (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.zakovat_competitions(id) on delete cascade,
  sort_order integer not null check(sort_order > 0),
  question_text text not null,
  image_path text,
  correct_answer text not null,
  time_limit_seconds integer not null default 60 check(time_limit_seconds between 10 and 900),
  points integer not null default 1 check(points between 1 and 100),
  answer_mode text not null default 'manual' check(answer_mode in ('manual','exact')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(competition_id,sort_order)
);
create table if not exists public.zakovat_question_rounds (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.zakovat_competitions(id) on delete cascade,
  question_id uuid not null references public.zakovat_questions(id) on delete cascade,
  status text not null default 'waiting' check(status in ('waiting','open','closed')),
  opened_at timestamptz,
  deadline_at timestamptz,
  closed_at timestamptz,
  unique(question_id),
  check((status='waiting' and opened_at is null and deadline_at is null)
     or (status in ('open','closed') and opened_at is not null and deadline_at is not null))
);
create table if not exists public.zakovat_answers (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.zakovat_competitions(id) on delete cascade,
  question_id uuid not null references public.zakovat_questions(id) on delete cascade,
  team_id uuid not null references public.zakovat_teams(id) on delete cascade,
  captain_user_id uuid not null references public.app_users(id) on delete restrict,
  answer_text text not null,
  submitted_at timestamptz not null default now(),
  is_correct boolean,
  points_awarded integer not null default 0 check(points_awarded >= 0),
  reviewed_by uuid references public.app_users(id) on delete set null,
  reviewed_at timestamptz,
  unique(question_id,team_id)
);
create table if not exists public.zakovat_results (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.zakovat_competitions(id) on delete cascade,
  team_id uuid not null references public.zakovat_teams(id) on delete restrict,
  place smallint not null check(place between 1 and 5),
  total_points integer not null default 0 check(total_points >= 0),
  stars_per_member integer not null default 0 check(stars_per_member >= 0),
  awarded_at timestamptz,
  unique(competition_id,team_id),
  unique(competition_id,place)
);
create index if not exists zakovat_opt_ins_active_idx on public.zakovat_opt_ins(is_active,updated_at desc);
create index if not exists zakovat_invitations_user_idx on public.zakovat_team_invitations(invited_user_id,status,created_at desc);
create index if not exists zakovat_competitions_status_idx on public.zakovat_competitions(status,starts_at);
create index if not exists zakovat_questions_competition_idx on public.zakovat_questions(competition_id,sort_order);
create index if not exists zakovat_rounds_deadline_idx on public.zakovat_question_rounds(status,deadline_at);
create index if not exists zakovat_answers_competition_idx on public.zakovat_answers(competition_id,question_id,submitted_at);
create unique index if not exists zakovat_one_active_team_per_student
  on public.zakovat_team_members(user_id) where status='active';
do $$
declare t text;
begin
  foreach t in array array['zakovat_opt_ins','zakovat_team_invitations','zakovat_competitions','zakovat_competition_teams','zakovat_questions','zakovat_question_rounds','zakovat_answers','zakovat_results','zakovat_team_members'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end $$;

create or replace function public.zakovat_open_question(p_competition_id uuid,p_question_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare q public.zakovat_questions%rowtype; c public.zakovat_competitions%rowtype; r public.zakovat_question_rounds%rowtype;
begin
  select * into c from public.zakovat_competitions where id=p_competition_id for update;
  if not found or c.status not in ('ready','live') then raise exception 'Musobaqa boshlashga tayyor emas'; end if;
  select * into q from public.zakovat_questions where id=p_question_id and competition_id=p_competition_id;
  if not found then raise exception 'Savol topilmadi'; end if;
  update public.zakovat_question_rounds set status='closed',closed_at=now()
    where competition_id=p_competition_id and status='open';
  insert into public.zakovat_question_rounds(competition_id,question_id,status,opened_at,deadline_at)
    values(p_competition_id,p_question_id,'open',now(),now()+make_interval(secs=>q.time_limit_seconds))
    on conflict(question_id) do update set status='open',opened_at=now(),
      deadline_at=now()+make_interval(secs=>q.time_limit_seconds),closed_at=null
    returning * into r;
  update public.zakovat_competitions set status='live',started_at=coalesce(started_at,now()),
    current_question_order=q.sort_order,updated_at=now() where id=p_competition_id;
  return jsonb_build_object('roundId',r.id,'questionId',q.id,'openedAt',r.opened_at,'deadlineAt',r.deadline_at);
end $$;

create or replace function public.zakovat_submit_answer(p_user_id uuid,p_question_id uuid,p_answer_text text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare q public.zakovat_questions%rowtype; r public.zakovat_question_rounds%rowtype;
  c public.zakovat_competitions%rowtype; m public.zakovat_team_members%rowtype;
  a public.zakovat_answers%rowtype; normalized_answer text; normalized_correct text;
begin
  if length(trim(coalesce(p_answer_text,'')))=0 or length(p_answer_text)>1000 then
    raise exception 'Javob 1–1000 belgi bo‘lishi kerak';
  end if;
  select * into m from public.zakovat_team_members
    where user_id=p_user_id and member_role='captain' and status='active' limit 1;
  if not found then raise exception 'Javobni faqat jamoa sardori yuborishi mumkin'; end if;
  select * into q from public.zakovat_questions where id=p_question_id;
  if not found then raise exception 'Savol topilmadi'; end if;
  select * into c from public.zakovat_competitions where id=q.competition_id;
  if not found or c.status<>'live' then raise exception 'Musobaqa faol emas'; end if;
  if not exists(select 1 from public.zakovat_competition_teams ct
    where ct.competition_id=c.id and ct.team_id=m.team_id and ct.status='joined') then
    raise exception 'Jamoa ushbu musobaqada qatnashmayapti';
  end if;
  select * into r from public.zakovat_question_rounds
    where question_id=p_question_id and competition_id=c.id for update;
  if not found or r.status<>'open' or r.deadline_at<=now() then
    raise exception 'Javob yuborish vaqti tugagan';
  end if;
  if exists(select 1 from public.zakovat_answers where question_id=p_question_id and team_id=m.team_id) then
    raise exception 'Jamoangiz javobni avval yuborgan';
  end if;
  insert into public.zakovat_answers(competition_id,question_id,team_id,captain_user_id,answer_text)
    values(c.id,q.id,m.team_id,p_user_id,trim(p_answer_text)) returning * into a;
  if q.answer_mode='exact' then
    normalized_answer:=lower(regexp_replace(trim(a.answer_text),'[[:space:]]+',' ','g'));
    normalized_correct:=lower(regexp_replace(trim(q.correct_answer),'[[:space:]]+',' ','g'));
    update public.zakovat_answers set is_correct=(normalized_answer=normalized_correct),
      points_awarded=case when normalized_answer=normalized_correct then q.points else 0 end,
      reviewed_at=now() where id=a.id returning * into a;
  end if;
  return jsonb_build_object('answerId',a.id,'submittedAt',a.submitted_at,'isCorrect',a.is_correct);
end $$;

create or replace function public.zakovat_award_competition(p_competition_id uuid,p_awarded_by uuid,p_results jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare c public.zakovat_competitions%rowtype; item jsonb; v_team_id uuid; v_place integer;
  v_points integer; v_stars integer; member_row record; result_count integer:=0; total_stars integer:=0;
begin
  select * into c from public.zakovat_competitions where id=p_competition_id for update;
  if not found then raise exception 'Musobaqa topilmadi'; end if;
  if c.status='completed' then raise exception 'Musobaqa natijalari avval yakunlangan'; end if;
  if jsonb_typeof(p_results)<>'array' or jsonb_array_length(p_results)<1 then raise exception 'Yakuniy natijalar kiritilmagan'; end if;
  for item in select * from jsonb_array_elements(p_results) loop
    v_team_id:=(item->>'teamId')::uuid;
    v_place:=(item->>'place')::integer;
    v_points:=greatest(0,coalesce((item->>'totalPoints')::integer,0));
    if v_place<1 or v_place>5 then raise exception 'O‘rin 1 dan 5 gacha bo‘lishi kerak'; end if;
    if not exists(select 1 from public.zakovat_competition_teams ct where ct.competition_id=p_competition_id and ct.team_id=v_team_id and ct.status='joined') then
      raise exception 'Natijaga kiritilgan jamoa musobaqada qatnashmagan';
    end if;
    v_stars:=case v_place when 1 then c.first_place_stars when 2 then c.second_place_stars when 3 then c.third_place_stars else 0 end;
    insert into public.zakovat_results(competition_id,team_id,place,total_points,stars_per_member,awarded_at)
      values(p_competition_id,v_team_id,v_place,v_points,v_stars,now())
      on conflict(competition_id,team_id) do update set place=excluded.place,total_points=excluded.total_points,
        stars_per_member=excluded.stars_per_member,awarded_at=excluded.awarded_at;
    if v_stars>0 then
      for member_row in select user_id from public.zakovat_team_members where team_id=v_team_id and status='active' loop
        insert into public.star_transactions(user_id,amount,activity_type,activity_id,reason,idempotency_key,awarded_by)
          values(member_row.user_id,v_stars,'zakovat',p_competition_id,
            'Zakovat musobaqasida '||v_place::text||'-o‘rin',
            'zakovat:'||p_competition_id::text||':'||v_team_id::text||':'||member_row.user_id::text,
            p_awarded_by)
          on conflict(idempotency_key) do nothing;
        if found then total_stars:=total_stars+v_stars; end if;
      end loop;
    end if;
    result_count:=result_count+1;
  end loop;
  update public.zakovat_competitions set status='completed',finished_at=now(),updated_at=now() where id=p_competition_id;
  return jsonb_build_object('success',true,'teamsRanked',result_count,'starsAwarded',total_stars);
end $$;
revoke all on function public.zakovat_open_question(uuid,uuid) from public,anon,authenticated;
revoke all on function public.zakovat_submit_answer(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.zakovat_award_competition(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.zakovat_open_question(uuid,uuid) to service_role;
grant execute on function public.zakovat_submit_answer(uuid,uuid,text) to service_role;
grant execute on function public.zakovat_award_competition(uuid,uuid,jsonb) to service_role;

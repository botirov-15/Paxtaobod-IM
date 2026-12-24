create or replace function public.admin_start_zakovat_competition(
  p_competition_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  competition_row public.zakovat_competitions%rowtype;
  joined_count integer;
  question_total integer;
begin
  select * into competition_row
  from public.zakovat_competitions
  where id=p_competition_id
  for update;

  if not found then raise exception 'Musobaqa topilmadi'; end if;
  if competition_row.status not in ('ready','registration') then
    raise exception 'Musobaqa tayyor holatda emas';
  end if;
  if competition_row.starts_at is not null and competition_row.starts_at>now() then
    raise exception 'Musobaqaning belgilangan boshlanish vaqti hali kelmagan';
  end if;
  if competition_row.current_question_order<>0 or exists(
    select 1 from public.zakovat_question_rounds where competition_id=p_competition_id
  ) then
    raise exception 'Musobaqa raundlari avval boshlangan';
  end if;

  select count(*) into joined_count
  from public.zakovat_competition_teams
  where competition_id=p_competition_id and status='joined';
  if joined_count<competition_row.min_teams or joined_count>competition_row.max_teams then
    raise exception 'Musobaqada belgilangan miqdorda tasdiqlangan jamoa bo‘lishi kerak';
  end if;

  select count(*) into question_total
  from public.zakovat_questions
  where competition_id=p_competition_id;
  if question_total<>competition_row.question_count then
    raise exception 'Belgilangan savollar sonini to‘liq kiriting';
  end if;

  update public.zakovat_competitions
  set status='live',started_at=coalesce(started_at,now()),updated_at=now()
  where id=p_competition_id;

  return jsonb_build_object(
    'id',p_competition_id,
    'title',competition_row.title,
    'status','live',
    'started_at',coalesce(competition_row.started_at,now()),
    'team_count',joined_count,
    'question_count',question_total
  );
end;
$function$;

revoke all on function public.admin_start_zakovat_competition(uuid) from public, anon, authenticated;
grant execute on function public.admin_start_zakovat_competition(uuid) to service_role;

create or replace function public.zakovat_open_question(
  p_competition_id uuid,
  p_question_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  q public.zakovat_questions%rowtype;
  c public.zakovat_competitions%rowtype;
  r public.zakovat_question_rounds%rowtype;
begin
  select * into c
  from public.zakovat_competitions
  where id=p_competition_id
  for update;

  if not found or c.status<>'live' then
    raise exception 'Musobaqa jonli holatda emas';
  end if;
  if c.starts_at is not null and c.starts_at>now() then
    raise exception 'Musobaqaning belgilangan boshlanish vaqti hali kelmagan';
  end if;

  select * into q
  from public.zakovat_questions
  where id=p_question_id and competition_id=p_competition_id;
  if not found then raise exception 'Savol topilmadi'; end if;
  if q.sort_order<>c.current_question_order+1 then
    raise exception 'Savollar belgilangan ketma-ketlikda ochilishi kerak';
  end if;

  if exists(
    select 1 from public.zakovat_question_rounds
    where competition_id=p_competition_id and status='open' and deadline_at>now()
  ) then
    raise exception 'Joriy savol uchun ajratilgan vaqt hali tugamagan';
  end if;

  update public.zakovat_question_rounds
  set status='closed',closed_at=now()
  where competition_id=p_competition_id and status='open' and deadline_at<=now();

  insert into public.zakovat_question_rounds(competition_id,question_id,status,opened_at,deadline_at)
  values(p_competition_id,p_question_id,'open',now(),now()+make_interval(secs=>q.time_limit_seconds))
  on conflict(question_id) do update set
    status='open',opened_at=now(),
    deadline_at=now()+make_interval(secs=>q.time_limit_seconds),closed_at=null
  returning * into r;

  update public.zakovat_competitions
  set current_question_order=q.sort_order,updated_at=now()
  where id=p_competition_id;

  return jsonb_build_object(
    'roundId',r.id,
    'questionId',q.id,
    'openedAt',r.opened_at,
    'deadlineAt',r.deadline_at
  );
end;
$function$;

revoke all on function public.zakovat_open_question(uuid,uuid) from public, anon, authenticated;
grant execute on function public.zakovat_open_question(uuid,uuid) to service_role;
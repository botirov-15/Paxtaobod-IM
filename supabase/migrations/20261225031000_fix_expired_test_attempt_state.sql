create or replace function public.finish_test_attempt(
  p_attempt_id uuid,
  p_user_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_attempt public.test_attempts%rowtype;
  v_test public.tests%rowtype;
  v_total integer;
  v_correct integer;
  v_score numeric;
  v_reward integer;
  v_result jsonb;
begin
  if jsonb_typeof(coalesce(p_answers, '[]'::jsonb)) <> 'array' then
    raise exception 'Javoblar ro‘yxati noto‘g‘ri.';
  end if;
  select * into v_attempt from public.test_attempts
  where id=p_attempt_id and user_id=p_user_id for update;
  if not found then raise exception 'Test urinish topilmadi.'; end if;
  select * into v_test from public.tests where id=v_attempt.test_id;
  if not found then raise exception 'Test topilmadi.'; end if;

  if v_attempt.status='completed' then
    select coalesce(sum(amount),0)::integer into v_reward from public.star_transactions
    where idempotency_key='test_attempt:'||p_attempt_id::text;
    return jsonb_build_object('attemptId',v_attempt.id,'score',v_attempt.score,
      'correctCount',v_attempt.correct_count,'totalQuestions',v_attempt.total_questions,
      'rewardStars',v_reward,'alreadyCompleted',true,'showAnswers',v_test.show_answers_after_finish);
  end if;
  if v_attempt.status<>'in_progress' then raise exception 'Bu urinish yakunlangan yoki bekor qilingan.'; end if;
  if v_test.available_until is not null and now()>v_test.available_until then
    update public.test_attempts set status='abandoned',finished_at=now() where id=p_attempt_id;
    return jsonb_build_object('expired',true,'message','Test topshirish muddati tugagan.');
  end if;
  if v_test.duration_seconds is not null and now()>v_attempt.started_at+make_interval(secs=>v_test.duration_seconds) then
    update public.test_attempts set status='abandoned',finished_at=now() where id=p_attempt_id;
    return jsonb_build_object('expired',true,'message','Test uchun ajratilgan vaqt tugagan.');
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_answers,'[]'::jsonb)) a(value)
    where not exists (
      select 1 from public.test_questions q
      where q.id=(a.value->>'questionId')::uuid and q.test_id=v_attempt.test_id
        and (a.value->>'selectedOptionIndex')::integer>=0
        and (a.value->>'selectedOptionIndex')::integer<jsonb_array_length(q.options)
    )
  ) then raise exception 'Javoblardan biri ushbu testga tegishli emas yoki variant indeksi noto‘g‘ri.'; end if;

  select count(*)::integer,
    count(*) filter(where coalesce((a.value->>'selectedOptionIndex')::integer,-1)=q.correct_option_index)::integer
    into v_total,v_correct
  from public.test_questions q
  left join lateral (
    select value from jsonb_array_elements(coalesce(p_answers,'[]'::jsonb)) a(value)
    where value->>'questionId'=q.id::text limit 1
  ) a on true where q.test_id=v_attempt.test_id;
  if v_total=0 then raise exception 'Test savollari mavjud emas.'; end if;

  insert into public.test_answers(attempt_id,question_id,selected_option_index,is_correct)
  select p_attempt_id,q.id,
    case when (a.value->>'selectedOptionIndex') ~ '^[0-9]+$' then (a.value->>'selectedOptionIndex')::smallint else null end,
    coalesce((a.value->>'selectedOptionIndex')::integer,-1)=q.correct_option_index
  from public.test_questions q
  left join lateral (
    select value from jsonb_array_elements(coalesce(p_answers,'[]'::jsonb)) a(value)
    where value->>'questionId'=q.id::text limit 1
  ) a on true where q.test_id=v_attempt.test_id;

  v_score:=round((v_correct::numeric/v_total::numeric)*100,2);
  v_reward:=floor(v_test.reward_stars::numeric*v_correct::numeric/v_total::numeric)::integer;
  update public.test_attempts set score=v_score,correct_count=v_correct,total_questions=v_total,
    status='completed',finished_at=now(),reward_granted=true where id=p_attempt_id;
  if v_reward>0 then
    insert into public.star_transactions(user_id,amount,activity_type,activity_id,reason,idempotency_key)
    values(p_user_id,v_reward,'test',p_attempt_id,'Test natijasi uchun yulduzlar','test_attempt:'||p_attempt_id::text)
    on conflict(idempotency_key) where idempotency_key is not null do nothing;
  end if;
  select jsonb_build_object('attemptId',p_attempt_id,'score',v_score,'correctCount',v_correct,
    'totalQuestions',v_total,'rewardStars',v_reward,'alreadyCompleted',false,
    'showAnswers',v_test.show_answers_after_finish,
    'answers',case when v_test.show_answers_after_finish then
      coalesce((select jsonb_agg(jsonb_build_object('questionId',q.id,
        'selectedOptionIndex',a.selected_option_index,'correctOptionIndex',q.correct_option_index,
        'isCorrect',a.is_correct,'explanation',q.explanation) order by q.sort_order)
        from public.test_answers a join public.test_questions q on q.id=a.question_id
        where a.attempt_id=p_attempt_id),'[]'::jsonb) else '[]'::jsonb end
  ) into v_result;
  return v_result;
end;
$function$;
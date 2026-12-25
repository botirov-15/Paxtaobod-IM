-- Align the server-side reward ceiling with the hard difficulty reward.
-- Admin settings allow a 20-star base; hard difficulty can therefore award up to 30.
create or replace function public.finish_game_session(
  p_session_id uuid,
  p_user_id uuid,
  p_score integer,
  p_correct_count integer,
  p_total_count integer,
  p_reward integer,
  p_summary jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_session public.game_sessions%rowtype;
begin
  if p_score < 0 or p_score > 100
    or p_correct_count < 0
    or p_total_count < 1
    or p_correct_count > p_total_count
    or p_reward < 0
    or p_reward > 30 then
    raise exception 'O‘yin natijasi noto‘g‘ri.';
  end if;

  select * into v_session
  from public.game_sessions
  where id = p_session_id and created_by = p_user_id
  for update;

  if not found then
    raise exception 'O‘yin sessiyasi topilmadi.';
  end if;

  if v_session.status = 'completed' then
    return jsonb_build_object(
      'sessionId', v_session.id,
      'score', v_session.score,
      'correctCount', coalesce((v_session.result->>'correctCount')::integer, 0),
      'totalCount', coalesce((v_session.result->>'totalCount')::integer, 0),
      'rewardStars', coalesce((
        select amount from public.star_transactions
        where idempotency_key = 'game_session:' || p_session_id::text
      ), 0),
      'alreadyCompleted', true
    );
  end if;

  if v_session.status <> 'active' then
    raise exception 'O‘yin sessiyasi faol emas.';
  end if;

  update public.game_sessions
  set status = 'completed',
      score = p_score,
      reward_granted = true,
      finished_at = now(),
      result = coalesce(result, '{}'::jsonb) || coalesce(p_summary, '{}'::jsonb)
  where id = p_session_id and status = 'active';

  update public.game_session_players
  set score = p_score,
      outcome = case
        when p_reward > 0 then 'win'
        when p_score = 0 then 'loss'
        else 'unknown'
      end
  where session_id = p_session_id and user_id = p_user_id;

  if p_reward > 0 then
    insert into public.star_transactions(
      user_id, amount, activity_type, activity_id, reason, idempotency_key
    )
    values (
      p_user_id, p_reward, 'game', p_session_id,
      'O‘yin natijasi uchun yulduzlar',
      'game_session:' || p_session_id::text
    )
    on conflict(idempotency_key) do nothing;
  end if;

  return jsonb_build_object(
    'sessionId', p_session_id,
    'score', p_score,
    'correctCount', p_correct_count,
    'totalCount', p_total_count,
    'rewardStars', p_reward,
    'alreadyCompleted', false
  );
end;
$function$;
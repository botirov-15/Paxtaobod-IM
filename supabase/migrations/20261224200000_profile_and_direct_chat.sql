-- Student profile statistics, friend requests and secure one-to-one chat.
create index if not exists chat_messages_room_created_idx
  on public.chat_messages(room_id, created_at desc);

create unique index if not exists friend_requests_pending_pair_uidx
  on public.friend_requests(least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'pending';

create unique index if not exists friend_requests_accepted_pair_uidx
  on public.friend_requests(least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'accepted';

create or replace function public.open_direct_chat(p_user_a uuid, p_user_b uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room_id uuid;
  v_first uuid;
  v_second uuid;
begin
  if p_user_a is null or p_user_b is null or p_user_a = p_user_b then
    raise exception 'Invalid direct chat participants';
  end if;

  v_first := least(p_user_a, p_user_b);
  v_second := greatest(p_user_a, p_user_b);
  perform pg_advisory_xact_lock(hashtextextended(v_first::text || ':' || v_second::text, 0));

  select r.id into v_room_id
  from public.chat_rooms r
  join public.chat_members a on a.room_id = r.id and a.user_id = v_first
  join public.chat_members b on b.room_id = r.id and b.user_id = v_second
  where r.room_type = 'direct'
    and (select count(*) from public.chat_members cm where cm.room_id = r.id) = 2
  order by r.created_at desc
  limit 1;

  if v_room_id is not null then
    return v_room_id;
  end if;

  insert into public.chat_rooms(room_type) values ('direct') returning id into v_room_id;
  insert into public.chat_members(room_id, user_id) values
    (v_room_id, v_first),
    (v_room_id, v_second);
  return v_room_id;
end;
$$;

revoke all on function public.open_direct_chat(uuid, uuid) from public;
revoke all on function public.open_direct_chat(uuid, uuid) from anon;
revoke all on function public.open_direct_chat(uuid, uuid) from authenticated;
grant execute on function public.open_direct_chat(uuid, uuid) to service_role;

create or replace function public.get_student_rankings()
returns table(
  user_id uuid,
  total_stars bigint,
  level_name text,
  school_rank bigint,
  completed_tests bigint,
  completed_games bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with student_totals as (
    select u.id as user_id, coalesce(sum(st.amount),0)::bigint as total_stars
    from public.app_users u
    left join public.star_transactions st on st.user_id=u.id
    where u.registration_status='profile_completed'
      and not exists (
        select 1 from public.admin_accounts aa
        where aa.user_id=u.id and aa.status='active'
      )
    group by u.id
  )
  select
    s.user_id,
    s.total_stars,
    coalesce((
      select l.name from public.levels l
      where l.is_active=true and l.required_stars<=s.total_stars
      order by l.required_stars desc limit 1
    ),'Boshlovchi') as level_name,
    rank() over(order by s.total_stars desc) as school_rank,
    (select count(*) from public.test_attempts ta where ta.user_id=s.user_id and ta.finished_at is not null) as completed_tests,
    (select count(*) from public.game_sessions gs where gs.created_by=s.user_id and gs.status='completed') as completed_games
  from student_totals s
  order by s.total_stars desc, s.user_id;
$$;

revoke all on function public.get_student_rankings() from public;
revoke all on function public.get_student_rankings() from anon;
revoke all on function public.get_student_rankings() from authenticated;
grant execute on function public.get_student_rankings() to service_role;

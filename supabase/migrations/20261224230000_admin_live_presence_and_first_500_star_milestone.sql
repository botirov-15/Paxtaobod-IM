create index if not exists app_users_last_seen_at_idx on public.app_users(last_seen_at desc);
create index if not exists star_transactions_user_created_idx on public.star_transactions(user_id, created_at, id);

create or replace function public.get_first_500_star_achievers()
returns table (
  user_id uuid,
  first_name text,
  last_name text,
  nickname text,
  class_name text,
  stars_at_milestone bigint,
  achieved_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with running_totals as (
    select st.user_id, st.created_at, st.id,
      sum(st.amount) over (
        partition by st.user_id
        order by st.created_at, st.id
        rows between unbounded preceding and current row
      ) as total_stars
    from public.star_transactions st
  ), first_crossing as (
    select distinct on (rt.user_id)
      rt.user_id, rt.created_at, rt.total_stars
    from running_totals rt
    where rt.total_stars >= 500
    order by rt.user_id, rt.created_at, rt.id
  )
  select u.id, u.first_name, u.last_name, u.nickname, c.name,
         fc.total_stars, fc.created_at
  from first_crossing fc
  join public.app_users u on u.id = fc.user_id
  left join public.classes c on c.id = u.class_id
  where u.registration_status = 'profile_completed'
  order by fc.created_at asc
  limit 50;
$$;

revoke all on function public.get_first_500_star_achievers() from public, anon, authenticated;
grant execute on function public.get_first_500_star_achievers() to service_role;

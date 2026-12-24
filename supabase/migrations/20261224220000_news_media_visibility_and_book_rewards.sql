alter table public.news_posts
  add column if not exists media_items jsonb not null default '[]'::jsonb,
  add column if not exists visibility_delay_hours integer not null default 48,
  add column if not exists visible_at timestamptz;

alter table public.news_posts
  drop constraint if exists news_posts_visibility_delay_hours_check;
alter table public.news_posts
  add constraint news_posts_visibility_delay_hours_check
  check (visibility_delay_hours between 0 and 48);

update public.news_posts
set visible_at = coalesce(published_at, created_at)
where status = 'published' and visible_at is null;

create index if not exists news_posts_student_visibility_idx
  on public.news_posts(status, visible_at, published_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'news-media', 'news-media', true, 52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/mp3','audio/mp4','audio/ogg','audio/wav']
)
on conflict (id) do update
set public = true, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.notify_students_about_published_news()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_body text;
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    v_body := 'Yangi yangilik: ' || new.title;
    if new.visible_at is not null and new.visible_at > now() then
      v_body := v_body || '. O‘quvchilarga ' || to_char(new.visible_at at time zone 'Asia/Tashkent', 'DD.MM.YYYY HH24:MI') || ' da ochiladi.';
    end if;
    insert into public.notifications(user_id, type, title, body, payload)
    select u.id, 'news', 'Yangi maktab yangiligi', v_body,
           jsonb_build_object('newsId', new.id, 'visibleAt', new.visible_at)
    from public.app_users u
    where u.registration_status = 'profile_completed';
  end if;
  return new;
end;
$$;

drop trigger if exists notify_students_published_news on public.news_posts;
create trigger notify_students_published_news
after insert or update of status on public.news_posts
for each row execute function public.notify_students_about_published_news();

revoke all on function public.notify_students_about_published_news() from public, anon, authenticated;

alter table public.books
  add column if not exists reading_reward_stars integer not null default 5;
alter table public.books
  drop constraint if exists books_reading_reward_stars_check;
alter table public.books
  add constraint books_reading_reward_stars_check
  check (reading_reward_stars between 0 and 100);

create or replace function public.complete_book_reading(p_user_id uuid, p_book_id uuid)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_progress public.book_progress%rowtype;
  v_reward integer;
  v_awarded integer;
  v_key text;
begin
  select * into v_progress
  from public.book_progress
  where user_id = p_user_id and book_id = p_book_id
  for update;

  if not found then raise exception 'Avval kitobni o‘qishni boshlang.'; end if;
  v_key := 'book_read:' || p_book_id::text || ':' || p_user_id::text;

  if v_progress.status = 'completed' then
    select amount into v_awarded from public.star_transactions where idempotency_key = v_key;
    return coalesce(v_awarded, 0);
  end if;

  if v_progress.started_at > now() - interval '5 minutes' then
    raise exception 'Kitob mutolaasini yakunlash uchun kamida 5 daqiqa o‘qish kerak.';
  end if;

  select reading_reward_stars into v_reward
  from public.books where id = p_book_id and status = 'published';
  if not found then raise exception 'Kitob mavjud emas yoki e’lon qilinmagan.'; end if;

  update public.book_progress
  set status = 'completed', completed_at = now(), updated_at = now()
  where id = v_progress.id;

  insert into public.star_transactions(user_id, amount, activity_type, activity_id, reason, idempotency_key)
  values (p_user_id, v_reward, 'book_reading', p_book_id, 'Kitob mutolaasi yakunlandi', v_key)
  on conflict (idempotency_key) do nothing;

  select amount into v_awarded from public.star_transactions where idempotency_key = v_key;
  return coalesce(v_awarded, 0);
end;
$$;

revoke all on function public.complete_book_reading(uuid, uuid) from public, anon, authenticated;
grant execute on function public.complete_book_reading(uuid, uuid) to service_role;

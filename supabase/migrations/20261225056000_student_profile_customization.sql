alter table public.app_users
  add column if not exists bio text not null default '',
  add column if not exists profile_theme text not null default 'emerald',
  add column if not exists selected_badges jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.app_users'::regclass and conname='app_users_profile_theme_check') then
    alter table public.app_users add constraint app_users_profile_theme_check check (profile_theme in ('emerald','gold','classic'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.app_users'::regclass and conname='app_users_selected_badges_array_check') then
    alter table public.app_users add constraint app_users_selected_badges_array_check check (jsonb_typeof(selected_badges)='array');
  end if;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('student-avatars','student-avatars',false,2097152,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=2097152,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

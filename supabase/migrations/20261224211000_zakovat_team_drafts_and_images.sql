alter table public.zakovat_teams drop constraint if exists zakovat_teams_status_check;
alter table public.zakovat_teams add constraint zakovat_teams_status_check
  check(status = any(array['draft','pending','approved','rejected','suspended']::text[]));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('zakovat-question-images','zakovat-question-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

-- Storage bucket configuration for Paxtaobod ixtisoslashgan maktab.
-- Book PDFs are private and are accessed only through authenticated backend
-- requests that issue short-lived signed URLs.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
('book-covers','book-covers',true,5242880,array['image/jpeg','image/png','image/webp']),
('news-images','news-images',true,8388608,array['image/jpeg','image/png','image/webp']),
('school-books','school-books',false,3145728,array['application/pdf']),
('assignment-pdfs','assignment-pdfs',false,26214400,array['application/pdf']),
('question-images','question-images',false,5242880,array['image/jpeg','image/png','image/webp']),
('student-avatars','student-avatars',false,2097152,array['image/jpeg','image/png','image/webp']),
('certificates','certificates',false,10485760,array['application/pdf'])
on conflict (id) do update set
  name=excluded.name,
  public=excluded.public,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

do $$
declare t record;
begin
  for t in
    select table_schema,table_name from information_schema.columns
    where table_schema='public' and column_name='updated_at'
    group by table_schema,table_name
  loop
    execute format('drop trigger if exists set_updated_at on %I.%I',t.table_schema,t.table_name);
    execute format('create trigger set_updated_at before update on %I.%I for each row execute function public.set_updated_at()',t.table_schema,t.table_name);
  end loop;
end $$;

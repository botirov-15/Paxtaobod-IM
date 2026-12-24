alter table public.reports add column if not exists post_id uuid references public.student_posts(id) on delete set null;
create index if not exists reports_post_idx on public.reports(post_id) where post_id is not null;

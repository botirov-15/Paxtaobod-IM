create table if not exists public.student_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.app_users(id) on delete cascade,
  caption text not null default '',
  image_path text not null,
  status text not null default 'published' check (status in ('published','hidden','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_posts_feed_idx on public.student_posts(status,created_at desc);
create index if not exists student_posts_author_idx on public.student_posts(author_id,created_at desc);
create table if not exists public.student_post_likes (
  post_id uuid not null references public.student_posts(id) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create table if not exists public.student_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.student_posts(id) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists student_post_comments_idx on public.student_post_comments(post_id,created_at asc);
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.app_users(id) on delete cascade,
  blocked_id uuid not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker_id,blocked_id),
  check(blocker_id<>blocked_id)
);
create table if not exists public.admin_support_conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.app_users(id) on delete cascade,
  room_id uuid not null unique references public.chat_rooms(id) on delete cascade,
  status text not null default 'open' check(status in ('open','closed')),
  subject text not null default 'Administratorga murojaat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists admin_support_conversations_updated_idx on public.admin_support_conversations(status,updated_at desc);
alter table public.chat_messages add column if not exists forwarded_from_id uuid references public.chat_messages(id) on delete set null;
alter table public.chat_messages add column if not exists edited_at timestamptz;
alter table public.student_posts enable row level security;
alter table public.student_post_likes enable row level security;
alter table public.student_post_comments enable row level security;
alter table public.user_blocks enable row level security;
alter table public.admin_support_conversations enable row level security;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('student-posts','student-posts',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=8388608,allowed_mime_types=excluded.allowed_mime_types;

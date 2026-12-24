-- Student-created group conversations. Membership is stored in chat_members.
alter table public.chat_rooms
  drop constraint if exists chat_rooms_room_type_check;

alter table public.chat_rooms
  add constraint chat_rooms_room_type_check
  check (room_type = any (array['direct'::text, 'team'::text, 'admin_support'::text, 'group'::text]));

alter table public.chat_rooms
  add column if not exists group_name text,
  add column if not exists created_by uuid references public.app_users(id) on delete set null;

alter table public.chat_rooms
  add constraint chat_rooms_group_name_check
  check (
    (room_type = 'group' and group_name is not null and length(btrim(group_name)) between 2 and 50 and created_by is not null)
    or room_type <> 'group'
  );

create index if not exists chat_rooms_group_created_by_idx
  on public.chat_rooms(created_by, created_at desc)
  where room_type = 'group';

create index if not exists chat_members_user_room_idx
  on public.chat_members(user_id, room_id);

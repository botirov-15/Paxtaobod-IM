create or replace function public.create_zakovat_invitation(p_user_id uuid, p_team_id uuid, p_invited_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  team_row public.zakovat_teams%rowtype;
  member_count integer;
  invitation_row public.zakovat_team_invitations%rowtype;
begin
  if p_user_id is null or p_team_id is null or p_invited_user_id is null or p_user_id = p_invited_user_id then
    raise exception 'Taklif ma’lumotlari noto‘g‘ri';
  end if;
  select * into team_row from public.zakovat_teams where id = p_team_id for update;
  if not found then raise exception 'Jamoa topilmadi'; end if;
  if team_row.captain_user_id <> p_user_id or team_row.status <> 'draft' then
    raise exception 'Faqat sardor qoralamadagi jamoaga taklif yubora oladi';
  end if;
  if not exists (select 1 from public.zakovat_opt_ins where user_id = p_user_id and is_active = true) then
    raise exception 'Taklif yuborish uchun Zakovat qatnashish holatini yoqing';
  end if;
  if not exists (
    select 1 from public.app_users u
    where u.id = p_invited_user_id and u.registration_status = 'profile_completed'
      and not exists (select 1 from public.admin_accounts a where a.user_id = u.id and a.status = 'active')
  ) then raise exception 'Faqat tasdiqlangan o‘quvchini taklif qilish mumkin'; end if;
  if exists (select 1 from public.zakovat_team_members where user_id = p_invited_user_id and status = 'active') then
    raise exception 'Bu o‘quvchi boshqa jamoa tarkibida';
  end if;
  select count(*) into member_count from public.zakovat_team_members where team_id = p_team_id and status = 'active';
  if member_count >= 6 then raise exception 'Jamoada bo‘sh joy qolmagan'; end if;
  insert into public.zakovat_team_invitations(team_id,invited_user_id,invited_by,status)
  values (p_team_id,p_invited_user_id,p_user_id,'pending') returning * into invitation_row;
  insert into public.notifications(user_id,type,title,body,payload)
  values (p_invited_user_id,'zakovat_team_invitation','Zakovat jamoasiga taklif',
    'Sizni "' || team_row.name || '" jamoasiga taklif qilishdi.',
    jsonb_build_object('teamId',p_team_id,'invitationId',invitation_row.id));
  return jsonb_build_object('success',true,'invitation',jsonb_build_object('id',invitation_row.id,'status',invitation_row.status));
exception when unique_violation then raise exception 'Bu o‘quvchiga taklif avval yuborilgan';
end;
$function$;

create or replace function public.respond_zakovat_invitation(p_user_id uuid, p_invitation_id uuid, p_decision text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  invitation_team_id uuid;
  invitation_row public.zakovat_team_invitations%rowtype;
  team_row public.zakovat_teams%rowtype;
  member_count integer;
begin
  if p_decision not in ('accept','decline') or p_user_id is null or p_invitation_id is null then
    raise exception 'Taklif javobi noto‘g‘ri';
  end if;
  select team_id into invitation_team_id from public.zakovat_team_invitations
  where id = p_invitation_id and invited_user_id = p_user_id;
  if not found then raise exception 'Faol taklif topilmadi'; end if;
  select * into team_row from public.zakovat_teams where id = invitation_team_id for update;
  if not found then raise exception 'Jamoa topilmadi'; end if;
  select * into invitation_row from public.zakovat_team_invitations
  where id = p_invitation_id and invited_user_id = p_user_id and status = 'pending' for update;
  if not found then raise exception 'Faol taklif topilmadi'; end if;
  if p_decision = 'decline' then
    update public.zakovat_team_invitations set status = 'declined',responded_at = now() where id = p_invitation_id;
    return jsonb_build_object('success',true,'status','declined');
  end if;
  if team_row.status <> 'draft' then raise exception 'Jamoa takliflari yopilgan'; end if;
  if not exists (select 1 from public.app_users where id = p_user_id and registration_status = 'profile_completed') then
    raise exception 'Tasdiqlangan o‘quvchi hisobi talab qilinadi';
  end if;
  if exists (select 1 from public.zakovat_team_members where user_id = p_user_id and status = 'active') then
    raise exception 'Siz allaqachon boshqa jamoa tarkibidasiz';
  end if;
  select count(*) into member_count from public.zakovat_team_members where team_id = invitation_team_id and status = 'active';
  if member_count >= 6 then raise exception 'Jamoada bo‘sh joy qolmagan'; end if;
  insert into public.zakovat_team_members(team_id,user_id,member_role,status)
  values (invitation_team_id,p_user_id,'member','active');
  update public.zakovat_team_invitations set status = 'accepted',responded_at = now()
  where id = p_invitation_id and status = 'pending';
  update public.notifications set read_at = now()
  where user_id = p_user_id and type = 'zakovat_team_invitation'
    and payload->>'invitationId' = p_invitation_id::text;
  return jsonb_build_object('success',true,'status','accepted');
exception when unique_violation then raise exception 'Siz allaqachon boshqa jamoa tarkibidasiz';
end;
$function$;
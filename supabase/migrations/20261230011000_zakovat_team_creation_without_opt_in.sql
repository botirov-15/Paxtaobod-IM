create or replace function public.create_zakovat_team(p_user_id uuid, p_name text, p_description text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare team_row public.zakovat_teams%rowtype;
begin
  if not exists (select 1 from public.app_users where id = p_user_id and registration_status = 'profile_completed') then
    raise exception 'Tasdiqlangan o‘quvchi hisobi talab qilinadi';
  end if;
  if exists (select 1 from public.zakovat_team_members where user_id = p_user_id and status = 'active') then
    raise exception 'Siz allaqachon boshqa jamoa tarkibidasiz';
  end if;
  if char_length(trim(coalesce(p_name,''))) < 3 or char_length(trim(coalesce(p_name,''))) > 40 then
    raise exception 'Jamoa nomi 3–40 belgi bo‘lishi kerak';
  end if;
  insert into public.zakovat_teams(name,description,captain_user_id,status)
  values(trim(p_name),nullif(trim(coalesce(p_description,'')),''),p_user_id,'draft') returning * into team_row;
  insert into public.zakovat_team_members(team_id,user_id,member_role,status)
  values(team_row.id,p_user_id,'captain','active');
  return jsonb_build_object('success',true,'team',jsonb_build_object('id',team_row.id,'name',team_row.name,'status',team_row.status));
exception when unique_violation then
  raise exception 'Bu jamoa nomi band yoki siz allaqachon boshqa jamoa tarkibidasiz';
end;
$function$;

create or replace function public.submit_zakovat_team(p_user_id uuid, p_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare team_row public.zakovat_teams%rowtype; member_count integer;
begin
  select * into team_row from public.zakovat_teams where id = p_team_id for update;
  if not found then raise exception 'Jamoa topilmadi'; end if;
  if team_row.captain_user_id <> p_user_id or team_row.status <> 'draft' then
    raise exception 'Faqat sardor qoralamadagi jamoani adminga yubora oladi';
  end if;
  select count(*) into member_count from public.zakovat_team_members where team_id = p_team_id and status = 'active';
  if member_count < 3 or member_count > 6 then
    raise exception 'Jamoa tarkibida 3–6 nafar tasdiqlagan o‘quvchi bo‘lishi kerak';
  end if;
  update public.zakovat_teams set status = 'pending',updated_at = now()
  where id = p_team_id returning * into team_row;
  update public.zakovat_team_invitations set status = 'cancelled',responded_at = now()
  where team_id = p_team_id and status = 'pending';
  return jsonb_build_object('success',true,'team',jsonb_build_object('id',team_row.id,'name',team_row.name,'status',team_row.status));
end;
$function$;
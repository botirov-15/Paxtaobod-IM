create or replace function public.create_zakovat_team(
  p_user_id uuid,
  p_name text,
  p_description text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  team_row public.zakovat_teams%rowtype;
begin
  if not exists (
    select 1 from public.app_users
    where id = p_user_id and registration_status = 'profile_completed'
  ) then
    raise exception 'Tasdiqlangan o‘quvchi hisobi talab qilinadi';
  end if;

  if not exists (
    select 1 from public.zakovat_opt_ins
    where user_id = p_user_id and is_active = true
  ) then
    raise exception 'Avval Zakovatga qatnashish uchun “+” tugmasini bosing';
  end if;

  if exists (
    select 1 from public.zakovat_team_members
    where user_id = p_user_id and status = 'active'
  ) then
    raise exception 'Siz allaqachon boshqa jamoa tarkibidasiz';
  end if;

  insert into public.zakovat_teams(name,description,captain_user_id,status)
  values(trim(p_name),nullif(trim(coalesce(p_description,'')),''),p_user_id,'draft')
  returning * into team_row;

  insert into public.zakovat_team_members(team_id,user_id,member_role,status)
  values(team_row.id,p_user_id,'captain','active');

  return jsonb_build_object(
    'success',true,
    'team',jsonb_build_object('id',team_row.id,'name',team_row.name,'status',team_row.status)
  );
exception
  when unique_violation then
    raise exception 'Bu jamoa nomi band yoki siz allaqachon boshqa jamoa tarkibidasiz';
end;
$function$;

revoke all on function public.create_zakovat_team(uuid,text,text) from public, anon, authenticated;
grant execute on function public.create_zakovat_team(uuid,text,text) to service_role;

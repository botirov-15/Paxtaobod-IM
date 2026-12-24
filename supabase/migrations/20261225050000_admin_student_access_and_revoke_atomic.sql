create or replace function public.admin_set_student_access(
  p_user_id uuid,
  p_admin_id uuid,
  p_status text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  target_row public.app_users%rowtype;
begin
  if p_status not in ('blocked','profile_completed') then
    raise exception 'O‘quvchi holati noto‘g‘ri';
  end if;

  select * into target_row
  from public.app_users
  where id=p_user_id
  for update;
  if not found then raise exception 'O‘quvchi topilmadi'; end if;

  if target_row.registration_status not in ('profile_completed','blocked') then
    raise exception 'Faqat tasdiqlangan o‘quvchini bloklash yoki qayta ochish mumkin';
  end if;

  if exists(select 1 from public.admin_accounts where user_id=p_user_id and status='active') then
    raise exception 'Administrator hisobini o‘quvchilar bo‘limidan o‘zgartirib bo‘lmaydi';
  end if;

  if p_status='profile_completed' and target_row.registration_status='blocked'
    and (target_row.profile_completed_at is null
      or nullif(trim(coalesce(target_row.first_name,'')),'') is null
      or nullif(trim(coalesce(target_row.last_name,'')),'') is null
      or nullif(trim(coalesce(target_row.nickname,'')),'') is null
      or target_row.class_id is null) then
    raise exception 'Profil ma’lumotlari to‘liq tasdiqlanmagan; bu hisobni o‘quvchi sifatida ochib bo‘lmaydi';
  end if;

  if target_row.registration_status=p_status then
    return jsonb_build_object('success',true,'user',jsonb_build_object('id',p_user_id,'registration_status',p_status));
  end if;

  update public.app_users
  set registration_status=p_status,updated_at=now()
  where id=p_user_id;

  insert into public.admin_audit_logs(admin_user_id,action,entity_type,entity_id,old_values,new_values)
  values(p_admin_id,case when p_status='blocked' then 'block_student' else 'unblock_student' end,
    'app_user',p_user_id::text,jsonb_build_object('registration_status',target_row.registration_status),
    jsonb_build_object('registration_status',p_status));

  return jsonb_build_object('success',true,'user',jsonb_build_object('id',p_user_id,'registration_status',p_status));
end;
$function$;

revoke all on function public.admin_set_student_access(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.admin_set_student_access(uuid,uuid,text) to service_role;

create or replace function public.admin_revoke_account(
  p_account_id uuid,
  p_reviewer_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  account_row public.admin_accounts%rowtype;
  role_code text;
  active_super_admins integer;
begin
  select * into account_row
  from public.admin_accounts
  where id=p_account_id
  for update;
  if not found then raise exception 'Administrator hisobi topilmadi'; end if;
  if account_row.status<>'active' then raise exception 'Bu administrator hisobi faol emas'; end if;
  if account_row.user_id=p_reviewer_id then
    raise exception 'O‘zingizning administrator vakolatingizni bu yerdan bekor qila olmaysiz';
  end if;

  select code into role_code
  from public.admin_roles
  where id=account_row.role_id;
  if role_code='super_admin' then
    select count(*) into active_super_admins
    from public.admin_accounts
    where role_id=account_row.role_id and status='active';
    if active_super_admins<=1 then
      raise exception 'Oxirgi Super Admin vakolatini bekor qilib bo‘lmaydi';
    end if;
  end if;

  update public.admin_accounts
  set status='revoked',approved_by=p_reviewer_id,updated_at=now()
  where id=p_account_id;

  insert into public.admin_audit_logs(admin_user_id,action,entity_type,entity_id,old_values,new_values)
  values(p_reviewer_id,'revoke_admin_access','admin_account',p_account_id::text,
    jsonb_build_object('status','active'),jsonb_build_object('status','revoked'));

  return jsonb_build_object('success',true,'account',jsonb_build_object('id',p_account_id,'status','revoked'));
end;
$function$;

revoke all on function public.admin_revoke_account(uuid,uuid) from public, anon, authenticated;
grant execute on function public.admin_revoke_account(uuid,uuid) to service_role;
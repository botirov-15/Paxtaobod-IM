create or replace function public.admin_review_student_registration(
  p_user_id uuid,
  p_reviewer_id uuid,
  p_decision text,
  p_reason text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  user_row public.app_users%rowtype;
  next_status text;
  reviewed_at_value timestamptz := now();
  clean_reason text := nullif(trim(coalesce(p_reason,'')),'');
begin
  if p_decision not in ('approve','reject') then raise exception 'Ariza bo‘yicha qaror noto‘g‘ri'; end if;
  if p_decision='reject' and (clean_reason is null or char_length(clean_reason)>500) then
    raise exception 'Rad etish sababini 1–500 belgi oralig‘ida kiriting';
  end if;

  select * into user_row from public.app_users
  where id=p_user_id and registration_status='registration_pending'
  for update;
  if not found then raise exception 'Kutilayotgan ariza topilmadi yoki avval ko‘rib chiqilgan'; end if;

  if p_decision='approve' then
    next_status := 'profile_completed';
    update public.app_users
    set registration_status=next_status,registration_rejection_reason=null,profile_completed_at=reviewed_at_value,updated_at=reviewed_at_value
    where id=p_user_id;
  else
    next_status := 'registration_rejected';
    update public.app_users
    set registration_status=next_status,registration_rejection_reason=clean_reason,profile_completed_at=null,updated_at=reviewed_at_value
    where id=p_user_id;
  end if;

  insert into public.admin_audit_logs(
    admin_user_id,action,entity_type,entity_id,new_values,reason
  ) values (
    p_reviewer_id,
    case when p_decision='approve' then 'student_registration_approved' else 'student_registration_rejected' end,
    'app_user',
    p_user_id::text,
    jsonb_build_object('registration_status',next_status,'registration_rejection_reason',case when p_decision='reject' then clean_reason else null end),
    case when p_decision='reject' then clean_reason else null end
  );

  return jsonb_build_object(
    'success',true,
    'user',jsonb_build_object(
      'id',user_row.id,
      'first_name',user_row.first_name,
      'last_name',user_row.last_name,
      'nickname',user_row.nickname,
      'class_id',user_row.class_id,
      'registration_status',next_status,
      'registration_rejection_reason',case when p_decision='reject' then clean_reason else null end,
      'profile_completed_at',case when p_decision='approve' then reviewed_at_value else null end
    )
  );
end;
$function$;

revoke all on function public.admin_review_student_registration(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.admin_review_student_registration(uuid,uuid,text,text) to service_role;
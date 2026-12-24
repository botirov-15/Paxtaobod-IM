create or replace function public.admin_review_access_request(
  p_request_id uuid,
  p_reviewer_id uuid,
  p_decision text,
  p_role_code text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  request_row public.admin_access_requests%rowtype;
  role_row public.admin_roles%rowtype;
  next_status text;
  reviewed_at_value timestamptz := now();
begin
  if p_decision not in ('approve','reject') then
    raise exception 'Qaror noto‘g‘ri';
  end if;

  select * into request_row
  from public.admin_access_requests
  where id = p_request_id and status = 'pending'
  for update;

  if not found then
    raise exception 'Kutilayotgan administrator so‘rovi topilmadi';
  end if;

  if p_decision = 'approve' then
    if p_role_code not in ('student_manager','content_manager','test_manager','game_manager','moderator') then
      raise exception 'Beriladigan administrator roli noto‘g‘ri';
    end if;

    select * into role_row
    from public.admin_roles
    where code = p_role_code and is_active = true;

    if not found then
      raise exception 'Tanlangan administrator roli topilmadi';
    end if;

    insert into public.admin_accounts(
      user_id, role_id, status, approved_by, approved_at, updated_at
    ) values (
      request_row.user_id, role_row.id, 'active', p_reviewer_id, reviewed_at_value, reviewed_at_value
    )
    on conflict (user_id, role_id) do update set
      status = 'active',
      approved_by = excluded.approved_by,
      approved_at = excluded.approved_at,
      updated_at = excluded.updated_at;
    next_status := 'approved';
  else
    next_status := 'rejected';
  end if;

  update public.admin_access_requests
  set status = next_status, reviewed_by = p_reviewer_id, reviewed_at = reviewed_at_value
  where id = p_request_id;

  insert into public.admin_audit_logs(
    admin_user_id, action, entity_type, entity_id, new_values
  ) values (
    p_reviewer_id,
    case when p_decision = 'approve' then 'admin_access_approved' else 'admin_access_rejected' end,
    'admin_access_request',
    p_request_id::text,
    jsonb_build_object('status', next_status, 'role', case when p_decision = 'approve' then p_role_code else null end)
  );

  return jsonb_build_object(
    'success', true,
    'request', jsonb_build_object(
      'id', request_row.id,
      'user_id', request_row.user_id,
      'status', next_status,
      'reviewed_at', reviewed_at_value
    )
  );
end;
$function$;

revoke all on function public.admin_review_access_request(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_review_access_request(uuid, uuid, text, text) to service_role;
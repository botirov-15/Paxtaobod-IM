-- Collapse active administrator roles into Super Admin + scoped Helper Admin.
ALTER TABLE public.admin_accounts
  ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.admin_roles DROP CONSTRAINT IF EXISTS admin_roles_code_check;
ALTER TABLE public.admin_roles
  ADD CONSTRAINT admin_roles_code_check
  CHECK (code IN ('super_admin','student_manager','content_manager','test_manager','game_manager','moderator','helper_admin'));

INSERT INTO public.admin_roles(code,title,description,permissions,is_active)
VALUES('helper_admin','Yordamchi admin','Super admin belgilagan bo‘limlargagina kirish huquqi.','{"scoped":true}'::jsonb,true)
ON CONFLICT(code) DO UPDATE
SET title=EXCLUDED.title,description=EXCLUDED.description,permissions=EXCLUDED.permissions,is_active=true;

-- Preserve legacy helper access as individual permissions before deactivating old roles.
WITH legacy AS (
  SELECT a.user_id,bool_or(a.status='active') AS is_active,
    array_remove(ARRAY[
      CASE WHEN bool_or(r.code='student_manager') THEN 'students' END,
      CASE WHEN bool_or(r.code='student_manager') THEN 'classes' END,
      CASE WHEN bool_or(r.code='student_manager') THEN 'support' END,
      CASE WHEN bool_or(r.code='student_manager') THEN 'moderation' END,
      CASE WHEN bool_or(r.code='student_manager') THEN 'analytics' END,
      CASE WHEN bool_or(r.code='content_manager') THEN 'books' END,
      CASE WHEN bool_or(r.code='content_manager') THEN 'news' END,
      CASE WHEN bool_or(r.code='content_manager') THEN 'games' END,
      CASE WHEN bool_or(r.code='content_manager') THEN 'zakovat' END,
      CASE WHEN bool_or(r.code='test_manager') THEN 'tests' END,
      CASE WHEN bool_or(r.code='game_manager') THEN 'games' END,
      CASE WHEN bool_or(r.code='game_manager') THEN 'zakovat' END,
      CASE WHEN bool_or(r.code='moderator') THEN 'moderation' END,
      CASE WHEN bool_or(r.code='moderator') THEN 'support' END
    ],NULL) AS permissions
  FROM public.admin_accounts a
  JOIN public.admin_roles r ON r.id=a.role_id
  WHERE r.code NOT IN ('super_admin','helper_admin')
  GROUP BY a.user_id
), helper_role AS (
  SELECT id FROM public.admin_roles WHERE code='helper_admin' LIMIT 1
)
INSERT INTO public.admin_accounts(user_id,role_id,status,approved_at,permissions)
SELECT legacy.user_id,helper_role.id,
  CASE WHEN legacy.is_active THEN 'active' ELSE 'revoked' END,
  CASE WHEN legacy.is_active THEN now() ELSE NULL END,
  to_jsonb(legacy.permissions)
FROM legacy CROSS JOIN helper_role
ON CONFLICT(user_id,role_id) DO UPDATE
SET status=EXCLUDED.status,
    approved_at=COALESCE(EXCLUDED.approved_at,public.admin_accounts.approved_at),
    permissions=EXCLUDED.permissions,updated_at=now();

DELETE FROM public.admin_accounts a
USING public.admin_roles r
WHERE a.role_id=r.id AND r.code NOT IN ('super_admin','helper_admin');

UPDATE public.admin_roles
SET is_active=(code IN ('super_admin','helper_admin'))
WHERE code NOT IN ('super_admin','helper_admin');

-- Service-role-only self-enrolment with an atomic 12-helper cap.
CREATE OR REPLACE FUNCTION public.register_helper_admin(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  helper_role_id uuid;
  active_count integer;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Telegram foydalanuvchisi aniqlanmadi'; END IF;
  PERFORM pg_advisory_xact_lock(74812931::bigint);
  SELECT id INTO helper_role_id FROM public.admin_roles
  WHERE code='helper_admin' AND is_active=true;
  IF helper_role_id IS NULL THEN RAISE EXCEPTION 'Yordamchi admin roli topilmadi'; END IF;

  IF EXISTS (SELECT 1 FROM public.admin_accounts
    WHERE user_id=p_user_id AND role_id=helper_role_id AND status='active') THEN
    RETURN jsonb_build_object('success',true,'alreadyActive',true);
  END IF;

  SELECT count(*) INTO active_count FROM public.admin_accounts
  WHERE role_id=helper_role_id AND status='active';
  IF active_count>=12 THEN RAISE EXCEPTION 'Yordamchi adminlar soni 12 taga yetgan'; END IF;

  INSERT INTO public.admin_accounts(user_id,role_id,status,approved_at,permissions)
  VALUES(p_user_id,helper_role_id,'active',now(),'[]'::jsonb)
  ON CONFLICT(user_id,role_id) DO UPDATE
  SET status='active',approved_at=now(),updated_at=now(),permissions='[]'::jsonb;
  RETURN jsonb_build_object('success',true,'alreadyActive',false);
END;
$function$;

REVOKE ALL ON FUNCTION public.register_helper_admin(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_helper_admin(uuid) TO service_role;

-- Keep legacy request approval safe and limit it to the one remaining helper role.
CREATE OR REPLACE FUNCTION public.admin_review_access_request(
  p_request_id uuid,p_reviewer_id uuid,p_decision text,p_role_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  request_row public.admin_access_requests%rowtype;
  role_row public.admin_roles%rowtype;
  user_row public.app_users%rowtype;
  next_status text;
  reviewed_at_value timestamptz:=now();
  active_helpers integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_accounts aa
    JOIN public.admin_roles ar ON ar.id=aa.role_id
    WHERE aa.user_id=p_reviewer_id AND aa.status='active'
      AND ar.code='super_admin' AND ar.is_active=true
  ) THEN RAISE EXCEPTION 'Faqat Super Admin ushbu amalni bajarishi mumkin'; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('approve','reject') THEN RAISE EXCEPTION 'Qaror noto‘g‘ri'; END IF;

  SELECT * INTO request_row FROM public.admin_access_requests
  WHERE id=p_request_id AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kutilayotgan administrator so‘rovi topilmadi'; END IF;

  IF p_decision='approve' THEN
    IF p_role_code IS NULL OR p_role_code<>'helper_admin' THEN RAISE EXCEPTION 'Yordamchi admin roli tanlanishi kerak'; END IF;
    PERFORM pg_advisory_xact_lock(74812931::bigint);
    SELECT * INTO user_row FROM public.app_users WHERE id=request_row.user_id FOR UPDATE;
    IF NOT FOUND OR user_row.registration_status<>'profile_completed' THEN
      RAISE EXCEPTION 'Faqat ro‘yxatdan o‘tgan foydalanuvchiga administrator vakolati beriladi';
    END IF;
    SELECT * INTO role_row FROM public.admin_roles WHERE code='helper_admin' AND is_active=true;
    IF NOT FOUND THEN RAISE EXCEPTION 'Yordamchi admin roli topilmadi'; END IF;
    SELECT count(*) INTO active_helpers FROM public.admin_accounts
    WHERE role_id=role_row.id AND status='active';
    IF active_helpers>=12 AND NOT EXISTS (
      SELECT 1 FROM public.admin_accounts
      WHERE user_id=request_row.user_id AND role_id=role_row.id AND status='active'
    ) THEN RAISE EXCEPTION 'Yordamchi adminlar soni 12 taga yetgan'; END IF;

    INSERT INTO public.admin_accounts(user_id,role_id,status,approved_by,approved_at,updated_at,permissions)
    VALUES(request_row.user_id,role_row.id,'active',p_reviewer_id,reviewed_at_value,reviewed_at_value,'[]'::jsonb)
    ON CONFLICT(user_id,role_id) DO UPDATE SET
      status='active',approved_by=EXCLUDED.approved_by,
      approved_at=EXCLUDED.approved_at,updated_at=EXCLUDED.updated_at;
    next_status:='approved';
  ELSE
    next_status:='rejected';
  END IF;

  UPDATE public.admin_access_requests
  SET status=next_status,reviewed_by=p_reviewer_id,reviewed_at=reviewed_at_value
  WHERE id=p_request_id;

  INSERT INTO public.admin_audit_logs(admin_user_id,action,entity_type,entity_id,new_values)
  VALUES(p_reviewer_id,
    CASE WHEN p_decision='approve' THEN 'admin_access_approved' ELSE 'admin_access_rejected' END,
    'admin_access_request',p_request_id::text,
    jsonb_build_object('status',next_status,'role',CASE WHEN p_decision='approve' THEN p_role_code ELSE NULL END));

  RETURN jsonb_build_object('success',true,'request',
    jsonb_build_object('id',request_row.id,'user_id',request_row.user_id,'status',next_status,'reviewed_at',reviewed_at_value));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_review_access_request(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_access_request(uuid,uuid,text,text) TO service_role;

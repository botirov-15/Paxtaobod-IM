-- Ensure every helper administrator can receive the admin notification inbox.
ALTER TABLE public.admin_accounts
  ALTER COLUMN permissions SET DEFAULT '["notifications"]'::jsonb;

UPDATE public.admin_accounts a
SET permissions = CASE
  WHEN a.permissions ? 'notifications' THEN a.permissions
  ELSE a.permissions || '["notifications"]'::jsonb
END
FROM public.admin_roles r
WHERE r.id=a.role_id AND r.code='helper_admin' AND a.status='active';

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
  VALUES(p_user_id,helper_role_id,'active',now(),'["notifications"]'::jsonb)
  ON CONFLICT(user_id,role_id) DO UPDATE
  SET status='active',approved_at=now(),updated_at=now(),permissions='["notifications"]'::jsonb;

  RETURN jsonb_build_object('success',true,'alreadyActive',false);
END;
$function$;

REVOKE ALL ON FUNCTION public.register_helper_admin(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_helper_admin(uuid) TO service_role;

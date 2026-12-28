-- Serialize Zakovat team invitations, acceptance and submission to preserve membership limits.
CREATE OR REPLACE FUNCTION public.create_zakovat_invitation(
  p_user_id uuid,
  p_team_id uuid,
  p_invited_user_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  team_row public.zakovat_teams%rowtype;
  member_count integer;
  invitation_row public.zakovat_team_invitations%rowtype;
BEGIN
  IF p_user_id IS NULL OR p_team_id IS NULL OR p_invited_user_id IS NULL OR p_user_id = p_invited_user_id THEN
    RAISE EXCEPTION 'Taklif ma’lumotlari noto‘g‘ri';
  END IF;

  SELECT * INTO team_row FROM public.zakovat_teams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jamoa topilmadi'; END IF;
  IF team_row.captain_user_id <> p_user_id OR team_row.status <> 'draft' THEN
    RAISE EXCEPTION 'Faqat sardor qoralamadagi jamoaga taklif yubora oladi';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.zakovat_opt_ins WHERE user_id = p_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Taklif yuborish uchun Zakovat qatnashish holatini yoqing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.app_users u
    WHERE u.id = p_invited_user_id AND u.registration_status = 'profile_completed'
      AND NOT EXISTS (SELECT 1 FROM public.admin_accounts a WHERE a.user_id = u.id AND a.status = 'active')
  ) THEN
    RAISE EXCEPTION 'Faqat tasdiqlangan o‘quvchini taklif qilish mumkin';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.zakovat_opt_ins WHERE user_id = p_invited_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Bu o‘quvchi Zakovat qatnashish istagini bildirmagan';
  END IF;
  IF EXISTS (SELECT 1 FROM public.zakovat_team_members WHERE user_id = p_invited_user_id AND status = 'active') THEN
    RAISE EXCEPTION 'Bu o‘quvchi boshqa jamoa tarkibida';
  END IF;

  SELECT count(*) INTO member_count FROM public.zakovat_team_members
  WHERE team_id = p_team_id AND status = 'active';
  IF member_count >= 6 THEN RAISE EXCEPTION 'Jamoada bo‘sh joy qolmagan'; END IF;

  INSERT INTO public.zakovat_team_invitations(team_id,invited_user_id,invited_by,status)
  VALUES (p_team_id,p_invited_user_id,p_user_id,'pending')
  RETURNING * INTO invitation_row;

  RETURN jsonb_build_object('success',true,'invitation',jsonb_build_object(
    'id',invitation_row.id,'status',invitation_row.status));
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Bu o‘quvchiga taklif avval yuborilgan';
END
$function$;

CREATE OR REPLACE FUNCTION public.respond_zakovat_invitation(
  p_user_id uuid,
  p_invitation_id uuid,
  p_decision text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  invitation_team_id uuid;
  invitation_row public.zakovat_team_invitations%rowtype;
  team_row public.zakovat_teams%rowtype;
  member_count integer;
BEGIN
  IF p_decision NOT IN ('accept','decline') OR p_user_id IS NULL OR p_invitation_id IS NULL THEN
    RAISE EXCEPTION 'Taklif javobi noto‘g‘ri';
  END IF;

  -- Always lock team before invitation, matching invite and submit lock order.
  SELECT team_id INTO invitation_team_id
  FROM public.zakovat_team_invitations
  WHERE id = p_invitation_id AND invited_user_id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Faol taklif topilmadi'; END IF;

  SELECT * INTO team_row
  FROM public.zakovat_teams
  WHERE id = invitation_team_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jamoa topilmadi'; END IF;

  SELECT * INTO invitation_row
  FROM public.zakovat_team_invitations
  WHERE id = p_invitation_id AND invited_user_id = p_user_id AND status = 'pending'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Faol taklif topilmadi'; END IF;

  IF p_decision = 'decline' THEN
    UPDATE public.zakovat_team_invitations
    SET status = 'declined',responded_at = now()
    WHERE id = p_invitation_id;
    RETURN jsonb_build_object('success',true,'status','declined');
  END IF;

  IF team_row.status <> 'draft' THEN
    RAISE EXCEPTION 'Jamoa takliflari yopilgan';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.zakovat_opt_ins WHERE user_id = p_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Taklifni qabul qilish uchun avval Zakovatga qatnashish holatini yoqing';
  END IF;
  IF EXISTS (SELECT 1 FROM public.zakovat_team_members WHERE user_id = p_user_id AND status = 'active') THEN
    RAISE EXCEPTION 'Siz allaqachon boshqa jamoa tarkibidasiz';
  END IF;

  SELECT count(*) INTO member_count FROM public.zakovat_team_members
  WHERE team_id = invitation_team_id AND status = 'active';
  IF member_count >= 6 THEN RAISE EXCEPTION 'Jamoada bo‘sh joy qolmagan'; END IF;

  INSERT INTO public.zakovat_team_members(team_id,user_id,member_role,status)
  VALUES (invitation_team_id,p_user_id,'member','active');

  UPDATE public.zakovat_team_invitations
  SET status = 'accepted',responded_at = now()
  WHERE id = p_invitation_id AND status = 'pending';

  RETURN jsonb_build_object('success',true,'status','accepted');
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Siz allaqachon boshqa jamoa tarkibidasiz';
END
$function$;

CREATE OR REPLACE FUNCTION public.submit_zakovat_team(
  p_user_id uuid,
  p_team_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  team_row public.zakovat_teams%rowtype;
  member_count integer;
BEGIN
  SELECT * INTO team_row FROM public.zakovat_teams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jamoa topilmadi'; END IF;
  IF team_row.captain_user_id <> p_user_id OR team_row.status <> 'draft' THEN
    RAISE EXCEPTION 'Faqat sardor qoralamadagi jamoani adminga yubora oladi';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.zakovat_opt_ins WHERE user_id = p_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Jamoani yuborish uchun Zakovat qatnashish holatini yoqing';
  END IF;

  SELECT count(*) INTO member_count FROM public.zakovat_team_members
  WHERE team_id = p_team_id AND status = 'active';
  IF member_count < 3 OR member_count > 6 THEN
    RAISE EXCEPTION 'Jamoa tarkibida 3–6 nafar tasdiqlagan o‘quvchi bo‘lishi kerak';
  END IF;

  UPDATE public.zakovat_teams
  SET status = 'pending',updated_at = now()
  WHERE id = p_team_id
  RETURNING * INTO team_row;

  UPDATE public.zakovat_team_invitations
  SET status = 'cancelled',responded_at = now()
  WHERE team_id = p_team_id AND status = 'pending';

  RETURN jsonb_build_object('success',true,'team',jsonb_build_object(
    'id',team_row.id,'name',team_row.name,'status',team_row.status));
END
$function$;

REVOKE ALL ON FUNCTION public.create_zakovat_invitation(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_zakovat_invitation(uuid,uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.respond_zakovat_invitation(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.respond_zakovat_invitation(uuid,uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.submit_zakovat_team(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_zakovat_team(uuid,uuid) TO service_role;

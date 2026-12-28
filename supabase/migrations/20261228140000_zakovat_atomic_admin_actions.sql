-- Keep Zakovat team review and competition cancellation fully transactional.
CREATE OR REPLACE FUNCTION public.admin_review_zakovat_team(
  p_team_id uuid,
  p_decision text,
  p_admin_id uuid,
  p_note text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  team_row public.zakovat_teams%rowtype;
  active_count integer;
  room_id uuid;
  updated_team public.zakovat_teams%rowtype;
BEGIN
  IF p_decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'Jamoa qarori noto‘g‘ri';
  END IF;

  SELECT * INTO team_row
  FROM public.zakovat_teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Jamoa topilmadi';
  END IF;

  IF p_decision = 'approve' THEN
    IF team_row.status NOT IN ('pending','approved') THEN
      RAISE EXCEPTION 'Faqat kutilayotgan jamoani tasdiqlash mumkin';
    END IF;

    SELECT count(*) INTO active_count
    FROM public.zakovat_team_members
    WHERE team_id = p_team_id AND status = 'active';

    IF active_count < 3 OR active_count > 6 THEN
      RAISE EXCEPTION 'Jamoada 3–6 nafar faol a’zo bo‘lishi kerak';
    END IF;

    SELECT id INTO room_id
    FROM public.chat_rooms
    WHERE room_type = 'team' AND team_id = p_team_id
    LIMIT 1;

    IF room_id IS NULL THEN
      INSERT INTO public.chat_rooms(room_type,team_id)
      VALUES ('team',p_team_id)
      RETURNING id INTO room_id;
    END IF;

    INSERT INTO public.chat_members(room_id,user_id)
    SELECT room_id,user_id
    FROM public.zakovat_team_members
    WHERE team_id = p_team_id AND status = 'active'
    ON CONFLICT (room_id,user_id) DO NOTHING;

    IF team_row.status = 'pending' THEN
      UPDATE public.zakovat_teams
      SET status = 'approved',
          admin_note = nullif(trim(coalesce(p_note,'')),''),
          reviewed_by = p_admin_id,
          reviewed_at = now(),
          updated_at = now()
      WHERE id = p_team_id
      RETURNING * INTO updated_team;
    ELSE
      updated_team := team_row;
    END IF;

    RETURN jsonb_build_object(
      'success',true,
      'team',jsonb_build_object('id',updated_team.id,'name',updated_team.name,
        'status',updated_team.status,'admin_note',updated_team.admin_note),
      'chatRoomId',room_id
    );
  END IF;

  IF team_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Faqat kutilayotgan jamoani rad etish mumkin';
  END IF;

  UPDATE public.zakovat_teams
  SET status = 'rejected',
      admin_note = nullif(trim(coalesce(p_note,'')),''),
      reviewed_by = p_admin_id,
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_team_id
  RETURNING * INTO updated_team;

  UPDATE public.zakovat_team_members
  SET status = 'removed',left_at = now()
  WHERE team_id = p_team_id AND status = 'active';

  UPDATE public.zakovat_team_invitations
  SET status = 'cancelled',responded_at = now()
  WHERE team_id = p_team_id AND status = 'pending';

  RETURN jsonb_build_object(
    'success',true,
    'team',jsonb_build_object('id',updated_team.id,'name',updated_team.name,
      'status',updated_team.status,'admin_note',updated_team.admin_note)
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.admin_cancel_zakovat_competition(
  p_competition_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  competition_row public.zakovat_competitions%rowtype;
BEGIN
  SELECT * INTO competition_row
  FROM public.zakovat_competitions
  WHERE id = p_competition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Musobaqa topilmadi';
  END IF;
  IF competition_row.status = 'completed' THEN
    RAISE EXCEPTION 'Yakunlangan musobaqani bekor qilib bo‘lmaydi';
  END IF;
  IF competition_row.status = 'cancelled' THEN
    RETURN jsonb_build_object('success',true,'status','cancelled');
  END IF;

  UPDATE public.zakovat_question_rounds
  SET status = 'closed',closed_at = now()
  WHERE competition_id = p_competition_id AND status = 'open';

  UPDATE public.zakovat_competitions
  SET status = 'cancelled',updated_at = now()
  WHERE id = p_competition_id
  RETURNING * INTO competition_row;

  RETURN jsonb_build_object('success',true,'status',competition_row.status);
END
$function$;

REVOKE ALL ON FUNCTION public.admin_review_zakovat_team(uuid,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_zakovat_team(uuid,text,uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.admin_cancel_zakovat_competition(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_cancel_zakovat_competition(uuid) TO service_role;

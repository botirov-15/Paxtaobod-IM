-- Prevent early Zakovat finalization and derive team totals from awarded answer points.
CREATE OR REPLACE FUNCTION public.zakovat_award_competition(
  p_competition_id uuid,
  p_awarded_by uuid,
  p_results jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  c public.zakovat_competitions%rowtype;
  item jsonb;
  v_team_id uuid;
  v_place integer;
  v_points integer;
  v_stars integer;
  v_joined_count integer;
  v_result_count integer := 0;
  v_distinct_teams integer;
  v_distinct_places integer;
  total_stars integer := 0;
  member_row record;
BEGIN
  SELECT * INTO c FROM public.zakovat_competitions WHERE id=p_competition_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Musobaqa topilmadi'; END IF;
  IF c.status <> 'live' THEN RAISE EXCEPTION 'Faqat jonli musobaqani yakunlash mumkin'; END IF;
  IF c.current_question_order <> c.question_count THEN RAISE EXCEPTION 'Barcha savollar navbat bilan ochilib tugatilishi kerak'; END IF;
  IF EXISTS (SELECT 1 FROM public.zakovat_question_rounds WHERE competition_id=p_competition_id AND status='open' AND deadline_at>now()) THEN
    RAISE EXCEPTION 'Oxirgi savolning javob vaqti hali tugamagan';
  END IF;
  IF EXISTS (SELECT 1 FROM public.zakovat_answers WHERE competition_id=p_competition_id AND reviewed_at IS NULL) THEN
    RAISE EXCEPTION 'Barcha kelgan javoblar avval baholanishi kerak';
  END IF;
  SELECT count(*) INTO v_joined_count FROM public.zakovat_competition_teams
    WHERE competition_id=p_competition_id AND status='joined';
  IF jsonb_typeof(p_results)<>'array' OR jsonb_array_length(p_results)<>v_joined_count OR v_joined_count<1 THEN
    RAISE EXCEPTION 'Har bir qatnashuvchi jamoa uchun yakuniy o‘rin kiriting';
  END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(p_results) LOOP
    v_team_id := (item->>'teamId')::uuid;
    v_place := (item->>'place')::integer;
    IF v_place<1 OR v_place>v_joined_count THEN RAISE EXCEPTION 'O‘rin 1 dan % gacha bo‘lishi kerak',v_joined_count; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_results) other WHERE other<>item
      AND ((other->>'teamId')=(item->>'teamId') OR (other->>'place')=(item->>'place'))) THEN
      RAISE EXCEPTION 'Jamoa va o‘rinlar takrorlanmasligi kerak';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.zakovat_competition_teams ct
      WHERE ct.competition_id=p_competition_id AND ct.team_id=v_team_id AND ct.status='joined') THEN
      RAISE EXCEPTION 'Natijaga kiritilgan jamoa ushbu musobaqada qatnashmagan';
    END IF;
    SELECT coalesce(sum(points_awarded),0)::integer INTO v_points FROM public.zakovat_answers
      WHERE competition_id=p_competition_id AND team_id=v_team_id;
    v_stars := CASE v_place WHEN 1 THEN c.first_place_stars WHEN 2 THEN c.second_place_stars WHEN 3 THEN c.third_place_stars ELSE 0 END;
    INSERT INTO public.zakovat_results(competition_id,team_id,place,total_points,stars_per_member,awarded_at)
      VALUES(p_competition_id,v_team_id,v_place,v_points,v_stars,now())
      ON CONFLICT(competition_id,team_id) DO UPDATE SET place=excluded.place,total_points=excluded.total_points,
        stars_per_member=excluded.stars_per_member,awarded_at=excluded.awarded_at;
    IF v_stars>0 THEN
      FOR member_row IN SELECT user_id FROM public.zakovat_team_members WHERE team_id=v_team_id AND status='active' LOOP
        INSERT INTO public.star_transactions(user_id,amount,activity_type,activity_id,reason,idempotency_key,awarded_by)
          VALUES(member_row.user_id,v_stars,'zakovat',p_competition_id,
            'Zakovat musobaqasida '||v_place::text||'-o‘rin',
            'zakovat:'||p_competition_id::text||':'||v_team_id::text||':'||member_row.user_id::text,p_awarded_by)
          ON CONFLICT(idempotency_key) DO NOTHING;
        IF FOUND THEN total_stars:=total_stars+v_stars; END IF;
      END LOOP;
    END IF;
    v_result_count:=v_result_count+1;
  END LOOP;
  UPDATE public.zakovat_competitions SET status='completed',finished_at=now(),updated_at=now()
    WHERE id=p_competition_id;
  RETURN jsonb_build_object('success',true,'teamsRanked',v_result_count,'starsAwarded',total_stars,'status','completed');
END
$function$;

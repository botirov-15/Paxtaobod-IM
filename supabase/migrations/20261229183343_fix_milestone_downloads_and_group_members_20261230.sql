-- Sort the 500-star milestone board by the actual stars reached at the first crossing.
CREATE OR REPLACE FUNCTION public.get_first_500_star_achievers()
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text,
  nickname text,
  class_name text,
  stars_at_milestone bigint,
  achieved_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  WITH running_totals AS (
    SELECT st.user_id, st.created_at, st.id,
      SUM(st.amount) OVER (
        PARTITION BY st.user_id
        ORDER BY st.created_at, st.id
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ) AS total_stars
    FROM public.star_transactions st
  ), first_crossing AS (
    SELECT DISTINCT ON (rt.user_id)
      rt.user_id, rt.created_at, rt.total_stars
    FROM running_totals rt
    WHERE rt.total_stars >= 500
    ORDER BY rt.user_id, rt.created_at, rt.id
  )
  SELECT u.id, u.first_name, u.last_name, u.nickname, c.name,
         fc.total_stars, fc.created_at
  FROM first_crossing fc
  JOIN public.app_users u ON u.id = fc.user_id
  LEFT JOIN public.classes c ON c.id = u.class_id
  WHERE u.registration_status = 'profile_completed'
  ORDER BY fc.total_stars DESC, fc.created_at ASC, fc.user_id
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.get_first_500_star_achievers() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_first_500_star_achievers() TO service_role;

-- Allow a group creator to add additional accepted friends to an existing group.
CREATE OR REPLACE FUNCTION public.add_student_group_members(
  p_user_id uuid,
  p_room_id uuid,
  p_member_ids uuid[]
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  room_row public.chat_rooms%ROWTYPE;
  member_count integer;
  requested_count integer;
BEGIN
  IF p_user_id IS NULL OR p_room_id IS NULL OR p_member_ids IS NULL
     OR cardinality(p_member_ids) < 1 OR cardinality(p_member_ids) > 19
     OR array_position(p_member_ids, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Guruhga 1–19 nafar do‘st tanlang';
  END IF;

  SELECT count(DISTINCT requested.member_id) INTO requested_count
  FROM unnest(p_member_ids) AS requested(member_id);
  IF requested_count <> cardinality(p_member_ids)
     OR p_user_id = ANY(p_member_ids) THEN
    RAISE EXCEPTION 'Guruh a’zolari ro‘yxati noto‘g‘ri';
  END IF;

  SELECT * INTO room_row
  FROM public.chat_rooms
  WHERE id = p_room_id AND room_type = 'group'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Guruh chat topilmadi'; END IF;
  IF room_row.created_by IS DISTINCT FROM p_user_id
     OR NOT EXISTS (
       SELECT 1 FROM public.chat_members
       WHERE room_id = p_room_id AND user_id = p_user_id
     ) THEN
    RAISE EXCEPTION 'Faqat guruh a’zosi bo‘lgan yaratuvchi yangi a’zo qo‘sha oladi';
  END IF;

  SELECT count(*) INTO member_count
  FROM public.chat_members
  WHERE room_id = p_room_id;
  IF member_count + requested_count > 20 THEN
    RAISE EXCEPTION 'Guruhda bo‘sh joy qolmagan';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(p_member_ids) AS requested(member_id)
    JOIN public.chat_members cm
      ON cm.room_id = p_room_id AND cm.user_id = requested.member_id
  ) THEN
    RAISE EXCEPTION 'Tanlangan o‘quvchilardan biri guruhda allaqachon bor';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_member_ids) AS requested(member_id)
    LEFT JOIN public.app_users u ON u.id = requested.member_id
    LEFT JOIN public.admin_accounts a ON a.user_id = requested.member_id AND a.status = 'active'
    WHERE u.id IS NULL OR u.registration_status <> 'profile_completed' OR a.user_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Guruhga faqat tasdiqlangan o‘quvchilarni qo‘shish mumkin';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_member_ids) AS requested(member_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.friend_requests fr
      WHERE fr.status = 'accepted'
        AND ((fr.sender_id = p_user_id AND fr.receiver_id = requested.member_id)
          OR (fr.receiver_id = p_user_id AND fr.sender_id = requested.member_id))
    )
  ) THEN
    RAISE EXCEPTION 'Guruhga faqat tasdiqlangan do‘stlaringizni qo‘sha olasiz';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_member_ids) AS requested(member_id)
    JOIN public.user_blocks b
      ON (b.blocker_id = p_user_id AND b.blocked_id = requested.member_id)
      OR (b.blocker_id = requested.member_id AND b.blocked_id = p_user_id)
  ) THEN
    RAISE EXCEPTION 'Bloklangan foydalanuvchini guruhga qo‘shib bo‘lmaydi';
  END IF;

  INSERT INTO public.chat_members(room_id, user_id)
  SELECT p_room_id, requested.member_id
  FROM unnest(p_member_ids) AS requested(member_id);

  RETURN jsonb_build_object('success', true, 'added', requested_count);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Tanlangan o‘quvchilardan biri guruhda allaqachon bor';
END;
$$;

REVOKE ALL ON FUNCTION public.add_student_group_members(uuid, uuid, uuid[]) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_student_group_members(uuid, uuid, uuid[]) TO service_role;

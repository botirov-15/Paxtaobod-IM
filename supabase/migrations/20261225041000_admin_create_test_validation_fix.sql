create or replace function public.admin_create_test(
  p_admin_id uuid,
  p_title text,
  p_description text,
  p_class_id uuid,
  p_subject_id uuid,
  p_duration_seconds integer,
  p_reward_stars integer,
  p_questions jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  new_test_id uuid;
  question_item jsonb;
  question_index integer := 0;
  option_count integer;
  option_item jsonb;
begin
  if p_title is null or char_length(trim(p_title)) < 3 or char_length(trim(p_title)) > 180 then
    raise exception 'Test nomi 3–180 belgi bo‘lishi kerak';
  end if;
  if not exists(select 1 from public.classes where id=p_class_id and is_active=true) then
    raise exception 'Tanlangan sinf faol emas yoki topilmadi';
  end if;
  if not exists(select 1 from public.subjects where id=p_subject_id and is_active=true) then
    raise exception 'Tanlangan fan faol emas yoki topilmadi';
  end if;
  if p_duration_seconds is null or p_duration_seconds < 0 or p_duration_seconds > 14400 then
    raise exception 'Test vaqti noto‘g‘ri';
  end if;
  if p_reward_stars is null or p_reward_stars < 0 or p_reward_stars > 100 then
    raise exception 'Test mukofoti noto‘g‘ri';
  end if;
  if coalesce(jsonb_typeof(p_questions),'') <> 'array' or jsonb_array_length(p_questions) < 1 or jsonb_array_length(p_questions) > 100 then
    raise exception 'Testda 1–100 ta savol bo‘lishi kerak';
  end if;

  insert into public.tests(title,description,class_id,subject_id,duration_seconds,reward_stars,status,created_by)
  values(trim(p_title),nullif(trim(coalesce(p_description,'')),''),p_class_id,p_subject_id,nullif(p_duration_seconds,0),p_reward_stars,'draft',p_admin_id)
  returning id into new_test_id;

  for question_item in select value from jsonb_array_elements(p_questions) loop
    question_index := question_index + 1;
    if char_length(trim(coalesce(question_item->>'questionText',''))) < 5
      or char_length(trim(question_item->>'questionText')) > 2000
      or coalesce(jsonb_typeof(question_item->'options'),'') <> 'array' then
      raise exception 'Savol matni yoki variantlari noto‘g‘ri';
    end if;
    option_count := jsonb_array_length(question_item->'options');
    if option_count < 2 or option_count > 6 then
      raise exception 'Savolda 2–6 ta javob varianti bo‘lishi kerak';
    end if;
    for option_item in select value from jsonb_array_elements(question_item->'options') loop
      if char_length(trim(coalesce(option_item #>> '{}',''))) < 1 or char_length(trim(option_item #>> '{}')) > 300 then
        raise exception 'Javob varianti noto‘g‘ri';
      end if;
    end loop;
    if coalesce(question_item->>'correctOptionIndex','') !~ '^[0-5]$'
      or (question_item->>'correctOptionIndex')::integer >= option_count then
      raise exception 'To‘g‘ri javob varianti noto‘g‘ri';
    end if;

    insert into public.test_questions(test_id,question_text,options,correct_option_index,explanation,sort_order)
    values(
      new_test_id,
      trim(question_item->>'questionText'),
      question_item->'options',
      (question_item->>'correctOptionIndex')::smallint,
      nullif(trim(coalesce(question_item->>'explanation','')),''),
      question_index
    );
  end loop;

  return jsonb_build_object('id',new_test_id,'title',trim(p_title),'status','draft','question_count',question_index);
end;
$function$;

revoke all on function public.admin_create_test(uuid,text,text,uuid,uuid,integer,integer,jsonb) from public, anon, authenticated;
grant execute on function public.admin_create_test(uuid,text,text,uuid,uuid,integer,integer,jsonb) to service_role;
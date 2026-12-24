create or replace function public.admin_delete_zakovat_question(
  p_question_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  question_row public.zakovat_questions%rowtype;
  competition_row public.zakovat_competitions%rowtype;
  remaining_count integer;
begin
  select * into question_row
  from public.zakovat_questions
  where id=p_question_id
  for update;
  if not found then raise exception 'Savol topilmadi'; end if;

  select * into competition_row
  from public.zakovat_competitions
  where id=question_row.competition_id
  for update;
  if not found or competition_row.status not in ('draft','registration','ready') then
    raise exception 'Musobaqa boshlanganidan keyin savol o‘chirib bo‘lmaydi';
  end if;

  delete from public.zakovat_questions where id=p_question_id;

  update public.zakovat_questions
  set sort_order=sort_order+1000
  where competition_id=question_row.competition_id;

  with ordered as (
    select id,row_number() over(order by sort_order,id)::integer as next_order
    from public.zakovat_questions
    where competition_id=question_row.competition_id
  )
  update public.zakovat_questions q
  set sort_order=ordered.next_order
  from ordered
  where q.id=ordered.id;

  select count(*) into remaining_count
  from public.zakovat_questions
  where competition_id=question_row.competition_id;

  return jsonb_build_object(
    'success',true,
    'competitionId',question_row.competition_id,
    'remainingQuestions',remaining_count,
    'imagePath',question_row.image_path
  );
end;
$function$;

revoke all on function public.admin_delete_zakovat_question(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_zakovat_question(uuid) to service_role;
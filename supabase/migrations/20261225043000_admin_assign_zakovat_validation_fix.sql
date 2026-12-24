create or replace function public.admin_assign_zakovat_teams(
  p_competition_id uuid,
  p_team_ids uuid[]
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  competition_row public.zakovat_competitions%rowtype;
  selected_count integer;
  approved_count integer;
begin
  select * into competition_row
  from public.zakovat_competitions
  where id = p_competition_id
  for update;

  if not found then raise exception 'Musobaqa topilmadi'; end if;
  if competition_row.status not in ('draft','registration','ready') then
    raise exception 'Boshlangan musobaqa tarkibini o‘zgartirib bo‘lmaydi';
  end if;

  selected_count := coalesce(array_length(p_team_ids,1),0);
  if selected_count < competition_row.min_teams or selected_count > competition_row.max_teams then
    raise exception 'Musobaqaga belgilangan miqdorda jamoa tanlang';
  end if;
  if (select count(distinct chosen.team_id) from unnest(p_team_ids) as chosen(team_id)) <> selected_count then
    raise exception 'Jamoa takroran tanlangan';
  end if;

  select count(*) into approved_count
  from public.zakovat_teams
  where id = any(p_team_ids) and status = 'approved';
  if approved_count <> selected_count then
    raise exception 'Faqat admin tasdiqlagan jamoalarni tanlash mumkin';
  end if;

  delete from public.zakovat_competition_teams where competition_id = p_competition_id;
  insert into public.zakovat_competition_teams(competition_id,team_id,status)
  select p_competition_id, chosen.team_id, 'joined'
  from unnest(p_team_ids) as chosen(team_id);

  update public.zakovat_competitions set status='ready',updated_at=now()
  where id=p_competition_id;

  return jsonb_build_object('success',true,'competitionId',p_competition_id,'teamCount',selected_count,'status','ready');
end;
$function$;

revoke all on function public.admin_assign_zakovat_teams(uuid,uuid[]) from public, anon, authenticated;
grant execute on function public.admin_assign_zakovat_teams(uuid,uuid[]) to service_role;
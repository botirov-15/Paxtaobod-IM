-- Serialize active-member inserts per team and enforce the six-member cap in the database.
create or replace function public.enforce_zakovat_team_member_limit()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  active_count integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  perform 1
    from public.zakovat_teams
    where id = new.team_id
    for update;

  if not found then
    raise exception 'Zakovat jamoasi topilmadi';
  end if;

  select count(*) into active_count
    from public.zakovat_team_members
    where team_id = new.team_id
      and status = 'active'
      and (tg_op = 'INSERT' or id <> new.id);

  if active_count >= 6 then
    raise exception 'Jamoada ko‘pi bilan 6 nafar faol a’zo bo‘lishi mumkin';
  end if;

  return new;
end;
$$;

drop trigger if exists zakovat_team_member_limit_trigger on public.zakovat_team_members;
create trigger zakovat_team_member_limit_trigger
before insert or update of team_id, status
on public.zakovat_team_members
for each row
execute function public.enforce_zakovat_team_member_limit();

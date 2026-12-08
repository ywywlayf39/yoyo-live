-- Stamp PK start time with the database clock when the scheduled battle actually becomes active.
-- This keeps both participants on the same five-minute round, regardless of when a device joins.
alter table public.yoyo_battles
  add column if not exists started_at timestamptz;

create or replace function public.yoyo_battle_stamp_start()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    new.started_at := coalesce(new.started_at, now());
    new.ends_at := new.started_at + interval '5 minutes';
    new.duration_minutes := 5;
  end if;
  return new;
end;
$function$;

drop trigger if exists yoyo_battle_stamp_start on public.yoyo_battles;
create trigger yoyo_battle_stamp_start
before update of status on public.yoyo_battles
for each row
execute function public.yoyo_battle_stamp_start();

-- PK forfeits: leaving an active live room loses the current battle.
-- If the battle is still pending, end it without declaring a winner.
create or replace function public.yoyo_battle_interrupt_for_host(p_room_name text)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_count integer := 0;
  v_rows integer := 0;
begin
  if v_user is null then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;
  if p_room_name is null or length(p_room_name) > 128 then
    raise exception 'غرفة البث غير صحيحة';
  end if;

  select r.host_id into v_host
  from public.live_rooms r
  where r.room_name = p_room_name
  for update;

  if not found or v_host <> v_user then
    raise exception 'لا تملك صلاحية إنهاء هذا البث';
  end if;

  update public.yoyo_battles b
  set status = 'completed',
      result = case
        when b.room_a = p_room_name and b.host_a_id = v_user then 'host_b'
        when b.room_b = p_room_name and b.host_b_id = v_user then 'host_a'
        else 'no_result'
      end,
      ends_at = least(coalesce(b.ends_at, now()), now()),
      finished_at = now()
  where b.status = 'active'
    and (
      (b.host_a_id = v_user and b.room_a = p_room_name)
      or (b.host_b_id = v_user and b.room_b = p_room_name)
    );

  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  update public.yoyo_battles b
  set status = 'interrupted',
      result = 'no_result',
      finished_at = now()
  where b.status = 'pending'
    and (
      (b.host_a_id = v_user and b.room_a = p_room_name)
      or (b.host_b_id = v_user and b.room_b = p_room_name)
    );

  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;
  return v_count;
end;
$function$;

revoke all on function public.yoyo_battle_interrupt_for_host(text) from public, anon;
grant execute on function public.yoyo_battle_interrupt_for_host(text) to authenticated;

-- Also enforce forfeits when a room is ended by any server/admin path,
-- not only when the app explicitly calls the RPC before leaving.
create or replace function private.yoyo_battle_forfeit_on_room_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.status = 'live' and new.status <> 'live' then
    update public.yoyo_battles b
    set status = 'completed',
        result = case
          when b.room_a = new.room_name and b.host_a_id = new.host_id then 'host_b'
          when b.room_b = new.room_name and b.host_b_id = new.host_id then 'host_a'
          else 'no_result'
        end,
        ends_at = least(coalesce(b.ends_at, now()), now()),
        finished_at = now()
    where b.status = 'active'
      and (
        (b.room_a = new.room_name and b.host_a_id = new.host_id)
        or (b.room_b = new.room_name and b.host_b_id = new.host_id)
      );

    update public.yoyo_battles b
    set status = 'interrupted',
        result = 'no_result',
        finished_at = now()
    where b.status = 'pending'
      and (
        (b.room_a = new.room_name and b.host_a_id = new.host_id)
        or (b.room_b = new.room_name and b.host_b_id = new.host_id)
      );
  end if;
  return new;
end;
$function$;

revoke all on function private.yoyo_battle_forfeit_on_room_end() from public, anon, authenticated;
drop trigger if exists yoyo_battle_forfeit_when_live_room_ends on public.live_rooms;
create trigger yoyo_battle_forfeit_when_live_room_ends
after update of status on public.live_rooms
for each row
execute function private.yoyo_battle_forfeit_on_room_end();

-- If a host disappears without a clean shutdown, the still-live opponent wins.
-- If both rooms disappear, keep the result neutral rather than inventing a winner.
create or replace function public.yoyo_battle_refresh()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_count integer := 0;
  v_rows integer := 0;
begin
  if v_user is null then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  update public.yoyo_battles
  set status = 'expired', result = 'no_result', finished_at = now()
  where status = 'pending'
    and expires_at <= now()
    and (host_a_id = v_user or host_b_id = v_user);
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  update public.yoyo_battles
  set status = 'completed',
      result = case
        when score_a > score_b then 'host_a'
        when score_b > score_a then 'host_b'
        else 'draw'
      end,
      finished_at = now()
  where status = 'active'
    and ends_at <= now()
    and (host_a_id = v_user or host_b_id = v_user);
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  update public.yoyo_battles b
  set status = case
        when exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_a and r.host_id = b.host_a_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) and not exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_b and r.host_id = b.host_b_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) then 'completed'
        when exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_b and r.host_id = b.host_b_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) and not exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_a and r.host_id = b.host_a_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) then 'completed'
        else 'interrupted'
      end,
      result = case
        when exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_a and r.host_id = b.host_a_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) and not exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_b and r.host_id = b.host_b_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) then 'host_a'
        when exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_b and r.host_id = b.host_b_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) and not exists (
          select 1 from public.live_rooms r
          where r.room_name = b.room_a and r.host_id = b.host_a_id
            and r.status = 'live'
            and r.last_heartbeat_at > now() - interval '45 seconds'
        ) then 'host_b'
        else 'no_result'
      end,
      ends_at = least(coalesce(b.ends_at, now()), now()),
      finished_at = now()
  where b.status = 'active'
    and (b.host_a_id = v_user or b.host_b_id = v_user)
    and (
      not exists (
        select 1 from public.live_rooms r
        where r.room_name = b.room_a and r.host_id = b.host_a_id
          and r.status = 'live'
          and r.last_heartbeat_at > now() - interval '45 seconds'
      )
      or not exists (
        select 1 from public.live_rooms r
        where r.room_name = b.room_b and r.host_id = b.host_b_id
          and r.status = 'live'
          and r.last_heartbeat_at > now() - interval '45 seconds'
      )
    );

  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;
  return v_count;
end;
$function$;

revoke all on function public.yoyo_battle_refresh() from public, anon;
grant execute on function public.yoyo_battle_refresh() to authenticated;

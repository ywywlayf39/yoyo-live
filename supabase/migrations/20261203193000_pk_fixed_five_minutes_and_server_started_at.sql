-- PK uses one fixed five-minute round while the core two-room media flow is stabilized.
alter table public.live_rooms
  add column if not exists started_at timestamptz;

update public.live_rooms
set started_at = coalesce(started_at, created_at, now())
where started_at is null;

alter table public.live_rooms
  alter column started_at set default now(),
  alter column started_at set not null;

alter table public.yoyo_battles
  alter column duration_minutes set default 5;

create or replace function public.yoyo_battle_respond(p_battle_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_battle public.yoyo_battles%rowtype;
  v_start timestamptz;
  v_duration integer := 5;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select * into v_battle from public.yoyo_battles where id = p_battle_id for update;
  if not found or v_battle.host_b_id <> v_user then
    raise exception 'دعوة التحدي غير موجودة أو ليست موجهة إليك';
  end if;
  if v_battle.status <> 'pending' then raise exception 'هذه الدعوة لم تعد متاحة'; end if;
  if v_battle.expires_at <= now() then
    update public.yoyo_battles set status = 'expired', result = 'no_result', finished_at = now() where id = p_battle_id;
    return jsonb_build_object('status', 'expired');
  end if;
  if not p_accept then
    update public.yoyo_battles set status = 'rejected', responded_at = now(), finished_at = now(), result = 'no_result' where id = p_battle_id;
    return jsonb_build_object('status', 'rejected');
  end if;
  if private.yoyo_is_user_suspended(v_battle.host_a_id) or private.yoyo_is_user_suspended(v_battle.host_b_id) then
    raise exception 'لا يمكن قبول التحدي لحساب موقوف';
  end if;
  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = v_battle.host_a_id and b.blocked_id = v_battle.host_b_id)
       or (b.blocker_id = v_battle.host_b_id and b.blocked_id = v_battle.host_a_id)
  ) then raise exception 'لا يمكن بدء التحدي بين حسابين محظورين'; end if;
  if not exists (
    select 1 from public.live_rooms r where r.room_name = v_battle.room_a and r.host_id = v_battle.host_a_id
      and r.status = 'live' and r.last_heartbeat_at > now() - interval '45 seconds'
  ) or not exists (
    select 1 from public.live_rooms r where r.room_name = v_battle.room_b and r.host_id = v_battle.host_b_id
      and r.status = 'live' and r.last_heartbeat_at > now() - interval '45 seconds'
  ) then
    update public.yoyo_battles set status = 'interrupted', result = 'no_result', responded_at = now(), finished_at = now()
    where id = p_battle_id;
    return jsonb_build_object('status', 'interrupted');
  end if;
  v_start := now() + interval '10 seconds';
  update public.yoyo_battles
  set status = 'scheduled', responded_at = now(), starts_at = v_start,
      duration_minutes = 5, ends_at = v_start + interval '5 minutes'
  where id = p_battle_id;
  return jsonb_build_object('status', 'scheduled', 'starts_at', v_start,
    'ends_at', v_start + interval '5 minutes', 'duration_minutes', 5);
end;
$function$;

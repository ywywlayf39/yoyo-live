-- Repair PK duration voting and keep the database state aligned with the app.
alter table public.yoyo_battles
  add column if not exists duration_minutes integer not null default 30;

alter table public.yoyo_battles
  alter column duration_minutes set default 30;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.yoyo_battles'::regclass
      and conname = 'yoyo_battles_duration_minutes_check'
  ) then
    alter table public.yoyo_battles
      add constraint yoyo_battles_duration_minutes_check
      check (duration_minutes in (5, 10, 15, 20, 30));
  end if;
end $$;

create table if not exists public.yoyo_battle_duration_votes (
  battle_id uuid not null references public.yoyo_battles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  duration_minutes integer not null check (duration_minutes in (5, 10, 15, 20, 30)),
  created_at timestamptz not null default now(),
  primary key (battle_id, user_id)
);

alter table public.yoyo_battle_duration_votes enable row level security;
revoke all on public.yoyo_battle_duration_votes from public, anon, authenticated;

drop policy if exists "Battle participants can view their battles" on public.yoyo_battles;
drop policy if exists "Battle hosts and live room viewers can view battles" on public.yoyo_battles;
create policy "Battle hosts and live room viewers can view battles"
on public.yoyo_battles
for select to authenticated
using (
  auth.uid() in (host_a_id, host_b_id)
  or exists (
    select 1 from public.live_room_viewers v
    where v.user_id = auth.uid()
      and v.room_name in (room_a, room_b)
      and v.last_seen_at > now() - interval '45 seconds'
  )
);

create or replace function public.yoyo_battle_vote_duration(p_battle_id uuid, p_duration_minutes integer)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_battle public.yoyo_battles%rowtype;
  v_count integer;
  v_tally jsonb;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  if p_duration_minutes not in (5,10,15,20,30) then raise exception 'المدة المختارة غير صحيحة'; end if;

  select * into v_battle from public.yoyo_battles where id=p_battle_id for update;
  if not found or v_battle.status <> 'pending' or v_battle.expires_at <= now() then
    raise exception 'التصويت متاح قبل بدء التحدي فقط';
  end if;

  if not (
    v_user in (v_battle.host_a_id, v_battle.host_b_id)
    or exists (
      select 1 from public.live_room_viewers v
      where v.user_id=v_user and v.room_name in (v_battle.room_a,v_battle.room_b)
        and v.last_seen_at > now() - interval '45 seconds'
    )
  ) then raise exception 'التصويت متاح لمشاهدي البثين فقط'; end if;

  insert into public.yoyo_battle_duration_votes(battle_id,user_id,duration_minutes)
  values (p_battle_id,v_user,p_duration_minutes)
  on conflict (battle_id,user_id) do update
    set duration_minutes=excluded.duration_minutes, created_at=now();

  select count(*) into v_count from public.yoyo_battle_duration_votes where battle_id=p_battle_id;
  select coalesce(jsonb_object_agg(duration_minutes::text,votes),'{}'::jsonb) into v_tally
  from (
    select duration_minutes,count(*)::integer votes
    from public.yoyo_battle_duration_votes
    where battle_id=p_battle_id group by duration_minutes
  ) counts;

  return jsonb_build_object('votes',v_count,'my_vote',p_duration_minutes,'tally',v_tally);
end;
$function$;

create or replace function public.yoyo_battle_get_duration_tally(p_battle_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_battle public.yoyo_battles%rowtype;
  v_tally jsonb;
  v_my_vote integer;
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select * into v_battle from public.yoyo_battles where id=p_battle_id;
  if not found then raise exception 'التحدي غير موجود'; end if;

  if not (
    v_user in (v_battle.host_a_id,v_battle.host_b_id)
    or exists (
      select 1 from public.live_room_viewers v
      where v.user_id=v_user and v.room_name in (v_battle.room_a,v_battle.room_b)
        and v.last_seen_at > now() - interval '45 seconds'
    )
  ) then raise exception 'غير مسموح بعرض تصويت هذا التحدي'; end if;

  select coalesce(jsonb_object_agg(duration_minutes::text,votes),'{}'::jsonb) into v_tally
  from (
    select duration_minutes,count(*)::integer votes
    from public.yoyo_battle_duration_votes where battle_id=p_battle_id group by duration_minutes
  ) q;

  select duration_minutes into v_my_vote
  from public.yoyo_battle_duration_votes where battle_id=p_battle_id and user_id=v_user;

  return jsonb_build_object('tally',v_tally,'my_vote',v_my_vote);
end;
$function$;

create or replace function public.yoyo_battle_respond(p_battle_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_battle public.yoyo_battles%rowtype;
  v_start timestamptz;
  v_duration integer;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select * into v_battle from public.yoyo_battles where id=p_battle_id for update;
  if not found or v_battle.host_b_id<>v_user then raise exception 'دعوة التحدي غير موجودة أو ليست موجهة إليك'; end if;
  if v_battle.status<>'pending' then raise exception 'هذه الدعوة لم تعد متاحة'; end if;

  if v_battle.expires_at<=now() then
    update public.yoyo_battles set status='expired',result='no_result',finished_at=now() where id=p_battle_id;
    return jsonb_build_object('status','expired');
  end if;

  if not p_accept then
    update public.yoyo_battles set status='rejected',responded_at=now(),finished_at=now(),result='no_result' where id=p_battle_id;
    return jsonb_build_object('status','rejected');
  end if;

  if private.yoyo_is_user_suspended(v_battle.host_a_id) or private.yoyo_is_user_suspended(v_battle.host_b_id) then
    raise exception 'لا يمكن قبول التحدي لحساب موقوف';
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id=v_battle.host_a_id and b.blocked_id=v_battle.host_b_id)
       or (b.blocker_id=v_battle.host_b_id and b.blocked_id=v_battle.host_a_id)
  ) then raise exception 'لا يمكن قبول التحدي بين حسابين محظورين'; end if;

  if not exists (
    select 1 from public.live_rooms r
    where r.room_name=v_battle.room_a and r.host_id=v_battle.host_a_id
      and r.status='live' and r.last_heartbeat_at>now()-interval '45 seconds'
  ) or not exists (
    select 1 from public.live_rooms r
    where r.room_name=v_battle.room_b and r.host_id=v_battle.host_b_id
      and r.status='live' and r.last_heartbeat_at>now()-interval '45 seconds'
  ) then
    update public.yoyo_battles set status='interrupted',result='no_result',responded_at=now(),finished_at=now() where id=p_battle_id;
    return jsonb_build_object('status','interrupted');
  end if;

  select duration_minutes into v_duration
  from (
    select duration_minutes,count(*) as vote_count
    from public.yoyo_battle_duration_votes where battle_id=p_battle_id group by duration_minutes
  ) votes
  order by vote_count desc,duration_minutes desc
  limit 1;

  v_duration:=coalesce(v_duration,v_battle.duration_minutes,30);
  if v_duration not in (5,10,15,20,30) then v_duration:=30; end if;
  v_start:=now()+interval '10 seconds';

  update public.yoyo_battles
  set status='active',responded_at=now(),starts_at=v_start,
      duration_minutes=v_duration,ends_at=v_start+make_interval(mins=>v_duration)
  where id=p_battle_id;

  return jsonb_build_object(
    'status','active','starts_at',v_start,
    'ends_at',v_start+make_interval(mins=>v_duration),
    'duration_minutes',v_duration
  );
end;
$function$;

revoke all on function public.yoyo_battle_vote_duration(uuid,integer) from public,anon;
revoke all on function public.yoyo_battle_get_duration_tally(uuid) from public,anon;
revoke all on function public.yoyo_battle_respond(uuid,boolean) from public,anon;
grant execute on function public.yoyo_battle_vote_duration(uuid,integer) to authenticated;
grant execute on function public.yoyo_battle_get_duration_tally(uuid) to authenticated;
grant execute on function public.yoyo_battle_respond(uuid,boolean) to authenticated;

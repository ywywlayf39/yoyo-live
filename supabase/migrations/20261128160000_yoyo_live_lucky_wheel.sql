-- Shared live-room lucky wheel. Entries are funded by normal gifts to the host;
-- the host keeps the existing 70% points share. Winners receive cosmetic items only.
create table if not exists public.yoyo_live_lucky_rounds (
  id uuid primary key default gen_random_uuid(),
  room_name text not null,
  status text not null default 'running' check (status in ('running','completed')),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null default (now() + interval '30 seconds'),
  winner_id uuid references auth.users(id) on delete set null,
  reward_id text references public.yoyo_lucky_rewards(id),
  total_coins bigint not null default 0 check (total_coins >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.yoyo_live_lucky_entries (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.yoyo_live_lucky_rounds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  gift_transfer_id uuid not null unique references public.gift_transfers(id) on delete restrict,
  coins_contributed bigint not null check (coins_contributed > 0),
  created_at timestamptz not null default now()
);

create index if not exists yoyo_live_lucky_rounds_room_created_idx
  on public.yoyo_live_lucky_rounds(room_name, created_at desc);
create index if not exists yoyo_live_lucky_entries_round_created_idx
  on public.yoyo_live_lucky_entries(round_id, created_at);
create index if not exists yoyo_live_lucky_entries_user_idx
  on public.yoyo_live_lucky_entries(user_id, round_id);

alter table public.yoyo_live_lucky_rounds enable row level security;
alter table public.yoyo_live_lucky_entries enable row level security;
revoke all on public.yoyo_live_lucky_rounds, public.yoyo_live_lucky_entries from anon, authenticated, public;

create or replace function private.yoyo_finalize_live_lucky_round(p_round_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_round public.yoyo_live_lucky_rounds%rowtype;
  v_total bigint;
  v_ticket numeric;
  v_winner uuid;
  v_reward public.yoyo_lucky_rewards%rowtype;
begin
  select * into v_round
  from public.yoyo_live_lucky_rounds
  where id = p_round_id
  for update;

  if not found or v_round.status <> 'running' or v_round.ends_at > clock_timestamp() then
    return;
  end if;

  select coalesce(sum(coins_contributed),0) into v_total
  from public.yoyo_live_lucky_entries
  where round_id = p_round_id;

  if v_total > 0 then
    v_ticket := random() * v_total;
    select user_id into v_winner
    from (
      select user_id,
        sum(coins_contributed) over (order by created_at, id) as running_total
      from public.yoyo_live_lucky_entries
      where round_id = p_round_id
    ) weighted
    where running_total > v_ticket
    order by running_total
    limit 1;

    select * into v_reward
    from public.yoyo_lucky_rewards
    where active = true
    order by -ln(greatest(random(), 0.0000000001)) / weight
    limit 1;

    if v_winner is not null and v_reward.id is not null then
      insert into public.yoyo_lucky_inventory(user_id,reward_id,quantity,updated_at)
      values (v_winner,v_reward.id,1,now())
      on conflict (user_id,reward_id)
      do update set quantity = public.yoyo_lucky_inventory.quantity + 1, updated_at = now();
    end if;
  end if;

  update public.yoyo_live_lucky_rounds
  set status='completed', winner_id=v_winner, reward_id=v_reward.id, total_coins=v_total
  where id=p_round_id;
end;
$function$;

revoke all on function private.yoyo_finalize_live_lucky_round(uuid) from public, anon;
grant execute on function private.yoyo_finalize_live_lucky_round(uuid) to authenticated;

create or replace function public.yoyo_live_lucky_state(p_room_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_round public.yoyo_live_lucky_rounds%rowtype;
  v_round_json jsonb;
  v_people jsonb;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول'; end if;
  if not exists (
    select 1 from public.live_rooms r
    where r.room_name=p_room_name and r.status='live'
      and (r.host_id=v_user or exists (
        select 1 from public.live_room_viewers v
        where v.room_name=p_room_name and v.user_id=v_user
          and v.joined_at > now()-interval '2 hours'
      ))
  ) then raise exception 'يجب دخول البث المباشر أولًا'; end if;

  select * into v_round
  from public.yoyo_live_lucky_rounds
  where room_name=p_room_name and status='running'
  order by created_at desc limit 1;

  if found and v_round.ends_at <= clock_timestamp() then
    perform private.yoyo_finalize_live_lucky_round(v_round.id);
  end if;

  select * into v_round
  from public.yoyo_live_lucky_rounds
  where room_name=p_room_name
  order by created_at desc limit 1;

  if not found then
    return jsonb_build_object('round',null,'participants','[]'::jsonb);
  end if;

  select jsonb_build_object(
    'id',v_round.id,'status',v_round.status,'started_at',v_round.started_at,
    'ends_at',v_round.ends_at,'winner_id',v_round.winner_id,
    'winner_name',winner.display_name,'reward_name',reward.name,
    'reward_emoji',reward.emoji,'total_coins',v_round.total_coins
  ) into v_round_json
  from (select 1) seed
  left join public.profiles winner on winner.id=v_round.winner_id
  left join public.yoyo_lucky_rewards reward on reward.id=v_round.reward_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', ranked.user_id,
    'display_name', ranked.display_name,
    'coins_contributed', ranked.coins_contributed,
    'chance_pct', case when ranked.total_coins > 0
      then round((ranked.coins_contributed::numeric*100)/ranked.total_coins,1) else 0 end
  ) order by ranked.coins_contributed desc, ranked.display_name), '[]'::jsonb)
  into v_people
  from (
    select e.user_id, p.display_name, sum(e.coins_contributed)::bigint as coins_contributed,
      sum(sum(e.coins_contributed)) over ()::bigint as total_coins
    from public.yoyo_live_lucky_entries e
    join public.profiles p on p.id=e.user_id
    where e.round_id=v_round.id
    group by e.user_id,p.display_name
  ) ranked;

  return jsonb_build_object('round',v_round_json,'participants',v_people);
end;
$function$;

create or replace function public.yoyo_live_lucky_join(
  p_room_name text,
  p_gift_id uuid,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_round public.yoyo_live_lucky_rounds%rowtype;
  v_gift_result jsonb;
  v_coins bigint;
  v_transfer uuid;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'الكمية يجب أن تكون من 1 إلى 100';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_room_name));

  select host_id into v_host from public.live_rooms
  where room_name=p_room_name and status='live';
  if v_host is null then raise exception 'البث غير نشط'; end if;
  if v_host=v_user then raise exception 'المضيف لا يمكنه المشاركة في سحب غرفته'; end if;

  v_gift_result := public.send_live_gift(v_host,p_gift_id,p_quantity,p_room_name);
  v_coins := (v_gift_result->>'coins_spent')::bigint;
  v_transfer := (v_gift_result->>'transfer_id')::uuid;

  select * into v_round
  from public.yoyo_live_lucky_rounds
  where room_name=p_room_name and status='running'
  order by created_at desc limit 1 for update;

  if found and v_round.ends_at <= clock_timestamp() then
    perform private.yoyo_finalize_live_lucky_round(v_round.id);
    v_round := null;
  end if;

  if v_round.id is null then
    insert into public.yoyo_live_lucky_rounds(room_name,ends_at)
    values (p_room_name,clock_timestamp()+interval '30 seconds')
    returning * into v_round;
  end if;

  insert into public.yoyo_live_lucky_entries(round_id,user_id,gift_transfer_id,coins_contributed)
  values (v_round.id,v_user,v_transfer,v_coins);

  return jsonb_build_object(
    'success',true,'round_id',v_round.id,'coins_contributed',v_coins,
    'host_points',v_gift_result->'host_points','platform_points',v_gift_result->'platform_points'
  );
end;
$function$;

revoke all on function public.yoyo_live_lucky_state(text) from public, anon;
revoke all on function public.yoyo_live_lucky_join(text,uuid,integer) from public, anon;
grant execute on function public.yoyo_live_lucky_state(text) to authenticated;
grant execute on function public.yoyo_live_lucky_join(text,uuid,integer) to authenticated;

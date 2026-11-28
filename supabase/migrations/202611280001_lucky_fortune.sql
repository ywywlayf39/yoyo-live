-- YOYO LIVE Lucky Fortune. Rewards are in-app cosmetics only; this never credits withdrawal points.
create table if not exists public.yoyo_lucky_rewards (
  id text primary key,
  name text not null,
  emoji text not null default '🎁',
  rarity text not null check (rarity in ('common','rare','epic','legendary','mythic')),
  rarity_label text not null,
  reward_type text not null check (reward_type in ('profile_badge','profile_frame','title','sticker')),
  reward_value text not null,
  weight integer not null check (weight > 0),
  active boolean not null default true
);

create table if not exists public.yoyo_lucky_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_id text not null references public.yoyo_lucky_rewards(id),
  paid boolean not null default false,
  coins_spent integer not null default 0 check (coins_spent >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.yoyo_lucky_inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_id text not null references public.yoyo_lucky_rewards(id),
  quantity integer not null default 1 check (quantity > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, reward_id)
);

create index if not exists yoyo_lucky_attempts_user_created_idx
  on public.yoyo_lucky_attempts(user_id, created_at desc);

insert into public.yoyo_lucky_rewards (id,name,emoji,rarity,rarity_label,reward_type,reward_value,weight) values
('sparkle_badge','شارة بريق','✨','common','عادي','profile_badge','sparkle',40),
('pink_heart','ملصق قلب وردي','💗','common','عادي','sticker','pink-heart',30),
('blue_frame','إطار VIP الجليدي','🖼️','rare','نادر','profile_frame','vip_ice',18),
('star_title','لقب نجم الحظ','⭐','epic','ملحمي','title','lucky-star',9),
('royal_crown','إطار VIP الوردي','👑','mythic','خرافي','profile_frame','vip_rose',3)
on conflict (id) do nothing;

alter table public.yoyo_lucky_rewards enable row level security;
alter table public.yoyo_lucky_attempts enable row level security;
alter table public.yoyo_lucky_inventory enable row level security;
revoke all on public.yoyo_lucky_rewards, public.yoyo_lucky_attempts, public.yoyo_lucky_inventory from anon, public;
grant select on public.yoyo_lucky_rewards, public.yoyo_lucky_attempts, public.yoyo_lucky_inventory to authenticated;

drop policy if exists "Lucky rewards are readable" on public.yoyo_lucky_rewards;
create policy "Lucky rewards are readable" on public.yoyo_lucky_rewards
  for select to authenticated using (active = true);
drop policy if exists "Users read own lucky attempts" on public.yoyo_lucky_attempts;
create policy "Users read own lucky attempts" on public.yoyo_lucky_attempts
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Users read own lucky inventory" on public.yoyo_lucky_inventory;
create policy "Users read own lucky inventory" on public.yoyo_lucky_inventory
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.yoyo_lucky_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_coins bigint := 0;
  v_used integer := 0;
  v_recent jsonb := '[]'::jsonb;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select coalesce(w.purchased_coins,0) into v_coins
    from public.wallets w where w.user_id = v_user;
  select count(*) into v_used from public.yoyo_lucky_attempts a
    where a.user_id = v_user and a.paid = false and a.created_at >= v_day_start;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'name', r.name, 'emoji', r.emoji, 'rarity', r.rarity,
    'rarity_label', r.rarity_label, 'created_at', a.created_at
  ) order by a.created_at desc), '[]'::jsonb)
  into v_recent
  from (select * from public.yoyo_lucky_attempts where user_id = v_user order by created_at desc limit 12) a
  join public.yoyo_lucky_rewards r on r.id = a.reward_id;
  return jsonb_build_object('coins_balance',coalesce(v_coins,0),
    'free_attempts_remaining',greatest(0,1-v_used),'recent_rewards',v_recent);
end;
$function$;

create or replace function public.yoyo_lucky_spin(p_paid boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_reward public.yoyo_lucky_rewards%rowtype;
  v_total integer;
  v_pick integer;
  v_balance bigint := 0;
  v_cost integer := case when p_paid then 20 else 0 end;
  v_used integer := 0;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;

  -- Serialize attempts per user so concurrent taps cannot bypass the daily free limit.
  perform pg_advisory_xact_lock(hashtext(v_user::text), 99173);

  if p_paid then
    insert into public.wallets(user_id) values (v_user) on conflict (user_id) do nothing;
    select w.purchased_coins into v_balance from public.wallets w
      where w.user_id = v_user for update;
    if coalesce(v_balance,0) < v_cost then raise exception 'رصيد الكوينز غير كافٍ'; end if;
    update public.wallets set purchased_coins = purchased_coins - v_cost, updated_at = now()
      where user_id = v_user;
    v_balance := v_balance - v_cost;
  else
    if exists (select 1 from public.yoyo_lucky_attempts a
      where a.user_id = v_user and a.paid = false and a.created_at >= v_day_start) then
      raise exception 'استخدمت المحاولة المجانية اليوم';
    end if;
    select coalesce(w.purchased_coins,0) into v_balance from public.wallets w
      where w.user_id = v_user;
  end if;

  select coalesce(sum(r.weight),0) into v_total
    from public.yoyo_lucky_rewards r where r.active = true;
  if v_total <= 0 then raise exception 'لا توجد جوائز مفعلة'; end if;
  v_pick := floor(random() * v_total)::integer + 1;
  select * into v_reward from (
    select r.*, sum(r.weight) over (order by r.id) as running_total
    from public.yoyo_lucky_rewards r where r.active = true
  ) weighted where running_total >= v_pick order by running_total limit 1;

  insert into public.yoyo_lucky_attempts(user_id,reward_id,paid,coins_spent)
    values(v_user,v_reward.id,p_paid,v_cost);
  insert into public.yoyo_lucky_inventory(user_id,reward_id,quantity)
    values(v_user,v_reward.id,1)
    on conflict (user_id,reward_id) do update
      set quantity = public.yoyo_lucky_inventory.quantity + 1, updated_at = now();

  -- Frame prizes unlock real store entitlements; no profile is auto-modified.
  if v_reward.reward_type = 'profile_frame' then
    insert into public.yoyo_user_profile_frames(user_id,frame_code)
      values(v_user,v_reward.reward_value)
      on conflict (user_id,frame_code) do nothing;
  end if;

  select count(*) into v_used from public.yoyo_lucky_attempts a
    where a.user_id = v_user and a.paid = false and a.created_at >= v_day_start;

  return jsonb_build_object('success',true,'coins_balance',coalesce(v_balance,0),
    'free_attempts_remaining',greatest(0,1-v_used),
    'reward',jsonb_build_object('id',v_reward.id,'name',v_reward.name,'emoji',v_reward.emoji,
      'rarity',v_reward.rarity,'rarity_label',v_reward.rarity_label,
      'reward_type',v_reward.reward_type,'reward_value',v_reward.reward_value));
end;
$function$;

revoke all on function public.yoyo_lucky_status() from public, anon;
revoke all on function public.yoyo_lucky_spin(boolean) from public, anon;
grant execute on function public.yoyo_lucky_status() to authenticated;
grant execute on function public.yoyo_lucky_spin(boolean) to authenticated;

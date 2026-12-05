-- YOYO Lucky Fortune: guarantee the mythic prize within 20 paid attempts.
-- Keeps existing user history, wallets, host points, and withdrawal balances unchanged.
-- Rewards remain cosmetic and never mint withdrawable points.

update public.yoyo_lucky_rewards set weight = 30 where id = 'sparkle_badge';
update public.yoyo_lucky_rewards set weight = 22 where id = 'pink_heart';
update public.yoyo_lucky_rewards set weight = 18 where id = 'blue_frame';
update public.yoyo_lucky_rewards set weight = 9 where id = 'star_title';
update public.yoyo_lucky_rewards set weight = 3 where id = 'royal_crown';

insert into public.yoyo_lucky_rewards
  (id, name, emoji, rarity, rarity_label, reward_type, reward_value, weight, active)
values
  ('galaxy_badge', 'وسام مجرة YOYO', '🌌', 'rare', 'نادر', 'profile_badge', 'galaxy-badge', 10, true),
  ('phoenix_sticker', 'ملصق العنقاء المتوهجة', '🪽', 'epic', 'ملحمي', 'sticker', 'phoenix-glow', 8, true)
on conflict (id) do update set
  name = excluded.name,
  emoji = excluded.emoji,
  rarity = excluded.rarity,
  rarity_label = excluded.rarity_label,
  reward_type = excluded.reward_type,
  reward_value = excluded.reward_value,
  weight = excluded.weight,
  active = excluded.active;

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
  v_paid_since_mythic integer := 0;
  v_recent jsonb := '[]'::jsonb;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;

  select coalesce(w.purchased_coins,0) into v_coins
    from public.wallets w where w.user_id = v_user;

  select count(*) into v_used
    from public.yoyo_lucky_attempts a
    where a.user_id = v_user and a.paid = false and a.created_at >= v_day_start;

  select count(*) into v_paid_since_mythic
    from public.yoyo_lucky_attempts a
    where a.user_id = v_user
      and a.paid = true
      and a.id > coalesce((
        select max(a2.id)
        from public.yoyo_lucky_attempts a2
        join public.yoyo_lucky_rewards r2 on r2.id = a2.reward_id
        where a2.user_id = v_user and r2.rarity = 'mythic'
      ), 0);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'name', r.name, 'emoji', r.emoji, 'rarity', r.rarity,
    'rarity_label', r.rarity_label, 'created_at', a.created_at
  ) order by a.created_at desc), '[]'::jsonb)
  into v_recent
  from (
    select * from public.yoyo_lucky_attempts
    where user_id = v_user order by created_at desc limit 12
  ) a
  join public.yoyo_lucky_rewards r on r.id = a.reward_id;

  return jsonb_build_object(
    'coins_balance', coalesce(v_coins,0),
    'free_attempts_remaining', greatest(0,1-v_used),
    'paid_attempts_since_mythic', v_paid_since_mythic,
    'paid_attempts_until_guarantee', greatest(0,20-v_paid_since_mythic),
    'recent_rewards', v_recent
  );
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
  v_paid_since_mythic integer := 0;
  v_force_guarantee boolean := false;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;

  -- Serialize paid and free attempts per user so concurrent taps cannot bypass limits.
  perform pg_advisory_xact_lock(hashtext(v_user::text), 99173);

  if p_paid then
    select count(*) into v_paid_since_mythic
      from public.yoyo_lucky_attempts a
      where a.user_id = v_user
        and a.paid = true
        and a.id > coalesce((
          select max(a2.id)
          from public.yoyo_lucky_attempts a2
          join public.yoyo_lucky_rewards r2 on r2.id = a2.reward_id
          where a2.user_id = v_user and r2.rarity = 'mythic'
        ), 0);

    -- The 20th paid attempt after the last mythic win is guaranteed.
    v_force_guarantee := v_paid_since_mythic >= 19;
    if v_force_guarantee and not exists (
      select 1 from public.yoyo_lucky_rewards
      where active = true and rarity = 'mythic'
    ) then
      raise exception 'الجائزة الكبرى غير متاحة حاليًا، لم يتم خصم الكوينز';
    end if;

    insert into public.wallets(user_id) values (v_user)
      on conflict (user_id) do nothing;
    select w.purchased_coins into v_balance
      from public.wallets w where w.user_id = v_user for update;
    if coalesce(v_balance,0) < v_cost then
      raise exception 'رصيد الكوينز غير كافٍ';
    end if;
  else
    if exists (
      select 1 from public.yoyo_lucky_attempts a
      where a.user_id = v_user and a.paid = false and a.created_at >= v_day_start
    ) then
      raise exception 'استخدمت المحاولة المجانية اليوم';
    end if;
    select coalesce(w.purchased_coins,0) into v_balance
      from public.wallets w where w.user_id = v_user;
  end if;

  select coalesce(sum(r.weight),0) into v_total
    from public.yoyo_lucky_rewards r
    where r.active = true and (not v_force_guarantee or r.rarity = 'mythic');
  if v_total <= 0 then raise exception 'لا توجد جوائز مفعلة'; end if;

  v_pick := floor(random() * v_total)::integer + 1;
  select * into v_reward from (
    select r.*, sum(r.weight) over (order by r.id) as running_total
    from public.yoyo_lucky_rewards r
    where r.active = true and (not v_force_guarantee or r.rarity = 'mythic')
  ) weighted
  where running_total >= v_pick
  order by running_total
  limit 1;

  if p_paid then
    update public.wallets
      set purchased_coins = purchased_coins - v_cost, updated_at = now()
      where user_id = v_user;
    v_balance := v_balance - v_cost;
  end if;

  insert into public.yoyo_lucky_attempts(user_id,reward_id,paid,coins_spent)
    values(v_user,v_reward.id,p_paid,v_cost);

  insert into public.yoyo_lucky_inventory(user_id,reward_id,quantity)
    values(v_user,v_reward.id,1)
    on conflict (user_id,reward_id) do update
      set quantity = public.yoyo_lucky_inventory.quantity + 1, updated_at = now();

  -- Profile frame rewards unlock an existing store entitlement, without auto-equipping it.
  if v_reward.reward_type = 'profile_frame' then
    insert into public.yoyo_user_profile_frames(user_id,frame_code)
      values(v_user,v_reward.reward_value)
      on conflict (user_id,frame_code) do nothing;
  end if;

  select count(*) into v_used
    from public.yoyo_lucky_attempts a
    where a.user_id = v_user and a.paid = false and a.created_at >= v_day_start;

  return jsonb_build_object(
    'success', true,
    'coins_balance', coalesce(v_balance,0),
    'free_attempts_remaining', greatest(0,1-v_used),
    'guaranteed', v_force_guarantee,
    'reward', jsonb_build_object(
      'id',v_reward.id,'name',v_reward.name,'emoji',v_reward.emoji,
      'rarity',v_reward.rarity,'rarity_label',v_reward.rarity_label,
      'reward_type',v_reward.reward_type,'reward_value',v_reward.reward_value
    )
  );
end;
$function$;

revoke all on function public.yoyo_lucky_status() from public, anon;
revoke all on function public.yoyo_lucky_spin(boolean) from public, anon;
grant execute on function public.yoyo_lucky_status() to authenticated;
grant execute on function public.yoyo_lucky_spin(boolean) to authenticated;

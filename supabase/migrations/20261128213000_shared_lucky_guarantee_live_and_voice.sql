-- Share the same 20-paid-attempt mythic guarantee across the portal,
-- live lucky gifts, and voice-room lucky gifts. Each lucky gift send counts
-- as one attempt; the underlying gift transaction still performs the normal
-- 70/30 host/platform settlement and is never charged twice.

create or replace function private.yoyo_award_lucky_reward(
  p_user_id uuid,
  p_coins_spent integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_paid_since_mythic integer := 0;
  v_force_guarantee boolean := false;
  v_total integer := 0;
  v_pick integer := 0;
  v_reward public.yoyo_lucky_rewards%rowtype;
  v_payload jsonb;
begin
  if p_user_id is null or p_user_id is distinct from auth.uid() then
    raise exception 'حساب المحاولة غير صالح';
  end if;
  if p_coins_spent is null or p_coins_spent <= 0 then
    raise exception 'قيمة الهدية المحظوظة غير صحيحة';
  end if;

  -- Use the same lock key as yoyo_lucky_spin so all lucky modes share one
  -- serialized guarantee counter and cannot race each other.
  perform pg_advisory_xact_lock(hashtext(p_user_id::text), 99173);

  select count(*) into v_paid_since_mythic
  from public.yoyo_lucky_attempts a
  where a.user_id = p_user_id
    and a.paid = true
    and a.id > coalesce((
      select max(a2.id)
      from public.yoyo_lucky_attempts a2
      join public.yoyo_lucky_rewards r2 on r2.id = a2.reward_id
      where a2.user_id = p_user_id and r2.rarity = 'mythic'
    ), 0);

  v_force_guarantee := v_paid_since_mythic >= 19;
  if v_force_guarantee and not exists (
    select 1 from public.yoyo_lucky_rewards
    where active = true and weight > 0 and rarity = 'mythic'
  ) then
    raise exception 'الجائزة الكبرى غير متاحة حاليًا، لم يتم اعتماد الهدية';
  end if;

  select coalesce(sum(r.weight),0)::integer into v_total
  from public.yoyo_lucky_rewards r
  where r.active = true and r.weight > 0
    and (not v_force_guarantee or r.rarity = 'mythic');

  if v_total <= 0 then
    raise exception 'لا توجد مكافآت محظوظة مفعلة حاليًا';
  end if;

  v_pick := floor(random() * v_total)::integer + 1;

  select * into v_reward
  from (
    select r.*, sum(r.weight) over (order by r.id) as running_total
    from public.yoyo_lucky_rewards r
    where r.active = true and r.weight > 0
      and (not v_force_guarantee or r.rarity = 'mythic')
  ) weighted
  where weighted.running_total >= v_pick
  order by weighted.running_total
  limit 1;

  if v_reward.id is null then
    raise exception 'تعذر اختيار جائزة محظوظة';
  end if;

  insert into public.yoyo_lucky_attempts(user_id,reward_id,paid,coins_spent)
  values(p_user_id,v_reward.id,true,p_coins_spent);

  insert into public.yoyo_lucky_inventory(user_id,reward_id,quantity,updated_at)
  values(p_user_id,v_reward.id,1,now())
  on conflict (user_id,reward_id)
  do update set
    quantity = public.yoyo_lucky_inventory.quantity + 1,
    updated_at = now();

  if v_reward.reward_type = 'profile_frame' then
    insert into public.yoyo_user_profile_frames(user_id,frame_code)
    values(p_user_id,v_reward.reward_value)
    on conflict (user_id,frame_code) do nothing;
  end if;

  v_payload := jsonb_build_object(
    'id',v_reward.id,
    'name',v_reward.name,
    'emoji',v_reward.emoji,
    'rarity',v_reward.rarity,
    'rarity_label',v_reward.rarity_label,
    'reward_type',v_reward.reward_type,
    'reward_value',v_reward.reward_value,
    'guaranteed',v_force_guarantee
  );

  return v_payload;
end;
$function$;

revoke all on function private.yoyo_award_lucky_reward(uuid,integer)
  from public,anon,authenticated;

create or replace function private.send_live_lucky_gift_impl(
  p_receiver_id uuid,
  p_gift_id uuid,
  p_quantity integer,
  p_room_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_sender_id uuid := auth.uid();
  v_gift_result jsonb;
  v_reward_payload jsonb;
  v_event_rows integer;
begin
  if v_sender_id is null then
    raise exception 'يجب تسجيل الدخول لإرسال هدية محظوظة';
  end if;

  -- Lock before wallet settlement, matching the standalone lucky portal.
  perform pg_advisory_xact_lock(hashtext(v_sender_id::text), 99173);

  v_gift_result := public.send_live_gift(
    p_receiver_id,p_gift_id,p_quantity,p_room_name
  );

  v_reward_payload := private.yoyo_award_lucky_reward(
    v_sender_id,(v_gift_result->>'coins_spent')::integer
  );

  update public.live_gift_events
  set lucky_reward = v_reward_payload
  where transfer_id = (v_gift_result->>'transfer_id')::uuid
    and room_name = p_room_name;

  get diagnostics v_event_rows = row_count;
  if v_event_rows <> 1 then
    raise exception 'تعذر نشر نتيجة المحظوظ داخل البث';
  end if;

  return jsonb_build_object(
    'success',true,
    'gift',v_gift_result,
    'reward',v_reward_payload,
    'guaranteed',coalesce((v_reward_payload->>'guaranteed')::boolean,false)
  );
end;
$function$;

revoke all on function private.send_live_lucky_gift_impl(uuid,uuid,integer,text)
  from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.send_live_lucky_gift_impl(uuid,uuid,integer,text)
  to authenticated;

create or replace function private.send_voice_room_lucky_gift_impl(
  p_room_id uuid,
  p_gift_id uuid,
  p_quantity integer,
  p_receiver_id uuid,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_sender_id uuid := auth.uid();
  v_gift_result jsonb;
  v_reward_payload jsonb;
  v_event_rows integer;
begin
  if v_sender_id is null then
    raise exception 'يجب تسجيل الدخول لإرسال هدية محظوظة';
  end if;

  -- Lock before charging; same lock as the portal and live lucky gifts.
  perform pg_advisory_xact_lock(hashtext(v_sender_id::text), 99173);

  v_gift_result := public.send_voice_room_gift(
    p_room_id,p_gift_id,p_quantity,p_receiver_id,p_request_id
  );

  select e.lucky_reward into v_reward_payload
  from public.voice_room_gift_events e
  where e.transfer_id = (v_gift_result->>'transfer_id')::uuid
  for update;

  if not found then
    raise exception 'تعذر العثور على حدث الهدية الصوتية';
  end if;

  -- A retried request returns the original result without a second charge,
  -- second reward, or second pity-counter increment.
  if v_reward_payload is not null then
    return jsonb_build_object(
      'success',true,
      'gift',v_gift_result,
      'reward',v_reward_payload,
      'duplicate',true,
      'guaranteed',coalesce((v_reward_payload->>'guaranteed')::boolean,false)
    );
  end if;

  if coalesce((v_gift_result->>'duplicate')::boolean,false) then
    raise exception 'رقم طلب الهدية مستخدم بالفعل في هدية أخرى';
  end if;

  v_reward_payload := private.yoyo_award_lucky_reward(
    v_sender_id,(v_gift_result->>'coins_spent')::integer
  );

  update public.voice_room_gift_events
  set lucky_reward = v_reward_payload
  where transfer_id = (v_gift_result->>'transfer_id')::uuid;

  get diagnostics v_event_rows = row_count;
  if v_event_rows <> 1 then
    raise exception 'تعذر حفظ نتيجة الهدية المحظوظة في الغرفة الصوتية';
  end if;

  return jsonb_build_object(
    'success',true,
    'gift',v_gift_result,
    'reward',v_reward_payload,
    'guaranteed',coalesce((v_reward_payload->>'guaranteed')::boolean,false)
  );
end;
$function$;

revoke all on function private.send_voice_room_lucky_gift_impl(uuid,uuid,integer,uuid,uuid)
  from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.send_voice_room_lucky_gift_impl(uuid,uuid,integer,uuid,uuid)
  to authenticated;

notify pgrst,'reload schema';

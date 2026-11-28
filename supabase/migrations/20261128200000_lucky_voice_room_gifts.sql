-- Add the same cosmetic lucky-gift draw to voice rooms.
-- The existing send_voice_room_gift RPC remains the source of wallet charging
-- and 70/30 settlement; this wrapper adds only the cosmetic reward.

alter table public.voice_room_gift_events
  add column if not exists lucky_reward jsonb;

create or replace function private.send_voice_room_lucky_gift_impl(
  p_room_id uuid,
  p_gift_id uuid,
  p_quantity integer,
  p_receiver_id uuid,
  p_request_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_sender_id uuid := auth.uid();
  v_gift_result jsonb;
  v_reward public.yoyo_lucky_rewards%rowtype;
  v_total integer;
  v_pick integer;
  v_reward_payload jsonb;
  v_event_found boolean := false;
begin
  if v_sender_id is null then
    raise exception 'يجب تسجيل الدخول لإرسال هدية محظوظة';
  end if;

  -- Keep all existing voice gift checks, coin charges and 70/30 settlement.
  v_gift_result := public.send_voice_room_gift(
    p_room_id, p_gift_id, p_quantity, p_receiver_id, p_request_id
  );

  select e.lucky_reward into v_reward_payload
  from public.voice_room_gift_events e
  where e.transfer_id = (v_gift_result ->> 'transfer_id')::uuid
  for update;
  v_event_found := found;

  if not v_event_found then
    raise exception 'تعذر العثور على حدث الهدية الصوتية';
  end if;

  -- Repeated requests return the original result and never award twice.
  if v_reward_payload is not null then
    return jsonb_build_object(
      'success', true, 'gift', v_gift_result,
      'reward', v_reward_payload, 'duplicate', true
    );
  end if;

  select coalesce(sum(r.weight), 0)::integer into v_total
  from public.yoyo_lucky_rewards r
  where r.active = true and r.weight > 0;

  if v_total <= 0 then
    raise exception 'لا توجد مكافآت محظوظة مفعلة حاليًا';
  end if;

  v_pick := floor(random() * v_total)::integer + 1;

  select * into v_reward
  from (
    select r.*, sum(r.weight) over (order by r.id) as running_total
    from public.yoyo_lucky_rewards r
    where r.active = true and r.weight > 0
  ) weighted
  where weighted.running_total >= v_pick
  order by weighted.running_total
  limit 1;

  if v_reward.id is null then
    raise exception 'تعذر اختيار جائزة محظوظة';
  end if;

  insert into public.yoyo_lucky_inventory(user_id, reward_id, quantity, updated_at)
  values (v_sender_id, v_reward.id, 1, now())
  on conflict (user_id, reward_id)
  do update set
    quantity = public.yoyo_lucky_inventory.quantity + 1,
    updated_at = now();

  if v_reward.reward_type = 'profile_frame' then
    insert into public.yoyo_user_profile_frames(user_id, frame_code)
    values (v_sender_id, v_reward.reward_value)
    on conflict (user_id, frame_code) do nothing;
  end if;

  v_reward_payload := jsonb_build_object(
    'id', v_reward.id,
    'name', v_reward.name,
    'emoji', v_reward.emoji,
    'rarity', v_reward.rarity,
    'rarity_label', v_reward.rarity_label,
    'reward_type', v_reward.reward_type,
    'reward_value', v_reward.reward_value
  );

  update public.voice_room_gift_events
  set lucky_reward = v_reward_payload
  where transfer_id = (v_gift_result ->> 'transfer_id')::uuid;

  return jsonb_build_object(
    'success', true, 'gift', v_gift_result, 'reward', v_reward_payload
  );
end;
$function$;

revoke all on function private.send_voice_room_lucky_gift_impl(uuid, uuid, integer, uuid, uuid)
  from public, anon, authenticated;

create or replace function public.send_voice_room_lucky_gift(
  p_room_id uuid,
  p_gift_id uuid,
  p_quantity integer,
  p_receiver_id uuid,
  p_request_id uuid
) returns jsonb
language sql
set search_path = ''
as $function$
  select private.send_voice_room_lucky_gift_impl(
    p_room_id, p_gift_id, p_quantity, p_receiver_id, p_request_id
  );
$function$;

revoke all on function public.send_voice_room_lucky_gift(uuid, uuid, integer, uuid, uuid) from public, anon;
grant execute on function public.send_voice_room_lucky_gift(uuid, uuid, integer, uuid, uuid) to authenticated;

notify pgrst, 'reload schema';

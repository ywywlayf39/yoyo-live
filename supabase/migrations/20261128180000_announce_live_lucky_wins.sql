-- Publish lucky gift wins to everyone watching the same live room.
-- The existing gift settlement remains the only wallet/points movement.
alter table public.live_gift_events
  add column if not exists lucky_reward jsonb;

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
  v_reward public.yoyo_lucky_rewards%rowtype;
  v_total integer;
  v_pick integer;
  v_event_rows integer;
  v_reward_payload jsonb;
begin
  if v_sender_id is null then
    raise exception 'يجب تسجيل الدخول لإرسال هدية محظوظة';
  end if;

  v_gift_result := public.send_live_gift(
    p_receiver_id, p_gift_id, p_quantity, p_room_name
  );

  select coalesce(sum(r.weight), 0) into v_total
  from public.yoyo_lucky_rewards r
  where r.active = true;

  if v_total <= 0 then
    raise exception 'لا توجد مكافآت محظوظة مفعلة حاليًا';
  end if;

  v_pick := floor(random() * v_total)::integer + 1;

  select * into v_reward
  from (
    select r.*, sum(r.weight) over (order by r.id) as running_total
    from public.yoyo_lucky_rewards r
    where r.active = true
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

  update public.live_gift_events
  set lucky_reward = v_reward_payload
  where transfer_id = (v_gift_result ->> 'transfer_id')::uuid
    and room_name = p_room_name;

  get diagnostics v_event_rows = row_count;
  if v_event_rows <> 1 then
    raise exception 'تعذر نشر نتيجة المحظوظ داخل البث';
  end if;

  return jsonb_build_object(
    'success', true,
    'gift', v_gift_result,
    'reward', v_reward_payload
  );
end;
$function$;

revoke all on function private.send_live_lucky_gift_impl(uuid, uuid, integer, text)
  from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.send_live_lucky_gift_impl(uuid, uuid, integer, text)
  to authenticated;

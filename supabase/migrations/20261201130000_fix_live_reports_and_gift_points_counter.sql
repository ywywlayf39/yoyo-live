-- Make live-room reports submit through a validated server function and expose
-- the host's earned gift points to every viewer in the same live room.

alter table public.live_gift_events
  add column if not exists host_points bigint;

update public.live_gift_events e
set host_points = coalesce(t.host_points, 0)
from public.gift_transfers t
where t.id = e.transfer_id
  and e.host_points is null;

update public.live_gift_events
set host_points = 0
where host_points is null;

alter table public.live_gift_events
  alter column host_points set default 0,
  alter column host_points set not null;

create or replace function private.yoyo_publish_live_gift_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.room_name is not null then
    insert into public.live_gift_events
      (transfer_id, room_name, sender_id, receiver_id, gift_id, quantity, created_at, host_points)
    values
      (new.id, new.room_name, new.sender_id, new.receiver_id, new.gift_id,
       new.quantity, new.created_at, coalesce(new.host_points, 0))
    on conflict (transfer_id) do nothing;
  end if;
  return new;
end;
$function$;

revoke all on function private.yoyo_publish_live_gift_event() from public, anon, authenticated;

create or replace function public.submit_live_room_report(
  p_room_name text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_reporter_id uuid := auth.uid();
  v_room_id uuid;
  v_host_id uuid;
  v_existing_report_id uuid;
  v_report_id uuid;
  v_reason_code text;
begin
  if v_reporter_id is null then
    raise exception 'يجب تسجيل الدخول لإرسال البلاغ' using errcode = '42501';
  end if;

  if private.yoyo_is_user_suspended(v_reporter_id) then
    raise exception 'الحساب موقوف ولا يمكنه إرسال البلاغات' using errcode = '42501';
  end if;

  if p_room_name is null or btrim(p_room_name) = '' then
    raise exception 'بيانات البث غير مكتملة';
  end if;

  v_reason_code := case p_reason
    when 'محتوى غير لائق' then 'sexual_content'
    when 'إساءة أو تحرش أثناء البث' then 'harassment'
    when 'احتيال أو انتحال شخصية' then 'impersonation'
    else null
  end;

  if v_reason_code is null then
    raise exception 'سبب البلاغ غير صالح';
  end if;

  select r.id, r.host_id
    into v_room_id, v_host_id
  from public.live_rooms r
  where r.room_name = p_room_name
    and r.status = 'live'
  order by r.created_at desc
  limit 1;

  if v_room_id is null or v_host_id is null then
    raise exception 'البث غير موجود أو انتهى بالفعل';
  end if;

  if v_host_id = v_reporter_id then
    raise exception 'لا يمكنك الإبلاغ عن بثك أنت';
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = v_reporter_id and b.blocked_id = v_host_id)
       or (b.blocker_id = v_host_id and b.blocked_id = v_reporter_id)
  ) then
    raise exception 'لا يمكن إرسال بلاغ بين حسابين محظورين';
  end if;

  select r.id into v_existing_report_id
  from public.user_reports r
  where r.reporter_id = v_reporter_id
    and r.live_room_id = v_room_id
    and r.status in ('pending', 'reviewing')
  order by r.created_at desc
  limit 1;

  if v_existing_report_id is not null then
    return jsonb_build_object(
      'report_id', v_existing_report_id,
      'already_reported', true
    );
  end if;

  insert into public.user_reports
    (reporter_id, reported_user_id, live_room_id, reason, status)
  values
    (v_reporter_id, v_host_id, v_room_id, v_reason_code, 'pending')
  returning id into v_report_id;

  return jsonb_build_object(
    'report_id', v_report_id,
    'already_reported', false
  );
end;
$function$;

revoke all on function public.submit_live_room_report(text, text) from public, anon;
grant execute on function public.submit_live_room_report(text, text) to authenticated;

do $publication$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_reports'
  ) then
    alter publication supabase_realtime add table public.user_reports;
  end if;
end
$publication$;

-- Backward compatibility for older installed APKs that still insert Arabic
-- report labels directly instead of calling submit_live_room_report().
create or replace function private.yoyo_normalize_live_report_reason()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.reason := case btrim(new.reason)
    when 'محتوى غير لائق' then 'sexual_content'
    when 'إساءة أو تحرش أثناء البث' then 'harassment'
    when 'احتيال أو انتحال شخصية' then 'impersonation'
    else btrim(new.reason)
  end;
  return new;
end;
$function$;

revoke all on function private.yoyo_normalize_live_report_reason() from public, anon, authenticated;

drop trigger if exists yoyo_normalize_live_report_reason on public.user_reports;
create trigger yoyo_normalize_live_report_reason
before insert or update of reason on public.user_reports
for each row
execute function private.yoyo_normalize_live_report_reason();

create or replace function private.yoyo_live_host_entry_announcement_impl(p_room_name text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_display_name text;
  v_avatar_url text;
  v_is_vip boolean := false;
  v_entry_effect text;
  v_now timestamptz := clock_timestamp();
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;

  if not exists (
    select 1 from public.live_rooms r
    where r.room_name = p_room_name and r.host_id = v_user
      and r.status = 'live'
      and r.last_heartbeat_at > v_now - interval '45 seconds'
  ) then
    raise exception 'لا تملك هذا البث أو أنه غير متصل';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_room_name), hashtext(v_user::text));

  if exists (
    select 1 from public.live_room_entry_events e
    where e.room_name = p_room_name and e.viewer_id = v_user
  ) then return false; end if;

  select coalesce(m.display_name, 'عضو YOYO'), m.avatar_url
  into v_display_name, v_avatar_url
  from public.member_public_profiles m where m.id = v_user;
  v_display_name := coalesce(v_display_name, 'عضو YOYO');

  select exists (
    select 1 from public.user_vip_subscriptions s
    where s.user_id = v_user and s.status = 'active'
      and (s.starts_at is null or s.starts_at <= v_now)
      and (s.expires_at is null or s.expires_at > v_now)
  ) into v_is_vip;

  if v_is_vip then
    select p.selected_entry_effect into v_entry_effect
    from public.profiles p where p.id = v_user;
  end if;

  insert into public.live_room_entry_events (
    room_name, viewer_id, display_name, avatar_url, is_vip, entry_effect
  ) values (p_room_name, v_user, v_display_name, v_avatar_url, v_is_vip, v_entry_effect);

  return true;
end;
$function$;

revoke all on function private.yoyo_live_host_entry_announcement_impl(text) from public;
revoke all on function private.yoyo_live_host_entry_announcement_impl(text) from anon;
grant usage on schema private to authenticated;
grant execute on function private.yoyo_live_host_entry_announcement_impl(text) to authenticated;

create or replace function public.yoyo_live_host_entry_announcement(p_room_name text)
returns boolean
language sql
set search_path = ''
as $function$
  select private.yoyo_live_host_entry_announcement_impl(p_room_name);
$function$;

revoke all on function public.yoyo_live_host_entry_announcement(text) from public;
revoke all on function public.yoyo_live_host_entry_announcement(text) from anon;
grant execute on function public.yoyo_live_host_entry_announcement(text) to authenticated;

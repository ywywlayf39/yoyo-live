create or replace function public.yoyo_live_viewer_heartbeat(p_room_name text)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_count integer;
  v_now timestamptz := clock_timestamp();
  v_new_entry boolean := false;
  v_display_name text;
  v_avatar_url text;
  v_is_vip boolean := false;
  v_entry_effect text;
begin
  if v_user is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;

  select r.host_id into v_host
  from public.live_rooms r
  where r.room_name = p_room_name
    and r.status = 'live'
    and r.last_heartbeat_at > v_now - interval '45 seconds';

  if not found then raise exception 'البث غير متصل حاليًا'; end if;

  if v_host = v_user then
    delete from public.live_room_viewers
    where room_name = p_room_name and user_id = v_user;

    select count(*)::integer into v_count
    from public.live_room_viewers v
    where v.room_name = p_room_name
      and v.last_seen_at > v_now - interval '45 seconds';
    return v_count;
  end if;

  if private.yoyo_is_user_suspended(v_user) then
    raise exception 'الحساب موقوف حاليًا';
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = v_user and b.blocked_id = v_host)
       or (b.blocker_id = v_host and b.blocked_id = v_user)
  ) then
    raise exception 'لا يمكنك مشاهدة هذا البث';
  end if;

  insert into public.live_room_viewers as current_viewer
    (room_name, user_id, joined_at, last_seen_at)
  values (p_room_name, v_user, v_now, v_now)
  on conflict (room_name, user_id)
  do update set
    joined_at = case
      when current_viewer.last_seen_at <= v_now - interval '45 seconds'
        then excluded.joined_at
      else current_viewer.joined_at
    end,
    last_seen_at = excluded.last_seen_at
  returning (joined_at = v_now) into v_new_entry;

  delete from public.live_room_viewers
  where room_name = p_room_name
    and last_seen_at < v_now - interval '45 seconds';

  if v_new_entry then
    select
      coalesce(m.display_name, 'عضو YOYO'),
      m.avatar_url
    into v_display_name, v_avatar_url
    from public.member_public_profiles m
    where m.id = v_user;

    v_display_name := coalesce(v_display_name, 'عضو YOYO');

    select exists (
      select 1
      from public.user_vip_subscriptions s
      where s.user_id = v_user
        and s.status = 'active'
        and (s.starts_at is null or s.starts_at <= v_now)
        and (s.expires_at is null or s.expires_at > v_now)
    ) into v_is_vip;

    if v_is_vip then
      select p.selected_entry_effect
      into v_entry_effect
      from public.profiles p
      where p.id = v_user;
    end if;

    insert into public.live_room_entry_events (
      room_name, viewer_id, display_name, avatar_url, is_vip, entry_effect
    ) values (
      p_room_name, v_user, v_display_name, v_avatar_url, v_is_vip, v_entry_effect
    );
  end if;

  select count(*)::integer into v_count
  from public.live_room_viewers v
  where v.room_name = p_room_name
    and v.last_seen_at > v_now - interval '45 seconds';

  return v_count;
end;
$function$;

revoke all on function public.yoyo_live_viewer_heartbeat(text) from public, anon;
grant execute on function public.yoyo_live_viewer_heartbeat(text) to authenticated;
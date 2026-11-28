create table if not exists public.live_room_entry_events (
  id uuid primary key default gen_random_uuid(),
  room_name text not null,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  is_vip boolean not null default false,
  entry_effect text,
  created_at timestamptz not null default now()
);

create index if not exists live_room_entry_events_room_created_idx
  on public.live_room_entry_events (room_name, created_at desc);

alter table public.live_room_entry_events enable row level security;

drop policy if exists "Live room members can read entry announcements"
  on public.live_room_entry_events;
create policy "Live room members can read entry announcements"
  on public.live_room_entry_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.live_rooms r
      where r.room_name = live_room_entry_events.room_name
        and r.status = 'live'
        and (
          r.host_id = (select auth.uid())
          or exists (
            select 1
            from public.live_room_viewers v
            where v.room_name = live_room_entry_events.room_name
              and v.user_id = (select auth.uid())
              and v.last_seen_at > now() - interval '45 seconds'
          )
        )
    )
  );

revoke all on table public.live_room_entry_events from anon, authenticated;
grant select on table public.live_room_entry_events to authenticated;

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
  v_was_active boolean := false;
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
    and r.last_heartbeat_at > now() - interval '45 seconds';

  if not found then raise exception 'البث غير متصل حاليًا'; end if;

  if v_host = v_user then
    delete from public.live_room_viewers
    where room_name = p_room_name and user_id = v_user;

    select count(*)::integer into v_count
    from public.live_room_viewers v
    where v.room_name = p_room_name
      and v.last_seen_at > now() - interval '45 seconds';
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

  select exists (
    select 1
    from public.live_room_viewers v
    where v.room_name = p_room_name
      and v.user_id = v_user
      and v.last_seen_at > now() - interval '45 seconds'
  ) into v_was_active;

  insert into public.live_room_viewers(room_name, user_id, joined_at, last_seen_at)
  values (p_room_name, v_user, now(), now())
  on conflict (room_name, user_id)
  do update set
    joined_at = case
      when public.live_room_viewers.last_seen_at <= now() - interval '45 seconds'
        then excluded.joined_at
      else public.live_room_viewers.joined_at
    end,
    last_seen_at = excluded.last_seen_at;

  delete from public.live_room_viewers
  where room_name = p_room_name
    and last_seen_at < now() - interval '45 seconds';

  if not v_was_active then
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
        and (s.starts_at is null or s.starts_at <= now())
        and (s.expires_at is null or s.expires_at > now())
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
    and v.last_seen_at > now() - interval '45 seconds';

  return v_count;
end;
$function$;

revoke all on function public.yoyo_live_viewer_heartbeat(text) from public, anon;
grant execute on function public.yoyo_live_viewer_heartbeat(text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'live_room_entry_events'
  ) then
    alter publication supabase_realtime add table public.live_room_entry_events;
  end if;
end $$;
-- Persistent host-controlled playlist for synchronized live-room music.
create table if not exists public.live_room_music_queues (
  room_name text primary key,
  host_id uuid not null,
  tracks jsonb not null check (jsonb_typeof(tracks) = 'array'),
  current_index integer not null default 0 check (current_index >= 0),
  updated_at timestamptz not null default now()
);
alter table public.live_room_music_queues enable row level security;
revoke all on public.live_room_music_queues from anon, authenticated;

create or replace function public.yoyo_live_music_queue_set(p_room_name text, p_tracks jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_track jsonb;
  v_first jsonb;
  v_count integer;
  v_result jsonb;
  v_previous_paths jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  if p_tracks is null or jsonb_typeof(p_tracks) <> 'array' then raise exception 'invalid_music_queue'; end if;
  v_count := jsonb_array_length(p_tracks);
  if v_count < 1 or v_count > 50 then raise exception 'music_queue_size_out_of_range'; end if;
  if not (
    exists (select 1 from public.live_rooms lr where lr.room_name = p_room_name and lr.host_id = v_uid and lr.status = 'live')
    or exists (select 1 from public.voice_rooms vr where vr.room_name = p_room_name and vr.host_id = v_uid and vr.status = 'live')
  ) then raise exception 'host_only_live_room_required'; end if;

  for v_track in select value from jsonb_array_elements(p_tracks) loop
    if coalesce(v_track->>'storage_path','') not like v_uid::text || '/%'
      or length(trim(coalesce(v_track->>'track_name',''))) not between 1 and 140 then
      raise exception 'invalid_music_queue_track';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'live-music' and o.name = v_track->>'storage_path') then
      raise exception 'music_file_not_found';
    end if;
  end loop;

  select coalesce(jsonb_agg(item.value->>'storage_path'),'[]'::jsonb) into v_previous_paths
    from public.live_room_music_queues q
    cross join lateral jsonb_array_elements(q.tracks) as item(value)
    where q.room_name=p_room_name and q.host_id=v_uid;

  v_first := p_tracks -> 0;
  insert into public.live_room_music_queues(room_name,host_id,tracks,current_index,updated_at)
  values(p_room_name,v_uid,p_tracks,0,now())
  on conflict(room_name) do update
    set host_id=excluded.host_id, tracks=excluded.tracks, current_index=0, updated_at=now();

  perform private.yoyo_live_music_control_impl(p_room_name,'play',v_first->>'storage_path',v_first->>'track_name');
  select to_jsonb(m) into v_result from public.live_room_music m where m.room_name=p_room_name;
  return jsonb_build_object('music',v_result,'previous_storage_paths',v_previous_paths);
end;
$function$;

create or replace function public.yoyo_live_music_queue_next(p_room_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_queue public.live_room_music_queues%rowtype;
  v_next integer;
  v_track jsonb;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  select * into v_queue from public.live_room_music_queues q where q.room_name=p_room_name for update;
  if not found or v_queue.host_id <> v_uid then raise exception 'music_queue_host_only'; end if;
  if not (
    exists (select 1 from public.live_rooms lr where lr.room_name=p_room_name and lr.host_id=v_uid and lr.status='live')
    or exists (select 1 from public.voice_rooms vr where vr.room_name=p_room_name and vr.host_id=v_uid and vr.status='live')
  ) then raise exception 'host_only_live_room_required'; end if;

  v_next := v_queue.current_index + 1;
  if v_next >= jsonb_array_length(v_queue.tracks) then
    perform private.yoyo_live_music_control_impl(p_room_name,'stop',null,null);
    update public.live_room_music_queues set current_index=jsonb_array_length(tracks), updated_at=now() where room_name=p_room_name;
    return jsonb_build_object('finished',true);
  end if;

  v_track := v_queue.tracks -> v_next;
  update public.live_room_music_queues set current_index=v_next, updated_at=now() where room_name=p_room_name;
  perform private.yoyo_live_music_control_impl(p_room_name,'play',v_track->>'storage_path',v_track->>'track_name');
  select to_jsonb(m) into v_result from public.live_room_music m where m.room_name=p_room_name;
  return v_result;
end;
$function$;

create or replace function public.yoyo_live_music_queue_previous(p_room_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_queue public.live_room_music_queues%rowtype;
  v_previous integer;
  v_track jsonb;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  select * into v_queue from public.live_room_music_queues q where q.room_name=p_room_name for update;
  if not found or v_queue.host_id <> v_uid then raise exception 'music_queue_host_only'; end if;
  if not (
    exists (select 1 from public.live_rooms lr where lr.room_name=p_room_name and lr.host_id=v_uid and lr.status='live')
    or exists (select 1 from public.voice_rooms vr where vr.room_name=p_room_name and vr.host_id=v_uid and vr.status='live')
  ) then raise exception 'host_only_live_room_required'; end if;

  v_previous := greatest(v_queue.current_index - 1, 0);
  v_track := v_queue.tracks -> v_previous;
  update public.live_room_music_queues set current_index=v_previous, updated_at=now() where room_name=p_room_name;
  perform private.yoyo_live_music_control_impl(p_room_name,'play',v_track->>'storage_path',v_track->>'track_name');
  select to_jsonb(m) into v_result from public.live_room_music m where m.room_name=p_room_name;
  return v_result;
end;
$function$;

create or replace function public.yoyo_live_music_queue_clear(p_room_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_queue public.live_room_music_queues%rowtype;
  v_paths jsonb;
begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  select * into v_queue from public.live_room_music_queues q where q.room_name=p_room_name for update;
  if not found then return jsonb_build_object('storage_paths','[]'::jsonb); end if;
  if v_queue.host_id <> v_uid then raise exception 'music_queue_host_only'; end if;
  select coalesce(jsonb_agg(value->>'storage_path'),'[]'::jsonb) into v_paths
    from jsonb_array_elements(v_queue.tracks);
  delete from public.live_room_music_queues where room_name=p_room_name;
  return jsonb_build_object('storage_paths',v_paths);
end;
$function$;

revoke all on function public.yoyo_live_music_queue_set(text,jsonb) from public, anon;
revoke all on function public.yoyo_live_music_queue_next(text) from public, anon;
revoke all on function public.yoyo_live_music_queue_clear(text) from public, anon;
revoke all on function public.yoyo_live_music_queue_previous(text) from public, anon;
grant execute on function public.yoyo_live_music_queue_set(text,jsonb) to authenticated;
grant execute on function public.yoyo_live_music_queue_next(text) to authenticated;
grant execute on function public.yoyo_live_music_queue_clear(text) to authenticated;
grant execute on function public.yoyo_live_music_queue_previous(text) to authenticated;

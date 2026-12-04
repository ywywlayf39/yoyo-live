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

revoke all on function public.yoyo_live_music_queue_previous(text) from public, anon;
grant execute on function public.yoyo_live_music_queue_previous(text) to authenticated;
revoke all on function public.yoyo_live_music_queue_set(text,jsonb) from public, anon;
revoke all on function public.yoyo_live_music_queue_next(text) from public, anon;
revoke all on function public.yoyo_live_music_queue_clear(text) from public, anon;
revoke all on function public.yoyo_live_music_queue_previous(text) from public, anon;
grant execute on function public.yoyo_live_music_queue_set(text,jsonb) to authenticated;
grant execute on function public.yoyo_live_music_queue_next(text) to authenticated;
grant execute on function public.yoyo_live_music_queue_clear(text) to authenticated;
grant execute on function public.yoyo_live_music_queue_previous(text) to authenticated;
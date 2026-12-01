create or replace function public.yoyo_battle_end(p_battle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_battle public.yoyo_battles%rowtype;
  v_result text;
begin
  if v_user is null then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select *
  into v_battle
  from public.yoyo_battles
  where id = p_battle_id
  for update;

  if not found or v_user not in (v_battle.host_a_id, v_battle.host_b_id) then
    raise exception 'لا تملك صلاحية إنهاء جولة PK هذه';
  end if;

  if v_battle.status <> 'active' then
    raise exception 'جولة PK ليست نشطة الآن';
  end if;

  v_result := case
    when v_battle.score_a > v_battle.score_b then 'host_a'
    when v_battle.score_b > v_battle.score_a then 'host_b'
    else 'draw'
  end;

  update public.yoyo_battles
  set status = 'completed',
      result = v_result,
      ends_at = least(coalesce(ends_at, now()), now()),
      finished_at = now()
  where id = p_battle_id;

  return jsonb_build_object(
    'status', 'completed',
    'result', v_result,
    'score_a', v_battle.score_a,
    'score_b', v_battle.score_b
  );
end;
$function$;

revoke all on function public.yoyo_battle_end(uuid) from public, anon;
grant execute on function public.yoyo_battle_end(uuid) to authenticated;

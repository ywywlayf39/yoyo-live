create or replace function public.yoyo_admin_save_gift(
  p_id uuid, p_name text, p_emoji text, p_category text, p_coin_cost bigint,
  p_gross_points bigint, p_description text, p_animation_key text, p_sound_key text,
  p_active boolean, p_sort_order integer
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if auth.uid() is null or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'admin_only';
  end if;
  if length(btrim(coalesce(p_name,''))) < 2 or length(btrim(coalesce(p_name,''))) > 60
     or length(btrim(coalesce(p_emoji,''))) < 1 or length(btrim(coalesce(p_emoji,''))) > 16
     or p_category not in ('starter','popular','premium','legendary','animals')
     or p_coin_cost is null or p_coin_cost < 1
     or p_gross_points is null or p_gross_points <> p_coin_cost
     or length(coalesce(p_description,'')) > 180
     or length(btrim(coalesce(p_animation_key,''))) < 2
     or length(btrim(coalesce(p_sound_key,''))) < 2 then
    raise exception 'invalid_gift_configuration';
  end if;
  if p_id is null then
    insert into public.gift_catalog(name,emoji,category,coin_cost,gross_points,description,animation_key,sound_key,active,sort_order)
    values(btrim(p_name),btrim(p_emoji),p_category,p_coin_cost,p_gross_points,coalesce(p_description,''),btrim(p_animation_key),btrim(p_sound_key),coalesce(p_active,false),coalesce(p_sort_order,100))
    returning id into v_id;
  else
    update public.gift_catalog set name=btrim(p_name),emoji=btrim(p_emoji),category=p_category,
      coin_cost=p_coin_cost,gross_points=p_gross_points,description=coalesce(p_description,''),
      animation_key=btrim(p_animation_key),sound_key=btrim(p_sound_key),active=coalesce(p_active,false),
      sort_order=coalesce(p_sort_order,100) where id=p_id returning id into v_id;
    if v_id is null then raise exception 'gift_not_found'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.yoyo_admin_save_gift(uuid,text,text,text,bigint,bigint,text,text,text,boolean,integer) from public, anon;
grant execute on function public.yoyo_admin_save_gift(uuid,text,text,text,bigint,bigint,text,text,text,boolean,integer) to authenticated;
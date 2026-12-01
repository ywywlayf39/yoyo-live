create or replace function public.yoyo_list_active_coin_packages()
returns table (
  id uuid,
  name text,
  price_egp numeric,
  coins bigint,
  bonus_coins bigint,
  active boolean,
  sort_order integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.name, p.price_egp, p.coins, p.bonus_coins, p.active, p.sort_order
  from public.coin_packages p
  where p.active = true
  order by p.sort_order asc, p.created_at asc;
$$;
revoke all on function public.yoyo_list_active_coin_packages() from public;
grant execute on function public.yoyo_list_active_coin_packages() to anon, authenticated;
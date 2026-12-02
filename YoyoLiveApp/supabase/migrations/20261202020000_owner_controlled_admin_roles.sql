-- Only the original YOYO LIVE owner can grant or revoke administrator access.
create table if not exists public.yoyo_admin_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.yoyo_admin_role_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete restrict,
  target_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('grant_admin','revoke_admin')),
  created_at timestamptz not null default now()
);

alter table public.yoyo_admin_members enable row level security;
alter table public.yoyo_admin_role_audit enable row level security;

revoke all on public.yoyo_admin_members from anon, authenticated;
grant select on public.yoyo_admin_members to authenticated;
revoke all on public.yoyo_admin_role_audit from anon, authenticated;

drop policy if exists "Admins can view administrator roster" on public.yoyo_admin_members;
create policy "Admins can view administrator roster"
on public.yoyo_admin_members for select to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

drop policy if exists "Admins can view administrator role audit" on public.yoyo_admin_role_audit;
create policy "Admins can view administrator role audit"
on public.yoyo_admin_role_audit for select to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') = 'admin');

-- Promote the one existing administrator account to the immutable owner role.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role','admin','is_owner',true)
where id = 'c7453cd8-e793-4d00-8fd4-b352fcd43ad1'
  and email = 'ywywlayf39@gmail.com';

insert into public.yoyo_admin_members(user_id, granted_by)
select id, id from auth.users
where id = 'c7453cd8-e793-4d00-8fd4-b352fcd43ad1'
  and email = 'ywywlayf39@gmail.com'
on conflict (user_id) do nothing;

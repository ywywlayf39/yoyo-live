-- YOYO LIVE reels moderation and reporting.
-- Safe additive migration: existing reels and member data remain untouched.
create table if not exists public.reel_reports (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null references public.reels(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('harassment','hate','sexual_content','violence','spam','impersonation','other')),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'pending' check (status in ('pending','reviewing','actioned','dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  constraint reel_reports_no_self check (reporter_id <> owner_id),
  constraint reel_reports_unique_reporter unique (reel_id, reporter_id)
);
alter table public.reel_reports enable row level security;
drop policy if exists "Members report published reels" on public.reel_reports;
create policy "Members report published reels" on public.reel_reports for insert to authenticated
with check (reporter_id = (select auth.uid()) and reporter_id <> owner_id
  and exists (select 1 from public.reels r where r.id = reel_id and r.user_id = owner_id and r.status = 'published'));
drop policy if exists "Admins view reel reports" on public.reel_reports;
create policy "Admins view reel reports" on public.reel_reports for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'),'') = 'admin');

create table if not exists public.reel_moderation_actions (
  id uuid primary key default gen_random_uuid(), reel_id uuid, owner_id uuid references auth.users(id) on delete set null,
  admin_id uuid not null references auth.users(id),
  action text not null check (action in ('hide','restore','delete','suspend_posting','lift_posting_suspension')),
  reason text not null check (char_length(reason) between 5 and 500), created_at timestamptz not null default now()
);
alter table public.reel_moderation_actions enable row level security;
drop policy if exists "Admins view reel moderation actions" on public.reel_moderation_actions;
create policy "Admins view reel moderation actions" on public.reel_moderation_actions for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'),'') = 'admin');

create table if not exists public.reel_posting_suspensions (
  user_id uuid primary key references auth.users(id) on delete cascade, reason text not null,
  suspended_by uuid not null references auth.users(id), suspended_at timestamptz not null default now(),
  suspended_until timestamptz, revoked_at timestamptz, revoked_by uuid references auth.users(id)
);
alter table public.reel_posting_suspensions enable row level security;
drop policy if exists "Admins view reel posting suspensions" on public.reel_posting_suspensions;
create policy "Admins view reel posting suspensions" on public.reel_posting_suspensions for select to authenticated
using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'),'') = 'admin');

create or replace function private.yoyo_is_reel_posting_suspended(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
 select exists (select 1 from public.reel_posting_suspensions s where s.user_id=p_user_id
   and s.revoked_at is null and (s.suspended_until is null or s.suspended_until > now()));
$$;
revoke all on function private.yoyo_is_reel_posting_suspended(uuid) from public;
grant execute on function private.yoyo_is_reel_posting_suspended(uuid) to authenticated;

drop policy if exists "Users publish their own reels" on public.reels;
create policy "Users publish their own reels" on public.reels for insert to authenticated
with check (user_id=(select auth.uid()) and status='published'
  and video_path like ((select auth.uid())::text || '/%')
  and not private.yoyo_is_reel_posting_suspended((select auth.uid())));

create or replace function public.yoyo_admin_list_reel_moderation()
returns table(reel_id uuid, owner_id uuid, owner_name text, video_path text, caption text, status text,
  views_count bigint, created_at timestamptz, report_id uuid, reporter_id uuid, reporter_name text,
  reason text, details text, report_status text, report_created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
 if (select auth.uid()) is null or coalesce((select auth.jwt()->'app_metadata'->>'role'),'') <> 'admin'
 then raise exception 'admin access required' using errcode='42501'; end if;
 return query
 select r.id,r.user_id,coalesce(owner.display_name,'عضو')::text,r.video_path,r.caption,r.status,r.views_count,r.created_at,
   rr.id,rr.reporter_id,coalesce(reporter.display_name,'عضو')::text,rr.reason,rr.details,rr.status,rr.created_at
 from public.reels r left join public.profiles owner on owner.id=r.user_id
 left join public.reel_reports rr on rr.reel_id=r.id and rr.status in ('pending','reviewing')
 left join public.profiles reporter on reporter.id=rr.reporter_id
 order by (rr.id is not null) desc,r.created_at desc limit 250;
end; $$;
revoke all on function public.yoyo_admin_list_reel_moderation() from public;
grant execute on function public.yoyo_admin_list_reel_moderation() to authenticated;

create or replace function public.yoyo_admin_moderate_reel(p_reel_id uuid,p_action text,p_reason text,p_report_id uuid default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid;
begin
 if (select auth.uid()) is null or coalesce((select auth.jwt()->'app_metadata'->>'role'),'') <> 'admin'
 then raise exception 'admin access required' using errcode='42501'; end if;
 if p_reason is null or char_length(btrim(p_reason)) < 5 or char_length(p_reason)>500 then raise exception 'moderation reason must be 5-500 chars'; end if;
 select user_id into v_owner from public.reels where id=p_reel_id;
 if v_owner is null then raise exception 'reel not found'; end if;
 if p_action='hide' then update public.reels set status='removed' where id=p_reel_id;
 elsif p_action='restore' then update public.reels set status='published' where id=p_reel_id;
 elsif p_action in ('review','dismiss','actioned') then
   if p_report_id is null then raise exception 'report id required'; end if;
   update public.reel_reports set status=case p_action when 'review' then 'reviewing' when 'dismiss' then 'dismissed' else 'actioned' end,
     reviewed_at=now(),reviewed_by=auth.uid() where id=p_report_id and reel_id=p_reel_id;
 else raise exception 'unsupported moderation action'; end if;
 insert into public.reel_moderation_actions(reel_id,owner_id,admin_id,action,reason)
 values(p_reel_id,v_owner,auth.uid(),p_action,btrim(p_reason));
 return true;
end; $$;
revoke all on function public.yoyo_admin_moderate_reel(uuid,text,text,uuid) from public;
grant execute on function public.yoyo_admin_moderate_reel(uuid,text,text,uuid) to authenticated;

create or replace function public.yoyo_admin_set_reel_posting_suspension(p_user_id uuid,p_action text,p_reason text,p_duration_hours integer default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 if (select auth.uid()) is null or coalesce((select auth.jwt()->'app_metadata'->>'role'),'') <> 'admin'
 then raise exception 'admin access required' using errcode='42501'; end if;
 if p_reason is null or char_length(btrim(p_reason))<5 or char_length(p_reason)>500 then raise exception 'reason must be 5-500 chars'; end if;
 if p_action='suspend' then
   if p_duration_hours is not null and p_duration_hours not between 1 and 8760 then raise exception 'invalid suspension duration'; end if;
   insert into public.reel_posting_suspensions(user_id,reason,suspended_by,suspended_at,suspended_until,revoked_at,revoked_by)
   values(p_user_id,btrim(p_reason),auth.uid(),now(),case when p_duration_hours is null then null else now()+make_interval(hours=>p_duration_hours) end,null,null)
   on conflict(user_id) do update set reason=excluded.reason,suspended_by=excluded.suspended_by,suspended_at=now(),
     suspended_until=excluded.suspended_until,revoked_at=null,revoked_by=null;
   insert into public.reel_moderation_actions(owner_id,admin_id,action,reason) values(p_user_id,auth.uid(),'suspend_posting',btrim(p_reason));
 elsif p_action='lift' then
   update public.reel_posting_suspensions set revoked_at=now(),revoked_by=auth.uid() where user_id=p_user_id and revoked_at is null;
   insert into public.reel_moderation_actions(owner_id,admin_id,action,reason) values(p_user_id,auth.uid(),'lift_posting_suspension',btrim(p_reason));
 else raise exception 'unsupported suspension action'; end if;
 return true;
end; $$;
revoke all on function public.yoyo_admin_set_reel_posting_suspension(uuid,text,text,integer) from public;
grant execute on function public.yoyo_admin_set_reel_posting_suspension(uuid,text,text,integer) to authenticated;

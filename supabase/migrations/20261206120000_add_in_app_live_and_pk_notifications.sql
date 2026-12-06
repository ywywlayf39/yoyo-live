alter table public.user_notifications
  add column if not exists data jsonb not null default '{}'::jsonb;

alter table public.user_notifications
  drop constraint if exists user_notifications_notification_type_check;

alter table public.user_notifications
  add constraint user_notifications_notification_type_check
  check (notification_type in ('new_follower', 'gift_received', 'live_started', 'pk_started'));

create or replace function public.yoyo_notify_followers_live_started()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status <> 'live' then
    return new;
  end if;

  insert into public.user_notifications
    (recipient_id, actor_id, notification_type, title, body, data)
  select
    f.follower_id,
    new.host_id,
    'live_started',
    'بدأ بث مباشر 🔴',
    coalesce(new.host_name, 'عضو YOYO LIVE') || ' بدأ بثًا مباشرًا الآن. اضغط للمشاهدة.',
    jsonb_build_object(
      'roomName', new.room_name,
      'hostId', new.host_id,
      'hostName', new.host_name,
      'kind', 'live'
    )
  from public.user_follows f
  where f.following_id = new.host_id
    and f.follower_id <> new.host_id
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = f.follower_id and b.blocked_id = new.host_id)
         or (b.blocker_id = new.host_id and b.blocked_id = f.follower_id)
    );

  return new;
end;
$$;

drop trigger if exists yoyo_notify_followers_live_insert on public.live_rooms;
create trigger yoyo_notify_followers_live_insert
after insert on public.live_rooms
for each row when (new.status = 'live')
execute function public.yoyo_notify_followers_live_started();

drop trigger if exists yoyo_notify_followers_live_restart on public.live_rooms;
create trigger yoyo_notify_followers_live_restart
after update of status on public.live_rooms
for each row when (new.status = 'live' and old.status is distinct from 'live')
execute function public.yoyo_notify_followers_live_started();

create or replace function public.yoyo_notify_followers_pk_started()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status <> 'active' or old.status = 'active' then
    return new;
  end if;

  insert into public.user_notifications
    (recipient_id, actor_id, notification_type, title, body, data)
  select distinct
    f.follower_id,
    null,
    'pk_started',
    'بدأت منافسة PK 🏆',
    new.host_a_name || ' ضد ' || new.host_b_name || ' — شاهد المنافسة الآن.',
    jsonb_build_object(
      'kind', 'pk',
      'battleId', new.id,
      'roomName', new.room_a,
      'hostId', new.host_a_id,
      'hostName', new.host_a_name,
      'roomA', new.room_a,
      'roomB', new.room_b,
      'hostAId', new.host_a_id,
      'hostBId', new.host_b_id,
      'hostAName', new.host_a_name,
      'hostBName', new.host_b_name
    )
  from public.user_follows f
  where f.following_id in (new.host_a_id, new.host_b_id)
    and f.follower_id not in (new.host_a_id, new.host_b_id)
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = f.follower_id and b.blocked_id in (new.host_a_id, new.host_b_id))
         or (b.blocker_id in (new.host_a_id, new.host_b_id) and b.blocked_id = f.follower_id)
    );

  return new;
end;
$$;

drop trigger if exists yoyo_notify_followers_pk_started on public.yoyo_battles;
create trigger yoyo_notify_followers_pk_started
after update of status on public.yoyo_battles
for each row when (new.status = 'active' and old.status is distinct from 'active')
execute function public.yoyo_notify_followers_pk_started();

drop policy if exists "Authenticated users can view active YOYO battles" on public.yoyo_battles;
create policy "Authenticated users can view active YOYO battles"
on public.yoyo_battles for select to authenticated
using (status = 'active');

grant select on public.yoyo_battles to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'yoyo_battles'
  ) then
    alter publication supabase_realtime add table public.yoyo_battles;
  end if;
end
$$;

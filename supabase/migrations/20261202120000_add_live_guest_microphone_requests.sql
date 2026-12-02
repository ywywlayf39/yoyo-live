create table if not exists public.live_room_speaker_requests (
  id uuid primary key default gen_random_uuid(),
  room_name text not null,
  host_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','revoked','left')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_name, user_id)
);

create index if not exists live_room_speaker_requests_room_status_idx
  on public.live_room_speaker_requests (room_name, status, created_at);

create unique index if not exists live_room_one_approved_speaker_idx
  on public.live_room_speaker_requests (room_name)
  where status = 'approved';

alter table public.live_room_speaker_requests enable row level security;
revoke all on public.live_room_speaker_requests from anon, authenticated;
grant select on public.live_room_speaker_requests to authenticated;

drop policy if exists "Live room participants can read speaker requests" on public.live_room_speaker_requests;
create policy "Live room participants can read speaker requests"
on public.live_room_speaker_requests
for select
to authenticated
using (
  user_id = (select auth.uid())
  or host_id = (select auth.uid())
);

do $$
begin
  alter publication supabase_realtime add table public.live_room_speaker_requests;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;

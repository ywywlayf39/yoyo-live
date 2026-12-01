-- Hide a private-message notification for its recipient without deleting the message.
create table if not exists public.notification_dismissals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  dismissed_at timestamptz not null default now(),
  constraint notification_dismissals_user_message_unique unique (user_id, message_id)
);

alter table public.notification_dismissals enable row level security;

drop policy if exists "Users can read their own notification dismissals" on public.notification_dismissals;
create policy "Users can read their own notification dismissals"
on public.notification_dismissals for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can dismiss their own message notifications" on public.notification_dismissals;
create policy "Users can dismiss their own message notifications"
on public.notification_dismissals for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.direct_messages dm
    where dm.id = message_id and dm.recipient_id = (select auth.uid())
  )
);

grant select, insert on public.notification_dismissals to authenticated;

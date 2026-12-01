-- Allow each member to remove only notifications addressed to their own account.
drop policy if exists "Users can delete their own notifications" on public.user_notifications;
create policy "Users can delete their own notifications"
on public.user_notifications
for delete
to authenticated
using ((select auth.uid()) = recipient_id);

grant delete on public.user_notifications to authenticated;

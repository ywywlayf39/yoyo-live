create policy "Members can delete only their own direct messages"
on public.direct_messages
as restrictive
for delete
to authenticated
using ((select auth.uid()) = sender_id);

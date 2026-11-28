-- The waitlist endpoint writes through the secret-checked server RPC.
drop policy if exists launch_waitlist_insert on public.launch_waitlist;
revoke insert on public.launch_waitlist from public, anon, authenticated;

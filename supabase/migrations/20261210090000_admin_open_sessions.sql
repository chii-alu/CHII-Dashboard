-- Control Panel "Signed In Now": every open Supabase Auth session (signed in and not signed out).
-- auth.sessions is not reachable through the API, so this function reads it for the server.
-- Only the service role (the Control Panel's API route) may call it.
create or replace function public.admin_open_sessions()
returns table (
  session_id uuid,
  user_id uuid,
  email text,
  signed_in_at timestamptz,
  last_refreshed_at timestamptz,
  user_agent text,
  ip text
)
language sql
security definer
set search_path = ''
as $$
  select s.id,
         s.user_id,
         u.email::text,
         s.created_at,
         -- refreshed_at is stored without a time zone (UTC); the app refreshes it about hourly while a tab is open.
         greatest(s.created_at, s.updated_at, (s.refreshed_at at time zone 'UTC')),
         s.user_agent,
         host(s.ip)
  from auth.sessions s
  join auth.users u on u.id = s.user_id
  where s.not_after is null or s.not_after > now()
  order by 5 desc;
$$;

revoke all on function public.admin_open_sessions() from public, anon, authenticated;
grant execute on function public.admin_open_sessions() to service_role;

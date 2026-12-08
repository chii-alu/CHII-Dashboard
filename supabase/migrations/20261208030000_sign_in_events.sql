-- Sign-in log for the admin Control Panel (/admin).
-- Supabase records how each session signed in (auth.mfa_amr_claims: password, otp = email link, oauth = Google),
-- but sessions are deleted on sign-out, so there is no lasting history. This table keeps one row per sign-in,
-- written by a trigger, whatever the method. Only the server (service role) can read it. Safe to run again.

create table if not exists public.sign_in_events (
  id          bigserial primary key,
  session_id  uuid unique,
  user_id     uuid,
  email       text,
  method      text,           -- password | otp (email link) | oauth (Google) | other Supabase values
  ip          text,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists sign_in_events_created_at_idx on public.sign_in_events (created_at desc);
create index if not exists sign_in_events_user_idx on public.sign_in_events (user_id);

-- RLS on with no policies: browsers (anon / signed-in users) see nothing; the service role bypasses RLS.
alter table public.sign_in_events enable row level security;
revoke all on public.sign_in_events from anon, authenticated;

create or replace function public.log_sign_in() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  begin
    insert into public.sign_in_events (session_id, user_id, email, method, ip, user_agent, created_at)
    select s.id, s.user_id, u.email, new.authentication_method, host(s.ip), s.user_agent, new.created_at
    from auth.sessions s join auth.users u on u.id = s.user_id
    where s.id = new.session_id
    on conflict (session_id) do nothing;
  exception when others then
    -- Logging must never block a sign-in.
    null;
  end;
  return new;
end $$;

drop trigger if exists log_sign_in on auth.mfa_amr_claims;
create trigger log_sign_in after insert on auth.mfa_amr_claims
  for each row execute function public.log_sign_in();

-- Backfill from the sessions that still exist.
insert into public.sign_in_events (session_id, user_id, email, method, ip, user_agent, created_at)
select s.id, s.user_id, u.email, a.authentication_method, host(s.ip), s.user_agent, a.created_at
from auth.mfa_amr_claims a
join auth.sessions s on s.id = a.session_id
join auth.users u on u.id = s.user_id
on conflict (session_id) do nothing;

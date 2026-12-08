-- Access requests from people without an ALU email (Control Panel → Access requests).
-- A non-ALU email (typed on the sign-in page, or a Google account) with no dashboard role is not let in;
-- it lands here as 'pending'. An approver in the Control Panel approves it (gives a role and emails a
-- sign-in link) or rejects it. Once approved, the person signs in with their email at any time: each
-- sign-in emails them a one-time link, which proves the address is theirs.
-- Only the server (service role) reads or writes this table. Safe to run again.

create table if not exists public.access_requests (
  id           bigserial primary key,
  email        text not null,
  user_id      uuid,
  method       text,                    -- email | google
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  role         text,                    -- the role given on approval
  requested_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),  -- last time they tried to sign in
  attempts     integer not null default 1,
  decided_at   timestamptz,
  decided_by   text
);
-- One row per email (lower-case); a new attempt updates it.
create unique index if not exists access_requests_email_idx on public.access_requests (lower(email));
create index if not exists access_requests_status_idx on public.access_requests (status, last_seen_at desc);

alter table public.access_requests enable row level security;
revoke all on public.access_requests from anon, authenticated;

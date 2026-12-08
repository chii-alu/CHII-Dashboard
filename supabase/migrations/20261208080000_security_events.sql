-- Security log for the Control Panel's Logs page (Security section). One row per event:
--  category 'admin'   : what Control Panel accounts did (role changes, approvals, revokes, exports, opening the panel)
--  category 'blocked' : failed sign-ins, access requests, rejected emails trying again, pages or data someone isn't allowed to open
--  category 'unusual' : sign-ins from a new country or device, two far-apart places in a short time, sign-ins at night
-- severity: info | warning | alert (alerts are also emailed to the Control Panel accounts; `emailed` marks those).
-- Written by the server with the service role. Browsers cannot read or write it. Safe to run again.
create table if not exists public.security_events (
  id            bigserial primary key,
  created_at    timestamptz not null default now(),
  category      text not null,
  kind          text not null,
  severity      text not null default 'info',
  summary       text not null,
  actor_id      uuid,
  actor_email   text,
  target_email  text,
  path          text,
  detail        jsonb,
  ip            text,
  user_agent    text,
  city          text,
  region        text,
  country       text,
  emailed       boolean not null default false
);
create index if not exists security_events_created_idx on public.security_events (created_at desc);
create index if not exists security_events_kind_idx on public.security_events (kind, actor_email, created_at desc);

alter table public.security_events enable row level security;
revoke all on public.security_events from anon, authenticated;

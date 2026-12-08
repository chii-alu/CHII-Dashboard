-- Activity log for the Control Panel's Logs page (/admin/logs): what signed-in people do on the dashboards.
-- One row per page view (kind = 'view'), kept up to date while the page is open: seconds counts only the time
-- the tab was visible and in use (it stops after 5 idle minutes). Downloads of charts are kind = 'download'.
-- Written by /api/activity with the service role. Browsers cannot read or write it. Safe to run again.
create table if not exists public.activity_events (
  id            uuid primary key,
  user_id       uuid not null,
  email         text,
  kind          text not null default 'view',   -- view | download
  path          text not null,
  detail        text,                            -- downloads: the chart's title
  started_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  seconds       integer not null default 0
);
create index if not exists activity_events_started_idx on public.activity_events (started_at desc);
create index if not exists activity_events_user_idx on public.activity_events (user_id, started_at desc);

alter table public.activity_events enable row level security;
revoke all on public.activity_events from anon, authenticated;

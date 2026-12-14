-- The dashboards no longer need a sign-in (14 Dec 2026), so visits are tracked by IP address.
-- Visitors who are not signed in have no user_id; their rows carry the IP address instead.
-- Signed-in (Control Panel) accounts get both. Safe to run again.
alter table public.activity_events alter column user_id drop not null;
alter table public.activity_events add column if not exists ip text;
create index if not exists activity_events_ip_idx on public.activity_events (ip, started_at desc);

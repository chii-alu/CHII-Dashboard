-- Per-account dashboards, set by hand in the Control Panel (Accounts → Can open).
-- NULL (the default) = the dashboards of the account's role. A list replaces them, e.g. a HEMP account that
-- may also open HENT gets {HEMP,HENT}. The role still decides everything else (and "No access" removes all).
-- Users can read their own profile but not change it (RLS: select policy only). Safe to run again.
alter table public.profiles add column if not exists dashboards text[];
alter table public.profiles drop constraint if exists profiles_dashboards_valid;
alter table public.profiles add constraint profiles_dashboards_valid
  check (dashboards is null or (cardinality(dashboards) > 0 and dashboards <@ array['EXEC','HEMP','HENT','HECO','HM']::text[]));

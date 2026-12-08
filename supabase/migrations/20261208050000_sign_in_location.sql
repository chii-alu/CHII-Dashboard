-- Location for the Control Panel: city / region / country of each sign-in and access request.
-- Filled by the app from Vercel's location headers (x-vercel-ip-city, -country-region, -country),
-- which Vercel derives from the visitor's IP. Empty when running locally. Safe to run again.
alter table public.sign_in_events  add column if not exists city text, add column if not exists region text, add column if not exists country text;
alter table public.access_requests add column if not exists city text, add column if not exists region text, add column if not exists country text;

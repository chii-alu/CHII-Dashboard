-- Logs page: what kind of download each 'download' row was (chart | page | image). Safe to run again.
alter table public.activity_events add column if not exists download_type text;
update public.activity_events set download_type = 'chart' where kind = 'download' and download_type is null;

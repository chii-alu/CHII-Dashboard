-- Disk IO: the dashboards no longer use Supabase Realtime (pages check /api/data-version once a minute and
-- reload after a sync). With metric_values in the realtime publication, every row the Excel sync wrote was
-- decoded from the WAL and checked against every open subscription, which used most of the Disk IO budget.
-- Undo: alter publication supabase_realtime add table public.metric_values;
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'metric_values') then
    alter publication supabase_realtime drop table public.metric_values;
  end if;
end $$;

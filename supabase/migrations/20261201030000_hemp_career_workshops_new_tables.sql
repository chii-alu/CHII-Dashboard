-- HEMP Career Workshops sheet: new tables (one metric per table, rows go in breakdown/item).
insert into metrics (dashboard_id, section, metric_group, name, unit, is_headline)
select d.id, 'Intervention', v.grp, v.grp, v.unit, false
from dashboards d
cross join (values
  ('Quality Dimensions',                'score'),  -- Relevance, Quality, Usefulness, Confidence, NPS (1–5)
  ('Opportunities Most Interested In',  'count'),  -- participants choosing each opportunity
  ('Skills & Expertise Of Participants','count')   -- participants with each skill
) as v(grp, unit)
where d.code = 'HEMP'
on conflict (dashboard_id, section, metric_group, name) do nothing;

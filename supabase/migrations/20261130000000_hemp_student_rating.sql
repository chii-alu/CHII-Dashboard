-- HEMP programme sheets: "Student Rating" row in Programme Overview - Key Metrics
-- (average rating given by students), set up like "Employer Rating".
insert into metrics (dashboard_id, section, metric_group, name, unit, is_headline)
select d.id, 'Intervention', 'Programme Overview - Key Metrics', 'Student Rating', 'score', true
from dashboards d
where d.code = 'HEMP'
on conflict (dashboard_id, section, metric_group, name) do nothing;

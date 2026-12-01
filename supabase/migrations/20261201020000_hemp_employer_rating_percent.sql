-- HEMP Employer Rating is a % (the Internships target is 95%), not a 1–5 score.
-- Re-sync after this so the 0.95 target is stored as 95.
update metrics m
set unit = 'percent'
from dashboards d
where d.id = m.dashboard_id and d.code = 'HEMP'
  and m.metric_group = 'Programme Overview - Key Metrics' and m.name = 'Employer Rating';

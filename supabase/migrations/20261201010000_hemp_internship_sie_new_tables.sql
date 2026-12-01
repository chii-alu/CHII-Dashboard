-- HEMP workbook: new tables on the Internships and SIE sheets.
-- Breakdown tables are stored as one metric named after the table heading (rows go in breakdown),
-- the same way as Workplace Skills / Health Sector Readiness.
insert into metrics (dashboard_id, section, metric_group, name, unit, is_headline)
select d.id, 'Intervention', v.grp, v.name, v.unit, v.headline
from dashboards d
cross join (values
  -- Internships: per-organisation / per-competency ratings (1–5)
  ('Self-Rated Competencies',        'Self-Rated Competencies',        'score',   false),
  ('Objective Achievement',          'Objective Achievement',          'score',   false),
  ('Student Rating By Organization', 'Student Rating By Organization', 'score',   false),
  ('Supervisor Relationship',        'Supervisor Relationship',        'score',   false),
  ('Department Support',             'Department Support',             'score',   false),
  -- SIE: key metrics rows
  ('Programme Overview - Key Metrics', 'Overall Rating',             'score', true),
  ('Programme Overview - Key Metrics', 'Clarified Future Direction', 'score', true),
  -- SIE: breakdown tables
  ('Agreement (% Rating 4-5)',   'Agreement (% Rating 4-5)',   'percent', false),
  ('Overall Rating Scores',      'Overall Rating Scores',      'count',   false),
  ('Clarified Direction Scores', 'Clarified Direction Scores', 'count',   false)
) as v(grp, name, unit, headline)
where d.code = 'HEMP'
on conflict (dashboard_id, section, metric_group, name) do nothing;

-- HECO workbook (HECO_Dashboard_2026): metrics for every row and table on the programme sheets,
-- named the way the HECO pages look them up, so numbers typed into the workbook sync and show.

-- The hackathon has its own sheet; without an intervention of that name the sync files it under
-- a section called 'Public Sector Innovation Hackathon' instead of 'Intervention'.
insert into interventions (pillar_id, name)
select 3, 'Public Sector Innovation Hackathon'
where not exists (select 1 from interventions where name = 'Public Sector Innovation Hackathon');

-- The cards look for "Female Participation (%)"; the sync matches names ignoring symbols,
-- so the existing "Female Participation" metric is the one the workbook rows land on.
update metrics m set name = 'Female Participation (%)'
from dashboards d
where d.id = m.dashboard_id and d.code = 'HECO'
  and m.section = 'Intervention' and m.metric_group = 'Programme Overview - Key Metrics'
  and m.name = 'Female Participation';

-- Stat cards on the programme pages (one row each in PROGRAMME OVERVIEW - KEY METRICS).
insert into metrics (dashboard_id, section, metric_group, name, unit, is_headline)
select d.id, 'Intervention', 'Programme Overview - Key Metrics', v.name, v.unit, true
from dashboards d
cross join (values
  ('Total Applicants',          'count'),
  ('Fellows Accepted',          'count'),
  ('Fellows Graduated',         'count'),
  ('Completion Rate',           'percent'),
  ('Countries Represented',     'count'),
  ('Female Fellows',            'percent'),
  ('Problem Statements',        'count'),
  ('Seed Funding Awarded',      'currency_usd'),
  ('Inclusion Reach',           'percent'),
  ('Experts Hosted',            'count'),
  ('Sessions Delivered',        'count'),
  ('Research Projects',         'count'),
  ('Papers Published',          'count'),
  ('Grants Applied For',        'count'),
  ('Grants Secured',            'count'),
  ('Institutions Engaged',      'count'),
  ('Masterclass Reach',         'count'),
  ('Courses Delivered',         'count'),
  ('Participants Enrolled',     'count'),
  ('Organisations Represented', 'count')
) as v(name, unit)
where d.code = 'HECO'
on conflict (dashboard_id, section, metric_group, name) do nothing;

-- Chart tables (one metric per table, named after its heading; rows go in label/breakdown).
insert into metrics (dashboard_id, section, metric_group, name, unit, is_headline)
select d.id, 'Intervention', v.grp, v.grp, v.unit, false
from dashboards d
cross join (values
  ('Applicant Funnel by Cohort',                   'count'),
  ('Fellows by Country',                           'count'),
  ('Capstone Projects by Problem Area',            'count'),
  ('Hackathon Funnel',                             'count'),
  ('Projects by Problem Area',                     'count'),
  ('Participation by Hackathon Round',             'count'),
  ('Participants per Session or Event',            'count'),
  ('Experts by Area of Expertise',                 'count'),
  ('Participant Feedback Ratings',                 'count'),
  ('Papers by Research Topic',                     'count'),
  ('Grant Pipeline',                               'count'),
  ('Research Implementation',                      'count'),
  ('Masterclass Attendance per Session',           'count'),
  ('Enrolment per Course',                         'count'),
  ('Participants by Sector or Organisation Type',  'count'),
  ('Course Satisfaction Ratings',                  'count')
) as v(grp, unit)
where d.code = 'HECO'
on conflict (dashboard_id, section, metric_group, name) do nothing;

-- At a Glance cards that had no metric yet.
insert into metrics (dashboard_id, section, metric_group, name, unit, is_headline)
select d.id, 'At a Glance', 'HECO OVERVIEW', v.name, 'count', true
from dashboards d
cross join (values ('Partner Organisations Engaged'), ('Research Outputs')) as v(name)
where d.code = 'HECO'
on conflict (dashboard_id, section, metric_group, name) do nothing;

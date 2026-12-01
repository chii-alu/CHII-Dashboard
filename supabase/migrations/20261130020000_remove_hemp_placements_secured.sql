-- HEMP Internships overview: "Placements Secured" was replaced by "Unique Participants"
-- (workbook row 7). The old metric has no numbers and is on no HEMP sheet.
delete from metric_rollups
where source_metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                           where d.code = 'HEMP' and m.name = 'Placements Secured')
   or target_metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                           where d.code = 'HEMP' and m.name = 'Placements Secured');
delete from metric_values
where metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                    where d.code = 'HEMP' and m.name = 'Placements Secured');
delete from metrics m using dashboards d
where d.id = m.dashboard_id and d.code = 'HEMP' and m.name = 'Placements Secured';

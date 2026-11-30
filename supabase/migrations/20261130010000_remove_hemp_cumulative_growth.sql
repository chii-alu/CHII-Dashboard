-- HEMP: remove the "Cumulative Growth" chart metric (no longer on Career Workshops or in the workbook).
delete from metric_rollups
where source_metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                           where d.code = 'HEMP' and m.name = 'Cumulative Growth')
   or target_metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                           where d.code = 'HEMP' and m.name = 'Cumulative Growth');

delete from metric_values
where metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                    where d.code = 'HEMP' and m.name = 'Cumulative Growth');

delete from metrics m
using dashboards d
where d.id = m.dashboard_id and d.code = 'HEMP' and m.name = 'Cumulative Growth';

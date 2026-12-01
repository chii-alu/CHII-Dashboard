-- HEMP: remove the "Attendance Rate" headline metric (no longer a Career Workshops stat card).
delete from metric_rollups
where source_metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                           where d.code = 'HEMP' and m.name = 'Attendance Rate')
   or target_metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                           where d.code = 'HEMP' and m.name = 'Attendance Rate');

delete from metric_values
where metric_id in (select m.id from metrics m join dashboards d on d.id = m.dashboard_id
                    where d.code = 'HEMP' and m.name = 'Attendance Rate');

delete from metrics m
using dashboards d
where d.id = m.dashboard_id and d.code = 'HEMP' and m.name = 'Attendance Rate';

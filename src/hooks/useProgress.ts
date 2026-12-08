"use client";
import { useEffect, useState } from "react";
import type { ProgressRow } from "@/lib/progressInsight";
import { periodParam, periodHasTargets } from "@/lib/filter-years";
import { NO_TARGET_ROWS } from "@/lib/progressLabels";
import { useRefreshTick } from "@/hooks/useRefreshTick";

export function useProgress(dashboard: string, intervention?: string, section?: string, metricGroup?: string, year?: number | string) {
  const [byMetric, setByMetric] = useState<Record<string, ProgressRow>>({});
  // A period with no targets (2025): no fetch, and every card shows no progress bar or caption.
  const hasTargets = periodHasTargets(year);
  const tick = useRefreshTick(); // reload after each Excel sync
  useEffect(() => {
    if (!hasTargets) return;
    const params = new URLSearchParams({ dashboard });
    if (intervention) params.set("intervention", intervention);
    if (section) params.set("section", section);
    if (metricGroup) params.set("metricGroup", metricGroup);
    // A period filter label or year; "Cumulative Total"/"all" sends none (cumulative targets).
    const period = periodParam(year);
    if (period) params.set("year", period);
    const load = () =>
      fetch(`/api/progress?${params}`, { cache: "no-store" })
        .then((res) => res.json())
        .then((json) => {
          const map: Record<string, ProgressRow> = {};
          // A row for one item of a table (e.g. Employment Pathway Trend · Internships) is keyed by its item;
          // a metric's own row (no item) is keyed by the metric name.
          for (const row of json.progress ?? []) {
            if (row.item) { const k = String(row.item).trim(); if (!map[k]) map[k] = row; }
            else map[row.metric.trim()] = row;
          }
          setByMetric(map);
        })
        .catch((err) => console.error("[progress]", err));
    load();
  }, [dashboard, intervention, section, metricGroup, year, hasTargets, tick]);
  return hasTargets ? byMetric : NO_TARGET_ROWS;
}

"use client";
// Executive pages: read a section's rows from Supabase (via /api/exec-section) and shape them for charts.
// Nothing here holds a number: every value comes from the synced workbook. A table with no rows gives
// null, which the charts show as "In coming data" (never 0).
import { useEffect, useState } from "react";
import { periodQuery } from "@/lib/filter-years";
import { useRefreshTick } from "@/hooks/useRefreshTick";

export interface ExecRow {
  metric_group: string | null; metric: string; segment: string; item: string | null; breakdown: string | null;
  pillar: string | null; program: string | null; intervention: string | null; country: string | null;
  year: number | null; period: string | null; unit: string | null; value: number | null;
}

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The section's rows for the chosen period (cumulative when "all"), and every full year for trends. */
export function useExecSection(section: string, year: string) {
  const tick = useRefreshTick();
  const [rows, setRows] = useState<ExecRow[] | null>(null);
  const [yearRows, setYearRows] = useState<ExecRow[] | null>(null);
  useEffect(() => {
    let live = true;
    const base = `/api/exec-section/${encodeURIComponent(section)}`;
    fetch(`${base}${periodQuery(year)}`).then(r => r.json()).then(d => { if (live) setRows(d.rows ?? []); }).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [section, year, tick]);
  useEffect(() => {
    let live = true;
    fetch(`/api/exec-section/${encodeURIComponent(section)}?years=1`).then(r => r.json()).then(d => { if (live) setYearRows(d.rows ?? []); }).catch(() => live && setYearRows([]));
    return () => { live = false; };
  }, [section, tick]);
  return { rows, yearRows, loaded: rows !== null };
}

/** Rows of one workbook table (metric_group), matched loosely. */
export const tableRows = (rows: ExecRow[] | null, group: string): ExecRow[] =>
  (rows ?? []).filter(r => norm(r.metric_group) === norm(group) && r.value !== null);

/** One figure: a metric (and segment) in a table. */
export function figure(rows: ExecRow[] | null, group: string, metric: string, segment = "all"): number | null {
  const r = tableRows(rows, group).find(x => norm(x.metric) === norm(metric) && norm(x.segment) === norm(segment));
  return r ? Number(r.value) : null;
}

/** A breakdown table as [{ name, value }], one entry per row label (segment "all"); null when empty. */
export function items(rows: ExecRow[] | null, group: string, opts: { segment?: string; nameOf?: (r: ExecRow) => string | null } = {}) {
  const seg = opts.segment ?? "all";
  const nameOf = opts.nameOf ?? ((r: ExecRow) => r.item ?? r.pillar ?? r.program ?? r.metric);
  const out = tableRows(rows, group).filter(r => norm(r.segment) === norm(seg))
    .map(r => ({ name: nameOf(r) ?? "", value: Number(r.value) })).filter(r => r.name);
  return out.length ? out : null;
}

/** Segment rows of a table (female / refugee_idp / pwd ...) as [{ segment, item, value }]. */
export const segments = (rows: ExecRow[] | null, group: string) =>
  tableRows(rows, group).filter(r => r.segment !== "all").map(r => ({ segment: r.segment, item: r.item, value: Number(r.value) }));

/** A yearly trend: one point per full year, one series per key (item, or segment). Null when no years. */
export function trend(yearRows: ExecRow[] | null, group: string, keyOf: (r: ExecRow) => string | null) {
  const byYear = new Map<number, Record<string, number | string>>();
  for (const r of tableRows(yearRows, group)) {
    const key = keyOf(r);
    if (!key || r.year == null) continue;
    const point = byYear.get(r.year) ?? { year: String(r.year) };
    point[key] = Number(r.value);
    byYear.set(r.year, point);
  }
  const out = Array.from(byYear.entries()).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  return out.length ? out : null;
}

export const SEGMENT_LABEL: Record<string, string> = { female: "Female", male: "Male", refugee_idp: "Refugee / IDP", pwd: "PWD", all: "Total" };

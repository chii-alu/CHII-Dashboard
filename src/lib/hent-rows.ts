"use client";
// Every row of one HENT programme (Intervention section) in every year and half, for charts drawn
// over time. Nothing here names a year or a number: the years and labels come from the Supabase rows.
import { useDashboardData } from "@/hooks/useDashboardData";

export type HentRow = {
  metric_group: string | null; metric: string; label: string | null; breakdown: string | null;
  segment: string; year: number | null; period: string | null; value: number;
};

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();

export function useHentRows(intervention: string) {
  const { data } = useDashboardData<HentRow[]>(
    () => fetch(`/api/hent-section/Intervention?rows=1&intervention=${encodeURIComponent(intervention)}`)
      .then(r => r.json()).then(r => (r.rows ?? []) as HentRow[]).catch(() => []),
    [intervention]
  );
  return data ?? null;
}

/** Rows of one workbook table (matched by metric or group name, ignoring capitals and punctuation). */
export function tableRows(rows: HentRow[] | null, name: string): HentRow[] {
  const want = norm(name);
  return (rows ?? []).filter(r => norm(r.metric) === want || norm(r.metric_group) === want);
}

/** The years that have rows, oldest first. */
export function yearsOf(rows: HentRow[]): number[] {
  return Array.from(new Set(rows.map(r => r.year).filter((y): y is number => y !== null))).sort((a, b) => a - b);
}

/** A year's value: its full-year row, otherwise its halves added up. Null when the year has neither. */
export function yearValue(rows: HentRow[], year: number): number | null {
  const inYear = rows.filter(r => r.year === year);
  const full = inYear.find(r => !r.period);
  if (full) return full.value;
  const halves = inYear.filter(r => r.period);
  return halves.length ? halves.reduce((s, r) => s + r.value, 0) : null;
}

/** The Cumulative Total column's value (no year). */
export function totalValue(rows: HentRow[]): number | null {
  return rows.find(r => r.year === null)?.value ?? null;
}

/** Time points, oldest first: each year's halves when it has them ("2026 H1"), otherwise the year. */
export function timePoints(rows: HentRow[]): { name: string; value: number }[] {
  const out: { name: string; value: number }[] = [];
  for (const y of yearsOf(rows)) {
    const halves = rows.filter(r => r.year === y && r.period).sort((a, b) => String(a.period).localeCompare(String(b.period)));
    if (halves.length) halves.forEach(h => out.push({ name: `${y} ${h.period}`, value: h.value }));
    else {
      const v = yearValue(rows, y);
      if (v !== null) out.push({ name: String(y), value: v });
    }
  }
  return out;
}

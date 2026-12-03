// Executive "CSAT Score": the simple average of the participant ratings (out of 5) that the
// HEMP, HENT and HECO interventions report. Each intervention counts once, whatever its size.
// It follows the period filter and recalculates from the synced rows, so a new rating in any
// workbook is included after the next sync. No ratings for the period -> null ("In coming data").
import { parsePeriod } from "@/lib/filter-years";

export interface RatingRow {
  dashboard: string;
  intervention: string | null;
  metric: string;
  year: number | null;
  period: string | null;
  value: number | null;
}

/** Rating rows, in the order they are preferred when an intervention reports more than one. */
export const RATING_METRICS = ["Overall Rating", "Satisfaction Score", "Student Rating", "Quality Score", "Average Rating", "Average Score"];

export interface CsatResult {
  score: number | null;                     // simple average, out of 5
  parts: { dashboard: string; intervention: string; metric: string; value: number }[];
}

export function computeCsat(rows: RatingRow[], periodValue: string | null): CsatResult {
  const { year, half } = parsePeriod(periodValue);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  /** One rating series' value for the period: Cumulative Total (else its period columns),
   *  a year's full-year cell (else its halves), or a half's own cell. */
  const valueIn = (rs: RatingRow[]): number | null => {
    const n = (r: RatingRow) => Number(r.value);
    if (year === null) {
      const own = rs.find(r => r.year == null);
      if (own) return n(own);
      return mean(rs.filter(r => r.year != null && (r.period || !rs.some(h => h.year === r.year && h.period))).map(n));
    }
    if (half) { const r = rs.find(x => x.year === year && x.period === half); return r ? n(r) : null; }
    const full = rs.find(r => r.year === year && !r.period);
    return full ? n(full) : mean(rs.filter(r => r.year === year && r.period).map(n));
  };

  const valid = rows.filter(r => r.intervention && r.value !== null && Number(r.value) > 0 && Number(r.value) <= 5);
  const keys = Array.from(new Set(valid.map(r => `${r.dashboard}|${r.intervention}`)));
  const parts: CsatResult["parts"] = [];
  for (const key of keys) {
    const [dashboard, intervention] = key.split("|");
    for (const metric of RATING_METRICS) {
      const v = valueIn(valid.filter(r => r.dashboard === dashboard && r.intervention === intervention && r.metric === metric));
      if (v !== null) { parts.push({ dashboard, intervention, metric, value: v }); break; }
    }
  }
  const avg = mean(parts.map(p => p.value));
  return { score: avg === null ? null : Math.round(avg * 100) / 100, parts };
}

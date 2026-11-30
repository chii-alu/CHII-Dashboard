// HEMP At a Glance "insights", calculated from the synced workbook data instead of being
// typed into the workbook. Each card follows the period filter (Cumulative Total, a year,
// or a half). A card whose inputs are missing shows "In coming data" - nothing defaults to 0.
// Metric names are matched loosely (case-insensitive, with known alternatives) because the
// workbook rows can be renamed.
import { parsePeriod, rowInPeriod, type Half } from "@/lib/filter-years";

export interface HempRow {
  section: string;
  metric: string;
  metric_group?: string | null;
  value_type: string;
  year: number | null;
  period: string | null;
  segment: string;
  intervention?: string | null;
  label?: string | null;
  breakdown?: string | null;
  country?: string | null;
  value: number | null;
}

export interface HempInsight {
  key: string;
  title: string;
  figure: string | null;   // the big number; null = "In coming data"
  detail: string;          // what the figure is
  copy: string;            // supporting context
}

/** Female participation target when the workbook sets none. */
export const HEMP_GENDER_TARGET = 50;

const fmtPct = (n: number) => `${Math.round(n)}%`;
const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtChange = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(Math.round(n))}%`;
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

// Accepted names for each figure (first match wins).
const NAMES = {
  students: ["Total Students Reached", "Total Enrolled", "Unique Participants"],
  female: ["Female %", "Female Share", "Female Participation"],
  countries: ["Countries Reached"],
  inclusion: ["Inclusion Reach"],
  engagementRate: ["HEMP engagement rate", "HEMP Engagement Rate"],
  mapCountry: ["Participants by Country"],
};
// HEMP pathways on At a Glance, in display order.
const PATHWAYS: { label: string; names: string[] }[] = [
  { label: "Career exposure", names: ["Career Exposure"] },
  { label: "Internships", names: ["Internships"] },
  { label: "SIE", names: ["SIE placements", "SIE Placements"] },
  { label: "Courses", names: ["Courses"] },
];

type Slot = { year: number | null; half: Half | null };
const slotValue = (s: Slot) => (s.year === null ? null : s.half ? `${s.half} ${s.year}` : String(s.year));
const slotLabel = (s: Slot) => (s.year === null ? "to date" : s.half ? `${s.half} ${s.year}` : String(s.year));
/** H2 -> H1 of the same year; H1 -> H2 of the year before; a year -> the year before. */
function previousOf(p: Slot): Slot | null {
  if (p.year === null) return null;
  if (p.half === "H2") return { year: p.year, half: "H1" };
  if (p.half === "H1") return { year: p.year - 1, half: "H2" };
  return { year: p.year - 1, half: null };
}

export function computeHempInsights(rows: HempRow[], periodValue: string | null): HempInsight[] {
  const p = parsePeriod(periodValue);
  const now: Slot = { year: p.year, half: p.half };
  const isName = (metric: string, names: string[]) => names.some(n => norm(n) === norm(metric));

  const find = (valueType: string, section: string, names: string[], slot: Slot, intervention: string | null = null) => {
    const want = slotValue(slot);
    for (const name of names) {
      const row = rows.find(r => r.value_type === valueType && r.section === section && norm(r.metric) === norm(name)
        && r.segment === "all" && !r.label && !r.breakdown && !r.country
        && (intervention === null ? !r.intervention : r.intervention === intervention)
        && r.value !== null && rowInPeriod(want, r));
      if (row) return Number(row.value);
    }
    return null;
  };
  const glance = (names: string[], slot: Slot = now) => find("actual", "At a Glance", names, slot);
  const glanceTarget = (names: string[]) => find("target", "At a Glance", names, now);
  const growth = (names: string[]): string => {
    const prev = previousOf(now);
    if (!prev) return "";
    const a = glance(names), b = glance(names, prev);
    if (a === null || b === null || b === 0) return "";
    return `${fmtChange(((a - b) / b) * 100)} ${slotLabel(now)} vs ${slotLabel(prev)}`;
  };
  const students = glance(NAMES.students);
  const insights: HempInsight[] = [];

  // 1. Female participation against the gender target, with the strongest intervention.
  {
    const share = glance(NAMES.female);
    const goal = glanceTarget(NAMES.female) ?? HEMP_GENDER_TARGET;
    const gap = share === null ? "" : share >= goal
      ? `Above the ${fmtPct(goal)} target`
      : `${Math.round(goal - share)} pts below the ${fmtPct(goal)} target`;
    const want = slotValue(now);
    const byIntervention = rows.filter(r => r.value_type === "actual" && r.section === "Intervention" && r.intervention
      && isName(r.metric, ["Female Participation"]) && r.segment === "all" && !r.label && r.value !== null && rowInPeriod(want, r))
      .map(r => ({ name: String(r.intervention), value: Number(r.value) }))
      .sort((a, b) => b.value - a.value);
    const top = byIntervention[0];
    insights.push({
      key: "female",
      title: "Female Participation",
      figure: share === null ? null : fmtPct(share),
      detail: `Female mission students (target: ${fmtPct(goal)})`,
      copy: [gap, top ? `Highest: ${top.name} ${fmtPct(top.value)}` : ""].filter(Boolean).join(" · "),
    });
  }

  // 2. Regional reach: countries reached, where students come from, and growth on the previous period.
  {
    const want = slotValue(now);
    const byCountry = new Map<string, number>();
    // Only the mission-students row per country (the other breakdowns are programme participants).
    const isMissionRow = (r: HempRow) => !r.breakdown || /^mission students( participants)?$/i.test(r.breakdown.trim());
    rows.filter(r => r.value_type === "actual" && r.section === "Map" && !r.intervention && isName(r.metric, NAMES.mapCountry)
      && isMissionRow(r) && r.country && r.value !== null && Number(r.value) > 0 && rowInPeriod(want, r))
      .forEach(r => byCountry.set(String(r.country), (byCountry.get(String(r.country)) ?? 0) + Number(r.value)));
    const countries = glance(NAMES.countries) ?? (byCountry.size ? byCountry.size : null);
    const mapTotal = Array.from(byCountry.values()).reduce((a, b) => a + b, 0);
    const top = Array.from(byCountry.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2)
      .map(([c, v]) => `${c} ${fmtPct((v / mapTotal) * 100)}`).join(", ");
    insights.push({
      key: "reach",
      title: "Regional Reach",
      figure: countries === null ? null : fmtNum(countries),
      detail: `Countries reached${students !== null ? ` · ${fmtNum(students)} students` : ""}`,
      copy: [top ? `Most students: ${top}` : "", growth(NAMES.students)].filter(Boolean).join(" · "),
    });
  }

  // 3. HEMP engagement: the engagement rate when the workbook has it, otherwise the opportunities
  //    taken up across the pathways; the copy shows how they split.
  {
    const parts = PATHWAYS.map(pw => ({ label: pw.label, value: glance(pw.names) }))
      .filter((x): x is { label: string; value: number } => x.value !== null);
    const total = parts.reduce((a, b) => a + b.value, 0);
    const split = total ? parts.filter(x => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 3)
      .map(x => `${x.label} ${fmtPct((x.value / total) * 100)}`).join(" · ") : "";
    const rate = glance(NAMES.engagementRate);
    if (rate !== null) {
      insights.push({
        key: "engagement",
        title: "HEMP Engagement",
        figure: fmtPct(rate),
        detail: "Mission students in at least one HEMP activity",
        copy: [parts.length ? `${fmtNum(total)} opportunities` : "", split].filter(Boolean).join(" · "),
      });
    } else {
      insights.push({
        key: "engagement",
        title: "HEMP Engagement",
        figure: parts.length ? fmtNum(total) : null,
        detail: `HEMP opportunities taken up${students ? ` · ${(total / students).toFixed(1)} per student` : ""}`,
        copy: split,
      });
    }
  }

  // 4. Inclusion reach: students with a disability or refugee/IDP status, against its target.
  {
    const share = glance(NAMES.inclusion);
    const goal = glanceTarget(NAMES.inclusion);
    const status = share === null || goal === null ? "" : share >= goal
      ? `Above the ${fmtPct(goal)} target`
      : `${Math.round(goal - share)} pts below the ${fmtPct(goal)} target`;
    const about = share !== null && students ? `About ${fmtNum((share / 100) * students)} of ${fmtNum(students)} students` : "";
    insights.push({
      key: "inclusion",
      title: "Inclusion Reach",
      figure: share === null ? null : fmtPct(share),
      detail: "Participants with a disability or humanitarian status (each counted once)",
      copy: [about, status].filter(Boolean).join(" · "),
    });
  }

  return insights;
}

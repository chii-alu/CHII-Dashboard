// HEMP At a Glance "insights", calculated from the five HEMP interventions' synced data
// (Career Workshops, Exposure Events, Internships, SIE, Courses) - not from the mission-student rows.
// Every card follows the period filter (Cumulative Total, a year, or a half) and recalculates on each
// load, so new numbers in the workbook show up after the next sync. An intervention with no data for
// the period is simply left out; a card with no data at all shows "In coming data" - nothing defaults to 0.
// Metric names are matched loosely (case-insensitive, with known alternatives) because workbook rows
// differ between interventions and can be renamed.
import { parsePeriod, type Half } from "@/lib/filter-years";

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

/** Female participation target when no intervention sets one. */
export const HEMP_GENDER_TARGET = 50;

/** The interventions the insights are built from, in display order. */
export const HEMP_INTERVENTIONS = ["Career Workshops", "Exposure Events", "Internships", "SIE", "Courses"];

const fmtPct = (n: number) => `${Math.round(n)}%`;
const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtScore = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const fmtChange = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(Math.round(n))}%`;
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

// Each intervention's key-metrics rows use their own names; the first name found is used.
const NAMES = {
  participants: ["Total Participants", "Unique Participants", "Participants Selected", "Participants", "Total Enrolled", "Enrolled", "Total Registrations", "Registrations", "Attendees"],
  female: ["Female Participation", "Female %", "Female Share"],
  inclusion: ["Inclusion Reach"],
  rating: ["Quality Score", "Student Rating", "Overall Rating", "Satisfaction Score", "Average Rating", "Rating"],
};

type Slot = { year: number | null; half: Half | null };
const slotLabel = (s: Slot) => (s.year === null ? "to date" : s.half ? `${s.half} ${s.year}` : String(s.year));
/** H2 -> H1 of the same year; H1 -> H2 of the year before; a year -> the year before. */
function previousOf(p: Slot): Slot | null {
  if (p.year === null) return null;
  if (p.half === "H2") return { year: p.year, half: "H1" };
  if (p.half === "H1") return { year: p.year - 1, half: "H2" };
  return { year: p.year - 1, half: null };
}

type Combine = "sum" | "mean";

export function computeHempInsights(rows: HempRow[], periodValue: string | null): HempInsight[] {
  const p = parsePeriod(periodValue);
  const now: Slot = { year: p.year, half: p.half };
  const isIntervention = (r: HempRow, name: string) => norm(r.intervention) === norm(name);
  const isKeyRow = (r: HempRow) => r.section === "Intervention" && r.segment === "all" && !r.label && !r.breakdown && !r.country && r.value !== null;

  /** The rows of the first matching metric name for an intervention (actual or target). */
  const metricRows = (iv: string, names: string[], valueType = "actual") => {
    for (const name of names) {
      const rs = rows.filter(r => r.value_type === valueType && isKeyRow(r) && isIntervention(r, iv) && norm(r.metric) === norm(name));
      if (rs.length) return rs;
    }
    return [] as HempRow[];
  };

  /** A value for a slot. Cumulative uses the Cumulative Total row, else the period columns combined;
   *  a whole year uses its full-year row, else its halves combined; a half uses its own row. */
  const valueIn = (rs: HempRow[], slot: Slot, combine: Combine): number | null => {
    const num = (r: HempRow) => Number(r.value);
    const together = (xs: HempRow[]) => xs.length === 0 ? null
      : combine === "sum" ? xs.reduce((a, r) => a + num(r), 0) : xs.reduce((a, r) => a + num(r), 0) / xs.length;
    if (slot.year === null) {
      const own = rs.find(r => r.year == null);
      if (own) return num(own);
      // period columns: every half, plus whole years that have no halves (e.g. 2025)
      return together(rs.filter(r => r.year != null && (r.period || !rs.some(h => h.year === r.year && h.period))));
    }
    if (slot.half) return rs.find(r => r.year === slot.year && r.period === slot.half) ? num(rs.find(r => r.year === slot.year && r.period === slot.half)!) : null;
    const full = rs.find(r => r.year === slot.year && !r.period);
    if (full) return num(full);
    return together(rs.filter(r => r.year === slot.year && r.period));
  };

  /** One intervention's figures for a slot. */
  const profile = (iv: string, slot: Slot) => {
    const participants = valueIn(metricRows(iv, NAMES.participants), slot, "sum");
    // The sheets hold the female % in Cumulative Total and the number of female participants in each
    // period column; a period value larger than the participants can only be a %.
    const femaleRaw = valueIn(metricRows(iv, NAMES.female), slot, slot.year === null ? "mean" : "sum");
    let femaleCount: number | null = null;
    if (femaleRaw !== null && participants) {
      femaleCount = slot.year === null || femaleRaw > participants ? (femaleRaw / 100) * participants : femaleRaw;
    }
    const inclusion = valueIn(metricRows(iv, NAMES.inclusion), slot, "mean");
    const rating = valueIn(metricRows(iv, NAMES.rating), slot, "mean");
    const target = (names: string[]) => { const t = metricRows(iv, names, "target").find(r => r.year == null); return t ? Number(t.value) : null; };
    return {
      name: iv, participants, femaleCount,
      femalePct: femaleCount !== null && participants ? (femaleCount / participants) * 100 : null,
      inclusion, rating: rating !== null && rating <= 5 ? rating : null,
      femaleTarget: target(NAMES.female), inclusionTarget: target(NAMES.inclusion),
    };
  };

  const ivs = HEMP_INTERVENTIONS.map(iv => profile(iv, now));
  const withParticipants = ivs.filter((x): x is typeof x & { participants: number } => x.participants !== null && x.participants > 0);
  const totalParticipants = withParticipants.reduce((a, x) => a + x.participants, 0);
  /** Participant-weighted average of a figure over the interventions that have both. */
  const weighted = (get: (x: (typeof ivs)[number]) => number | null) => {
    const xs = withParticipants.filter(x => get(x) !== null);
    const w = xs.reduce((a, x) => a + x.participants, 0);
    return w ? xs.reduce((a, x) => a + get(x)! * x.participants, 0) / w : null;
  };
  const insights: HempInsight[] = [];

  // 1. Programme reach: participants across the interventions, the largest ones, and change on the previous period.
  {
    const split = totalParticipants ? [...withParticipants].sort((a, b) => b.participants - a.participants).slice(0, 2)
      .map(x => `${x.name} ${fmtPct((x.participants / totalParticipants) * 100)}`).join(" · ") : "";
    let growth = "";
    const prev = previousOf(now);
    if (prev && totalParticipants) {
      // Only interventions with participants in both periods, so a newly reported intervention isn't counted as growth.
      const pairs = withParticipants
        .map(x => ({ now: x.participants, before: profile(x.name, prev).participants }))
        .filter((x): x is { now: number; before: number } => x.before !== null && x.before > 0);
      const a = pairs.reduce((s, x) => s + x.now, 0), b = pairs.reduce((s, x) => s + x.before, 0);
      if (pairs.length && b > 0) {
        growth = `${fmtChange(((a - b) / b) * 100)} ${slotLabel(now)} vs ${slotLabel(prev)}`
          + (pairs.length < withParticipants.length ? ` (${pairs.length === 1 ? "the intervention" : "interventions"} in both)` : "");
      }
    }
    insights.push({
      key: "reach",
      title: "Programme Reach",
      figure: withParticipants.length ? fmtNum(totalParticipants) : null,
      detail: withParticipants.length ? `Participants across ${withParticipants.length} of ${HEMP_INTERVENTIONS.length} interventions` : "Participants across the HEMP interventions",
      copy: [split, growth].filter(Boolean).join(" · "),
    });
  }

  // 2. Female participation across the interventions, against the target, with the highest intervention.
  {
    const xs = withParticipants.filter(x => x.femaleCount !== null);
    const female = xs.reduce((a, x) => a + x.femaleCount!, 0);
    const base = xs.reduce((a, x) => a + x.participants, 0);
    const share = base ? (female / base) * 100 : null;
    const goal = weighted(x => x.femaleTarget) ?? HEMP_GENDER_TARGET;
    const gap = share === null ? "" : share >= goal
      ? `Above the ${fmtPct(goal)} target`
      : `${Math.round(goal - share)} pts below the ${fmtPct(goal)} target`;
    const top = [...xs].sort((a, b) => b.femalePct! - a.femalePct!)[0];
    insights.push({
      key: "female",
      title: "Female Participation",
      figure: share === null ? null : fmtPct(share),
      detail: share === null ? "Female participants across interventions" : `About ${fmtNum(female)} of ${fmtNum(base)} participants (target: ${fmtPct(goal)})`,
      copy: [gap, top && xs.length > 1 ? `Highest: ${top.name} ${fmtPct(top.femalePct!)}` : ""].filter(Boolean).join(" · "),
    });
  }

  // 3. Inclusion reach across the interventions (participants with a disability or refugee/IDP status).
  {
    const share = weighted(x => x.inclusion);
    const xs = withParticipants.filter(x => x.inclusion !== null);
    const base = xs.reduce((a, x) => a + x.participants, 0);
    const goal = weighted(x => x.inclusionTarget);
    const status = share === null || goal === null ? "" : share >= goal
      ? `Above the ${fmtPct(goal)} target`
      : `${Math.round(goal - share)} pts below the ${fmtPct(goal)} target`;
    const top = [...xs].sort((a, b) => b.inclusion! - a.inclusion!)[0];
    insights.push({
      key: "inclusion",
      title: "Inclusion Reach",
      figure: share === null ? null : fmtPct(share),
      detail: share === null ? "Participants with a disability or humanitarian status" : `About ${fmtNum((share / 100) * base)} of ${fmtNum(base)} participants with a disability or refugee/IDP status`,
      copy: [status, top && xs.length > 1 ? `Highest: ${top.name} ${fmtPct(top.inclusion!)}` : ""].filter(Boolean).join(" · "),
    });
  }

  // 4. Participant rating: the average rating (out of 5) across the interventions, best and lowest.
  {
    const rated = ivs.filter(x => x.rating !== null).sort((a, b) => b.rating! - a.rating!);
    const avg = rated.length ? rated.reduce((a, x) => a + x.rating!, 0) / rated.length : null;
    const best = rated[0], low = rated[rated.length - 1];
    insights.push({
      key: "rating",
      title: "Participant Rating",
      figure: avg === null ? null : fmtScore(avg),
      detail: rated.length ? `Average rating out of 5 across ${rated.length} ${rated.length === 1 ? "intervention" : "interventions"}` : "Average participant rating out of 5",
      copy: rated.length > 1 ? `Highest: ${best.name} ${fmtScore(best.rating!)} · Lowest: ${low.name} ${fmtScore(low.rating!)}` : rated.length ? `${best.name} ${fmtScore(best.rating!)}` : "",
    });
  }

  return insights;
}

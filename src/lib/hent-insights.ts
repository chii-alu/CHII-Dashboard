// HENT "Key Insights", calculated from the synced data (like lib/exec-insights) instead of being
// typed into the workbook. Each card follows the period (Cumulative, a year, or a half) and compares
// with the period before. A card whose inputs are missing shows "In coming data" - never 0.
import { parsePeriod, rowInPeriod } from "@/lib/filter-years";
import { previousOf, slotLabel, slotValue, type Slot, GENDER_PARITY_TARGET } from "@/lib/exec-insights";

export interface HentRow {
  section: string;
  intervention: string | null;
  metric: string;
  value_type: string;
  year: number | null;
  period: string | null;
  segment: string;
  label?: string | null;
  value: number | null;
}

export interface Insight {
  key: string;
  title: string;
  figure: string | null;
  detail: string;
  copy: string;
}

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const pct = (part: number, whole: number) => (part / whole) * 100;
const fmtPct = (n: number) => `${Math.round(n)}%`;
const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtUsd = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`);
const fmtChange = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(Math.round(n))}%`;

export function computeHentInsights(rows: HentRow[], periodValue: string | null): Insight[] {
  const p = parsePeriod(periodValue);
  const now: Slot = { year: p.year, half: p.half };
  const actual = rows.filter(r => r.value_type === "actual" && r.value !== null && !r.label);

  /** One figure: section, optional programme (intervention), metric, segment, period. */
  const get = (section: string, metric: string, slot: Slot, opts: { intervention?: string; segment?: string } = {}): number | null => {
    const want = slotValue(slot);
    const row = actual.find(r => r.section === section && norm(r.metric) === norm(metric)
      && r.segment === (opts.segment ?? "all")
      && (!opts.intervention || norm(r.intervention) === norm(opts.intervention))
      && rowInPeriod(want, r));
    return row ? Number(row.value) : null;
  };

  // "Growth": the period against the one before. Cumulative compares the latest year with data to the year before.
  const years = Array.from(new Set(actual.filter(r => r.section === "At a Glance" && r.year != null && !r.period).map(r => Number(r.year)))).sort();
  const latest = years[years.length - 1] ?? null;
  const cmpNow: Slot = p.year === null ? { year: latest, half: null } : now;
  const cmpPrev: Slot | null = p.year === null ? (latest !== null ? { year: latest - 1, half: null } : null) : previousOf(now);
  const growth = (metric: string): string => {
    if (cmpNow.year === null || !cmpPrev) return "";
    const a = get("At a Glance", metric, cmpNow);
    const b = get("At a Glance", metric, cmpPrev);
    if (a === null || b === null || b === 0) return "";
    return `${fmtChange(pct(a - b, b))} ${slotLabel(cmpNow)} vs ${slotLabel(cmpPrev)}`;
  };
  const join = (...parts: string[]) => parts.filter(Boolean).join(" · ");

  const out: Insight[] = [];

  // 1. Gender balance: female share of masterclass attendees, and women-led share of ventures supported.
  {
    const f = get("Intervention", "Attendance By Gender Per Year", now, { intervention: "Masterclasses", segment: "female" });
    const m = get("Intervention", "Attendance By Gender Per Year", now, { intervention: "Masterclasses", segment: "male" });
    const share = f !== null && m !== null && f + m > 0 ? pct(f, f + m) : null;
    const ventures = get("At a Glance", "Ventures Supported", now);
    const women = get("Intervention", "Women-Led Ventures Supported", now, { intervention: "Ventures" });
    const womenShare = ventures && women !== null ? pct(women, ventures) : null;
    const gap = share === null ? "" : share >= GENDER_PARITY_TARGET
      ? `At or above the ${GENDER_PARITY_TARGET}% parity target`
      : `${Math.round(GENDER_PARITY_TARGET - share)} ${Math.round(GENDER_PARITY_TARGET - share) === 1 ? "pt" : "pts"} below ${GENDER_PARITY_TARGET}% parity`;
    out.push({
      key: "gender",
      title: "Gender Balance",
      figure: share === null ? null : fmtPct(share),
      detail: "Female share of masterclass attendees",
      copy: join(gap, womenShare !== null ? `${fmtPct(womenShare)} of ventures supported are women-led` : ""),
    });
  }

  // 2. Funding conversion: ventures funded as a share of ventures supported.
  {
    const supported = get("At a Glance", "Ventures Supported", now);
    const funded = get("At a Glance", "Ventures Funded", now);
    out.push({
      key: "conversion",
      title: "Funding Conversion",
      figure: supported && funded !== null ? fmtPct(pct(funded, supported)) : null,
      detail: "Ventures supported that went on to be funded",
      copy: join(supported && funded !== null ? `${fmtNum(funded)} of ${fmtNum(supported)} ventures` : "", growth("Ventures Funded")),
    });
  }

  // 3. Capital leverage: follow-on capital raised for every $1 of catalytic capital deployed.
  {
    const catalytic = get("At a Glance", "Capital Deployed", now);
    const followOn = get("Intervention", "Follow-on Capital Raised", now, { intervention: "Venture Funding" });
    out.push({
      key: "leverage",
      title: "Capital Leverage",
      figure: catalytic && followOn !== null ? `${(followOn / catalytic).toFixed(1)}x` : null,
      detail: "Follow-on capital raised per $1 deployed",
      copy: join(catalytic !== null && followOn !== null ? `${fmtUsd(followOn)} raised on ${fmtUsd(catalytic)} deployed` : "", growth("Capital Deployed")),
    });
  }

  // 4. Job creation: jobs created, per venture supported, and the change on the previous period.
  {
    const jobs = get("At a Glance", "Total Jobs Created", now);
    const supported = get("At a Glance", "Ventures Supported", now);
    out.push({
      key: "jobs",
      title: "Job Creation",
      figure: jobs === null ? null : fmtNum(jobs),
      detail: `Jobs created by HENT ventures, ${slotLabel(now)}`,
      copy: join(jobs !== null && supported ? `${(jobs / supported).toFixed(1)} jobs per venture supported` : "", growth("Total Jobs Created")),
    });
  }

  return out;
}

/** HECO: only a few figures are synced so far; each card is filled when its inputs arrive. */
export function computeHecoInsights(rows: HentRow[]): Insight[] {
  const actual = rows.filter(r => r.value_type === "actual" && r.value !== null && !r.label && r.year == null);
  const get = (metric: string, segment = "all") =>
    actual.find(r => r.section === "At a Glance" && norm(r.metric) === norm(metric) && r.segment === segment)?.value ?? null;
  const getIn = (intervention: string, metric: string) =>
    actual.find(r => r.section === "Intervention" && norm(r.intervention) === norm(intervention) && norm(r.metric) === norm(metric) && r.segment === "all")?.value ?? null;
  const reached = get("Total Beneficiaries Reached");
  const female = get("Total Beneficiaries Reached", "female");
  // The sheet's own Female Participation (%) comes first; worked out from the female count only without it.
  const femalePct = get("Female Participation (%)") ?? (reached && female !== null ? pct(female, reached) : null);
  // Female target from the sheet's Targets row; 50% parity only when none is set.
  const femaleTarget = rows.find(r => r.value_type === "target" && r.value !== null && !r.label && r.year == null && r.period == null
    && r.section === "At a Glance" && norm(r.metric) === norm("Female Participation (%)") && r.segment === "all")?.value ?? null;
  const goal = femaleTarget ?? GENDER_PARITY_TARGET;
  const graduated = get("PSF Fellows Graduated");
  const hier = getIn("Health Expert in Residence Programme", "Participants Reached");
  return [
    {
      key: "reach",
      title: "Beneficiaries Reached",
      figure: reached === null ? null : fmtNum(reached),
      detail: "People reached across HECO programmes",
      copy: "",
    },
    {
      key: "gender",
      title: "Gender Balance",
      figure: femalePct === null ? null : fmtPct(femalePct),
      detail: `Female beneficiaries (target: ${fmtPct(goal)})`,
      copy: femalePct === null ? "" : femalePct >= goal ? `At or above the ${fmtPct(goal)} target` : `${Math.round(goal - femalePct)} pts below the ${fmtPct(goal)} target`,
    },
    {
      key: "psf",
      title: "PSF Graduates",
      figure: graduated === null ? null : fmtNum(graduated),
      detail: "Fellows who completed the PSF programme",
      copy: reached && graduated !== null ? `${fmtPct(pct(graduated, reached))} of beneficiaries reached` : "",
    },
    {
      key: "hier",
      title: "Expert Residency Reach",
      figure: hier === null ? null : fmtNum(hier),
      detail: "Participants reached by Health Experts in Residence",
      copy: reached && hier !== null ? `${fmtPct(pct(hier, reached))} of beneficiaries reached` : "",
    },
  ];
}

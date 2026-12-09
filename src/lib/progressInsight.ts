export type ProgressRow = {
  metric: string;
  unit: string; // "percent" | "count" | "score" | "currency_usd" | "months"
  actual: number | null;
  target: number | null;
  progress_pct: number | null;
  /** Set on NO_TARGET_ROW: the period has no targets, so the card shows no bar and no caption. */
  hidden?: boolean;
};

/** Stands in for every card's row when the period has no targets (see periodHasTargets). */
export const NO_TARGET_ROW: ProgressRow = { metric: "", unit: "count", actual: null, target: null, progress_pct: null, hidden: true };
/** The insight for a period with no targets: no bar, empty caption (cards render nothing). */
export const HIDDEN_PROGRESS = { barPct: null, caption: "", status: "no-target" } as const;
/** True when a card should show no progress at all. */
export const isHiddenProgress = (p?: ProgressInsight | null) => !!p && p.barPct == null && p.caption === "";
export type ProgressStatus = "met" | "close" | "behind" | "far" | "no-data" | "no-target";

/** Progress bar colours, the same on every dashboard (never a dashboard's brand colour):
 *   0–50%    well behind    red
 *   50–80%   getting close  amber
 *   80–99%   nearly there   green
 *   100%+    target hit     darker green, and the caption starts with ✓
 *   grey     no data yet / no target */
export const PROGRESS_COLORS: Record<ProgressStatus, string> = {
  far: "#DC2626",
  behind: "#D97706",
  close: "#16A34A",
  met: "#15803D",
  "no-data": "#9CA3AF",
  "no-target": "#9CA3AF",
};
export type ProgressInsight = { barPct: number | null; caption: string; status: ProgressStatus };

/** Status for a % of target: 100+ met, 80–99 close, 50–79 behind, under 50 far. */
export function statusForPct(pct: number): ProgressStatus {
  if (pct >= 100) return "met";
  if (pct >= 80) return "close";
  if (pct >= 50) return "behind";
  return "far";
}
/** Mark shown before a caption when the target is hit. */
export const MET_MARK = "✓ ";

export function formatValue(value: number, unit: string): string {
  switch (unit) {
    case "percent": return `${round(value, 1)}%`;
    case "currency_usd": return Math.round(value).toLocaleString();
    case "score": return `${round(value, 1)}`;
    case "months": return `${round(value, 1)} months`;
    default: return Math.round(value).toLocaleString();
  }
}

function round(n: number, dp: number): string {
  const f = 10 ** dp;
  return String(Math.round(n * f) / f);
}

function gapText(gap: number, target: number, unit: string): string {
  if (unit === "percent") return `${round(gap, 1)} pts to go`;
  if (unit === "score") return `${round(gap, 1)} below the ${formatValue(target, unit)} target`;
  return `${formatValue(Math.ceil(gap), unit)} more to reach ${formatValue(target, unit)}`;
}

/** Options for a card whose big number is a % but whose target is a head count (the sheet sets the
 *  target as a number of people). `countNoun` names those people, e.g. "female attendees"; the caption
 *  then spells out the count so it isn't read as a % of a %. */
export type ProgressOptions = { countNoun?: string };

export function progressInsight(row?: ProgressRow | null, opts?: ProgressOptions): ProgressInsight {
  if (row?.hidden) return { ...HIDDEN_PROGRESS };
  if (!row || row.target == null) return { barPct: null, caption: "No target set", status: "no-target" };
  const target = formatValue(row.target, row.unit);
  const noun = opts?.countNoun && row.unit !== "percent" ? opts.countNoun : null;
  if (row.actual == null) return { barPct: 0, caption: noun ? `Target: ${target} ${noun} · awaiting data` : `Target ${target} · awaiting data`, status: "no-data" };

  const pct = row.progress_pct ?? (row.target ? (100 * row.actual) / row.target : 0);
  const barPct = Math.max(0, Math.min(100, pct));
  if (noun) {
    // e.g. "50 of 133 female attendees targeted · 38% of target" (the card's % stays the share of participants).
    const count = `${formatValue(row.actual, row.unit)} of ${target} ${noun} targeted`;
    return pct >= 100
      ? { barPct, caption: `${MET_MARK}Target met · ${count}`, status: "met" }
      : { barPct, caption: `${count} · ${Math.round(pct)}% of target`, status: statusForPct(pct) };
  }
  if (pct >= 100) {
    return { barPct, caption: `${MET_MARK}Target met · ${formatValue(row.actual, row.unit)} vs ${target} target`, status: "met" };
  }
  const gap = row.target - row.actual;
  return {
    barPct,
    caption: `${Math.round(pct)}% of target · ${gapText(gap, row.target, row.unit)}`,
    status: statusForPct(pct),
  };
}

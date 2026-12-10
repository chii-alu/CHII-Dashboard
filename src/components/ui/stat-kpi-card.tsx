"use client";
import { useState, useEffect, type ComponentType } from "react";
import { benchColor } from "@/theme/tokens";
import { isHiddenProgress, type ProgressInsight, type ProgressStatus, PROGRESS_COLORS } from "@/lib/progressInsight";
import { tidyPercentText, countUpStep } from "@/lib/format-card";

// Shared progress colours (same on every dashboard).
const PROGRESS_COLOR = PROGRESS_COLORS;

export function useCountUp(target: number, duration = 1000): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let start: number | null = null;
    const id = requestAnimationFrame(function tick(now) {
      if (start === null) start = now;
      const p = Math.min((now - start) / duration, 1);
      setVal(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
      else setVal(target);
    });
    return () => cancelAnimationFrame(id);
  }, [target, duration]);
  return val;
}

interface Props {
  label: string;
  num: number | null;
  displayFmt?: (n: number) => string;
  sub: string;
  fill?: string;
  lbl?: string;
  numColor?: string;
  border?: string;
  Icon: ComponentType<any>;
  tooltip: string;
  /** The value as a percentage, when the KPI is a rate. Required for `bench`. */
  pct?: number;
  /** Target this KPI is measured against. Renders an "N% of target" line and
   *  colours it red → amber → green via benchColor. Ignored without `pct`. */
  bench?: number;
  /** Text shown when `num` is null. Defaults to "In coming data". */
  missingText?: string;
  /** Live progress against target (from useProgress). Shows a bar and caption; replaces the target line. */
  progress?: ProgressInsight;
}

export default function StatsKpiCard({
  label,
  num,
  displayFmt = (n) => Math.round(n).toLocaleString(),
  sub,
  fill = "#14306B",
  lbl = "#B5D4F4",
  numColor = "#FFFFFF",
  border = "none",
  Icon,
  tooltip,
  pct,
  bench,
  missingText = "In coming data",
  progress,
}: Props) {
  const animated = useCountUp(num ?? 0);
  const [showTip, setShowTip] = useState(false);
  const hasTarget = pct !== undefined && bench !== undefined;

  return (
    <div className="chii-kpi-tile" data-tour-card style={{
      ["--chii-tile" as any]: fill,
      backgroundColor: fill,
      border,
      borderRadius: 10,
      padding: "14px 16px",
      textAlign: "center",
      position: "relative",
      overflow: "visible",
    }}>
      {/* Label row: title + inline i tooltip */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3, marginBottom: 8 }}>
        <p className="chii-kpi-tile-label" style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "#FFFFFF" }}>
          {label}
        </p>
        <div
          style={{ position: "relative", flexShrink: 0, cursor: "pointer" }}
          onMouseEnter={() => setShowTip(true)}
          onMouseLeave={() => setShowTip(false)}
        >
          <div className="chii-kpi-tile-info" style={{
            width: 11, height: 11, borderRadius: "50%",
            backgroundColor: `${lbl}2E`,
            border: `1px solid ${lbl}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 7, fontWeight: 800, color: lbl,
            lineHeight: 1, userSelect: "none",
          }}>i</div>

          {showTip && (
            <div style={{
              position: "absolute",
              top: "calc(100% + 6px)",
              left: "50%",
              transform: "translateX(-50%)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 10.5,
              lineHeight: 1.55,
              padding: "9px 12px",
              borderRadius: 7,
              width: 200,
              boxShadow: "0 6px 20px rgba(0,0,0,0.22)",
              zIndex: 100,
              textAlign: "left",
              pointerEvents: "none",
            }}>
              <div style={{
                position: "absolute", top: -4, left: "50%",
                transform: "translateX(-50%) rotate(45deg)",
                width: 8, height: 8,
                backgroundColor: "var(--bg-surface)",
              }} />
              {tooltip}
              {sub && (
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>
                  {sub}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Animated number + Icon */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <Icon className="chii-kpi-tile-icon" size={22} style={{ color: lbl, flexShrink: 0, opacity: 0.8 }} />
        <p className={num === null ? undefined : "chii-kpi-tile-value"} style={{ fontSize: num === null ? 13 : 24, fontWeight: 700, color: num === null ? "#9CA3AF" : numColor, lineHeight: 1 }}>
          {num === null ? missingText : tidyPercentText(displayFmt(countUpStep(animated, num)))}
        </p>
      </div>

      {/* Live progress against target: bar (when a target exists) and caption */}
      {progress && !isHiddenProgress(progress) && (
        <div style={{ marginTop: 7 }}>
          {progress.barPct != null && (
            <div className="chii-kpi-tile-track" style={{ height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.15)", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 2, width: `${progress.barPct}%`, backgroundColor: PROGRESS_COLOR[progress.status], transition: "width 300ms ease" }} />
            </div>
          )}
          <p className="chii-kpi-tile-sub" style={{ fontSize: 9.5, color: lbl, opacity: 0.85, letterSpacing: "0.02em", marginTop: 4 }}>{progress.caption}</p>
        </div>
      )}

      {/* Performance against target — the only place the app reports variance */}
      {!progress && hasTarget && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, marginTop: 7 }}>
          <span
            style={{
              width: 6, height: 6, borderRadius: "50%",
              backgroundColor: benchColor(pct!, bench!),
              flexShrink: 0,
            }}
          />
          <span className="chii-kpi-tile-sub" style={{ fontSize: 9.5, color: lbl, opacity: 0.85, letterSpacing: "0.02em" }}>
            Target {bench}%
            <span style={{ opacity: 0.6 }}>
              {" · "}
              {pct! >= bench! ? "+" : "−"}{Math.abs(pct! - bench!)} pts
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

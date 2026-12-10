"use client";
import { useState } from "react";
import { Info, type LucideIcon } from "lucide-react";
import { progressInsight, type ProgressInsight, type ProgressRow, type ProgressStatus, PROGRESS_COLORS } from "@/lib/progressInsight";
import { progressFor } from "@/lib/progressLabels";
import { tidyPercentText } from "@/lib/format-card";

// Color palette - HENT green
const BRAND = "#2D6A4F";
const BRAND_DK = "#0E4633";
const LIGHT_BORDER = "rgba(14, 70, 51, 0.12)";

export interface HeaderStatCard {
  label: string;
  num: number | null;
  sub?: string;
  icon: LucideIcon | React.ComponentType<{ size?: number; color?: string; style?: React.CSSProperties }>;
  displayFmt?: (n: number) => string;
  tip?: string;
  pace?: boolean;
  paceA?: number;
  paceT?: number;
  /** The card shows a % but its target is a head count: names the people, so the caption reads
   *  "50 of 133 female attendees targeted" (see progressInsight). */
  targetNoun?: string;
}

export interface HeaderStatsPanelProps {
  title: string;
  description?: string;
  cards: HeaderStatCard[];
  // Live progress rows from v_progress (see useProgress). When given, each card shows its progress bar and caption.
  progressRows?: Record<string, ProgressRow>;
  /** Fixed number of cards per row (all cards the same width); without it the cards wrap to fit. */
  columns?: number;
}

// Shared progress colours (same on every dashboard).
const PROGRESS_COLOR = PROGRESS_COLORS;

const PACE = 5 / 12;

function paceColor(a: number, t: number): string {
  const pace = PACE;
  const r = t > 0 ? (a / t) / pace : 1;
  if (r >= 1) return "#16A34A";
  if (r >= 0.95) return "#84CC16";
  if (r >= 0.8) return "#F59E0B";
  return "#DC2626";
}

/**
 * HeaderStatsPanel - Standardized header statistics cards for HENT pages
 *
 * Features:
 * - White background cards with green left border
 * - Optional info tooltips on hover
 * - Optional progress bars with pace indicators
 * - Customizable number formatting
 * - Responsive layout (flex with auto-wrap)
 *
 * Props:
 * - title: section title
 * - description: optional section description
 * - cards: array of HeaderStatCard objects with label, num, icon, optional tip/sub/displayFmt
 */
export function HeaderStatsPanel({
  title,
  description,
  cards,
  progressRows,
  columns,
}: HeaderStatsPanelProps) {
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null);
  // With progress rows, the progress data alone decides the bar and caption; hardcoded sub-text is never shown.
  const insightOf = (card: HeaderStatCard): ProgressInsight | null =>
    progressRows ? progressInsight(progressFor(progressRows, card.label), { countNoun: card.targetNoun }) : null;

  return (
    <div data-tour="cards">
      {/* Section Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
          <div>
            <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
              {title}
            </p>
            {description && <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>{description}</p>}
          </div>
        </div>
      </div>

      {/* Cards Grid - flex row with auto-wrap and gap (two across on phones: .chii-kpi-row) */}
      <div className="chii-kpi-row" style={columns
        ? { display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 12, marginBottom: 24 }
        : { display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 24 }}>
        {cards.map((card, idx) => (
          <div key={idx} style={columns ? { minWidth: 0, minHeight: 0 } : {
            flex: "1 1 auto",
            minWidth: 160,
            minHeight: 0,
          }}>
            <div
              className="chii-kpi-tile"
              style={{
                backgroundColor: "var(--bg-surface, white)",
                borderRadius: 10,
                padding: "14px 16px",
                textAlign: "center",
                border: `1px solid ${LIGHT_BORDER}`,
                borderLeft: `5px solid ${BRAND}`,
                position: "relative",
                overflow: "visible",
                transition: "all 0.2s ease",
                boxShadow: hoveredCardIdx === idx ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
                height: columns ? "100%" : undefined,
                boxSizing: "border-box",
              }}
              onMouseEnter={() => setHoveredCardIdx(idx)}
              onMouseLeave={() => setHoveredCardIdx(null)}
            >
              {/* Label with optional tooltip */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 8 }}>
                <p style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "#06241A", margin: 0 }}>
                  {card.label}
                </p>
                {card.tip && (
                  <span style={{ position: "relative", display: "flex", cursor: "pointer" }}>
                    <Info size={12} color={BRAND_DK} opacity={0.5} />
                    {hoveredCardIdx === idx && (
                      <span style={{
                        position: "absolute",
                        top: "calc(100% + 6px)",
                        left: "50%",
                        transform: "translateX(-50%)",
                        backgroundColor: "white",
                        color: BRAND_DK,
                        fontSize: 9,
                        fontWeight: 400,
                        textTransform: "none",
                        letterSpacing: 0,
                        lineHeight: 1.4,
                        padding: "7px 10px",
                        borderRadius: 6,
                        width: 140,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                        border: `1px solid ${LIGHT_BORDER}`,
                        zIndex: 100,
                        textAlign: "center",
                        pointerEvents: "none",
                        whiteSpace: "normal",
                      }}>
                        {card.tip}
                      </span>
                    )}
                  </span>
                )}
              </div>

              {/* Icon + Number */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <card.icon size={18} style={{ color: BRAND_DK, opacity: 0.85, flexShrink: 0 }} />
                <p className={card.num === null ? undefined : "chii-kpi-tile-value"} style={{ fontSize: card.num === null ? 13 : 24, fontWeight: 700, color: card.num === null ? "#9CA3AF" : BRAND_DK, lineHeight: 1, margin: 0 }}>
                  {card.num === null ? "In coming data" : card.displayFmt ? tidyPercentText(card.displayFmt(card.num)) : Math.round(card.num).toLocaleString()}
                </p>
              </div>

              {/* Optional Progress Bar (with pace indicator) */}
              {insightOf(card)?.barPct != null && (
                <div style={{ height: 4, borderRadius: 2, backgroundColor: LIGHT_BORDER, marginTop: 8, overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 2, width: `${insightOf(card)!.barPct}%`, backgroundColor: PROGRESS_COLOR[insightOf(card)!.status], transition: "width 300ms ease" }} />
                </div>
              )}

              {/* Optional Sub-text */}
              {(progressRows ? insightOf(card)?.caption : card.sub) && (
                <p style={{ fontSize: 9.5, color: `rgba(14, 70, 51, 0.55)`, marginTop: 4, margin: 0 }}>{progressRows ? insightOf(card)?.caption : card.sub}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";
// The period filter built into each chart panel (as on HEMP). A page wraps its charts in
// <ChartPeriodProvider> with its main period filter; every panel that renders <ChartPeriodFilter />
// then shows that period and changing it changes the main filter, so the charts, the header and the
// footer always show the same period.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { PeriodPicker } from "@/components/filters/period-picker";
import { ALL_PERIODS } from "@/lib/filter-years";

type ChartPeriod = {
  value: string;
  onChange: (value: string) => void;
  /** The value that means Cumulative Total ("Cumulative Total", or "all" on the Executive pages). */
  allValue?: string;
  accent?: string;
  dark?: string;
  border?: string;
};

const ChartPeriodContext = createContext<ChartPeriod | null>(null);

export function ChartPeriodProvider({ children, ...period }: ChartPeriod & { children: ReactNode }) {
  return <ChartPeriodContext.Provider value={period}>{children}</ChartPeriodContext.Provider>;
}

/** The page's period filter (null outside a ChartPeriodProvider). */
export function useChartPeriod(): ChartPeriod | null {
  return useContext(ChartPeriodContext);
}

/** Keeps a chart's own period state in step with the main filter: whenever the main filter changes,
 *  the chart follows it (the chart's own picker can still narrow it afterwards). */
export function useFollowPeriod(main: string, setChart: (value: string) => void) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setChart(main);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [main]);
}

/** The filter button and drop-down for one chart. Renders nothing outside a ChartPeriodProvider
 *  unless value/onChange are passed directly. */
export function ChartPeriodFilter(props: Partial<ChartPeriod> & { align?: "right" | "left"; compact?: boolean }) {
  const ctx = useContext(ChartPeriodContext);
  const p = { ...ctx, ...Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) } as Partial<ChartPeriod>;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  if (!p.onChange || p.value == null) return null;
  const allValue = p.allValue ?? ALL_PERIODS;
  const accent = p.accent ?? "#14306B", dark = p.dark ?? accent, border = p.border ?? "rgba(0,33,71,0.12)";
  const label = p.value === allValue ? ALL_PERIODS : p.value;
  const onChange = p.onChange;

  return (
    <div ref={box} style={{ position: "relative", display: "inline-block" }} onClick={e => e.stopPropagation()} data-html2canvas-ignore>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label={`Chart period: ${label}`}
        style={{
          fontSize: 10, fontWeight: 600, padding: "5px 10px", borderRadius: 10,
          border: `1px solid ${border}`, borderLeft: `5px solid ${accent}`,
          backgroundColor: "white", color: dark, cursor: "pointer",
          display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap", fontFamily: "inherit",
        }}
      >
        {label} <ChevronDown size={12} />
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", [props.align === "left" ? "left" : "right"]: 0, zIndex: 60,
          width: 280, maxWidth: "calc(100vw - 32px)", backgroundColor: "white", borderRadius: 10,
          border: `1px solid ${border}`, borderLeft: `5px solid ${accent}`,
          boxShadow: "0 10px 30px rgba(0,0,0,0.14)", overflow: "hidden",
        }}>
          <div style={{ backgroundColor: accent, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "white", margin: 0, textTransform: "uppercase", letterSpacing: "0.02em" }}>Period</p>
            <button
              type="button"
              onClick={() => { onChange(allValue); setOpen(false); }}
              style={{ fontSize: 10, fontWeight: 600, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "3px 8px", backgroundColor: "rgba(255,255,255,0.08)", cursor: "pointer" }}
            >
              Reset
            </button>
          </div>
          <div style={{ padding: "12px 14px" }}>
            <PeriodPicker value={p.value} onChange={v => { onChange(v); }} allValue={allValue} accent={accent} dark={dark} border={border} hideYearHeading />
          </div>
        </div>
      )}
    </div>
  );
}

/** The row under a panel's title band that holds its period filter (nothing outside a provider). */
export function ChartPeriodRow({ padding = "8px 18px 0" }: { padding?: string }) {
  const ctx = useContext(ChartPeriodContext);
  if (!ctx) return null;
  return (
    <div style={{ padding, display: "flex", justifyContent: "flex-end" }}>
      <ChartPeriodFilter />
    </div>
  );
}

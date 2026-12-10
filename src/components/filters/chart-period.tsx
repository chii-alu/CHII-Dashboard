"use client";
// The period filter built into each chart panel (as on HEMP). A page wraps its charts in
// <ChartPeriodProvider> with its main period filter.
//  - The main filter sets the period of every chart (and the header and footer).
//  - A chart's own filter changes only that chart. The chart keeps its own period, and while it differs
//    from the main one the panel renders a hidden copy of the page (see ChartCopy) set to that period;
//    the copy's matching panel draws its chart into this panel. Picking a new main period resets them all.
// Pages keep their filters in useLinkedState so the hidden copy sees the same filters and tab.
import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { createPortal } from "react-dom";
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

/* ── Per-chart periods ─────────────────────────────────────────── */

/** Set inside a hidden copy of the page: the period it shows, the one panel it draws, and where. */
type CopyInfo = { period: string; panel: string; slot: HTMLElement };
const CopyContext = createContext<CopyInfo | null>(null);
/** How to render a copy of the current page (registered by the page with <ChartCopy>). */
const RenderCopyContext = createContext<(() => ReactNode) | null>(null);

/** Registers how to render a copy of this page, so a chart's own period filter can show other periods. */
export function ChartCopy({ render, children }: { render: () => ReactNode; children: ReactNode }) {
  return <RenderCopyContext.Provider value={render}>{children}</RenderCopyContext.Provider>;
}

/** True inside a hidden copy of the page. */
export function useInChartCopy(): boolean {
  return useContext(CopyContext) !== null;
}

// The real page's current filter values, read by its hidden copies during the same render.
const LIVE = new Map<string, unknown>();
const noop = () => {};

/** useState for a page filter (or tab) that a hidden copy of the page must share. In a copy the value
 *  is the real page's, except "period", which is the chart's own period. Setters do nothing in a copy. */
export function useLinkedState<T>(name: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const copy = useContext(CopyContext);
  const [value, setValue] = useState<T>(initial);
  if (copy) {
    if (name === "period") return [copy.period as T, noop];
    return [(LIVE.has(name) ? LIVE.get(name) : value) as T, noop];
  }
  LIVE.set(name, value);
  return [value, setValue];
}

/** A chart panel's own period. Call once in a panel component, then render scope.row() where the
 *  filter goes and scope.body(children) where the chart goes. */
export function useChartScope(title: string) {
  const ctx = useContext(ChartPeriodContext);
  const copy = useContext(CopyContext);
  const renderCopy = useContext(RenderCopyContext);
  const main = ctx?.value ?? "";
  // The chart's own pick only counts while the main period is still the one it was picked under,
  // so choosing a new main period puts every chart back on it at once.
  const [pick, setPick] = useState<{ value: string; base: string } | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const local = pick && pick.base === main ? pick.value : main;
  const setLocal = (value: string) => setPick({ value, base: main });
  const own = !copy && !!ctx && !!renderCopy && local !== main;

  const row = (padding = "8px 18px 0") => {
    if (!ctx || copy) return null;
    // Without a way to copy the page, the filter falls back to changing the main period.
    const onChange = renderCopy ? setLocal : ctx.onChange;
    const value = renderCopy ? local : main;
    return (
      <div data-tour="chart-filter" style={{ padding, display: "flex", justifyContent: "flex-end" }}>
        <ChartPeriodFilter value={value} onChange={onChange} />
      </div>
    );
  };

  const body = (children: ReactNode): ReactNode => {
    if (copy) return copy.panel === title ? createPortal(children, copy.slot) : null;
    if (!own || !ctx || !renderCopy) return children;
    return (
      <>
        <div ref={setSlot} />
        {slot && (
          <div style={{ display: "none" }} aria-hidden>
            <CopyContext.Provider value={{ period: local, panel: title, slot }}>
              <ChartPeriodProvider {...ctx} value={local} onChange={noop}>{renderCopy()}</ChartPeriodProvider>
            </CopyContext.Provider>
          </div>
        )}
      </>
    );
  };

  /** For panels that draw their own filter button: the value it shows and what picking does. */
  const value = renderCopy && !copy ? local : main;
  const set = renderCopy && !copy ? setLocal : (ctx?.onChange ?? noop);
  return { row, body, value, set, inCopy: !!copy, period: own ? local : main };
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

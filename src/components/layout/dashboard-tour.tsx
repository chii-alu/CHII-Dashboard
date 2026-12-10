"use client";
// Interactive dashboard tour: dims the page, highlights one part at a time (tabs, page header, stat cards,
// main filter, a chart, its chart filter, the guide) and explains it in a tooltip with Back / Next.
//  - Starts by itself the first time someone opens a dashboard on this device (one record per dashboard).
//  - "Take the tour" in the Guide starts it again (it listens for the "chii:start-tour" event).
// Steps whose part isn't on the page are skipped, so every dashboard page works without its own setup.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

export const START_TOUR_EVENT = "chii:start-tour";

const NAVY = "#14306B";
const TICK = "#D17A86";
const PAD = 6;

const DASHBOARDS: Record<string, { code: string; name: string }> = {
  executive: { code: "Executive", name: "Executive Dashboard" },
  hemp: { code: "HEMP", name: "Health Employment Pillar" },
  hent: { code: "HENT", name: "Health Entrepreneurship Pillar" },
  heco: { code: "HECO", name: "Health Ecosystems Pillar" },
  hm: { code: "HM", name: "Health Missions" },
  "alu-chii": { code: "ALU-CHII", name: "ALU-CHII Executive Dashboard" },
};

type Step = { el: Element; title: string; body: string };

const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = (el as HTMLElement).getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
const firstVisible = (selector: string) => Array.from(document.querySelectorAll(selector)).find(visible) ?? null;

/** The page header banner: the smallest dark (navy) box that holds "Last updated". */
function findHeader(): Element | null {
  const isDark = (el: Element) => {
    const m = getComputedStyle(el).backgroundColor.match(/\d+(\.\d+)?/g);
    if (!m) return false;
    const [r, g, b, a = "1"] = m;
    return Number(a) > 0.5 && Number(r) * 0.299 + Number(g) * 0.587 + Number(b) * 0.114 < 110;
  };
  const boxes = Array.from(document.querySelectorAll("div, header, section")).filter(el =>
    /Last updated/i.test(el.textContent ?? "") && visible(el) && el.getBoundingClientRect().height > 70 && isDark(el));
  const area = (el: Element) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
  return boxes.sort((a, b) => area(a) - area(b))[0] ?? null;
}

/** The row of stat cards. */
function findCards(): Element | null {
  const panel = firstVisible('[data-tour="cards"]');
  if (panel) return panel;
  const card = firstVisible("[data-tour-card], .chii-kpi-tile, .chii-kpi");
  return card?.parentElement ?? null;
}

const isChartSvg = "svg.recharts-surface, svg:not(.lucide)";

/** The first chart and its own period filter: the first panel with a chart filter that holds a chart.
 *  Pages without chart filters fall back to the rounded box around the first chart. */
function findChart(): { panel: Element | null; filter: Element | null } {
  for (const row of Array.from(document.querySelectorAll('[data-tour="chart-filter"]'))) {
    const panel = row.parentElement;
    if (visible(row) && panel && Array.from(panel.querySelectorAll(isChartSvg)).some(svg => svg.getBoundingClientRect().height > 80)) {
      return { panel, filter: row };
    }
  }
  const chart = Array.from(document.querySelectorAll(isChartSvg)).find(svg => visible(svg) && svg.getBoundingClientRect().height > 80) ?? null;
  let n = chart as HTMLElement | null;
  for (let i = 0; n && i < 8; i++, n = n.parentElement) {
    if (parseFloat(getComputedStyle(n).borderTopLeftRadius) >= 8 && n.getBoundingClientRect().height > 180) return { panel: n, filter: firstVisible('[data-tour="chart-filter"]') };
  }
  return { panel: chart, filter: firstVisible('[data-tour="chart-filter"]') };
}

/** The row of section pills (Work Pathways / Jobs Created / …): tagged, or found by shape —
 *  two or more fully rounded buttons side by side, one of them filled (the chosen section). */
function findSections(): Element | null {
  const tagged = firstVisible('[data-tour="sections"]');
  if (tagged) return tagged;
  const skip = 'nav, header, [role="dialog"], [data-tour="tabs"], [data-tour="tabs-mobile"], [data-tour="chart-filter"]';
  const isPill = (b: Element) => {
    const cs = getComputedStyle(b);
    return b.tagName === "BUTTON" && parseFloat(cs.borderTopLeftRadius) >= 14 && (b.textContent ?? "").trim().length > 1;
  };
  const filled = (b: Element) => {
    const m = getComputedStyle(b).backgroundColor.match(/\d+(\.\d+)?/g);
    if (!m) return false;
    const [r, g, bl, a = 1] = m.map(Number);
    return a > 0.5 && r * 0.299 + g * 0.587 + bl * 0.114 < 140;
  };
  for (const row of Array.from(document.querySelectorAll("div"))) {
    const kids = Array.from(row.children);
    if (kids.length < 2 || !kids.every(isPill) || !kids.some(filled) || row.closest(skip) || !visible(row)) continue;
    return row;
  }
  return null;
}

/** The country map, on pages that have one (the box around the map canvas). */
function findMap(): Element | null {
  const map = Array.from(document.querySelectorAll(".mapboxgl-map")).find(m => visible(m) && m.getBoundingClientRect().height > 200);
  return map ?? null;
}

/** The page's own title and question, read from the header banner (its first two lines). */
function pageTitle(header: Element | null): { title: string | null; question: string | null } {
  const lines = ((header as HTMLElement | null)?.innerText ?? "").split("\n").map(l => l.trim()).filter(Boolean);
  const meta = /data source|period|last updated/i;
  const title = lines[0] && !meta.test(lines[0]) ? lines[0] : null;
  const question = title && lines[1] && !meta.test(lines[1]) ? lines[1] : null;
  return { title, question };
}

/** full: the whole tour (tabs and Guide included), for the first page you open on a dashboard.
 *  Otherwise a short tour of just this page: its header, cards, map, filters and charts. */
function buildSteps(code: string, name: string, full: boolean): Step[] {
  const phone = window.innerWidth < 1280;
  const header = findHeader();
  const { title: page, question } = pageTitle(header);
  const tabs = !full ? null : phone ? firstVisible('[data-tour="tabs-mobile"]') : firstVisible('[data-tour="tabs"]');
  const filters = Array.from(document.querySelectorAll("button")).find(b => /^filters$/i.test((b.textContent ?? "").trim()) && visible(b)) ?? null;
  const { panel: chartPanel, filter: chartFilter } = findChart();
  // The page footer: the tagged banner, else the box around the footer text.
  const footer = firstVisible('[data-tour="footer"]') ?? firstVisible(".chii-footer-text")?.parentElement ?? null;
  const guide = !full ? null : phone ? firstVisible('[data-tour="more"]') : firstVisible('[data-tour="guide"]');
  const steps: (Step | null)[] = [
    tabs && {
      el: tabs, title: `The pages of ${code}`,
      body: `Each tab opens one page of the ${name}.${phone ? " On a phone, the tabs are in this bar; the rest are under More." : ""}${code === "Executive" ? " Impact Reports and Impact Stories hold the published reports." : ""}`,
    },
    header && {
      el: header, title: page ?? "Page header",
      body: `${!question ? "What this page covers. " : question.endsWith("?") ? `This page answers: ${question} ` : `${question.replace(/\.$/, "")}. `}The header also shows the period you are looking at and when the data was last updated.`,
    },
    (() => { const el = findCards(); return el && { el, title: "Headline numbers", body: "The key numbers for the period. Where a target exists, the bar shows progress towards it. Hover ⓘ to see what a card counts." }; })(),
    (() => {
      const el = findSections();
      const gallery = /\/gallery$/.test(location.pathname);
      return el && {
        el, title: gallery ? "Event types" : "Sections",
        body: gallery
          ? "Pick a type to show only those events. All shows every event."
          : "This page is split into sections. Pick one to show its charts; the cards and filters stay the same.",
      };
    })(),
    (() => { const el = findMap(); return el && { el, title: "Map", body: "Where the programme reaches. Click a country to see its numbers; Reset brings the map back to Africa." }; })(),
    (() => {
      const el = firstVisible('[data-tour="story-filters"]');
      return el && { el, title: "Filter stories", body: "Narrow the stories by type, pillar, country or academic programme, or search by name. The map and the list follow the filters. Reset filters shows every story again." };
    })(),
    filters && { el: filters, title: "Main filter", body: "Choose the period, and any other filters, here. It changes every chart and card on the page, and the period in the header." },
    (() => { const el = chartPanel; return el && { el, title: "Charts", body: "Hover a chart for the exact numbers. You can download any chart as an image. \"In coming data\" means the numbers have not been added yet." }; })(),
    chartFilter && { el: chartFilter, title: "This chart's filter", body: "Pick a period for this chart only. Changing the main filter puts every chart back on the main period." },
    footer && {
      el: footer, title: "Footer",
      body: "Every page ends here: when the data was last synced, where it comes from, and the period shown. Use Contact Analyst to email the data team about a number.",
    },
    guide && {
      el: guide, title: phone ? "More" : "Guide",
      body: phone ? "Open More for the dashboard guide, downloads, other dashboards and this tour again." : "Open the Guide any time to see what each dashboard covers, or to take this tour again.",
    },
  ];
  return steps.filter((s): s is Step => !!s);
}

export function DashboardTour() {
  const pathname = usePathname();
  const seg = (pathname ?? "").split("/")[1] ?? "";
  const dash = DASHBOARDS[seg];
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [tipH, setTipH] = useState(190);
  const tipRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Seen is kept per dashboard (for the full tour) and per page (for each page's short tour).
  const dashKey = dash ? `chii-tour-dash:${dash.code}` : "";
  const pageKey = dash ? `chii-tour-page:${pathname}` : "";
  const seen = (key: string) => { try { return !!localStorage.getItem(key); } catch { return true; } };
  const [full, setFull] = useState(true);

  const start = useCallback((wantFull: boolean) => {
    if (!dash) return;
    const s = buildSteps(dash.code, dash.name, wantFull);
    setFull(wantFull);
    if (!s.length) return;
    setI(0);
    setSteps(s);
  }, [dash]);

  const finish = useCallback(() => {
    setSteps(null);
    try {
      const at = new Date().toISOString();
      if (dashKey) localStorage.setItem(dashKey, at);
      if (pageKey) localStorage.setItem(pageKey, at);
    } catch { /* private mode */ }
  }, [dashKey, pageKey]);

  // First visit to each page: start once the page has drawn its cards or header.
  // The first page of a dashboard gets the full tour; its other pages get their own short tour.
  useEffect(() => {
    setSteps(null);
    if (!dash || seen(pageKey)) return;
    const wantFull = !seen(dashKey);
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      // Wait for a chart or map too (they draw after the data loads), but not forever: some pages have neither.
      const ready = (findCards() || findHeader()) && (findChart().panel || findMap() || tries > 16);
      if (ready || tries > 30) { clearInterval(timer); if (ready) setTimeout(() => start(wantFull), 600); }
    }, 500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dash, dashKey, pageKey, start]);

  // "Take the tour" from the Guide.
  useEffect(() => {
    const onStart = () => setTimeout(() => start(true), 250);
    window.addEventListener(START_TOUR_EVENT, onStart);
    return () => window.removeEventListener(START_TOUR_EVENT, onStart);
  }, [start]);

  const step = steps?.[i] ?? null;

  // Bring the step into view, then follow it while the page scrolls or resizes.
  useEffect(() => {
    if (!step) return;
    const r = step.el.getBoundingClientRect();
    const tall = r.height > window.innerHeight * 0.6;
    if (tall) {
      // Start of a tall part, kept clear of the sticky top bar.
      const bar = document.querySelector("header, nav")?.getBoundingClientRect().bottom ?? 0;
      window.scrollTo({ top: window.scrollY + r.top - Math.max(16, Math.min(bar, 120) + 16), behavior: "smooth" });
    } else {
      step.el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    let raf = 0;
    let last = "";
    const loop = () => {
      const b = step.el.getBoundingClientRect();
      const key = `${b.top}|${b.left}|${b.width}|${b.height}`;
      if (key !== last) { last = key; setRect(b); }
      raf = requestAnimationFrame(loop);
    };
    loop();
    nextRef.current?.focus();
    return () => cancelAnimationFrame(raf);
  }, [step]);

  useLayoutEffect(() => { if (tipRef.current) setTipH(tipRef.current.offsetHeight); }, [step, rect?.width]);

  // Keyboard: arrows step, Escape ends.
  useEffect(() => {
    if (!steps) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight") setI(n => (n + 1 < steps.length ? n + 1 : n));
      else if (e.key === "ArrowLeft") setI(n => Math.max(0, n - 1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [steps, finish]);

  if (!steps || !step || !rect || typeof document === "undefined") return null;

  const vw = window.innerWidth, vh = window.innerHeight;
  const tipW = Math.min(340, vw - 24);
  // Spotlight, kept on screen for parts taller than the window.
  const top = Math.max(8, rect.top - PAD), bottom = Math.min(vh - 8, rect.bottom + PAD);
  const left = Math.max(8, rect.left - PAD), right = Math.min(vw - 8, rect.right + PAD);
  const spot = { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  // Tooltip below the part if it fits, else above, else beside it, else over the bottom of the part.
  const GAP = 14;
  let place: "below" | "above" | "right" | "left" | "inside" = "below";
  let tipTop = spot.top + spot.height + GAP;
  let tipLeft = Math.min(Math.max(12, spot.left + spot.width / 2 - tipW / 2), vw - tipW - 12);
  const sideTop = Math.max(8, Math.min(vh - tipH - 12, spot.top + spot.height / 2 - tipH / 2));
  if (tipTop + tipH > vh - 8) {
    if (spot.top - GAP - tipH >= 8) { place = "above"; tipTop = spot.top - GAP - tipH; }
    else if (vw - (spot.left + spot.width) - GAP >= tipW + 12) { place = "right"; tipTop = sideTop; tipLeft = spot.left + spot.width + GAP; }
    else if (spot.left - GAP >= tipW + 12) { place = "left"; tipTop = sideTop; tipLeft = spot.left - GAP - tipW; }
    else { place = "inside"; tipTop = Math.max(8, Math.min(vh - tipH - 12, spot.top + spot.height - tipH - 16)); }
  }
  const centerX = spot.left + spot.width / 2;
  const arrowX = Math.min(Math.max(18, centerX - tipLeft), tipW - 18);
  const arrowY = Math.min(Math.max(18, spot.top + spot.height / 2 - tipTop), tipH - 18);
  const EDGE = "2px solid rgba(255,255,255,0.18)";
  const arrow: React.CSSProperties | null =
    place === "below" ? { left: arrowX - 9, top: -9, borderLeft: EDGE, borderTop: EDGE }
    : place === "above" ? { left: arrowX - 9, bottom: -9, borderRight: EDGE, borderBottom: EDGE }
    : place === "right" ? { top: arrowY - 9, left: -9, borderLeft: EDGE, borderBottom: EDGE }
    : place === "left" ? { top: arrowY - 9, right: -9, borderRight: EDGE, borderTop: EDGE }
    : null;
  const last = i === steps.length - 1;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Dashboard tour" style={{ position: "fixed", inset: 0, zIndex: 1100 }}>
      {/* Blocks clicks on the page while the tour is open */}
      <div style={{ position: "absolute", inset: 0 }} onClick={e => e.stopPropagation()} />

      {/* Spotlight: the dimmed page with a window over the highlighted part */}
      <div aria-hidden style={{
        position: "fixed", ...spot, borderRadius: 12, pointerEvents: "none",
        boxShadow: "0 0 0 9999px rgba(8,20,45,0.62)", outline: "2px solid rgba(255,255,255,0.9)",
        transition: "top 260ms ease, left 260ms ease, width 260ms ease, height 260ms ease",
      }} />
      {/* Pulsing marker on the highlighted part */}
      <span aria-hidden className="chii-tour-pulse" style={{
        position: "fixed", top: Math.min(Math.max(spot.top + spot.height / 2 - 9, 10), vh - 28),
        left: Math.min(spot.left + spot.width - 9, vw - 26), width: 18, height: 18, borderRadius: 999, background: TICK,
        border: "3px solid white", transition: "top 260ms ease, left 260ms ease",
      }} />

      {/* Tooltip */}
      <div ref={tipRef} style={{
        position: "fixed", top: tipTop, left: tipLeft, width: tipW, background: NAVY, color: "white", borderRadius: 14,
        padding: "16px 18px 14px", boxShadow: "0 18px 40px rgba(0,0,0,0.35)", border: "2px solid rgba(255,255,255,0.18)",
        transition: "top 260ms ease, left 260ms ease",
      }}>
        {arrow && (
          <span aria-hidden style={{ position: "absolute", width: 18, height: 18, background: NAVY, transform: "rotate(45deg)", ...arrow }} />
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <p style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9CC3EA", margin: 0 }}>
            {full ? `${dash?.code} tour` : "Page tour"} · Step {i + 1} of {steps.length}
          </p>
          <button type="button" onClick={finish} aria-label="End the tour"
            style={{ width: 26, height: 26, borderRadius: 7, border: "1px solid rgba(255,255,255,0.3)", background: "transparent", display: "grid", placeItems: "center", cursor: "pointer" }}>
            <X size={13} color="white" />
          </button>
        </div>
        <p style={{ fontSize: 16, fontWeight: 800, margin: "6px 0 4px", lineHeight: 1.25 }}>{step.title}</p>
        <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: 0, color: "rgba(255,255,255,0.88)" }}>{step.body}</p>

        {/* Progress */}
        <div aria-hidden style={{ display: "flex", gap: 5, margin: "14px 0 12px" }}>
          {steps.map((_, n) => (
            <span key={n} style={{ flex: 1, height: 5, borderRadius: 999, background: n <= i ? "white" : "rgba(255,255,255,0.25)", transition: "background 200ms" }} />
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <button type="button" onClick={finish} style={{ fontSize: 12.5, fontWeight: 600, color: "rgba(255,255,255,0.75)", background: "none", border: "none", cursor: "pointer", padding: "6px 2px" }}>
            Skip tour
          </button>
          <div style={{ display: "flex", gap: 8 }}>
            {i > 0 && (
              <button type="button" onClick={() => setI(i - 1)}
                style={{ fontSize: 12.5, fontWeight: 700, color: "white", background: "transparent", border: "1px solid rgba(255,255,255,0.4)", borderRadius: 999, padding: "7px 12px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
                <ArrowLeft size={13} /> Back
              </button>
            )}
            <button ref={nextRef} type="button" onClick={() => (last ? finish() : setI(i + 1))}
              style={{ fontSize: 12.5, fontWeight: 800, color: NAVY, background: "white", border: "none", borderRadius: 999, padding: "7px 14px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
              {last ? "Finish" : <>Next <ArrowRight size={13} /></>}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .chii-tour-pulse { box-shadow: 0 0 0 0 rgba(209,122,134,0.7); animation: chii-tour-pulse 1.6s ease-out infinite; }
        @keyframes chii-tour-pulse { 0% { box-shadow: 0 0 0 0 rgba(209,122,134,0.7); } 80%, 100% { box-shadow: 0 0 0 14px rgba(209,122,134,0); } }
        @media (prefers-reduced-motion: reduce) { .chii-tour-pulse { animation: none; } }
      `}</style>
    </div>,
    document.body,
  );
}

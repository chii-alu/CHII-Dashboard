"use client";
// ALU-CHII Executive Dashboard pages. Laid out exactly like the Executive Outreach page:
// header, navigation, KPI cards, section pills with the Filters button, section headers,
// chart panels in pairs, drill-down tables and the footer.
// Values are dummy data (src/config/alu-chii-dummy.ts) until the logs are connected.
import { Children, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  SlidersHorizontal, X, Info, ZoomIn, ZoomOut, Download, RotateCcw,
  Sparkles, ArrowUpRight, Image as ImageIcon,
} from "lucide-react";
import Link from "next/link";
import { AluChartView, AttentionList, PriorityDumbbell, monthsDone, rateTarget } from "@/components/alu/alu-charts";
import { chartClick } from "@/lib/download-chart";
import { trackDownload } from "@/lib/activity";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { ChartPeriodFilter, useFollowPeriod } from "@/components/filters/chart-period";
import { statusForPct, MET_MARK, PROGRESS_COLORS, type ProgressInsight } from "@/lib/progressInsight";
import { FILTER_YEARS, PERIOD_SELECT_OPTIONS, inPeriod, periodText } from "@/lib/filter-years";
import { FilterSelect } from "@/components/ui/executive";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import ImpactNav from "@/components/layout/portal-nav-executive";
import { MetadataHeader } from "@/components/MetadataHeader";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DATA_SOURCE } from "@/config/data-sources";
import { createClient } from "@/lib/supabase-client";
import { dashboardsFor, isRole, type Role } from "@/lib/access";
import { PORTAL_NAVS } from "@/config/navigation";
import {
  dummyCell, dummyKpi, DUMMY_HIGHLIGHTS, GALLERY_EVENTS,
} from "@/config/alu-chii-dummy";
import {
  ALU_TITLE, OVERVIEW_KPIS, SECTIONS,
  type AluSection, type AluTab, type AluChart, type AluTable,
} from "@/config/alu-chii";

/* ── palette (same as the Executive Outreach page) ───── */
const NAVY = "var(--brand-secondary)";
const BAND = "var(--brand-secondary)";
const TICK = "#D17A86";

type Filters = { year: string };

// Same general-filter logic as the Executive dashboard: "all" means every year, and the header period follows the year chosen.
const DEFAULT_FILTERS: Filters = { year: "all" };

/* ════════════════════════════════════════════════════════
   Shared UI
═══════════════════════════════════════════════════════ */

/** Section header as on Outreach: a small tick, the title, and a one-line description. */
function SectionHeader({ title, blurb }: { title: string; blurb: string }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 2 }}>
      <span style={{ width: 4, height: 16, borderRadius: 999, backgroundColor: TICK, flexShrink: 0, alignSelf: "center" }} />
      <div>
        <h2 style={{ fontSize: 14, fontWeight: 800, color: NAVY, letterSpacing: "0.01em" }}>{title}</h2>
        <p style={{ fontSize: 11, color: "#6B7280", marginTop: 1 }}>{blurb}</p>
      </div>
    </div>
  );
}

/** Chart and table panel, as on Outreach: navy band, pink tick, info tooltip, click to download.
 *  With `year` and `render`, the panel has its own period filter (as on the Executive charts): it follows
 *  the page's Filters, and picking a period there changes only this chart. */
function Panel({ title, subtitle, info, children, year, render }: {
  title: string; subtitle: string; info?: string; children?: React.ReactNode;
  year?: string; render?: (year: string) => React.ReactNode;
}) {
  const [tip, setTip] = useState(false);
  const [own, setOwn] = useState(year ?? "all");
  useFollowPeriod(year ?? "all", setOwn);
  return (
    <div style={{ height: "100%", backgroundColor: "var(--bg-surface)", borderRadius: 10, border: "1px solid rgba(0,33,71,0.08)", overflow: "hidden" }}>
      <div style={{ backgroundColor: BAND, padding: "10px 18px", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: TICK, flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", lineHeight: 1.2 }}>{title}</p>
            {info && (
              <span style={{ position: "relative", display: "flex", cursor: "pointer" }}
                onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
                <Info size={11} color="rgba(181,212,244,0.85)" />
                {tip && (
                  <span style={{ position: "absolute", top: "calc(100% + 7px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "white", color: "var(--brand-secondary)", fontSize: 10.5, fontWeight: 400, textTransform: "none", letterSpacing: 0, lineHeight: 1.5, padding: "8px 11px", borderRadius: 7, width: 210, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: "1px solid #E0ECFF", zIndex: 100, textAlign: "left", pointerEvents: "none" }}>
                    {info}
                  </span>
                )}
              </span>
            )}
          </div>
          <p style={{ fontSize: 9.5, color: "rgba(181,212,244,0.7)", marginTop: 1 }}>{subtitle}</p>
        </div>
      </div>
      <div style={{ padding: "16px 18px 18px", cursor: "pointer" }}
        data-chart-body onClick={chartClick(title)}><ChartSaveButton title={title} />
        {render && (
          <div data-tour="chart-filter" style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
            <ChartPeriodFilter value={own} onChange={setOwn} allValue="all" accent="#0B2A55" dark="#0B2A55" />
          </div>
        )}
        {render ? render(own) : children}
      </div>
    </div>
  );
}

/** Two panels to a row on desktop, one on mobile. A panel with no partner in its row spans the full width. */
function PanelGrid({ children }: { children: React.ReactNode }) {
  const items = Children.toArray(children);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 16 }}>
      {items.map((child, i) => (
        <div key={i} className={items.length % 2 === 1 && i === items.length - 1 ? "md:col-span-2" : undefined}>
          {child}
        </div>
      ))}
    </div>
  );
}

/** The Executive "Filters" button and popover, shared by every ALU-CHII page. */
function FiltersMenu({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const [open, setOpen] = useState(false);
  const activeCount = (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter(k => filters[k] !== DEFAULT_FILTERS[k]).length;
  const set = (key: keyof Filters) => (v: string) => onChange({ ...filters, [key]: v });
  const yearOpts = PERIOD_SELECT_OPTIONS;

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
          border: `1px solid ${activeCount || open ? NAVY : "rgba(0,33,71,0.15)"}`,
          backgroundColor: open ? NAVY : "var(--bg-surface)", color: open ? "white" : "#374151" }}
      >
        <SlidersHorizontal size={13} />
        Filters
        {activeCount > 0 && (
          <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: open ? "rgba(255,255,255,0.25)" : "#102C5E", borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{activeCount}</span>
        )}
      </button>
      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 50, width: 320, backgroundColor: "var(--bg-surface)", borderRadius: 10, border: "1px solid rgba(0,33,71,0.12)", boxShadow: "0 10px 30px rgba(0,0,0,0.14)", overflow: "hidden" }}>
          <div style={{ backgroundColor: BAND, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "white", textTransform: "uppercase", letterSpacing: "0.04em" }}>Filters</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {activeCount > 0 && (
                <button type="button" onClick={() => onChange(DEFAULT_FILTERS)} style={{ fontSize: 10, fontWeight: 600, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "3px 8px", backgroundColor: "rgba(255,255,255,0.08)", cursor: "pointer" }}>Reset</button>
              )}
              <button type="button" onClick={() => setOpen(false)} title="Close" style={{ color: "white", display: "flex", cursor: "pointer", background: "none", border: "none", padding: 0 }}><X size={13} /></button>
            </div>
          </div>
          <div style={{ padding: "12px 14px", display: "grid", gridTemplateColumns: "200px", gap: 10 }}>
            <FilterSelect label="Year" value={filters.year} onChange={set("year")} options={yearOpts} />
          </div>
        </div>
      )}
    </div>
  );
}

/** The header period follows the Year filter, as on the Executive dashboard. */
function periodOf(f: Filters): string {
  return periodText(f.year);
}

/** Page frame: navigation, header, then the content and footer in the Outreach wrapper. */
function Frame({ title, subtitle, period, children }: { title: string; subtitle: string; period: string; children: React.ReactNode }) {
  // The Portals switcher is for executive users only; anyone else (including visitors) doesn't see it.
  const [role, setRole] = useState<Role | null>(null);
  const [custom, setCustom] = useState<string[] | null>(null);
  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("role, dashboards").eq("id", user.id).maybeSingle();
      if (active && isRole(data?.role)) { setRole(data.role); setCustom(data.dashboards ?? null); }
    })();
    return () => { active = false; };
  }, []);
  const showPortals = dashboardsFor(role, custom).includes("EXEC");

  return (
    <div style={{ backgroundColor: "var(--bg-page)", minHeight: "100vh" }}>
      <ImpactNav tabs={PORTAL_NAVS.alu.items} logoHref="/alu-chii/at-a-glance" showPortals={showPortals} />
      <MetadataHeader
        title={title}
        subtitle={subtitle}
        dataSource={DATA_SOURCE.alu}
        lastUpdated="Not yet updated"
        period={period}
      />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7 space-y-10">
        {children}
        <FeaturedImpactStory footer dataSynced="Not yet updated" dataSource={DATA_SOURCE.alu} period={period} />
      </div>
    </div>
  );
}

/** A rate is read against its target line; a running total against where it should be by now. */
function kpiProgress(label: string, d: ReturnType<typeof dummyKpi>, year: string): ProgressInsight {
  if (d.unit === "percent") {
    const target = rateTarget(label);
    const gap = target - d.num;
    return { barPct: d.num, caption: gap > 0 ? `Target ${target}% · ${gap} pts below` : `${MET_MARK}Target ${target}% · met`, status: statusForPct((d.num / target) * 100) };
  }
  const expected = Math.round((d.target * monthsDone(year)) / 12);
  const ratio = d.num / expected;
  return {
    barPct: Math.min(100, (d.num / d.target) * 100),
    caption: `${ratio >= 1 ? `${MET_MARK}Ahead of pace` : "Behind pace"} · ${d.display(expected)} expected by now`,
    status: statusForPct(ratio * 100),
  };
}

/** The KPI cards, in the same grid as Outreach. */
function KpiRow({ kpis, year }: { kpis: { label: string; definition: string; sub: string; icon: any }[]; year: string }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: 12 }}>
      {kpis.map(k => {
        const d = dummyKpi(k.label, k.definition, year);
        return (
          <StatsKpiCard
            key={k.label}
            label={k.label}
            num={d.num}
            displayFmt={d.display}
            progress={kpiProgress(k.label, d, year)}
            sub={k.sub}
            Icon={k.icon}
            tooltip={k.definition}
          />
        );
      })}
    </div>
  );
}

function ChartGrid({ charts, year }: { charts: AluChart[]; year: string }) {
  return (
    <PanelGrid>
      {charts.map(c => (
        <Panel key={c.title} title={c.title} subtitle={c.sub} info={c.info}
          year={year} render={y => <AluChartView title={c.title} sub={c.sub} year={y} />} />
      ))}
    </PanelGrid>
  );
}

/** One drill-down table across the full width: each item behind the numbers, with its evidence. */
function TablePanel({ t, year }: { t: AluTable; year: string }) {
  return (
    <Panel title={t.title} subtitle={t.sub} year={year} render={y => (
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr>
              {t.columns.map(col => (
                <th key={col} style={{ textAlign: "left", padding: "8px 10px", fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3].map(row => (
              <tr key={row} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                {t.columns.map(col => (
                  <td key={col} style={{ padding: "8px 10px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                    {dummyCell(t, col, row, y)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )} />
  );
}

/** Section pills, the same style as Outreach. Used for the tabs of a section and for the overview panels. */
function Pills<K extends string>({ items, active, onChange, tour }: { items: { key: K; label: string }[]; active: K; onChange: (k: K) => void; tour?: boolean }) {
  return (
    <div className="chii-section-pills" data-tour={tour ? "sections" : undefined} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {items.map(t => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            style={{
              fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
              border: `1px solid ${on ? NAVY : "rgba(0,33,71,0.15)"}`,
              backgroundColor: on ? NAVY : "var(--bg-surface)", color: on ? "white" : "#6B7280",
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** The row of section pills on the left and the Filters button on the right, as on Outreach. */
function PillRow({ children, filters, onFilters }: { children: React.ReactNode; filters: Filters; onFilters: (f: Filters) => void }) {
  return (
    <div className="chii-section-bar flex flex-wrap lg:flex-nowrap items-center justify-between" style={{ gap: 10 }}>
      <div className="min-w-0" style={{ display: "flex", flex: "1 1 auto" }}>{children}</div>
      <FiltersMenu filters={filters} onChange={onFilters} />
    </div>
  );
}

/** One of the section pages, laid out like the Executive pages: the KPI cards, then the section filter
 *  (pills, one section at a time) with Filters on the right, then the chosen section's charts in pairs and
 *  its detail tables. Pages with two parts (e.g. Operations / Resource Mobilisation) show those first. */
export function AluSectionPage({ slug }: { slug: string }) {
  const section: AluSection = SECTIONS[slug];
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [tabKey, setTabKey] = useState(section.tabs[0].key);
  const tab = section.tabs.find(t => t.key === tabKey) ?? section.tabs[0];
  const groups = tab.groups?.length ? tab.groups : [{ key: "", label: tab.label, blurb: section.question }];
  const [groupKey, setGroupKey] = useState(groups[0].key);
  // A section chosen on the other part falls back to this part's first section.
  const group = groups.find(g => g.key === groupKey) ?? groups[0];
  const inGroup = (item: { group?: string }) => !group.key || item.group === group.key;
  const charts = tab.charts.filter(inGroup);
  const tables = tab.tables.filter(inGroup);
  const pickTab = (k: string) => { setTabKey(k); setGroupKey(""); };

  return (
    <Frame title={section.title} subtitle={section.question} period={periodOf(filters)}>
      <section className="space-y-4">
        {section.owner && <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Data owner: {section.owner}</p>}
        <KpiRow kpis={tab.kpis} year={filters.year} />
        <PillRow filters={filters} onFilters={setFilters}>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            {section.tabs.length > 1 && (
              <Pills items={section.tabs.map(t => ({ key: t.key, label: t.label }))} active={tab.key} onChange={pickTab} />
            )}
            {section.tabs.length > 1 && groups.length > 1 && (
              <span aria-hidden="true" style={{ width: 1, height: 22, backgroundColor: "rgba(0,33,71,0.15)", margin: "0 4px" }} />
            )}
            {groups.length > 1 && (
              <Pills tour items={groups.map(g => ({ key: g.key, label: g.label }))} active={group.key} onChange={setGroupKey} />
            )}
          </div>
        </PillRow>
      </section>

      <section className="space-y-4">
        <SectionHeader title={group.label} blurb={group.blurb} />
        {charts.length > 0 && <ChartGrid charts={charts} year={filters.year} />}
        {tables.map(t => <TablePanel key={t.title} t={t} year={filters.year} />)}
      </section>
    </Frame>
  );
}


/** This quarter's achievements as cards, each with a link to its evidence. */
function Highlights() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3" style={{ gap: 12 }}>
      {DUMMY_HIGHLIGHTS.map((h, i) => (
        <div key={h} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 10, border: "1px solid rgba(0,33,71,0.10)", backgroundColor: "var(--bg-surface)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: "rgba(71,155,214,0.12)", color: "#0C447C", display: "grid", placeItems: "center" }}>
              <Sparkles size={15} />
            </span>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#6B7280" }}>#{i + 1}</span>
          </div>
          <p style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.4 }}>{h}</p>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "#0C447C", marginTop: "auto" }}>
            View evidence <ArrowUpRight size={12} />
          </span>
        </div>
      ))}
    </div>
  );
}

// The overview is a short summary of the main things; the detail lives on each page.
const ATTENTION_ITEMS = [
  { label: "Projects behind schedule", href: "/alu-chii/operations", page: "Institutional Excellence" },
  { label: "Overdue donor reports", href: "/alu-chii/operations", page: "Institutional Excellence" },
  { label: "High risks without a mitigation", href: "/alu-chii/operations", page: "Institutional Excellence" },
  { label: "Partnerships awaiting executive engagement", href: "/alu-chii/partnerships", page: "Partnerships" },
  { label: "SOP compliance under 80%", href: "/alu-chii/operations", page: "Institutional Excellence" },
];

// One card per page, with that page's first two numbers (the ones it leads with).
const AREA_CARDS = ["talent", "partnerships", "operations", "health-systems", "research", "recognition"].map(slug => {
  const section = SECTIONS[slug];
  return { slug, href: `/alu-chii/${slug}`, title: section.nav, question: section.question, kpis: section.tabs[0].kpis.slice(0, 2) };
});

/** One area of work: its question, its two lead numbers with progress, and a link to the page. */
function AreaCard({ card, year }: { card: (typeof AREA_CARDS)[number]; year: string }) {
  return (
    <Link href={card.href} style={{ display: "flex", flexDirection: "column", gap: 12, padding: "14px 16px", borderRadius: 10, border: "1px solid rgba(0,33,71,0.10)", backgroundColor: "var(--bg-surface)", textDecoration: "none", height: "100%" }}>
      <div>
        <p style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>{card.title}</p>
        <p style={{ fontSize: 11, color: "#6B7280", marginTop: 2, lineHeight: 1.4 }}>{card.question}</p>
      </div>
      {card.kpis.map(k => {
        const d = dummyKpi(k.label, k.definition, year);
        const p = kpiProgress(k.label, d, year);
        const colour = PROGRESS_COLORS[p.status];
        return (
          <div key={k.label}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontSize: 11.5, color: "#374151" }}>{k.label}</span>
              <span style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>{d.display(d.num)}</span>
            </div>
            <div style={{ height: 5, borderRadius: 999, backgroundColor: "rgba(0,33,71,0.08)", marginTop: 5, overflow: "hidden" }}>
              <div style={{ width: `${Math.max(2, Math.min(100, p.barPct ?? 0))}%`, height: "100%", backgroundColor: colour }} />
            </div>
            <p style={{ fontSize: 10, color: "#6B7280", marginTop: 3 }}>{p.caption}</p>
          </div>
        );
      })}
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "#0C447C", marginTop: "auto" }}>
        View page <ArrowUpRight size={12} />
      </span>
    </Link>
  );
}

// The overview's section filter: one section at a time, as on the Executive pages.
const OVERVIEW_SECTIONS = [
  { key: "priorities", label: "Strategic Priorities" },
  { key: "attention", label: "Needs Attention" },
  { key: "areas", label: "Areas of Work" },
  { key: "highlights", label: "Highlights" },
] as const;
type OverviewSection = (typeof OVERVIEW_SECTIONS)[number]["key"];

/** CHII Overview: the headline cards, then the section filter: priorities, what needs attention, each area, highlights. */
export function AluOverviewPage() {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const year = filters.year;
  const [active, setActive] = useState<OverviewSection>("priorities");

  return (
    <Frame title={ALU_TITLE} subtitle="Are we on track this year, and where do we need to step in?" period={periodOf(filters)}>
      <section className="space-y-4">
        <KpiRow kpis={OVERVIEW_KPIS} year={year} />
        <PillRow filters={filters} onFilters={setFilters}>
          <Pills tour items={[...OVERVIEW_SECTIONS]} active={active} onChange={setActive} />
        </PillRow>
      </section>

      {active === "priorities" && (
      <section className="space-y-4">
        <SectionHeader title="Strategic Priorities" blurb="Each priority's % of its annual target, how far it is from on track (90%), and last year's result." />
        <Panel title="Priorities against Target" subtitle="Sorted from closest to furthest from target"
          year={year} render={y => <PriorityDumbbell year={y} />} />
      </section>
      )}

      {active === "attention" && (
      <section className="space-y-4">
        <SectionHeader title="Needs Attention" blurb="Open items that need executive action, longest-waiting first." />
        <Panel title="Open Items" subtitle="What is waiting for action, and for how long"
          info="Each row is one backlog. The bar splits its open items by how long they have waited; red is over 60 days. Each row links to the page with the detail." year={year} render={y => <AttentionList items={ATTENTION_ITEMS} year={y} />} />
      </section>
      )}

      {active === "areas" && (
      <section className="space-y-4">
        <SectionHeader title="Areas of Work" blurb="The two lead numbers from each page. Open a card for the charts and detail." />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" style={{ gap: 12 }}>
          {AREA_CARDS.map(c => <AreaCard key={c.slug} card={c} year={year} />)}
        </div>
      </section>
      )}

      {active === "highlights" && (
      <section className="space-y-4">
        <SectionHeader title="Highlights" blurb="Achievements this quarter, each linked to its evidence." />
        <Highlights />
      </section>
      )}
    </Frame>
  );
}

/** Full-screen view of one image: zoom in and out, reset, download and close. Escape closes it. */
export function ImageViewer({ src, title, date, onClose }: { src: string; title: string; date: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const btn: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "white",
    background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 8,
    padding: "7px 11px", cursor: "pointer",
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={title}
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 1000, backgroundColor: "rgba(15,23,42,0.96)", display: "flex", flexDirection: "column" }}>
      <div onClick={e => e.stopPropagation()} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "12px 16px" }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: "white" }}>{title}</p>
          <p style={{ fontSize: 11, color: "rgba(181,212,244,0.8)", marginTop: 2 }}>{date}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button type="button" style={btn} onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} title="Zoom out" aria-label="Zoom out"><ZoomOut size={14} /></button>
          <span style={{ fontSize: 12, color: "white", minWidth: 44, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
          <button type="button" style={btn} onClick={() => setZoom(z => Math.min(4, z + 0.25))} title="Zoom in" aria-label="Zoom in"><ZoomIn size={14} /></button>
          <button type="button" style={btn} onClick={() => setZoom(1)} title="Reset zoom" aria-label="Reset zoom"><RotateCcw size={14} /></button>
          <a href={src} download={`${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.svg`} onClick={() => trackDownload(title, "image")} style={{ ...btn, textDecoration: "none" }} title="Download image">
            <Download size={14} /> Download
          </a>
          <button type="button" style={btn} onClick={onClose} title="Close" aria-label="Close"><X size={14} /></button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", padding: 16 }}>
        <div style={{ margin: "auto", transform: `scale(${zoom})`, transformOrigin: "center", transition: "transform .15s" }}>
          <img src={src} alt={title} onClick={e => e.stopPropagation()}
            style={{ display: "block", maxWidth: "min(92vw, 1100px)", height: "auto", borderRadius: 8, background: "white" }} />
        </div>
      </div>
    </div>
  );
}

/** One event in the gallery: its name and details, and its photo. Until the photo is shared it shows
 *  "In coming image" (like "In coming data"). Click a photo to open it larger. */
export function EventCard({ title, date, location, type, image, onOpen }: { title: string; date: string; location: string; type: string; image?: string; onOpen: () => void }) {
  return (
    <div style={{ backgroundColor: "var(--bg-surface)", borderRadius: 10, border: "1px solid rgba(0,33,71,0.08)", overflow: "hidden" }}>
      <div style={{ backgroundColor: BAND, padding: "10px 18px", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: TICK, flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", lineHeight: 1.2 }}>{title}</p>
          <p style={{ fontSize: 9.5, color: "rgba(181,212,244,0.7)", marginTop: 1 }}>{date} · {location}</p>
        </div>
      </div>
      {image ? (
        <button type="button" onClick={onOpen} title="View larger" aria-label={`View ${title} larger`}
          style={{ display: "block", width: "100%", padding: 0, border: "none", cursor: "zoom-in", background: "none" }}>
          <img src={image} alt={title} style={{ display: "block", width: "100%", height: 180, objectFit: "cover" }} />
        </button>
      ) : (
        <div role="img" aria-label={`${title}: in coming image`}
          style={{ height: 180, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8,
            backgroundColor: "var(--bg-surface-raised, #F3F4F6)", borderBottom: "1px solid rgba(0,33,71,0.06)" }}>
          <ImageIcon size={28} color="#9CA3AF" strokeWidth={1.6} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "#9CA3AF" }}>In coming image</span>
        </div>
      )}
      <div style={{ padding: "10px 18px 12px" }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: NAVY }}>{type}</span>
      </div>
    </div>
  );
}

/** Gallery of ALU-CHII events. The Year filter and the event-type pills choose which events show. */
export function AluGalleryPage() {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [type, setType] = useState("All");
  const types = ["All", ...Array.from(new Set(GALLERY_EVENTS.map(e => e.type)))];
  const events = GALLERY_EVENTS.filter(e =>
    inPeriod(filters.year, e.year, new Date(e.date)) && (type === "All" || e.type === type)
  );
  const [viewing, setViewing] = useState<number | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);
  const viewed = viewing === null ? null : events[viewing] ?? null;

  return (
    <Frame title="Event Gallery" subtitle="Moments from ALU-CHII events, workshops and partner meetings" period={periodOf(filters)}>
      <section className="space-y-4">
        <PillRow filters={filters} onFilters={setFilters}>
          <Pills items={types.map(t => ({ key: t, label: t }))} active={type} onChange={setType} />
        </PillRow>
      </section>

      <section className="space-y-4">
        <SectionHeader
          title="Events"
          blurb={`${events.length} ${events.length === 1 ? "event" : "events"}${filters.year === "all" ? "" : ` in ${periodText(filters.year)}`}.`}
        />
        {events.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--text-muted)" }}>No events match these filters.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" style={{ gap: 16 }}>
            {events.map((e, i) => <EventCard key={e.title} title={e.title} date={e.date} location={e.location} type={e.type} image={e.image} onOpen={() => setViewing(i)} />)}
          </div>
        )}
      </section>
      {viewed?.image && createPortal(
        <ImageViewer src={viewed.image} title={viewed.title} date={`${viewed.date} · ${viewed.location}`} onClose={closeViewer} />,
        document.body
      )}
    </Frame>
  );
}

"use client";
import { useScrollToHash } from "@/lib/scroll-to-hash";
import { PeriodFilterPanel } from "@/components/hemp/period-filter-panel";
import { chartClick } from "@/lib/download-chart";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { FILTER_YEARS, periodQuery, ALL_PERIODS, PERIOD_FILTER_OPTIONS, inPeriod, rowInPeriod, parsePeriod, periodText, halfOfMonth } from "@/lib/filter-years";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { ChartTip, HeaderStatsPanel, FilterButton, FilterDropdown } from "@/components/ui/hemp";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import PortalNav from "@/components/layout/portal-nav";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import { getSieCohortsFromSupabase, type SieCohort } from "@/lib/dashboardDataMapper";
import { useDashboardData } from "@/hooks/useDashboardData";
// Category labels for the charts (not data). The counts and scores come from Supabase.
const SIE_EXPOSURE_AREAS = [
  "Health System Function",
  "Innovation in Practice",
  "Employment Pathways",
] as const;

const SIE_DISCIPLINES = [
  "Business & Entrepreneurship",
  "Computer Science",
  "Engineering",
  "Social Sciences",
  "Public Policy",
  "Data Science",
] as const;
import { useProgress } from "@/hooks/useProgress";
import { useState, useMemo } from "react";
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Legend, Tooltip, ResponsiveContainer, LabelList,
} from "recharts";
import { Briefcase, Target, TrendingUp, Users, Info, type LucideIcon, ChevronDown } from "lucide-react";
import { PeriodPicker, isPeriodOptions } from "@/components/filters/period-picker";

function WomanIcon({ size = 20, color, style }: { size?: number; color?: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color ?? "currentColor"} stroke={color ?? "currentColor"} style={style}>
      <circle cx="12" cy="3.4" r="3.25" stroke="none" />
      <path d="M8.3 7.1 L15.7 7.1 L14.24 12.2 L17.15 18.3 L6.85 18.3 L9.76 12.2 Z" stroke="none" />
      <path d="M8.98 7.5 C7.07 9.8 6.29 12.45 6.29 15.5" fill="none" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15.02 7.5 C16.93 9.8 17.71 12.45 17.71 15.5" fill="none" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10.21 18.3 L10.21 22.3" fill="none" strokeWidth="2.7" strokeLinecap="round" />
      <path d="M13.79 18.3 L13.79 22.3" fill="none" strokeWidth="2.7" strokeLinecap="round" />
    </svg>
  );
}

const HERO = "#102C5E";
const BRAND = "#14306B";
const BRAND_DK = "#0C447C";
const LIGHT_BORDER = "rgba(16, 44, 94, 0.12)";
const LIGHT_BG = "#F8F9FA";

type NamedValue = { name: string; value: number };
const fmt2 = (v: number) => String(Math.round(v * 100) / 100);

/** Horizontal bars, value at the end of each bar. unit "%" fixes the scale at 0–100; max fixes it otherwise. */
function SieHBars({ data, unit = "", max, color = "#479BD6", legend, labelWidth = 200 }: { data: NamedValue[] | null; unit?: string; max?: number; color?: string; legend: string; labelWidth?: number }) {
  const height = Math.max(160, (data?.length ?? 0) * 32 + 30);
  const fmt = (v: number) => `${fmt2(v)}${unit}`;
  const domain: [number, number | "auto"] = unit === "%" ? [0, 100] : [0, max ?? "auto"];
  return (
    <>
      <ChartWithPlaceholder data={data && data.length ? data : null} height={height}><ResponsiveContainer width="100%" height={height}>
        <BarChart data={data ?? []} layout="vertical" margin={{ top: 6, right: 48, bottom: 0, left: 0 }} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
          <XAxis type="number" domain={domain} allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} tickFormatter={(v) => `${v}${unit}`} axisLine={false} tickLine={false} />
          <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={labelWidth} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length
            ? <ChartTip active label={payload[0].payload.name} payload={[{ name: legend, value: fmt(payload[0].value), color }]} />
            : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
          <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={24}>
            <LabelList dataKey="value" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} formatter={(v: any) => fmt(Number(v))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer></ChartWithPlaceholder>
      <div style={{ display: "flex", justifyContent: "center", gap: 6, alignItems: "center", fontSize: 10, color: "#6B7280", marginTop: 8 }}>
        <span style={{ width: 10, height: 8, backgroundColor: color, borderRadius: 2 }} />{legend}
      </div>
    </>
  );
}

/** X-axis label that wraps long names onto up to three lines (about 16 characters each). */
function WrappedTick({ x, y, payload }: any) {
  const words = String(payload?.value ?? "").split(/\s+/);
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + " " + w).length <= 16) lines[lines.length - 1] = last + " " + w;
    else lines.push(w);
  }
  const shown = lines.length > 3 ? [...lines.slice(0, 2), lines.slice(2).join(" ").slice(0, 15) + "…"] : lines;
  return (
    <text x={x} y={y + 12} textAnchor="middle" fontSize={10} fontWeight={600} fill="#374151">
      {shown.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : 12}>{l}</tspan>)}
    </text>
  );
}

/** Columns; max 5 gives a 0–5 rating scale with whole-number ticks. */
function SieColumns({ data, max, color = "#479BD6", legend, height = 250 }: { data: NamedValue[] | null; max?: number; color?: string; legend: string; height?: number }) {
  return (
    <>
      <ChartWithPlaceholder data={data && data.length ? data : null} height={height}><ResponsiveContainer width="100%" height={height}>
        <BarChart data={data ?? []} margin={{ top: 20, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} interval={0} height={48} tick={(p: any) => <WrappedTick {...p} />} />
          <YAxis domain={[0, max ?? "auto"]} ticks={max === 5 ? [0, 1, 2, 3, 4, 5] : undefined} allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length
            ? <ChartTip active label={payload[0].payload.name} payload={[{ name: legend, value: max === 5 ? `${fmt2(payload[0].value)} / 5` : fmt2(payload[0].value), color }]} />
            : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={52}>
            <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} formatter={(v: any) => fmt2(Number(v))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer></ChartWithPlaceholder>
      <div style={{ display: "flex", justifyContent: "center", gap: 6, alignItems: "center", fontSize: 10, color: "#6B7280", marginTop: 8 }}>
        <span style={{ width: 10, height: 8, backgroundColor: color, borderRadius: 2 }} />{legend}
      </div>
    </>
  );
}

function Panel({ id, title, subtitle, info, children, filterOptions, filterValue, onFilterChange, filterContent }: { id?: string; title: string; subtitle: string; info?: string; children: React.ReactNode; filterOptions?: string[]; filterValue?: string; onFilterChange?: (v: string) => void; filterContent?: React.ReactNode }) {
  const [tip, setTip] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  return (
    <div id={id} style={{ backgroundColor: "white", borderRadius: 10, border: `1px solid ${LIGHT_BORDER}`, overflow: "hidden" }}>
      <div style={{ backgroundColor: BRAND, padding: "12px 20px", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2.5, minWidth: 0, flex: 1 }}>
          <div style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: "#479BD6", flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", lineHeight: 1.2 }}>{title}</p>
              {info && (
                <span style={{ position: "relative", display: "flex", cursor: "pointer" }}
                  onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
                  <Info size={12} color="white" opacity={0.6} />
                  {tip && (
                    <span style={{ position: "absolute", top: "calc(100% + 7px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "white", color: BRAND_DK, fontSize: 10.5, fontWeight: 400, textTransform: "none", letterSpacing: 0, lineHeight: 1.5, padding: "8px 11px", borderRadius: 7, width: 210, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: `1px solid ${LIGHT_BORDER}`, zIndex: 100, textAlign: "left", pointerEvents: "none" }}>
                      {info}
                    </span>
                  )}
                </span>
              )}
            </div>
            <p style={{ fontSize: 10, color: "rgba(255,255,255,0.75)", marginTop: 1 }}>{subtitle}</p>
          </div>
        </div>
      </div>
      {(filterOptions || filterContent) && filterValue && onFilterChange && (
        <div style={{ padding: "8px 18px", display: "flex", justifyContent: "flex-end" }}>
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setFilterOpen(!filterOpen)}
              style={{
                fontSize: 10,
                fontWeight: 600,
                padding: "5px 10px",
                borderRadius: 10,
                border: `1px solid ${LIGHT_BORDER}`,
                borderLeft: `5px solid ${BRAND}`,
                backgroundColor: "white",
                color: BRAND_DK,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 4,
                whiteSpace: "nowrap",
              }}
            >
              {filterValue} <ChevronDown size={12} />
            </button>
            {filterOpen && (
              <div style={{
                position: "absolute",
                top: "calc(100% + 4px)",
                right: 0,
                zIndex: 50,
                width: 280,
                backgroundColor: "white",
                borderRadius: 10,
                border: `1px solid ${LIGHT_BORDER}`,
                borderLeft: `5px solid ${BRAND}`,
                boxShadow: "0 10px 30px rgba(0,0,0,0.14)",
                overflow: "hidden",
              }}>
                <div style={{ backgroundColor: BRAND, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "white", margin: 0, textTransform: "uppercase", letterSpacing: "0.02em" }}>Filters</p>
                  <button
                    onClick={() => {
                      onFilterChange("reset");
                      setFilterOpen(false);
                    }}
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      color: "white",
                      border: "1px solid rgba(255,255,255,0.35)",
                      borderRadius: 6,
                      padding: "3px 8px",
                      backgroundColor: "rgba(255,255,255,0.08)",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                    }}
                  >
                    Reset
                  </button>
                </div>
                <div style={{ padding: "12px 14px" }}>
                  {filterContent ? (
                    filterContent
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {isPeriodOptions(filterOptions) && <PeriodPicker value={String(filterValue)} onChange={v => onFilterChange?.(v)} accent={BRAND} dark={BRAND_DK} border={LIGHT_BORDER} hideYearHeading />}{!isPeriodOptions(filterOptions) && filterOptions?.map(opt => {
                        const isSelected = filterValue === opt;
                        return (
                          <button
                            key={opt}
                            onClick={() => {
                              onFilterChange(opt);
                              setFilterOpen(false);
                            }}
                            style={{
                              fontSize: 10,
                              fontWeight: isSelected ? 700 : 500,
                              padding: "5px 10px",
                              borderRadius: 6,
                              border: `1px solid ${isSelected ? BRAND : LIGHT_BORDER}`,
                              backgroundColor: isSelected ? BRAND : "white",
                              color: isSelected ? "white" : BRAND_DK,
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <div data-chart-body onClick={chartClick(title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "12px 18px 18px" }}><ChartSaveButton title={title} />
        {children}
      </div>
    </div>
  );
}

export default function HEMPSie() {
  useScrollToHash();
  // Page period filter: Cumulative Total, a year, or a half. Drives the stat cards, their targets and the header period.
  const [filterYear, setFilterYear] = useState(ALL_PERIODS);
  const progressRows = useProgress("HEMP", "SIE", undefined, undefined, filterYear);
  const { data: interventionData } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=SIE${periodQuery(filterYear, "&")}`).then(r => r.json()),
    [filterYear]
  );
  const actualOf = (metric: string): number | null => interventionData?.headlines?.find((h: any) => h.metric === metric)?.value ?? null;
  const pctOf = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
  const dataSource = useDataSource("HEMP");
  const syncedAt = useSyncedAt("HEMP");
  const categories = ["Reach & Engagement", "Exposure & Outcomes", "Quality & Feedback"];
  const [activeCategory, setActiveCategory] = useState(categories[0]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterCountry, setFilterCountry] = useState("All Countries");
  const [filterRegion, setFilterRegion] = useState("All Regions");

  // Fetch data from Supabase
  const { data: sieCohorts, loading, error } = useDashboardData(() => getSieCohortsFromSupabase(), []);
  const hasData = (sieCohorts?.length ?? 0) > 0;

  const show = (category: string) => activeCategory === category;
  const activeFilterCount = [filterYear !== ALL_PERIODS, filterCountry !== "All Countries", filterRegion !== "All Regions"].filter(Boolean).length;

  const years = FILTER_YEARS;
  const countries = useMemo(() =>
    sieCohorts ? Array.from(new Set(sieCohorts.map(i => i.country))).sort() : [],
    [sieCohorts]
  );
  const regions = useMemo(() =>
    sieCohorts ? Array.from(new Set(sieCohorts.map(i => i.region).filter(Boolean))).sort() as string[] : [],
    [sieCohorts]
  );

  const filteredCohorts = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterYear, filterCountry, filterRegion, sieCohorts]);

  // Average of the cohorts that have a value; null ("In coming data") when none has one — a missing value is never 0.
  const avgOf = (list: SieCohort[], get: (c: SieCohort) => number | undefined | null): number | null => {
    const vs = list.map(get).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    return hasData && vs.length ? parseFloat((vs.reduce((a, b) => a + b, 0) / vs.length).toFixed(1)) : null;
  };
  const totalSelected = filteredCohorts.reduce((s, c) => s + c.selected, 0);
  const totalCompleted = filteredCohorts.reduce((s, c) => s + c.completedProgramme, 0);
  const femaleParticipants = filteredCohorts.reduce((s, c) => s + c.female, 0);
  const femalePct = hasData && totalSelected ? Math.round((femaleParticipants / totalSelected) * 100) : null;
  const avgSatisfaction = avgOf(filteredCohorts, c => c.satisfaction);
  const totalEmploymentLeads = filteredCohorts.reduce((s, c) => s + c.employmentLeads, 0);
  const totalProjectsAdopted = filteredCohorts.reduce((s, c) => s + c.projectsAdopted, 0);
  const avgExposure = avgOf(filteredCohorts, c => (c.exposure["Health System Function"] + c.exposure["Innovation in Practice"] + c.exposure["Employment Pathways"]) / 3);

  const [filterOutcomeYear, setFilterOutcomeYear] = useState(ALL_PERIODS);
  // Recruitment Funnel table (rows Applied, Selected, Feedback) for the chart's period. Applied and Selected fall back
  // to the key-metrics rows Total Applicants / Participants Selected when the funnel row is empty.
  const sieRows: { metric_group?: string | null; unit?: string | null; metric: string; label: string | null; year: number | null; period: string | null; value: number }[] = interventionData?.rows ?? [];
  const inFunnelPeriod = sieRows.filter(r => rowInPeriod(filterOutcomeYear, r));
  const funnelRow = (stage: RegExp) => inFunnelPeriod.find(r => r.metric === "Recruitment Funnel" && r.label && stage.test(r.label))?.value ?? null;
  const keyRow = (metric: string) => inFunnelPeriod.find(r => r.metric === metric && !r.label)?.value ?? null;
  const funnelStages = [
    { stage: "Applied", value: funnelRow(/^appl/i) ?? keyRow("Total Applicants") },
    { stage: "Selected", value: funnelRow(/^select/i) ?? keyRow("Participants Selected") },
    { stage: "Feedback", value: funnelRow(/^feedback/i) },
  ];
  const funnelData = funnelStages.some(s => s.value !== null)
    ? funnelStages.map((s, i) => {
        const prev = i > 0 ? funnelStages[i - 1].value : null;
        return { ...s, kept: prev && s.value !== null ? Math.round((s.value / prev) * 100) : null };
      })
    : null;
  // ── Sheet rows (every period) behind the cards and charts ──
  const rowsOf = (metric: string | RegExp) => sieRows.filter(r => (typeof metric === "string" ? r.metric === metric : metric.test(r.metric)) && r.label && !(r as any).breakdown);
  // Each chart has its own period, offering only periods with data; when the chosen one has none
  // (e.g. Cumulative Total for a table only filled for H2 2026) it shows the latest period that has data.
  const [chartPeriods, setChartPeriods] = useState<Record<string, string>>({});
  function chartPeriod<R extends { year?: number | null; period?: string | null }>(key: string, rows: R[]) {
    const choices = PERIOD_FILTER_OPTIONS.filter(p => rows.some(r => rowInPeriod(p, r)));
    const chosen = chartPeriods[key] ?? ALL_PERIODS;
    const value = choices.includes(chosen) ? chosen : (choices[choices.length - 1] ?? chosen);
    return {
      value,
      rows: rows.filter(r => rowInPeriod(value, r)),
      panel: {
        filterOptions: [ALL_PERIODS, ...choices.filter(c => c !== ALL_PERIODS)],
        filterValue: value,
        onFilterChange: (v: string) => setChartPeriods(prev => ({ ...prev, [key]: v })),
      },
    };
  }
  const toBars = (rows: { label: string | null; value: number }[], sort = true): NamedValue[] | null => {
    const bars = rows.map(r => ({ name: String(r.label), value: Number(r.value) }));
    if (sort) bars.sort((a, b) => b.value - a.value);
    return bars.length ? bars : null;
  };
  const healthPeriod = chartPeriod("health", rowsOf(/health\s*interest/i));
  const academicPeriod = chartPeriod("academic", rowsOf("Participants By Academic Programmes"));
  const countryPeriod = chartPeriod("country", rowsOf("Participants By Country"));
  const exposurePeriod = chartPeriod("exposure", rowsOf("Exposure Areas Score"));
  const placementPeriod = chartPeriod("placements", rowsOf("Employment & Internship Placements"));
  const agreementPeriod = chartPeriod("agreement", rowsOf(/agreement/i));
  const scoreBars = (rows: { label: string | null; value: number }[]) => rows.length
    ? ["1", "2", "3", "4", "5"].map(sc => ({ name: `Score ${sc}`, value: Number(rows.find(r => String(r.label) === sc)?.value ?? 0) }))
    : null;
  const overallScoresPeriod = chartPeriod("overallScores", rowsOf("Overall Rating Scores"));
  const directionScoresPeriod = chartPeriod("directionScores", rowsOf("Clarified Direction Scores"));
  // Ratings are the key metrics measured as scores; they come from the rows, so a new rating shows up without a code change.
  const ratingRowsAll = sieRows.filter(r => r.unit === "score" && !r.label && !(r as any).breakdown);
  const RATING_METRICS = Array.from(new Set(ratingRowsAll.map(r => r.metric)));
  const ratingsPeriod = chartPeriod("ratings", ratingRowsAll);
  const ratingBars: NamedValue[] | null = (() => {
    const bars = RATING_METRICS.map(m => ({ name: m, value: ratingsPeriod.rows.find(r => r.metric === m)?.value ?? null }))
      .filter((b): b is NamedValue => b.value !== null).map(b => ({ ...b, value: Number(b.value) }));
    return bars.length ? bars : null;
  })();

  // Stat cards for the page period; a full year with no full-year row adds up its halves.
  const headlineFor = (metric: string, combine: "sum" | "mean" = "sum"): number | null => {
    const p = parsePeriod(filterYear);
    if (p.year === null) return actualOf(metric);
    const rs = sieRows.filter(r => r.metric === metric && !r.label && r.year === p.year);
    if (p.half) { const v = rs.find(r => r.period === p.half)?.value; return v == null ? null : Number(v); }
    const full = rs.find(r => !r.period);
    if (full) return Number(full.value);
    const halves = rs.filter(r => r.period).map(r => Number(r.value));
    if (!halves.length) return null;
    const total = halves.reduce((a, b) => a + b, 0);
    return combine === "sum" ? total : total / halves.length;
  };
  const cumulativeView = parsePeriod(filterYear).year === null;
  const selectedNow = headlineFor("Participants Selected");
  // The sheet holds the female % in Cumulative Total and a count in period columns (larger than the participants = a %).
  const femaleRaw = cumulativeView ? actualOf("Female Participation") : headlineFor("Female Participation");
  const femalePctCard: number | null = femaleRaw === null ? null
    : cumulativeView || !selectedNow || femaleRaw > selectedNow ? femaleRaw : (femaleRaw / selectedNow) * 100;

  const [filterExposureYear, setFilterExposureYear] = useState(ALL_PERIODS);
  const [filterGeoYear, setFilterGeoYear] = useState(ALL_PERIODS);
  const [filterFunnelYear, setFilterFunnelYear] = useState(ALL_PERIODS);
  const [filterFunnelCohort, setFilterFunnelCohort] = useState("All Cohorts");
  const [filterPlacementYear, setFilterPlacementYear] = useState(ALL_PERIODS);
  const [filterPartnerYear, setFilterPartnerYear] = useState(ALL_PERIODS);
  const [filterQualityYear, setFilterQualityYear] = useState(ALL_PERIODS);
  const [filterConfidenceYear, setFilterConfidenceYear] = useState(ALL_PERIODS);
  const [filterCompletionYear, setFilterCompletionYear] = useState(ALL_PERIODS);
  const [filterClarityYear, setFilterClarityYear] = useState(ALL_PERIODS);
  const [filterNPSDistYear, setFilterNPSDistYear] = useState(ALL_PERIODS);
  const [filterPerfScoreYear, setFilterPerfScoreYear] = useState(ALL_PERIODS);
  const [filterPerfTrendYear, setFilterPerfTrendYear] = useState(ALL_PERIODS);
  const [filterHealthInterestYear, setFilterHealthInterestYear] = useState(ALL_PERIODS);

  const filteredCohortsForPlacement = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterPlacementYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterPlacementYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForPartner = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterPartnerYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterPartnerYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForQuality = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterQualityYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterQualityYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForConfidence = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterConfidenceYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterConfidenceYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForCompletion = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterCompletionYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterCompletionYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForClarity = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterClarityYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterClarityYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForNPSDist = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterNPSDistYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterNPSDistYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForPerfScore = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterPerfScoreYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterPerfScoreYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForPerfTrend = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterPerfTrendYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterPerfTrendYear, filterCountry, filterRegion, sieCohorts]);

  const filteredCohortsForHealthInterest = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterHealthInterestYear, c.year)) return false;
      if (filterCountry !== "All Countries" && c.country !== filterCountry) return false;
      if (filterRegion !== "All Regions" && c.region !== filterRegion) return false;
      return true;
    });
  }, [filterHealthInterestYear, filterCountry, filterRegion, sieCohorts]);

  const avgRelevance = avgOf(filteredCohorts, c => c.relevance);
  const avgQuality = avgOf(filteredCohorts, c => c.quality);
  const avgUsefulness = avgOf(filteredCohorts, c => c.usefulness);
  const avgConfidence = avgOf(filteredCohorts, c => c.confidence);
  const avgNPS = avgOf(filteredCohorts, c => c.nps);
  const avgCompletion = avgOf(filteredCohorts, c => c.completionFullProgramme);

  const avgRelevanceFiltered = avgOf(filteredCohortsForQuality, c => c.relevance);
  const avgQualityFiltered = avgOf(filteredCohortsForQuality, c => c.quality);
  const avgUsefulnessFiltered = avgOf(filteredCohortsForQuality, c => c.usefulness);

  const avgConfidenceFiltered = avgOf(filteredCohortsForConfidence, c => c.confidence);
  const avgNPSFiltered = avgOf(filteredCohortsForConfidence, c => c.nps);

  const totalPWD = filteredCohorts.reduce((s, c) => s + (c.pwd || 0), 0);
  const totalRefugees = filteredCohorts.reduce((s, c) => s + (c.idpRefugees || 0), 0);
  const inclusionReachTotal = totalPWD + totalRefugees;
  const overallPerformanceScore: number | null = null;

  const funnelFilteredCohorts = useMemo(() => {
    if (!sieCohorts) return [];
    return sieCohorts.filter(c => {
      if (!inPeriod(filterFunnelYear, c.year)) return false;
      if (filterFunnelCohort !== "All Cohorts" && c.name !== filterFunnelCohort) return false;
      return true;
    });
  }, [filterFunnelYear, filterFunnelCohort, sieCohorts]);

  const cohortNames = useMemo(() =>
    sieCohorts ? Array.from(new Set(sieCohorts.map(c => c.name))).sort() : [],
    [sieCohorts]
  );

  // Fallback values for Mission Students (will be replaced with Supabase data)
  const msTotalEnrolled = null;
  const msFemaleStudents = null;
  const msFemalePct = null;
  const msCompleted = null;
  const msCompletionRate = null;
  const msEmployed = null;
  const msEmploymentRate = null;
  const msVenturesCreated = null;

  if (error) {
    return (
      <div style={{ backgroundColor: LIGHT_BG, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 16, color: "#d32f2f" }}>Failed to load data: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: LIGHT_BG, minHeight: "100vh" }}>
      <PortalNav portal="hemp" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-2">
        <header style={{ position: "relative", overflow: "hidden", backgroundColor: HERO, borderRadius: 12, minHeight: 120, display: "flex", alignItems: "center" }}>
          <HeaderDesign />
          <div className="px-4 sm:px-6 py-6" style={{ position: "relative", zIndex: 10, width: "100%" }}>
            <div style={{ textAlign: "center" }}>
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>SIE</h1>
              <p className="text-[13px] mt-2 font-medium" style={{ color: "rgba(215,225,245,0.8)" }}>
                Signature Immersive Experience: Student Outcomes and Healthcare Exposure
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px]" style={{ color: "rgba(215,225,245,0.5)" }}>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Data source:</span> {dataSource}</span>
                <span aria-hidden="true">·</span>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Period:</span> {periodText(filterYear)}</span>
                <span aria-hidden="true">·</span>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Last updated:</span> {syncedAt}</span>
              </div>
            </div>
          </div>
        </header>
      </div>

      <div className="max-w-[1440px] mx-auto px-6 py-7">
        <HeaderStatsPanel
        progressRows={progressRows}
          columns={4}
          title="Programme Overview"
          nowrap={false}
          cards={[
            {
              label: "Total Applicants",
              num: headlineFor("Total Applicants"),
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Total students who applied for SIE",
            },
            {
              label: "Participants Selected",
              num: selectedNow,
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Students selected to take part in SIE",
            },
            {
              label: "Female Participation",
              num: pctOf(femalePctCard),
              icon: WomanIcon,
              displayFmt: (n) => n + "%",
              sub: ``,
              tip: "Share of SIE participants who are female",
            },
            {
              label: "Inclusion Reach",
              num: pctOf(headlineFor("Inclusion Reach", "mean")),
              icon: Users,
              displayFmt: (n) => n + "%",
              sub: ``,
              tip: "Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once.",
            },
            {
              label: "Overall Rating",
              num: headlineFor("Overall Rating", "mean"),
              icon: TrendingUp,
              displayFmt: (n) => n.toFixed(2),
              sub: `Out of 5`,
              tip: "Average overall rating participants gave SIE",
            },
            {
              label: "Would Recommend",
              num: pctOf(headlineFor("Would Recommend", "mean")),
              icon: TrendingUp,
              displayFmt: (n) => n + "%",
              sub: ``,
              tip: "Share of participants who would recommend SIE",
            },
            {
              label: "Clarified Future Direction",
              num: headlineFor("Clarified Future Direction", "mean"),
              icon: Target,
              displayFmt: (n) => n.toFixed(2),
              sub: `Out of 5`,
              tip: "Average rating of how much SIE clarified participants' future direction",
            },
            {
              label: "Institutions Represented",
              num: headlineFor("Institutions Represented"),
              icon: Briefcase,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Number of institutions SIE participants came from",
            },
          ]}
        />

        <div className="chii-section-bar" style={{ marginBottom: 32, display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <div className="chii-section-pills" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                style={{
                  fontSize: 11,
                  fontWeight: activeCategory === cat ? 700 : 600,
                  padding: "8px 14px",
                  borderRadius: 20,
                  border: `1px solid ${activeCategory === cat ? BRAND : LIGHT_BORDER}`,
                  backgroundColor: activeCategory === cat ? BRAND : "white",
                  color: activeCategory === cat ? "white" : BRAND_DK,
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
              >
                {cat}
              </button>
            ))}
          </div>
          <div style={{ position: "relative" }}>
            <FilterButton
              activeFilterCount={activeFilterCount}
              isOpen={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            />
            <PeriodFilterPanel
              isOpen={filtersOpen}
              period={filterYear}
              onPeriodChange={setFilterYear}
              extraFilters={[
                { label: "Region", value: filterRegion, setValue: setFilterRegion, options: ["All Regions", ...regions] },
                { label: "Country", value: filterCountry, setValue: setFilterCountry, options: ["All Countries", ...countries] },
              ]}
              onReset={() => { setFilterYear(ALL_PERIODS); setFilterCountry("All Countries"); setFilterRegion("All Regions"); }}
            />
          </div>
        </div>

        {show("Reach & Engagement") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Reach & Engagement
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Recruitment funnel, participation trends, and participant profile</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Participants by Health Interest Area" subtitle="Distribution across health specializations" info="Areas of health interest reported by SIE participants" {...healthPeriod.panel}>
                <SieHBars data={toBars(healthPeriod.rows)} legend="Participants" labelWidth={210} />
              </Panel>
              <Panel title="Participants by Academic Programmes" subtitle="Academic background distribution" info="Number of participants from each academic programme" {...academicPeriod.panel}>
                <SieColumns data={toBars(academicPeriod.rows)} color={BRAND} legend="Participants" height={300} />
              </Panel>
              <Panel id="sie-funnel" title="Recruitment Funnel" subtitle="From application to selection to feedback" info="Participants at each stage: Applied, Selected, and Feedback (participants who gave feedback). Hover a point to see the share kept from the stage before." filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <ChartWithPlaceholder data={funnelData} height={250}><ResponsiveContainer width="100%" height={250}>
                  <LineChart data={funnelData ?? []} margin={{ top: 22, right: 30, bottom: 0, left: -10 }}>
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} padding={{ left: 30, right: 30 }} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={({ active, payload }: any) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload;
                      const rows: any[] = [{ name: "Participants", value: p.value ?? "In coming data", color: "#479BD6" }];
                      if (p.kept !== null) rows.push({ name: "Kept from previous stage", value: `${p.kept}%`, color: "#479BD6" });
                      return <ChartTip active label={p.stage} payload={rows} />;
                    }} cursor={{ stroke: LIGHT_BORDER }} />
                    <Line type="linear" dataKey="value" name="Participants" stroke="#479BD6" strokeWidth={2.5} dot={{ r: 5, fill: "#479BD6", stroke: "white", strokeWidth: 2 }} activeDot={{ r: 7 }} connectNulls={false} isAnimationActive={false}>
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} offset={10} />
                    </Line>
                  </LineChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex flex-wrap justify-center gap-4 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 inline-block" style={{ backgroundColor: "#479BD6" }} /> Participants at each stage</span>
                </div>
              </Panel>
              <Panel title="Participants by Country" subtitle="Where SIE participants come from" info="Number of SIE participants from each country" {...countryPeriod.panel}>
                <SieColumns data={toBars(countryPeriod.rows)} legend="Participants" />
              </Panel>
            </div>
          </section>
        )}

        {show("Exposure & Outcomes") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Exposure & Outcomes
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Learning outcomes and career opportunities generated</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Exposure Area Scores" subtitle="Self-reported learning outcomes (1–5)" info="Average rating participants gave each exposure area (1–5 scale)" {...exposurePeriod.panel}>
                <SieColumns data={toBars(exposurePeriod.rows, false)?.sort((x, y) => (SIE_EXPOSURE_AREAS as readonly string[]).indexOf(x.name) - (SIE_EXPOSURE_AREAS as readonly string[]).indexOf(y.name)) ?? null} max={5} legend="Average rating (1–5)" />
              </Panel>
              <Panel title="Employment & Internship Placements" subtitle="Post-SIE employment and internship outcomes" info="Number of participants securing employment or internship positions after SIE" {...placementPeriod.panel}>
                <SieColumns data={toBars(placementPeriod.rows, false)} color="#1D9E75" legend="Participants placed" />
              </Panel>
            </div>
          </section>
        )}

{show("Quality & Feedback") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Quality & Feedback
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Participant experience and programme quality ratings</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Quality Ratings & Career Clarity" subtitle="Overall rating and clarified direction (1–5)" info="Average overall rating of SIE and average rating of how much it clarified participants' future direction (1–5 scale)" {...ratingsPeriod.panel}>
                <SieColumns data={ratingBars} max={5} color="#7FA5D6" legend="Average rating (1–5)" />
              </Panel>
              <Panel title="Agreement (% Rating 4–5)" subtitle="Share of participants who agreed" info="Percentage of participants who rated each statement 4 or 5" {...agreementPeriod.panel}>
                <SieHBars data={toBars(agreementPeriod.rows, false)} unit="%" color="#0F6E56" legend="% rating 4–5" labelWidth={250} />
              </Panel>
              <Panel title="Overall Rating Scores" subtitle="How many participants gave each overall rating" info="Number of participants who rated SIE overall 1 (lowest) to 5 (highest)" {...overallScoresPeriod.panel}>
                <SieColumns data={scoreBars(overallScoresPeriod.rows)} legend="Participants" />
              </Panel>
              <Panel title="Clarified Direction Scores" subtitle="How many participants gave each clarity rating" info="Number of participants who rated how much SIE clarified their future direction, 1 (lowest) to 5 (highest)" {...directionScoresPeriod.panel}>
                <SieColumns data={scoreBars(directionScoresPeriod.rows)} color={BRAND} legend="Participants" />
              </Panel>
            </div>
          </section>
        )}


      </div>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-10">
        <FeaturedImpactStory footer dataSynced={syncedAt} dataSource={dataSource} period={periodText(filterYear)} />
      </div>

    </div>
  );
}

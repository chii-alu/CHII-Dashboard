"use client";
import { useScrollToHash } from "@/lib/scroll-to-hash";
import { PeriodFilterPanel } from "@/components/hemp/period-filter-panel";
import { chartClick } from "@/lib/download-chart";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { FILTER_YEARS, periodQuery, ALL_PERIODS, PERIOD_FILTER_OPTIONS, inPeriod, rowInPeriod, parsePeriod, periodText, halfOfMonth } from "@/lib/filter-years";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import PortalNav from "@/components/layout/portal-nav";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import { ChartTip, HeaderStatsPanel, FilterButton, FilterDropdown } from "@/components/ui/hemp";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useProgress } from "@/hooks/useProgress";
import { useState, useMemo } from "react";
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Legend, Tooltip, ResponsiveContainer, LabelList,
} from "recharts";
import { Users, Target, TrendingUp, Briefcase, type LucideIcon, ChevronDown, Search, Info } from "lucide-react";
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

/** Horizontal bars, largest first, value at the end of each bar. `unit` "%" fixes the scale at 0–100. */
function CwBars({ data, unit = "", color = "#479BD6", legend, labelWidth = 210 }: { data: { name: string; value: number }[] | null; unit?: string; color?: string; legend: string; labelWidth?: number }) {
  const height = Math.max(160, (data?.length ?? 0) * 30 + 30);
  const fmt = (v: number) => `${Math.round(v * 100) / 100}${unit}`;
  return (
    <>
      <ChartWithPlaceholder data={data && data.length ? data : null} height={height}><ResponsiveContainer width="100%" height={height}>
        <BarChart data={data ?? []} layout="vertical" margin={{ top: 6, right: 48, bottom: 0, left: 0 }} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
          <XAxis type="number" domain={unit === "%" ? [0, 100] : [0, "auto"]} allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} tickFormatter={(v) => `${v}${unit}`} axisLine={false} tickLine={false} />
          <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={labelWidth} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length
            ? <ChartTip active label={payload[0].payload.name} payload={[{ name: legend, value: fmt(payload[0].value), color }]} />
            : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
          <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={22}>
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

function CustomBar(props: any) {
  const { fill, x, y, width, height, payload } = props;
  const barFill = payload?.fill || fill || "#14306B";
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      fill={barFill}
      rx={4}
      ry={4}
    />
  );
}

// Mock Career Workshops data
const SESSION_TYPES: any[] = [];

const QUALITY_BY_TYPE: any[] = [];


export default function CareerWorkshopsPage() {
  useScrollToHash();
  // Page period filter: Cumulative Total, a year, or a half. Drives the stat cards, their targets and the header period.
  const [filterYear, setFilterYear] = useState(ALL_PERIODS);
  const progressRows = useProgress("HEMP", "Career Workshops", undefined, undefined, filterYear);
  const dataSource = useDataSource("HEMP");
  const syncedAt = useSyncedAt("HEMP");
  const categories = ["Reach & Engagement", "Quality & Experience"];
  const [activeCategory, setActiveCategory] = useState(categories[0]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterSessionType, setFilterSessionType] = useState("All Types");
  const [filterHealthInterestYear, setFilterHealthInterestYear] = useState(ALL_PERIODS);

  // TODO: Fetch real data from Supabase using getHeadlines('HEMP', 'Intervention', { intervention: 'Career Workshops' })
  const { data: headlineData, loading, error } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops${periodQuery(filterYear, "&")}`).then(r => r.json()).then(result => result.headlines || []),
    [filterYear]
  );

  const show = (category: string) => activeCategory === category;
  const activeFilterCount = [filterYear !== ALL_PERIODS, filterSessionType !== "All Types"].filter(Boolean).length;

  const { data: inclusionRaw } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops${periodQuery(filterYear, "&")}`).then(r => r.json()).then(result => ({
      segments: result.segments || [],
    })),
    [filterYear]
  );

  const inclusionReachBars = useMemo(() => {
    if (!inclusionRaw) return null;
    const pick = (segment: string): number | null => {
      const rows = inclusionRaw.segments.filter((r: any) =>
        r.metric === 'Inclusion Reach' && r.segment === segment &&
        rowInPeriod(filterYear, r));
      return rows.length ? rows.reduce((sum: number, r: any) => sum + r.value, 0) : null;
    };
    const refugee = pick('refugee_idp');
    const pwd = pick('pwd');
    if (refugee === null || pwd === null) return null;
    const asPct = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
    return [
      // Colours match the legend under the chart
      { category: 'Refugee', value: asPct(refugee), percentage: asPct(refugee), fill: '#8B5CF6' },
      { category: 'PWD', value: asPct(pwd), percentage: asPct(pwd), fill: '#F97316' },
    ];
  }, [inclusionRaw, filterYear]);

  const { data: academicProgrammeRows } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops${periodQuery(filterYear, "&")}`).then(r => r.json()).then(result => {
      const rows = result.breakdowns?.['Participants By Academic Programmes'];
      return rows && rows.length > 0 ? rows.map((r: any) => ({ programme: r.name, count: r.count })) : null;
    }),
    [filterYear]
  );

  const { data: healthInterestRows } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops${periodQuery(filterYear, "&")}`).then(r => r.json()).then(result => {
      const rows = result.breakdowns?.['Participants By Health Interests'];
      return rows && rows.length > 0 ? rows.map((r: any) => ({ area: r.name, count: r.count })) : null;
    }),
    [filterYear]
  );

  // Breakdown tables for the Quality & Experience charts (page period).
  const { data: breakdownData } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops${periodQuery(filterYear, "&")}`).then(r => r.json()).then(result => result.breakdowns || {}),
    [filterYear]
  );
  // Satisfaction Scores: number of participants giving each score 1–5, shown as each score's share.
  const satisfactionRows: { name: string; count: number | null }[] = breakdownData?.["Satisfaction Scores"] ?? [];
  const satisfactionTotal = satisfactionRows.reduce((s, r) => s + Number(r.count ?? 0), 0);
  const RATING_DIST = satisfactionTotal
    ? ["1", "2", "3", "4", "5"].map(score => {
        const count = Number(satisfactionRows.find(r => String(r.name) === score)?.count ?? 0);
        return { rating: `Score ${score}`, count, percent: Math.round((count / satisfactionTotal) * 1000) / 10 };
      })
    : null;
  // Quality Dimensions & Recommendations: one average rating (1–5) per dimension, in sheet order.
  const qualityRows: { name: string; count: number | null }[] = breakdownData?.["Quality Dimensions & Recommendations"] ?? [];
  const QUALITY_DIMS = qualityRows.length
    ? qualityRows.filter(r => r.count !== null).map(r => ({ metric: String(r.name).replace(/Employement/i, "Employment"), rating: Number(r.count) }))
    : null;

  const headlineValue = (metric: string): number | null => headlineData?.find((h: any) => h.metric === metric)?.value ?? null;
  // Every Career Workshops row in every period, for tables only filled for some periods.
  const { data: allRows } = useDashboardData<{ metric: string; label: string | null; breakdown: string | null; year: number | null; period: string | null; value: number }[]>(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops`).then(r => r.json()).then(result => result.rows || []),
    []
  );
  // A table for the page period; when that period has no rows, the latest period that has some (named in the subtitle).
  const tableFor = (metric: string) => {
    const rows = (allRows ?? []).filter(r => r.metric === metric && r.label && !r.breakdown);
    let period = filterYear;
    if (!rows.some(r => rowInPeriod(period, r))) {
      const latest = [...PERIOD_FILTER_OPTIONS].reverse().find(p => rows.some(r => rowInPeriod(p, r)));
      if (latest) period = latest;
    }
    const bars = rows.filter(r => rowInPeriod(period, r)).map(r => ({ name: String(r.label), value: r.value }));
    return { bars: bars.length ? bars : null, note: period !== filterYear ? ` · showing ${periodText(period)}` : "" };
  };
  const opportunities = tableFor("Opportunities Most Interested In");
  opportunities.bars?.sort((a, b) => b.value - a.value);
  const skills = tableFor("Skills & Expertise Of Participants");
  skills.bars?.sort((a, b) => b.value - a.value);
  const qualityDims = tableFor("Quality Dimensions");
  const agreement = tableFor("Agreement (% Rating 4-5)");
  // Female Participation: the sheet has the % in Cumulative Total and the number of female participants per period.
  const periodHeadline = (metric: string) => {
    const p = parsePeriod(filterYear);
    const rs = (allRows ?? []).filter(r => r.metric === metric && !r.label && !r.breakdown && r.year === p.year);
    if (p.half) return rs.find(r => r.period === p.half)?.value ?? null;
    const full = rs.find(r => !r.period);
    if (full) return full.value;
    const halves = rs.filter(r => r.period);
    return halves.length ? halves.reduce((s, r) => s + r.value, 0) : null;
  };
  const cumulativeView = parsePeriod(filterYear).year === null;
  const participantsNow = cumulativeView ? headlineValue("Total Participants") : periodHeadline("Total Participants");
  const femaleCount = cumulativeView ? null : periodHeadline("Female Participation");
  const femalePct: number | null = cumulativeView
    ? headlineValue("Female Participation")
    : femaleCount !== null && participantsNow ? (femaleCount / participantsNow) * 100 : null;
  const femaleSub = femalePct === null || !participantsNow ? ""
    : `${cumulativeView ? Math.round((femalePct / 100) * participantsNow) : femaleCount} of ${participantsNow} participants`;

  const filteredSessionsForHealthInterest = useMemo(() => {
    // TODO: Use real data from Supabase
    return [];
  }, [filterHealthInterestYear]);


  const totalParticipants = headlineData?.find((h: any) => h.metric === "Total Participants")?.value ?? null;
  const totalPWD: number | null = null;
  const totalRefugees: number | null = null;
  const inclusionReachTotal: number | null = totalPWD === null || totalRefugees === null ? null : totalPWD + totalRefugees;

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
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>Career Workshops</h1>
              <p className="text-[13px] mt-2 font-medium" style={{ color: "rgba(215,225,245,0.8)" }}>
                Student engagement through professional development and career exposure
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
          columns={6}
          title="Programme Overview"
          nowrap={true}
          cards={[
            {
              label: "Total Participants",
              num: totalParticipants,
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Total participants in career workshops",
            },
            {
              label: "Female Participation",
              num: femalePct === null ? null : Math.round(femalePct * 10) / 10,
              icon: WomanIcon,
              displayFmt: (n) => n + "%",
              sub: femaleSub,
              tip: "Share of career workshop participants who are female. For a single period it is that period's female participants divided by its total participants.",
            },
            {
              label: "Events Delivered",
              num: headlineValue("Events Delivered"),
              icon: TrendingUp,
              displayFmt: (n) => n.toString(),
              sub: ``,
              tip: "Number of events delivered",
            },
            {
              label: "Partner Organizations",
              num: headlineValue("Partner Organizations"),
              icon: TrendingUp,
              displayFmt: (n) => n.toString(),
              sub: ``,
              tip: "Number of partner organizations",
            },
            {
              label: "Inclusion Reach",
              num: (() => { const v = headlineValue("Inclusion Reach"); return v === null ? null : Math.round(v * 10) / 10; })(),
              icon: Users,
              displayFmt: (n) => n + "%",
              sub: totalPWD === null ? "In coming data" : `PWD: ${totalPWD} | Refugee: ${totalRefugees}`,
              tip: "Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once.",
            },
            {
              label: "Quality Score",
              num: headlineValue("Quality Score"),
              icon: Briefcase,
              displayFmt: (n) => n.toFixed(2),
              sub: `Out of 5`,
              tip: "Average participant satisfaction rating",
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
              ]}
              onReset={() => { setFilterYear(ALL_PERIODS); setFilterSessionType("All Types"); }}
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
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Participation and demographic breakdown</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel id="participants-by-health-interest" title="Participants by Health Interest Area" subtitle="Distribution across health specializations" info="Career workshop participants by health interest" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterHealthInterestYear} onFilterChange={setFilterHealthInterestYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={healthInterestRows} height={300}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={healthInterestRows || []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="area" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={130} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="count" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  </ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Participant Count</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel title="Participants by Academic Programmes" subtitle="Participant distribution across programmes" info="Career Workshop participants by primary academic programme" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={academicProgrammeRows} height={300}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={academicProgrammeRows || []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="programme" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={210} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="count" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  </ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Participant Count</span>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginTop: 16 }}>
              <Panel title="Inclusion Reach" subtitle="Participant diversity" info="Breakdown across disability and refugee status" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={inclusionReachBars} height={250}>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={inclusionReachBars || []} layout="vertical" margin={{ top: 6, right: 14, bottom: 0, left: 80 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="category" type="category" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={75} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]} shape={<CustomBar />}>
                        <LabelList dataKey="percentage" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} formatter={(v: number) => `${v}%`} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  </ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#F97316", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>PWD</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#8B5CF6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Refugee</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel title="Opportunities Most Interested In" subtitle={`What participants want next${opportunities.note}`} info="Number of participants who chose each kind of opportunity" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <CwBars data={opportunities.bars} legend="Participants" labelWidth={190} />
              </Panel>
              <div style={{ gridColumn: "1 / -1" }}>
                <Panel title="Skills & Expertise of Participants" subtitle={`Skills participants bring${skills.note}`} info="Number of participants with each skill or area of expertise" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                  <CwBars data={skills.bars} color="#14306B" legend="Participants" labelWidth={280} />
                </Panel>
              </div>
            </div>

          </section>
        )}

        {show("Quality & Experience") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Quality & Experience
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Participant satisfaction and programme quality</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Satisfaction Score" subtitle="Participant satisfaction scores" info="Share of participants who gave each satisfaction score, from 1 (lowest) to 5 (highest)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={RATING_DIST} height={250}>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={RATING_DIST ?? []} margin={{ top: 18, right: 10, bottom: 0, left: -16 }}>
                      <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                      <XAxis dataKey="rating" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} />
                      <Tooltip content={({ active, payload }: any) => active && payload?.length
                        ? <ChartTip active label={payload[0].payload.rating} payload={[{ name: "Participants", value: payload[0].payload.count, color: "#479BD6" }, { name: "Share", value: `${payload[0].payload.percent}%`, color: "#479BD6" }]} />
                        : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                      <Bar dataKey="percent" fill="#479BD6" radius={[4, 4, 0, 0]} name="Share of participants" maxBarSize={52}>
                        <LabelList dataKey="percent" position="top" fontSize={10} fill={BRAND_DK} fontWeight={700} formatter={(v: number) => `${v}%`} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  </ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Share of participants{satisfactionTotal ? ` · ${satisfactionTotal} responses` : ""}</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel title="Quality Dimensions & Recommendation" subtitle="Comprehensive feedback assessment" info="Average participant rating for each quality dimension (1–5 scale)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <ChartWithPlaceholder data={QUALITY_DIMS} height={300}>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={QUALITY_DIMS ?? []} margin={{ top: 24, right: 10, bottom: 0, left: -16 }} barCategoryGap="20%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} axisLine={false} tickLine={false} />
                    <Tooltip content={({ active, payload }: any) => active && payload?.length
                      ? <ChartTip active label={payload[0].payload.metric} payload={[{ name: "Average rating", value: `${payload[0].payload.rating.toFixed(2)} / 5`, color: "#479BD6" }]} />
                      : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="rating" fill="#479BD6" barSize={36} radius={[4, 4, 0, 0]} name="Score">
                      <LabelList dataKey="rating" position="top" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} formatter={(v: number) => v.toFixed(2)} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </ChartWithPlaceholder>
                <div style={{ display: "flex", justifyContent: "center", gap: 16, fontSize: 10, color: "#6B7280", marginTop: 12, paddingTop: 12, flexWrap: "wrap" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 8, backgroundColor: "#479BD6", borderRadius: 2 }} />Average rating (1–5)</span>
                </div>
              </Panel>
              <Panel title="Quality Dimensions" subtitle={`Relevance, quality and usefulness${qualityDims.note}`} info="Average participant rating for relevance, quality, usefulness, confidence and NPS (1–5 scale). Rows with no figure in the sheet are left out." filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <ChartWithPlaceholder data={qualityDims.bars} height={260}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={qualityDims.bars ?? []} margin={{ top: 22, right: 10, bottom: 0, left: -16 }} barCategoryGap="30%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} axisLine={false} tickLine={false} />
                    <Tooltip content={({ active, payload }: any) => active && payload?.length
                      ? <ChartTip active label={payload[0].payload.name} payload={[{ name: "Average rating", value: `${Number(payload[0].value).toFixed(2)} / 5`, color: "#14306B" }]} />
                      : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill="#14306B" radius={[4, 4, 0, 0]} maxBarSize={56}>
                      <LabelList dataKey="value" position="top" fontSize={10} fill={BRAND_DK} fontWeight={700} formatter={(v: number) => v.toFixed(2)} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </ChartWithPlaceholder>
                <div style={{ display: "flex", justifyContent: "center", gap: 6, alignItems: "center", fontSize: 10, color: "#6B7280", marginTop: 8 }}>
                  <span style={{ width: 10, height: 8, backgroundColor: "#14306B", borderRadius: 2 }} />Average rating (1–5)
                </div>
              </Panel>
              <Panel title="Agreement (% Rating 4–5)" subtitle={`Share of participants who agreed${agreement.note}`} info="Percentage of participants who rated each statement 4 or 5" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterYear} onFilterChange={setFilterYear}>
                <CwBars data={agreement.bars} unit="%" color="#0F6E56" legend="% rating 4–5" labelWidth={220} />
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


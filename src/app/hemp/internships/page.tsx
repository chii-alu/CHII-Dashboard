"use client";
import { PeriodFilterPanel } from "@/components/hemp/period-filter-panel";
import { downloadChart } from "@/lib/download-chart";
import { FILTER_YEARS, periodQuery, ALL_PERIODS, PERIOD_FILTER_OPTIONS, PERIOD_LABELS, inPeriod, rowInPeriod, parsePeriod, periodText, halfOfMonth } from "@/lib/filter-years";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { ChartTip, HeaderStatsPanel, FilterButton, FilterDropdown } from "@/components/ui/hemp";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import PortalNav from "@/components/layout/portal-nav";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import { getInternshipsFromSupabase } from "@/lib/dashboardDataMapper";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useProgress } from "@/hooks/useProgress";
import { useState, useMemo } from "react";
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Legend, Tooltip, ResponsiveContainer, LabelList,
} from "recharts";
import { Cell } from "recharts";
import { hostNameList, hostBars, hostColor, hasMetric, topWithOther, departmentBars, type HostMetrics } from "@/lib/hostChart";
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

const ROW_H = 20;
// SVG text in the PNG download can't use the page's web font, so name a matching system stack.
const SVG_FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthOf = (s: string) => MONTH_ABBR.findIndex(m => m.toLowerCase() === s.trim().slice(0, 3).toLowerCase());

/** Internship windows on a month timeline: one bar per window from its first to its last month,
 *  labelled with its interns. Overlapping windows and their lengths stay visible. */
function WindowTimeline({ windows }: { windows: { name: string; year: number; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = windows.map(w => {
    const [from, to] = w.name.split(/\s*[-–—]\s*/);
    const sm = monthOf(from ?? ""), emRaw = monthOf((to ?? "").replace(/\d{4}/, ""));
    const em = emRaw < 0 ? sm : emRaw;
    const start = w.year * 12 + sm;
    const end = (em < sm ? w.year + 1 : w.year) * 12 + em; // a window like Nov–Feb runs into the next year
    return { ...w, start, end, months: end - start + 1 };
  }).filter(r => r.start >= 0).sort((a, b) => a.start - b.start || a.end - b.end);
  if (rows.length === 0) return null;
  const min = Math.min(...rows.map(r => r.start));
  const max = Math.max(...rows.map(r => r.end));
  const span = max - min + 1;
  const top = Math.max(...rows.map(r => r.value));
  const total = rows.reduce((a, r) => a + r.value, 0);
  const busiest = rows.reduce((a, r) => (r.value > a.value ? r : a), rows[0]);
  const months = Array.from({ length: span }, (_, i) => min + i);
  const pos = (m: number) => `${((m - min) / span) * 100}%`;
  const LABEL_W = 92;

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 11, color: "#374151" }}>
        <b style={{ color: BRAND_DK }}>{total.toLocaleString()}</b> interns across <b style={{ color: BRAND_DK }}>{rows.length}</b> {rows.length === 1 ? "window" : "windows"}
        {rows.length > 1 && <> · Busiest: <b style={{ color: BRAND_DK }}>{busiest.name}</b> ({busiest.value})</>}
      </p>
      <div style={{ display: "flex" }}>
        <div style={{ width: LABEL_W, flexShrink: 0 }} />
        {/* Month scale; the year is shown under January and under the first month */}
        <div style={{ position: "relative", flex: 1, height: 26, borderBottom: `1px solid ${LIGHT_BORDER}` }}>
          {months.map((m, i) => (
            <div key={m} style={{ position: "absolute", left: pos(m), width: `${100 / span}%`, textAlign: "center", fontSize: 9, color: "#6B7280", lineHeight: 1.2 }}>
              {MONTH_ABBR[m % 12].charAt(0)}
              {(i === 0 || m % 12 === 0) && <div style={{ fontWeight: 700, color: BRAND_DK }}>{Math.floor(m / 12)}</div>}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "relative" }}>
        {/* Rows are drawn as SVG so the PNG download (html2canvas) matches the page exactly. */}
        <div style={{ display: "flex" }}>
          <svg width={LABEL_W} height={rows.length * ROW_H} style={{ flexShrink: 0, display: "block", overflow: "visible" }} fontFamily={SVG_FONT}>
            {rows.map((r, i) => (
              <text key={r.name} x={0} y={i * ROW_H + ROW_H / 2} dominantBaseline="central" fontSize={9.5} fontWeight={500} fill="#374151">{r.name}</text>
            ))}
          </svg>
          <svg width="100%" height={rows.length * ROW_H} style={{ flex: 1, display: "block", overflow: "visible" }} fontFamily={SVG_FONT}>
            {/* month gridlines, with a stronger line at each new year */}
            {months.map(m => (
              <line key={m} x1={pos(m)} x2={pos(m)} y1={0} y2={rows.length * ROW_H}
                stroke={m % 12 === 0 ? "rgba(16,44,94,0.25)" : LIGHT_BORDER} strokeDasharray={m % 12 === 0 ? undefined : "3 3"} />
            ))}
            {rows.map((r, i) => {
              const left = ((r.start - min) / span) * 100;
              const width = (r.months / span) * 100;
              const inside = left + width > 82;
              const y = i * ROW_H;
              return (
                <g key={r.name} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <rect x={0} y={y} width="100%" height={ROW_H} fill={hover === i ? "rgba(16, 44, 94, 0.04)" : "transparent"} />
                  <rect x={`${left}%`} y={y + 3} width={`${width}%`} height={ROW_H - 6} rx={4}
                    fill="#479BD6" fillOpacity={0.35 + 0.65 * (r.value / top)}
                    stroke={hover === i ? BRAND_DK : "none"} strokeWidth={2} />
                  <text x={`${left + width}%`} dx={inside ? -5 : 4} y={y + ROW_H / 2} dominantBaseline="central"
                    textAnchor={inside ? "end" : "start"} fontSize={9.5} fontWeight={700}
                    // inside the bar near the right edge: white on dark bars, navy on pale ones
                    fill={inside && r.value / top > 0.5 ? "white" : BRAND_DK}>{r.value}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {/* Hover card for the window under the pointer */}
        {hover !== null && rows[hover] && (() => {
          const r = rows[hover];
          const mid = ((r.start - min + r.months / 2) / span) * 100;
          const fmt = (m: number) => `${MONTH_ABBR[m % 12]} ${Math.floor(m / 12)}`;
          return (
            <div style={{
              position: "absolute", zIndex: 20, pointerEvents: "none", whiteSpace: "nowrap",
              // lower half of the rows: open upward, so the card is never cut off at the bottom
              ...(hover >= rows.length / 2 ? { bottom: (rows.length - hover) * 20 + 4 } : { top: hover * 20 + 24 }),
              // bars on the right half: open to the left, so the card stays inside the chart
              left: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${mid / 100})`,
              transform: mid > 50 ? "translateX(-100%)" : undefined,
            }}>
              {/* the same tooltip card as every other chart */}
              <ChartTip
                active
                label={r.name}
                payload={[
                  { name: "Interns", value: r.value, color: "#479BD6" },
                  { name: "Share of shown", value: `${Math.round((r.value / total) * 100)}%`, color: "#479BD6" },
                  { name: "Runs", value: `${fmt(r.start)} – ${fmt(r.end)} (${r.months} ${r.months === 1 ? "month" : "months"})`, color: "#479BD6" },
                ]}
              />
            </div>
          );
        })()}
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 9.5, color: "#9CA3AF", textAlign: "center" }}>Bars run from the first to the last month of each window · darker = more interns</p>
    </div>
  );
}

function Panel({ title, subtitle, info, children, filterOptions, filterValue, onFilterChange, center }: { title: string; subtitle: string; info?: string; children: React.ReactNode; filterOptions?: string[]; filterValue?: string; onFilterChange?: (v: string) => void;
  /** Centre the chart vertically when the card is stretched taller by a neighbour in the same row. */
  center?: boolean }) {
  const [tip, setTip] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  return (
    <div style={{ backgroundColor: "white", borderRadius: 10, border: `1px solid ${LIGHT_BORDER}`, overflow: "hidden", ...(center ? { display: "flex", flexDirection: "column" } : {}) }}>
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
      {filterOptions && filterValue && onFilterChange && (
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
                backgroundColor: "white",
                border: `1px solid ${LIGHT_BORDER}`,
                borderLeft: `5px solid ${BRAND}`,
                borderRadius: 10,
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                zIndex: 10,
                minWidth: 140,
                overflow: "hidden",
              }}>
                {isPeriodOptions(filterOptions) && <PeriodPicker value={String(filterValue)} onChange={v => onFilterChange(v)} accent={BRAND} dark={BRAND_DK} border={LIGHT_BORDER} padding={12} options={filterOptions} />}{!isPeriodOptions(filterOptions) && filterOptions.map(opt => (
                  <button
                    key={opt}
                    onClick={() => {
                      onFilterChange(opt);
                      setFilterOpen(false);
                    }}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "8px 12px",
                      fontSize: 11,
                      fontWeight: opt === filterValue ? 700 : 500,
                      backgroundColor: opt === filterValue ? BRAND : "white",
                      color: opt === filterValue ? "white" : BRAND_DK,
                      border: `1px solid ${LIGHT_BORDER}`,
                      borderLeft: `5px solid ${BRAND}`,
                      cursor: "pointer",
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <div onClick={(e) => downloadChart(e.currentTarget, title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "12px 18px 18px", ...(center ? { flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" } : {}) }}>
        {children}
      </div>
    </div>
  );
}

export default function HEMPInternships() {
  // Page period filter: Cumulative Total, a year, or a half. Drives the stat cards, their targets and the header period.
  const [filterYear, setFilterYear] = useState(ALL_PERIODS);
  const progressRows = useProgress("HEMP", "Internships", undefined, undefined, filterYear);
  const { data: interventionData } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Internships${periodQuery(filterYear, "&")}`).then(r => r.json()),
    [filterYear]
  );
  // Participants by academic programme, from the Internships breakdown rows (all years).
  const academicProgrammeRows: { programme: string; count: number }[] | null =
    interventionData?.breakdowns?.["Participants By Academic Programmes"]?.map((r: any) => ({ programme: r.name, count: r.count })) ?? null;
  // Workbook row "Participants By Health Interests" (matched loosely, the name can change), largest first.
  const healthInterestKey = Object.keys(interventionData?.breakdowns ?? {}).find(k => /health\s*interest/i.test(k));
  const healthInterestRows: { area: string; count: number }[] | null = healthInterestKey
    ? [...interventionData!.breakdowns[healthInterestKey]]
        .map((r: any) => ({ area: r.name, count: r.count }))
        .sort((a, b) => b.count - a.count)
    : null;
  // Inclusion Reach counts by segment (all years), from the Internships segment rows.
  const inclusionSegments = (interventionData?.segments ?? []).filter((r: any) => r.metric === "Inclusion Reach" && r.year == null);
  const segmentValue = (segment: string): number | null => inclusionSegments.find((r: any) => r.segment === segment)?.value ?? null;
  const inclusionBars = inclusionSegments.length > 0
    ? [
        { name: "Female", value: segmentValue("female") },
        { name: "PWD", value: segmentValue("pwd") },
        { name: "Refugee/IDP", value: segmentValue("refugee_idp") },
      ]
    : null;
  const actualOf = (metric: string): number | null => interventionData?.headlines?.find((h: any) => h.metric === metric)?.value ?? null;
  const pctOf = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
  const dataSource = useDataSource("HEMP");
  const syncedAt = useSyncedAt("HEMP");
  const categories = ["Reach & Engagement", "Partner Organizations", "Employer Feedback", "Student Feedback"];
  const [activeCategory, setActiveCategory] = useState(categories[0]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterOrganization, setFilterOrganization] = useState("All");
  const [filterDepartment, setFilterDepartment] = useState("All");
  const [filterCohort, setFilterCohort] = useState("All");
  const [filterFemale, setFilterFemale] = useState("All");
  const [filterIDP, setFilterIDP] = useState("All");
  const [filterPLWD, setFilterPLWD] = useState("All");
  const [filterOutcomeYear, setFilterOutcomeYear] = useState(ALL_PERIODS);
  // Participant Trend: one point per time window in the workbook (e.g. "Aug–Nov 2026"), in date order.
  // Each window is stored under its year and the half it starts in, so the chart filter can pick a year or a half.
  const [filterTrend, setFilterTrend] = useState(ALL_PERIODS);
  const MONTH_INDEX: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const windowStart = (name: string, year: number) => year * 100 + (MONTH_INDEX[name.trim().slice(0, 3).toLowerCase()] ?? 0);
  const windowEnd = (name: string, year: number) => {
    const m = name.match(/[-–—]\s*([A-Za-z]{3})/);
    return year * 100 + (m ? MONTH_INDEX[m[1].toLowerCase()] ?? 0 : 0);
  };
  const trendWindows: { name: string; year: number; half: string | null; value: number }[] =
    (interventionData?.segments ?? [])
      .filter((r: any) => r.metric === "Participant Trend" && r.segment === "all" && r.year != null && r.breakdown && r.value !== null)
      .map((r: any) => ({ name: String(r.breakdown), year: Number(r.year), half: r.period ?? null, value: Number(r.value) }))
      .sort((a: any, b: any) => windowStart(a.name, a.year) - windowStart(b.name, b.year) || windowEnd(a.name, a.year) - windowEnd(b.name, b.year));
  const inTrendPeriod = (w: { year: number; half: string | null }, value: string) => {
    const p = parsePeriod(value);
    if (p.year === null) return true;
    return w.year === p.year && (!p.half || w.half === p.half);
  };
  // Filter choices: Cumulative Total plus only the years / halves that have a window.
  const trendFilterOptions = [ALL_PERIODS, ...PERIOD_LABELS.filter(label => trendWindows.some(w => inTrendPeriod(w, label)))];
  const trendTimeline = trendWindows.filter(w => inTrendPeriod(w, filterTrend));
  const [filterSectorYear, setFilterSectorYear] = useState(ALL_PERIODS);
  // Host organisations and their per-host rows, read from the database (see /api/internships-hosts).
  const { data: hostData } = useDashboardData<{ hosts: string[]; metrics: HostMetrics }>(
    () => fetch('/api/internships-hosts').then(r => r.json()),
    []
  );
  const hostMetrics: HostMetrics = hostData?.metrics ?? {};
  const hosts = hostNameList(hostData?.hosts ?? [], hostMetrics);
  const yearOf = (filter: string) => parsePeriod(filter).year;
  const hostYear = filterSectorYear;
  const placementBars = topWithOther(hostBars(hostMetrics, { Placements: "Placement By Organization" }, hostYear, hosts), "Placements", 8);
  const departmentData = departmentBars(hostMetrics, "Departments By Organization", hostYear, hosts);
  // The workbook can give either a department count per organisation (no department names) or one row per department.
  const departmentCountBars = hostBars(hostMetrics, { Departments: "Departments By Organization" }, hostYear, hosts);
  const departmentsByName = departmentData.departments.length > 0;
  // Same colour for an organisation as in Placements by Organization.
  const orgColor = (name: unknown, i: number) => { const at = placementBars.findIndex(p => p.name === name); return hostColor(at >= 0 ? at : i); };
  // Roles per organisation: one bar per organisation, split into its roles (largest organisation first).
  const roleRows = departmentData.data
    .map(row => {
      const roles = departmentData.departments.filter(d => row[d] !== null && row[d] !== undefined);
      const total = roles.reduce((sum, d) => sum + Number(row[d]), 0);
      return { ...row, __roles: roles, __total: total, __end: 0 } as Record<string, any>;
    })
    .sort((a, b) => b.__total - a.__total);
  const overallBars = hostBars(hostMetrics, { "Overall Rating": "Overall Employer Rating" }, hostYear, hosts);
  const skillsBars = hostBars(hostMetrics, { "Skills Rating": "Workplace Skills" }, hostYear, hosts);
  const healthBars = hostBars(hostMetrics, { "Systems Understanding": "Health Sector Readiness" }, hostYear, hosts);
  const recommendBars = hostBars(hostMetrics, { "Recommend ALU": "Employer Recommendation & Hiring" }, hostYear, hosts);
  const placementAfterBars = hostBars(hostMetrics, { Placements: "Placement After Internship" }, hostYear, hosts);
  const learningBars = hostBars(hostMetrics, { "Real-World Application": "Learning & Skill Application" }, hostYear, hosts);
  const internRecBars = hostBars(hostMetrics, { Recommendation: "Intern Recommendation" }, hostYear, hosts);
  const [filterHealthInterestYear, setFilterHealthInterestYear] = useState(ALL_PERIODS);

  const show = (category: string) => activeCategory === category;
  const activeFilterCount = [filterYear !== ALL_PERIODS, filterOrganization !== "All", filterDepartment !== "All", filterCohort !== "All", filterFemale !== "All", filterIDP !== "All", filterPLWD !== "All"].filter(Boolean).length;

  // Fetch data from Supabase
  const { data: internships, loading, error } = useDashboardData(() => getInternshipsFromSupabase(), []);

  const years = FILTER_YEARS;
  const cohorts = internships ? Array.from(new Set(internships.map(i => {
    const cohortNum = parseInt(i.id.substring(1));
    return Math.ceil(cohortNum / 5);
  }))).filter(c => !Number.isNaN(c)).sort((a, b) => a - b) : [];

  const filteredInternships = useMemo(() => {
    if (!internships) return [];
    return internships.filter(i => {
      if (!inPeriod(filterYear, i.year)) return false;
      if (filterOrganization !== "All" && i.organization !== filterOrganization) return false;
      if (filterDepartment !== "All" && i.department !== filterDepartment) return false;
      if (filterCohort !== "All") {
        const cohortNum = Math.ceil(parseInt(i.id.substring(1)) / 5);
        if (cohortNum !== parseInt(filterCohort.replace("Cohort ", ""))) return false;
      }
      if (filterFemale === "Yes" && i.femaleStudents === 0) return false;
      if (filterIDP === "Yes" && i.idpParticipants === 0) return false;
      if (filterPLWD === "Yes" && i.plwdParticipants === 0) return false;
      return true;
    });
  }, [filterYear, filterOrganization, filterDepartment, filterCohort, filterFemale, filterIDP, filterPLWD, internships]);

  const hasData = (internships?.length ?? 0) > 0;
  const totalStudents = filteredInternships.reduce((s, i) => s + i.students, 0);
  const femaleStudents = filteredInternships.reduce((s, i) => s + i.femaleStudents, 0);
  const femalePct: number | null = hasData && totalStudents ? Math.round((femaleStudents / totalStudents) * 100) : null;
  const avgSatisfaction = filteredInternships.length ? parseFloat((filteredInternships.reduce((s, i) => s + i.satisfactionScore, 0) / filteredInternships.length).toFixed(1)) : 0;
  const totalConversions = filteredInternships.reduce((s, i) => s + i.employmentConversions, 0);
  const conversionRate: number | null = hasData && totalStudents ? Math.round((totalConversions / totalStudents) * 100) : null;
  const mentorshipCount = filteredInternships.filter(i => i.hasMentor).length;
  const avgDuration = filteredInternships.length ? Math.round(filteredInternships.reduce((s, i) => s + i.durationWeeks, 0) / filteredInternships.length) : 0;

  const filteredInternshipsForHealthInterest = useMemo(() => {
    if (!internships) return [];
    return internships.filter(i => {
      if (!inPeriod(filterHealthInterestYear, i.year)) return false;
      return true;
    });
  }, [filterHealthInterestYear, internships]);

  const totalApplicants: number | null = null;
  const placementsSecured: number | null = hasData ? filteredInternships.length : null;
  const uniquePartners = hosts.length;
  const avgEmployerRating: number | null = hasData && filteredInternships.length ? parseFloat(((filteredInternships.reduce((s, i) => s + i.recommendationScore + i.likelyToHire * 2 + i.healthSystemsUnderstanding + i.appliesToHealthProblems, 0) / (filteredInternships.length * 6)) * 2).toFixed(1)) : null;

  // Fallback values for Mission Students (will be replaced with Supabase data)
  const msTotalEnrolled = null;
  const msFemaleStudents = null;
  const msFemalePct = null;
  const msCompleted = null;
  const msCompletionRate = null;
  const msEmployed = null;
  const msEmploymentRate = null;
  const msAvgGPA: string | null = null;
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
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>Internships</h1>
              <p className="text-[13px] mt-2 font-medium" style={{ color: "rgba(215,225,245,0.8)" }}>
                Placements, student outcomes and employment partnerships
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
              num: actualOf("Total Applicants"),
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: placementsSecured === null ? "In coming data" : `Application volume | ${placementsSecured} placements secured`,
              tip: "Total students who applied for internships",
            },
            {
              label: "Placements Secured",
              num: actualOf("Placements Secured"),
              icon: Briefcase,
              displayFmt: (n) => n.toLocaleString(),
              sub: msTotalEnrolled === null ? "In coming data" : `${msTotalEnrolled} mission students`,
              tip: "Total internship placements secured",
            },
            {
              label: "Female Participation",
              num: pctOf(actualOf("Female Participation")),
              icon: WomanIcon,
              displayFmt: (n) => n + "%",
              sub: msFemalePct === null ? "In coming data" : `${msFemalePct}% mission students`,
              tip: "Percentage of female participants",
            },
            {
              label: "Inclusion Reach",
              num: pctOf(actualOf("Inclusion Reach")),
              icon: Users,
              displayFmt: (n) => n + "%",
              sub: "In coming data",
              tip: "Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once.",
            },
            {
              label: "Employment Conversions",
              num: pctOf(actualOf("Employment Conversions")),
              icon: Briefcase,
              displayFmt: (n) => n + "%",
              sub: "In coming data",
              tip: "Percentage securing employment after internship",
            },
            {
              label: "Employer Rating",
              num: actualOf("Employer Rating"),
              icon: TrendingUp,
              displayFmt: (n) => n.toFixed(1),
              sub: `Out of 10 | Based on employer feedback`,
              tip: "Average employer satisfaction rating",
            },
            {
              label: "Student Intern Rating",
              num: actualOf("Student Intern Rating"),
              icon: TrendingUp,
              displayFmt: (n) => n.toFixed(1),
              sub: ``,
              tip: "Average rating given by students who completed an internship",
            },
            {
              label: "Partners",
              num: actualOf("Partners"),
              icon: Briefcase,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Partner organisations offering internships",
            },
          ]}
        />

        <div style={{ marginBottom: 32, display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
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
                { label: "Organization", value: filterOrganization, setValue: setFilterOrganization, options: ["All", ...hosts] },
                { label: "Department", value: filterDepartment, setValue: setFilterDepartment, options: ["All", ...departmentData.departments] },
                { label: "Cohort", value: filterCohort, setValue: setFilterCohort, options: ["All", ...cohorts.map(c => `Cohort ${c}`)] },
                { label: "Female", value: filterFemale, setValue: setFilterFemale, options: ["All", "Yes"] },
                { label: "IDP", value: filterIDP, setValue: setFilterIDP, options: ["All", "Yes"] },
                { label: "PLWD", value: filterPLWD, setValue: setFilterPLWD, options: ["All", "Yes"] },
              ]}
              onReset={() => { setFilterYear(ALL_PERIODS); setFilterOrganization("All"); setFilterDepartment("All"); setFilterCohort("All"); setFilterFemale("All"); setFilterIDP("All"); setFilterPLWD("All"); }}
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
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Student participation and engagement outcomes</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Participants by Academic Programmes" subtitle="Participant distribution across programmes" info="Internship participants by primary academic programme" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={academicProgrammeRows} height={300}><ResponsiveContainer width="100%" height={300}>
                    <BarChart data={academicProgrammeRows ?? []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="programme" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={210} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="count" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer></ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Participant Count</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel title="Participants by Health Interest Area" subtitle="Distribution across health specializations" info="Internship participants by health interest" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={healthInterestRows} height={300}><ResponsiveContainer width="100%" height={300}>
                    <BarChart data={healthInterestRows ?? []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="area" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={170} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="count" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer></ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Participant Count</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel title="Participant Trend" subtitle="Interns per internship window, on a timeline" info="Each bar is one internship window, from its first to its last month, with its number of interns. Overlapping bars ran at the same time. The filter picks windows by the half-year they start in." filterOptions={trendFilterOptions} filterValue={filterTrend} onFilterChange={setFilterTrend}>
                <ChartWithPlaceholder data={trendTimeline.length ? trendTimeline : null} height={250}>
                  <WindowTimeline windows={trendTimeline} />
                </ChartWithPlaceholder>
              </Panel>
              <Panel center title="Inclusion Reach" subtitle="Participant diversity" info="Breakdown across disability and refugee status" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <ChartWithPlaceholder data={inclusionBars} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={inclusionBars ?? []} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill={BRAND} barSize={46} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: BRAND }} /> Count</span>
                </div>
              </Panel>
            </div>
          </section>
        )}

        {show("Partner Organizations") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Partner Organizations
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Internship partner distribution and engagement</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Placements by Organization" subtitle="Distribution across partner organizations" info="Number of placements across different organizations" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={placementBars} height={300}><ResponsiveContainer width="100%" height={300}>
                  <BarChart data={placementBars} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={170} />
                                        <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="Placements" fill="#479BD6" radius={[0, 4, 4, 0]}>
                      {placementBars.map((d, i) => <Cell key={d.name} fill={hostColor(i)} />)}
                      <LabelList dataKey="Placements" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                  {placementBars.map((d, i) => (
                    <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: hostColor(i), borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>{d.name}</span>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel title="Departments by Organization" subtitle="Interns per role at each partner organization" info="Each bar is one partner organization, split into the roles (departments) that hosted interns. Bar length is the number of interns; hover to see every role." filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                {departmentsByName ? (
                  <>
                    <ChartWithPlaceholder data={roleRows} height={300}><ResponsiveContainer width="100%" height={300}>
                      <BarChart data={roleRows} layout="vertical" margin={{ top: 6, right: 40, bottom: 0, left: 0 }} barCategoryGap="22%">
                        <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <YAxis dataKey="organization" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={120} />
                        <Tooltip
                          cursor={{ fill: "rgba(16, 44, 94, 0.04)" }}
                          content={({ active, payload }: any) => {
                            if (!active || !payload?.length) return null;
                            const row = payload[0].payload;
                            return (
                              <div style={{ backgroundColor: "white", border: `1px solid ${LIGHT_BORDER}`, borderRadius: 8, padding: "8px 10px", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", fontSize: 11, maxWidth: 300 }}>
                                <div style={{ fontWeight: 800, color: BRAND_DK, marginBottom: 4 }}>{row.organization} · {row.__roles.length} {row.__roles.length === 1 ? "role" : "roles"}, {row.__total} interns</div>
                                {row.__roles.map((d: string) => (
                                  <div key={d} style={{ display: "flex", justifyContent: "space-between", gap: 12, color: "#374151", lineHeight: 1.6 }}>
                                    <span>{d}</span><span style={{ fontWeight: 700, color: BRAND_DK }}>{row[d]}</span>
                                  </div>
                                ))}
                              </div>
                            );
                          }}
                        />
                        {departmentData.departments.map(dept => (
                          <Bar key={dept} dataKey={dept} stackId="roles" isAnimationActive={false}>
                            {roleRows.map((row, i) => (
                              <Cell
                                key={String(row.organization)}
                                fill={orgColor(row.organization, i)}
                                // alternate shades so each role reads as its own block
                                fillOpacity={row.__roles.indexOf(dept) % 2 === 0 ? 1 : 0.65}
                                stroke="white"
                                strokeWidth={1}
                              />
                            ))}
                          </Bar>
                        ))}
                        <Bar dataKey="__end" stackId="roles" fill="transparent" isAnimationActive={false}>
                          <LabelList dataKey="__total" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer></ChartWithPlaceholder>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                      {roleRows.map((row, i) => (
                        <div key={String(row.organization)} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{ width: 12, height: 12, backgroundColor: orgColor(row.organization, i), borderRadius: 2 }} />
                          <span style={{ fontSize: 10, color: "#6B7280" }}>{row.organization} · {row.__roles.length} {row.__roles.length === 1 ? "role" : "roles"}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <ChartWithPlaceholder data={departmentCountBars.length ? departmentCountBars : null} height={300}><ResponsiveContainer width="100%" height={300}>
                      <BarChart data={departmentCountBars} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={170} />
                        <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                        <Bar dataKey="Departments" fill={BRAND_DK} radius={[0, 4, 4, 0]}>
                          {departmentCountBars.map((d, i) => <Cell key={String(d.name)} fill={orgColor(d.name, i)} />)}
                          <LabelList dataKey="Departments" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer></ChartWithPlaceholder>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                      {departmentCountBars.map((d, i) => (
                        <div key={String(d.name)} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{ width: 12, height: 12, backgroundColor: orgColor(d.name, i), borderRadius: 2 }} />
                          <span style={{ fontSize: 10, color: "#6B7280" }}>{d.name}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Panel>
            </div>
          </section>
        )}

{show("Employer Feedback") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Employer Feedback
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Programme quality and employer assessment</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 32 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Overall Employer Rating" subtitle="Composite employer satisfaction score" info="Average rating across all employer assessment dimensions (0-10 scale)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={overallBars} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={overallBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%">
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 10]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="Overall Rating" fill="#479BD6" radius={[0, 4, 4, 0]}>
                      {overallBars.map((d, i) => <Cell key={d.name} fill={hostColor(i)} />)}
                      <LabelList dataKey="Overall Rating" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Score (0-10)</span>
                </div>
              </Panel>
              <Panel title="Workplace Skills" subtitle="Employer assessment of core competencies" info="Average employer ratings for student workplace skills (1=Never, 5=Consistently)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={skillsBars} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={skillsBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%">
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 10]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="Skills Rating" fill="#14306B" radius={[0, 4, 4, 0]}>
                      {skillsBars.map((d, i) => <Cell key={d.name} fill={hostColor(i)} />)}
                      <LabelList dataKey="Skills Rating" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#14306B" }} /> Score (0-10)</span>
                </div>
              </Panel>
              <Panel title="Health Sector Readiness" subtitle="Understanding and application of health context" info="Average employer ratings on health systems understanding and practical application (1=Not at all, 5=Extremely)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={healthBars} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={healthBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%" barGap={2}>
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 9, paddingTop: 12 }} />
                    <Bar dataKey="Systems Understanding" fill="#0F6E56" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="Practical Application" fill="#6BBE9C" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
              </Panel>
              <Panel title="Employer Recommendation & Hiring" subtitle="Likelihood to recommend ALU and hire graduates" info="Employer likelihood to recommend ALU students (0-10 scale) and hire graduates" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={recommendBars} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={recommendBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%" barGap={2}>
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 10]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 9, paddingTop: 12 }} />
                    <Bar dataKey="Recommend ALU" fill="#D45F2C" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="Likely to Hire" fill="#F5A76D" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {show("Student Feedback") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Student Feedback
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Student perception and placement outcomes</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 32 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Internship Quality & Relevance" subtitle="Student perception of internship experience" info="Average student ratings for quality, relevance, clarity, support, and usefulness (1-5 scale)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={null} height={240}><ResponsiveContainer width="100%" height={240}>
                  <BarChart data={[]} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 190 }} barCategoryGap="12%">
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="dimension" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={180} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="score" fill="#7FA5D6" radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="score" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#7FA5D6" }} /> Score</span>
                </div>
              </Panel>
              <Panel title="Placement After Internship" subtitle="Job placement outcomes by organization" info="Number of interns who secured positions following internship completion" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={placementAfterBars} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={placementAfterBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%" barGap={2}>
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 9, paddingTop: 12 }} />
                    <Bar dataKey="Placements" fill="#10B981" radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="Placements" position="right" fontSize={9} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                    <Bar dataKey="Placement %" fill="#6EE7B7" radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="Placement %" position="right" fontSize={9} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
              </Panel>
              <Panel title="Learning & Skill Application" subtitle="Student-perceived capability growth" info="Average student rating of ability to apply skills to real-world health challenges (1-5 scale)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={learningBars} height={200}><ResponsiveContainer width="100%" height={200}>
                  <BarChart data={learningBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%">
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="Real-World Application" fill="#1D9E75" radius={[0, 4, 4, 0]}>
                      {learningBars.map((d, i) => <Cell key={d.name} fill={hostColor(i)} />)}
                      <LabelList dataKey="Real-World Application" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#1D9E75" }} /> Real-World Application</span>
                </div>
              </Panel>
              <Panel title="Intern Recommendation" subtitle="Student recommendation likelihood" info="Average student recommendation score (0-10 scale)" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterSectorYear} onFilterChange={setFilterSectorYear}>
                <ChartWithPlaceholder data={internRecBars} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={internRecBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%">
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 10]} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<ChartTip hideLabel />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="Recommendation" fill="#479BD6" radius={[0, 4, 4, 0]}>
                      {internRecBars.map((d, i) => <Cell key={d.name} fill={hostColor(i)} />)}
                      <LabelList dataKey="Recommendation" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Score (0-10)</span>
                </div>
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

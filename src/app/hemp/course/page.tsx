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
import { getGHCohortsFromSupabase } from "@/lib/dashboardDataMapper";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useProgress } from "@/hooks/useProgress";
import { useState, useMemo } from "react";
import {
  BarChart, Bar, Cell, LineChart, Line,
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

function Panel({ id, title, subtitle, info, children, filterOptions, filterValue, onFilterChange }: { id?: string; title: string; subtitle: string; info?: string; children: React.ReactNode; filterOptions?: string[]; filterValue?: string; onFilterChange?: (v: string) => void }) {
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
                {isPeriodOptions(filterOptions) && <PeriodPicker value={String(filterValue)} onChange={v => onFilterChange(v)} accent={BRAND} dark={BRAND_DK} border={LIGHT_BORDER} padding={12} />}{!isPeriodOptions(filterOptions) && filterOptions.map(opt => (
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
      <div data-chart-body onClick={chartClick(title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "12px 18px 18px" }}><ChartSaveButton title={title} />
        {children}
      </div>
    </div>
  );
}

export default function HEMPCourses() {
  useScrollToHash();
  // Page period filter: Cumulative Total, a year, or a half. Drives the stat cards, their targets and the header period.
  const [filterYear, setFilterYear] = useState(ALL_PERIODS);
  const progressRows = useProgress("HEMP", "Courses", undefined, undefined, filterYear);
  const dataSource = useDataSource("HEMP");
  const syncedAt = useSyncedAt("HEMP");
  const categories = ["Enrolment & Outcomes", "Academic Performance", "Outcomes"];
  const [activeCategory, setActiveCategory] = useState(categories[0]);

  const [filtersOpen, setFiltersOpen] = useState(false);

  // Fetch data from Supabase
  const { data: ghCohorts, loading, error } = useDashboardData(() => getGHCohortsFromSupabase(), []);
  const hasData = (ghCohorts?.length ?? 0) > 0;

  const show = (category: string) => activeCategory === category;
  const activeFilterCount = filterYear !== ALL_PERIODS ? 1 : 0;

  const years = FILTER_YEARS;

  const filteredCohorts = useMemo(() => {
    if (!ghCohorts) return [];
    return ghCohorts.filter(c => {
      if (!inPeriod(filterYear, c.cohortYear)) return false;
      return true;
    });
  }, [filterYear, ghCohorts]);

  // A field only adds up when at least one cohort has it; missing fields stay null ("In coming data"), never NaN or 0.
  const sumOf = (list: typeof filteredCohorts, key: "enrolled" | "completed" | "certified" | "female" | "progressedToVenture"): number | null => {
    const vals = list.map(c => c[key]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  };
  const meanOf = (key: "avgScore" | "satisfaction"): number | null => {
    const vals = filteredCohorts.map(c => c[key]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const totalEnrolled = sumOf(filteredCohorts, "enrolled") ?? 0;
  const totalCompleted = sumOf(filteredCohorts, "completed");
  const totalCertified = sumOf(filteredCohorts, "certified");
  // Courses rows in the HEMP sheet (Programme Overview): the female % sits in Cumulative Total and the
  // number of female students in each period column. Used when the cohort table has no female counts.
  const { data: courseData } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Courses${periodQuery(filterYear, "&")}`).then(r => r.json()),
    [filterYear]
  );
  const courseRows: { metric: string; label: string | null; breakdown: string | null; year: number | null; period: string | null; value: number }[] = courseData?.rows ?? [];
  const courseHeadline = (metric: string): number | null => {
    const p = parsePeriod(filterYear);
    const rs = courseRows.filter(r => r.metric === metric && !r.label && !r.breakdown);
    if (p.year === null) return rs.find(r => r.year === null)?.value ?? null;
    const inYear = rs.filter(r => r.year === p.year);
    if (p.half) return inYear.find(r => r.period === p.half)?.value ?? null;
    const full = inYear.find(r => !r.period);
    if (full) return full.value;
    const halves = inYear.filter(r => r.period);
    return halves.length ? halves.reduce((s, r) => s + r.value, 0) : null;
  };
  const cohortFemale = sumOf(filteredCohorts, "female");
  const sheetFemale = courseHeadline("Female Participation");
  const sheetEnrolled = courseHeadline("Total Enrolled");
  const cumulativePeriod = parsePeriod(filterYear).year === null;
  // The sheet's own figure comes first; the cohort table is only used when the sheet has none.
  const sheetPct = cumulativePeriod
    ? sheetFemale
    : sheetFemale !== null && sheetEnrolled ? (sheetFemale / sheetEnrolled) * 100 : null;
  const femalePct = sheetPct !== null ? Math.round(sheetPct)
    : cohortFemale !== null && totalEnrolled ? Math.round((cohortFemale / totalEnrolled) * 100) : null;
  // Head count: the sheet's period column holds it; for Cumulative Total only the % is in the sheet.
  const femaleStudents = !cumulativePeriod && sheetFemale !== null ? sheetFemale : cohortFemale;
  const avgScoreRaw = meanOf("avgScore");
  const avgScore = avgScoreRaw === null ? null : Math.round(avgScoreRaw);
  const avgSatisfactionRaw = meanOf("satisfaction");
  const avgSatisfaction = avgSatisfactionRaw === null ? null : parseFloat(avgSatisfactionRaw.toFixed(1));
  const totalVentureProgression = sumOf(filteredCohorts, "progressedToVenture");

  const [filterOutcomeYear, setFilterOutcomeYear] = useState(ALL_PERIODS);
  const [filterProgrammeYear, setFilterProgrammeYear] = useState(ALL_PERIODS);
  const [filterHealthInterestYear, setFilterHealthInterestYear] = useState(ALL_PERIODS);

  const enrolmentFunnelData = useMemo(() => {
    if (!ghCohorts) return [];
    const outcomeCohorts = ghCohorts.filter(c => {
      if (!inPeriod(filterOutcomeYear, c.cohortYear)) return false;
      return true;
    });
    const totalEnrolled = outcomeCohorts.reduce((s, c) => s + c.enrolled, 0);
    const totalCompleted = outcomeCohorts.reduce((s, c) => s + c.completed, 0);
    const totalCertified = outcomeCohorts.reduce((s, c) => s + c.certified, 0);
    return [
      {
        name: "Enrolled",
        january: null,
        may: null,
        september: null,
      },
      {
        name: "Completed",
        january: null,
        may: null,
        september: null,
      },
      {
        name: "Graduated",
        january: null,
        may: null,
        september: null,
      },
    ];
  }, [filterOutcomeYear, ghCohorts]);

  // Derived from course data
  const msTotalEnrolled = totalEnrolled;
  const msFemaleStudents = femaleStudents;
  const msFemalePct = femalePct;
  const msCompleted = totalCompleted;
  const msCompletionRate = totalCompleted !== null && totalEnrolled > 0 ? Math.round((totalCompleted / totalEnrolled) * 100) : null;
  const msEmployed: number | null = null;
  const msEmploymentRate: number | null = msEmployed !== null && msCompleted ? Math.round((msEmployed / msCompleted) * 100) : null;
  const msVenturesCreated = totalVentureProgression;

  // Inclusion Reach chart: the sheet's "Inclusion Reach" rows (% of course participants per group), for the
  // chart's own period. Stored % are used as they are. A year with only half-year rows stays "In coming data"
  // (percentages are not added or averaged without the counts behind them).
  const inclusionSegments: { metric: string; segment: string; year: number | null; period: string | null; value: number | null }[] =
    (courseData?.segments ?? []).filter((r: any) => r.metric === "Inclusion Reach");
  const inclusionPct = (...segs: string[]): number | null => {
    const p = parsePeriod(filterOutcomeYear);
    const row = inclusionSegments.find(r => segs.includes(String(r.segment).toLowerCase()) && r.value !== null
      && (p.year === null ? r.year === null && !r.period : r.year === p.year && (p.half ? r.period === p.half : !r.period)));
    return row ? Number(row.value) : null;
  };
  const inclusionBars = [
    { name: "Female", value: inclusionPct("female") },
    { name: "PWD", value: inclusionPct("pwd", "disability") },
    { name: "Refugee", value: inclusionPct("refugee_idp", "refugee", "idp") },
  ];
  const inclusionMissing = inclusionBars.filter(b => b.value === null).map(b => b.name);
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
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>Courses</h1>
              <p className="text-[13px] mt-2 font-medium" style={{ color: "rgba(215,225,245,0.8)" }}>
                Foundational course for healthcare professionals · enrolment, completion and career progression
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
          title="Programme Overview"
          nowrap={false}
          cards={[
            {
              label: "Total Enrolled",
              num: totalEnrolled,
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: "In coming data",
              tip: "Total students enrolled toward 2030 target",
            },
            {
              label: "Completion Rate",
              num: totalCompleted !== null && totalEnrolled ? Math.round((totalCompleted / totalEnrolled) * 100) : null,
              icon: Target,
              displayFmt: (n) => n + "%",
              sub: totalCompleted !== null ? `${totalCompleted} completed the course` : "In coming data",
              tip: "Percentage of enrolled students who completed the course",
            },
            {
              label: "Graduation Rate",
              num: totalCertified !== null && totalEnrolled ? Math.round((totalCertified / totalEnrolled) * 100) : null,
              icon: Briefcase,
              displayFmt: (n) => n + "%",
              sub: totalCertified !== null ? `Graduated: ${totalCertified} of ${totalEnrolled} enrolled` : "In coming data",
              tip: "Percentage of enrolled students who completed all graduation requirements (Graduated Enrolment Funnel)",
            },
            {
              label: "Female Participation",
              num: femalePct,
              icon: WomanIcon,
              displayFmt: (n) => n + "%",
              sub: femaleStudents === null ? "" : `${femaleStudents.toLocaleString()} female students`,
              tip: "Percentage of female participants across all students and mission cohort",
            },
            {
              label: "Average Score",
              num: avgScore,
              icon: Briefcase,
              displayFmt: (n) => n + "%",
              sub: `Assessment performance`,
              tip: "Average assessment score across cohorts",
            },
            {
              label: "Inclusion Reach",
              num: null,
              icon: Users,
              displayFmt: (n) => n + "%",
              sub: totalPWD === null ? "In coming data" : `PWD: ${totalPWD} | Refugee: ${totalRefugees}`,
              tip: "Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once.",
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
              onReset={() => { setFilterYear(ALL_PERIODS); }}
            />
          </div>
        </div>

        {show("Enrolment & Outcomes") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Enrolment & Outcomes
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Student participation and completion trends</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
<Panel id="enrolment-funnel" title="Enrolment Funnel" subtitle="Applied to completion journey" info="The progression from enrolment through to certification, with breakdown by cohort month" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={270}><ResponsiveContainer width="100%" height={270}>
                  <BarChart data={enrolmentFunnelData} margin={{ top: 26, right: 12, bottom: 0, left: -12 }} barCategoryGap="40%">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Bar dataKey="january" stackId="cohort" fill="#102C5E" barSize={46} name="January" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="may" stackId="cohort" fill="#479BD6" barSize={46} name="May" />
                    <Bar dataKey="september" stackId="cohort" fill="#D17A86" barSize={46} name="September" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex flex-wrap justify-center gap-4 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#102C5E" }} /> January</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> May</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#D17A86" }} /> September</span>
                </div>
              </Panel>
              <Panel title="Inclusion Reach" subtitle="Students with disabilities, refugee background, and female participation" info="Breakdown of inclusion reach across participant groups" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <ChartWithPlaceholder data={inclusionMissing.length < inclusionBars.length ? inclusionBars : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={inclusionBars} margin={{ top: 18, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip unit="%" />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" name="Share of participants" barSize={46} radius={[4, 4, 0, 0]}>
                      {inclusionBars.map(b => <Cell key={b.name} fill={b.name === "Female" ? "#D17A86" : "#479BD6"} />)}
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} formatter={(v: any) => (v === null || v === undefined ? "" : `${v}%`)} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[10px] text-gray-400 mt-4 pt-3">
                  <span>Share of course participants (%)</span>
                  {inclusionMissing.length > 0 && inclusionMissing.length < inclusionBars.length && <span>{inclusionMissing.join(", ")}: In coming data</span>}
                </div>
              </Panel>
            </div>
          </section>
        )}

        {show("Academic Performance") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Academic Performance
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Assessment scores and module completion rates</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Average Score Trend" subtitle="Assessment performance over time" info="Average assessment score by cohort" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterProgrammeYear} onFilterChange={setFilterProgrammeYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <LineChart data={filteredCohorts.map(c => ({ year: String(c.cohortYear), score: c.avgScore }))} margin={{ top: 6, right: 14, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 100]} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} />
                    <Legend wrapperStyle={{ fontSize: 10 }} iconType="plainline" />
                    <Line type="monotone" dataKey="score" stroke={BRAND} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} name="Score %" />
                  </LineChart>
                </ResponsiveContainer></ChartWithPlaceholder>
              </Panel>
              <Panel title="Module Completion by Cohort" subtitle="Completion rates across course modules" info="Average completion rate across all modules per cohort" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterProgrammeYear} onFilterChange={setFilterProgrammeYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={filteredCohorts.map(c => ({
                    name: String(c.cohortYear),
                    modules: c.moduleCompletion && Object.values(c.moduleCompletion).length ? Math.round(Object.values(c.moduleCompletion).reduce((a, b) => a + b, 0) / Object.values(c.moduleCompletion).length) : 0,
                  }))} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 100]} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="modules" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]} name="Avg Completion %">
                      <LabelList dataKey="modules" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Avg Completion %</span>
                </div>
              </Panel>
            </div>
          </section>
        )}

        {show("Outcomes") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Outcomes
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Programme quality, satisfaction, learning outcomes and career progression</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Learning Outcomes & Relevance" subtitle="Course impact and quality metrics (1-5)" info="Average relevance, quality and satisfaction ratings" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterProgrammeYear} onFilterChange={setFilterProgrammeYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={[]} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Average Score</span>
                </div>
              </Panel>
              <Panel title="Overall Progression" subtitle="Students advancing to next steps" info="Total students progressing to ventures, research, and internships" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterProgrammeYear} onFilterChange={setFilterProgrammeYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={[]} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Count</span>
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

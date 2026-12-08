"use client";
import { chartClick } from "@/lib/download-chart";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { useProgress } from "@/hooks/useProgress";
import { progressInsight } from "@/lib/progressInsight";
import { progressFor } from "@/lib/progressLabels";
import { FILTER_YEARS, PERIOD_SELECT_OPTIONS, inPeriod, periodQuery, periodText } from "@/lib/filter-years";
import { FilterSelect } from "@/components/ui/executive";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import { ChartTip } from "@/components/ui/executive";
import { MetadataHeader } from "@/components/MetadataHeader";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { useState, useMemo, useEffect } from "react";
import { useExecSection, figure, items, segments, trend, tableRows } from "@/lib/exec-rows";
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList,
} from "recharts";
import {
  Users, Info, Briefcase, Cpu, ShieldCheck,
  ArrowUpRight, Clock, SlidersHorizontal, X,
} from "lucide-react";
import { GENDERS, type Gender, type ParticipantType } from "@/types";

type EmploymentType = "Full-time" | "Part-time" | "Seasonal";
type RoleLevel = "Entry" | "Mid" | "Senior" | "Lead/Manager" | "Exec";
type Arrangement = "Remote" | "On-site" | "Hybrid";
type OrgType = "Private company" | "Startup" | "NGO/Nonprofit" | "Government" | "Public sector" | "Multinational";

interface Worker {
  id: number;
  gender: Gender;
  participantType: ParticipantType;
  program: string;
  employmentType: EmploymentType;
  roleLevel: RoleLevel;
  arrangement: Arrangement;
  orgType: OrgType;
  sector: string;
  country: string;
  year: number;
  cohort: number;
  timeToEmployment: number;
  inTech: boolean;
  decentWork: boolean;
  salaryUSD: number;
  pwd: boolean;
  refugee: boolean;
}

// Category labels for the filters and charts (not data).
const EMPLOYMENT_TYPES: EmploymentType[] = ["Full-time", "Part-time", "Seasonal"];
const ROLE_LEVELS: RoleLevel[] = ["Entry", "Mid", "Senior", "Lead/Manager", "Exec"];
const ARRANGEMENTS: Arrangement[] = ["Remote", "On-site", "Hybrid"];
const ORG_TYPES: OrgType[] = ["Private company", "Startup", "NGO/Nonprofit", "Government", "Public sector", "Multinational"];
const SECTORS = [
  "Digital Health", "MedTech", "Mental Health & Wellness", "Public Health & Accessibility",
  "Healthcare Infrastructure & Operations", "Biotech & Pharma", "Maternal Health",
  "Fitness & Preventive Health", "Personalized & Precision Medicine", "Other",
];
const COUNTRIES = ["Rwanda", "Kenya", "Nigeria", "South Africa", "Ghana", "Uganda", "Other Africa", "Diaspora"];
const YEARS = [2025, 2026, 2027, 2028, 2029, 2030];
const COHORTS = [2019, 2020, 2021, 2022, 2023, 2024];

const WORKERS: Worker[] = [];
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DonutRing as Donut } from "@/components/charts/donut-chart";

const NAVY = "var(--brand-secondary)";
const BAND = "var(--brand-secondary)";
const TICK = "#D17A86";
const C_TOTAL = "#102C5E";
const C_FEMALE = "#479BD6";

const GENDER_COLOR: Record<Gender, string> = { Female: "#102C5E", Male: "#479BD6", "Non-binary": "#D45F2C" };
const EMP_COLOR: Record<string, string> = {
  "Full-time": "#102C5E", "Part-time": "#479BD6", "Seasonal": "#E0A458",
};
// Colours for contract types beyond the three named ones (e.g. "Uncategorised").
const EXTRA_COLORS = ["#A6C13C", "#9CA3AF", "#7C3AED", "#0F766E"];
const ARR_COLOR: Record<string, string> = { Remote: "#102C5E", "On-site": "#479BD6", Hybrid: "#D45F2C" };

const share = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);
const fmt = (n: number) => Math.round(n).toLocaleString();
const usd = (n: number) => `$${Math.round(n).toLocaleString()}`;
const median = (arr: number[]) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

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

function Panel({ id, title, subtitle, info, children }: {
  id?: string; title: string; subtitle: string; info?: string; children: React.ReactNode }) {
  const [tip, setTip] = useState(false);
  return (
    <div id={id} style={{ backgroundColor: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.08)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ backgroundColor: BAND, padding: "10px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: TICK, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", lineHeight: 1.2 }}>{title}</p>
              {info && (
                <span style={{ position: "relative", display: "flex", cursor: "pointer" }} onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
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
      </div>
      <div data-chart-body onClick={chartClick(title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "16px 18px 18px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}><ChartSaveButton title={title} />{children}</div>
    </div>
  );
}

function ChartTip2({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ backgroundColor: "#042C53", color: "white", padding: "6px 10px", borderRadius: 6, fontSize: 11, boxShadow: "0 2px 8px rgba(0,0,0,0.25)" }}>
      <p style={{ margin: 0, fontWeight: 600 }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ margin: "2px 0", fontSize: 10, color: p.color || "white" }}>{p.name}: {p.value}</p>
      ))}
    </div>
  );
}

const WE_SECTIONS: { n: number; label: string }[] = [
  { n: 1, label: "Workforce Profile" },
  { n: 2, label: "Employment Trends" },
  { n: 3, label: "Program Outcomes" },
  { n: 4, label: "Quality & Impact" },
];

export default function WageEmploymentPage() {
  // Live progress against target for the stat cards, from v_progress (Executive rows).
  const [year, setYear] = useState<string>("all");
  const progressRows = useProgress("EXEC", undefined, "Wage Employment", undefined, year);
  const dataSource = useDataSource("EXEC");
  const syncedAt = useSyncedAt("EXEC");
  // The header and footer show the chosen year, or the full period when all years are selected
  const periodLabel = periodText(year);
  const [activeSection, setActiveSection] = useState<number>(1);

  // A link from another page can name a chart (e.g. #graduation-status): open its section and scroll to it.
  useEffect(() => {
    const CHART_SECTION: Record<string, number> = { "employment-rate-by-program": 3, "yearly-wage-jobs-trend": 2 };
    const id = window.location.hash.slice(1);
    if (!CHART_SECTION[id]) return;
    setActiveSection(CHART_SECTION[id]);
    const t = setTimeout(() => {
      // Stop short of the sticky navigation bar so the chart header stays visible
      const el = document.getElementById(id);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" });
    }, 300);
    return () => clearTimeout(t);
  }, []);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const show = (n: number) => activeSection === n;

  useEffect(() => {
    setLastUpdated("Data available");
  }, []);

  // Every figure below comes from the Wage Employment rows in Supabase; a table with no rows
  // stays null and its chart shows "In coming data".
  const { rows, yearRows, loaded } = useExecSection("Wage Employment", year);
  const pctOf = (v: number | null) => (v === null ? null : v <= 1 ? v * 100 : v); // workbook rates come as 0–1 or 0–100

  const kpis = useMemo(() => {
    const employed = figure(rows, "Wage Employment Metrics", "Waged Employed");
    const female = figure(rows, "Wage Employment Metrics", "Female Waged Employed");
    return {
      employed,
      female,
      femalePct: female !== null && employed ? Math.round((female / employed) * 100) : null,
      decentPct: null as number | null,
      techPct: null as number | null,
      medMonths: null as number | null,
      medSalary: figure(rows, "Wage Employment Metrics", "Average salary"),
    };
  }, [rows]);

  const DONUT_GROUP: Record<string, string> = { female: "Female", refugee_idp: "Refugee", pwd: "PWD" };
  const inclusionReachData = useMemo(() => {
    const out = segments(rows, "Inclusion Reach").filter(r => DONUT_GROUP[r.segment])
      .map(r => ({ name: DONUT_GROUP[r.segment], value: r.value }));
    // The ring is out of everyone wage-employed: the rest of them form one more slice, so a single
    // group (e.g. Female 19 of 47) shows its true share instead of a full ring.
    const female = out.find(d => d.name === "Female")?.value ?? null;
    if (female !== null && kpis.employed !== null && kpis.employed > female) out.push({ name: "Male / other", value: kpis.employed - female });
    return out.length ? out : null;
  }, [rows, kpis.employed]);
  const empTypeData = useMemo(() => items(rows, "Wage Employment By Contract Type"), [rows]);
  const placementData = useMemo(() => {
    const out = items(rows, "Employment Placement Rate");
    return out ? out.map(r => ({ name: r.name, value: Math.round(pctOf(r.value)!) })) : null;
  }, [rows]);
  const orgByArr = null;
  const TREND_KEY: Record<string, string> = { all: "Total", female: "Female", pwd: "PWD", refugee_idp: "Refugee/IDP" };
  const trends = useMemo(() => trend(yearRows, "Yearly Wage Job Trend", r => TREND_KEY[r.segment] ?? null), [yearRows]);
  // Employment placement rate by year: one line per window (6 / 12 / 24 months), as % of graduates.
  const placementTrend = useMemo(() => {
    const t = trend(yearRows, "Employment Placement Rate", r => r.item);
    return t ? t.map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "number" ? Math.round(pctOf(v)!) : v]))) : null;
  }, [yearRows]);
  const placementWindows = useMemo(() => Array.from(new Set(tableRows(yearRows, "Employment Placement Rate").map(r => r.item).filter(Boolean))) as string[], [yearRows]);
  const programOutcomes = useMemo(() => ({ rateData: null, typeData: null, count: null as number | null }), []);

  // Quality indicators: not in the workbook yet.
  const quality = useMemo(() => ({
    indicators: null,
    accessing: null as number | null,
    household: null,
    contribution: null,
  }), []);

  const activeCount = year !== "all" ? 1 : 0;
  const reset = () => setYear("all");

  return (
    <div style={{ backgroundColor: "var(--bg-page)", minHeight: "100vh" }}>
      <MetadataHeader
        title="Wage Employment"
        subtitle="CHII Employment Outcomes, Trends, Performance, and Work Quality"
        dataSource={dataSource}
        lastUpdated={syncedAt}
        period={periodLabel}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7 space-y-10">
        <section className="space-y-4">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12 }}>
            <StatsKpiCard label="Wage Employed" progress={progressInsight(progressFor(progressRows, "Wage Employed"))} num={kpis.employed} missingText={loaded ? "In coming data" : ""} sub="participants in work" Icon={Briefcase}
              tooltip="Total CHII participants currently in wage employment within the active filters." />
            <StatsKpiCard label="Female Wage Employed" progress={progressInsight(progressFor(progressRows, "Female Wage Employed"))} num={kpis.female} missingText={loaded ? "In coming data" : ""} sub={kpis.femalePct === null ? "of employed" : `${kpis.femalePct}% of employed`} Icon={WomanIcon}
              tooltip="Number and share of female participants in wage employment." />
            <StatsKpiCard label="Average Salary" progress={progressInsight(progressFor(progressRows, "Average salary"))} num={kpis.medSalary} displayFmt={(n) => Math.round(n).toLocaleString()} missingText={loaded ? "In coming data" : ""} sub="average salary (USD)" Icon={ArrowUpRight}
              tooltip="Average monthly salary of wage-employed participants." />
            <StatsKpiCard label="Decent Work Rate" progress={progressInsight(progressFor(progressRows, "Decent Work Rate"))} num={kpis.decentPct} displayFmt={(n) => `${Math.round(n)}%`} sub="of employed" Icon={ShieldCheck}
              tooltip="Share of employed participants in roles meeting decent-work criteria." />
            <StatsKpiCard label="Non-clinical Roles" progress={progressInsight(progressFor(progressRows, "Non-clinical Roles"))} num={kpis.techPct} displayFmt={(n) => `${Math.round(n)}%`} sub="of employed" Icon={Cpu}
              tooltip="Share of employed participants working in non-clinical roles." />
            <StatsKpiCard label="Median Time to Job" progress={progressInsight(progressFor(progressRows, "Median Time to Job"))} num={kpis.medMonths} displayFmt={(n) => `${Math.round(n)} mo`} sub="to first job" Icon={Clock}
              tooltip="Median number of months from completing a program to first wage employment." />
          </div>

          <div className="chii-section-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div className="chii-section-pills" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {WE_SECTIONS.map(({ n, label }) => (
                <button key={n} onClick={() => setActiveSection(n)}
                  style={{ fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                    border: `1px solid ${activeSection === n ? NAVY : "rgba(0,33,71,0.15)"}`,
                    backgroundColor: activeSection === n ? NAVY : "white", color: activeSection === n ? "white" : "#6B7280" }}>
                  {label}
                </button>
              ))}
            </div>

            <div style={{ position: "relative", flexShrink: 0 }}>
              <button onClick={() => setFiltersOpen((o) => !o)}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                  border: `1px solid ${activeCount || filtersOpen ? NAVY : "rgba(0,33,71,0.15)"}`,
                  backgroundColor: filtersOpen ? NAVY : "white", color: filtersOpen ? "white" : "#374151" }}>
                <SlidersHorizontal size={13} />
                Filters
                {activeCount > 0 && (
                  <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: filtersOpen ? "rgba(255,255,255,0.25)" : C_TOTAL, borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{activeCount}</span>
                )}
              </button>
              {filtersOpen && (
                <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 50, width: 320, backgroundColor: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.12)", boxShadow: "0 10px 30px rgba(0,0,0,0.14)", overflow: "hidden" }}>
                  <div style={{ backgroundColor: BAND, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: "white", textTransform: "uppercase", letterSpacing: "0.04em" }}>Filters</p>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {activeCount > 0 && (
                        <button onClick={reset} style={{ fontSize: 10, fontWeight: 600, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "3px 8px", backgroundColor: "rgba(255,255,255,0.08)", cursor: "pointer" }}>Reset</button>
                      )}
                      <button onClick={() => setFiltersOpen(false)} title="Close" style={{ color: "white", display: "flex", cursor: "pointer", background: "none", border: "none", padding: 0 }}><X size={13} /></button>
                    </div>
                  </div>
                  <div style={{ padding: "12px 14px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
                    <FilterSelect label="Year" value={year} onChange={setYear}
                      options={PERIOD_SELECT_OPTIONS} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {show(1) && (
          <section className="space-y-4">
            <SectionHeader title="Workforce Profile" blurb="Who is employed?" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }} className="we-two">
              <style>{`@media (max-width: 720px){ .we-two{ grid-template-columns: 1fr !important; } }`}</style>
              <Panel title="Inclusion Reach" subtitle="Female · Refugee · PWD"
                info="Distribution of wage-employed participants from inclusion-focused priority groups.">
                <Donut data={inclusionReachData || []} colors={{ Female: "#102C5E", Refugee: "#E0A458", PWD: "#479BD6", "Male / other": "#C5D2E0" }} total={kpis.employed ?? 0} totalLabel="Employed" height={340} legendPercent />
              </Panel>
              <Panel title="Contract Type" subtitle="Full-time · Part-time · Seasonal"
                info="Contract-type split across the employed population.">
                <Donut data={empTypeData || []} colors={(empTypeData ?? []).map((d, i) => EMP_COLOR[d.name] ?? EXTRA_COLORS[i % EXTRA_COLORS.length])} total={(empTypeData ?? []).reduce((a, d) => a + d.value, 0)} totalLabel="Employed" height={340} legendPercent />
              </Panel>
              <Panel title="Employer Type & Working Arrangement" subtitle="Employer type, broken down by on-site · hybrid · remote"
                info="Each employer type split by working arrangement.">
                <ChartWithPlaceholder data={orgByArr || []} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart layout="vertical" data={orgByArr || []} margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
                      <CartesianGrid horizontal={false} stroke="rgba(0,33,71,0.06)" />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "#374151" }} width={110} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {(ARRANGEMENTS).map((a, i) => (
                        <Bar key={a} dataKey={a} stackId="ar" fill={ARR_COLOR[a]} barSize={18}
                          radius={i === ARRANGEMENTS.length - 1 ? [0, 4, 4, 0] : undefined} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Time to Employment after Graduation" subtitle="% of graduates employed within 6, 12 and 24 months"
                info="Share of graduates in employment by each point after graduation (Employment Placement Rate).">
                <ChartWithPlaceholder data={placementData} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={placementData || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }} barCategoryGap="26%">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Employed (%)" fill={C_TOTAL} radius={[4, 4, 0, 0]} barSize={48}>
                        <LabelList dataKey="value" position="top" fontSize={10.5} fill={NAVY} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {show(2) && (
          <section className="space-y-4">
            <SectionHeader title="Employment Trends" blurb="How is employment evolving over time?" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }} className="we-two">
              <Panel id="yearly-wage-jobs-trend" title="Yearly Wage Jobs Trend" subtitle="Total · Female · PWD · Refugee/IDP"
                info="Employment numbers across demographic groups over time.">
                <ChartWithPlaceholder data={trends || []} height={280}>
                  <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={trends || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: "#374151" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 10 }} />
                    <Line type="monotone" dataKey="Total" stroke={C_TOTAL} strokeWidth={2} dot />
                    <Line type="monotone" dataKey="Female" stroke="#479BD6" strokeWidth={2} dot />
                    <Line type="monotone" dataKey="PWD" stroke="#102C5E" strokeWidth={2} dot />
                    <Line type="monotone" dataKey="Refugee/IDP" stroke="#E0A458" strokeWidth={2} dot />
                  </LineChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Employment Placement Rate" subtitle="% of graduates employed within 6, 12 and 24 months, by year"
                info="Share of graduates in employment by each point after graduation, per year.">
                <ChartWithPlaceholder data={placementTrend || []} height={280}>
                  <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={placementTrend || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: "#374151" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 10 }} />
                    {placementWindows.map((w, i) => (
                      <Line key={w} type="monotone" dataKey={w} name={`Within ${w.toLowerCase()} (%)`} stroke={["#479BD6", C_TOTAL, "#E0A458", "#A6C13C"][i % 4]} strokeWidth={2} dot />
                    ))}
                  </LineChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {show(3) && (
          <section className="space-y-4">
            <SectionHeader title="Program Outcomes" blurb="Which programs drive employment?" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }} className="we-two">
              <Panel id="employment-rate-by-program" title="Employment Rate by Program" subtitle="Program employment rates"
                info="Employment rate for each program.">
                <ChartWithPlaceholder data={programOutcomes.rateData || []} height={260}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={programOutcomes.rateData || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="value" name="Employment Rate %" fill={C_TOTAL} radius={[4, 4, 0, 0]} barSize={40}>
                      <LabelList dataKey="value" position="top" fontSize={10} fill="var(--chart-label)" fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Employment Type by Program" subtitle="Contract type distribution per program"
                info="How employment types vary across programs.">
                <ChartWithPlaceholder data={programOutcomes.typeData || []} height={260}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={programOutcomes.typeData || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {EMPLOYMENT_TYPES.map((t) => (
                      <Bar key={t} dataKey={t} stackId="type" fill={EMP_COLOR[t]} barSize={40} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {show(4) && (
          <section className="space-y-4">
            <SectionHeader title="Quality & Impact" blurb="Is the work dignified, and is it improving lives?" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }} className="we-two">
              <Panel title="Household Impact" subtitle="Reported impact areas, ranked"
                info="How wage employment improved participants' households, sorted from most to least reported.">
                <ChartWithPlaceholder data={quality.household} height={220}>
                <ResponsiveContainer width="100%" height={Math.max(220, ((quality.household || []).length) * 40)}>
                  <BarChart layout="vertical" data={quality.household || []} margin={{ top: 4, right: 40, bottom: 0, left: 8 }}>
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10.5, fill: "#374151" }} width={200} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="value" name="Respondents" fill={BAND} radius={[0, 4, 4, 0]} barSize={20}>
                      <LabelList dataKey="value" position="right" fontSize={10} fill="var(--chart-label)" fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="CHII Support Assessment" subtitle="Agreement with: CHII's support contributed to my employment"
                info="How participants rate CHII's contribution to their employment outcomes.">
                <ChartWithPlaceholder data={quality.contribution} height={240}>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={quality.contribution || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="value" name="Respondents" fill={C_FEMALE} radius={[4, 4, 0, 0]} barSize={40}>
                      <LabelList dataKey="value" position="top" fontSize={10} fill="var(--chart-label)" fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        <FeaturedImpactStory footer dataSynced={syncedAt} dataSource={dataSource} period={periodLabel} />
      </div>
    </div>
  );
}

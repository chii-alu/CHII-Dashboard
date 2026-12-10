"use client";
import { chartClick } from "@/lib/download-chart";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { useProgress } from "@/hooks/useProgress";
import { progressInsight } from "@/lib/progressInsight";
import { progressFor } from "@/lib/progressLabels";
import { FILTER_YEARS, PERIOD_SELECT_OPTIONS, inPeriod, periodQuery, periodText } from "@/lib/filter-years";
import { FilterSelect } from "@/components/ui/executive";
import { useRefreshTick } from "@/hooks/useRefreshTick";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import { MetadataHeader } from "@/components/MetadataHeader";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";

import TableFigures from "@/components/charts/table-figures";
import { useExecSection, tableRows, items, trend } from "@/lib/exec-rows";
import { useState, useMemo, useEffect } from "react";
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList,
} from "recharts";
import {
  Users, Briefcase, Accessibility, Shield, ShieldCheck, Layers,
  Info, Hammer, GraduationCap, Rocket, Globe, SlidersHorizontal, X,
} from "lucide-react";
import { GENDERS, type Gender, type ParticipantType } from "@/types";

type Program = "HEMP" | "HENT" | "HECO";
type Pathway = "Wage Employment" | "Internship" | "Enterprise" | "Wage & Venture" | "Further Education" | "Seeking Employment" | "Other";
type EmploymentType = "Full-time" | "Part-time" | "Contract" | "None";
type EmployerType = "Startup" | "Corporate" | "Public Sector" | "NGO" | "Self-employed";

interface Youth {
  id: number;
  participantType: ParticipantType;
  program: Program;
  gender: Gender;
  country: string;
  basedInAfrica: boolean;
  refugee: boolean;
  pwd: boolean;
  scholar: boolean;
  pathway: Pathway;
  year: number;
  cohort: number;
  employmentType: EmploymentType;
  employerType: EmployerType;
  decentWork: boolean;
  permanent: boolean;
  leadership: boolean;
  sector: string;
  primaryJob: boolean;
  secondaryJob: boolean;
  jobsCreated: number;
}

interface Venture {
  name: string;
  program: Program;
  employees: number;
  studentEmployees: number;
  alumniEmployees: number;
}

// Category labels for the filters and charts (not data).
const PROGRAMS: Program[] = ["HEMP", "HENT", "HECO"];
const PARTICIPANT_TYPES: ParticipantType[] = ["Student", "Alumni", "Venture Employee"];
const PATHWAYS: Pathway[] = ["Wage Employment", "Internship", "Enterprise", "Wage & Venture", "Further Education", "Seeking Employment", "Other"];
const EMPLOYMENT_TYPES: EmploymentType[] = ["Full-time", "Part-time", "Contract"];
const EMPLOYER_TYPES: EmployerType[] = ["Startup", "Corporate", "Public Sector", "NGO", "Self-employed"];
const WORK_CATEGORIES = ["Full-time", "Part-time", "Contract", "Internship", "Self-employed", "Enterprise"];
const COHORTS = [2019, 2020, 2021, 2022, 2023, 2024];
const COUNTRIES = ["Rwanda", "Kenya", "Nigeria", "Ghana", "Uganda", "South Africa", "Ethiopia", "Other Africa", "Diaspora"];
const SECTORS = [
  "Digital Health", "MedTech", "Biotech & Pharma", "Mental Health & Wellness",
  "Fitness & Preventive Health", "Healthcare Infrastructure & Operations",
  "Personalized & Precision Medicine", "Public Health & Accessibility",
  "Maternal Health", "Other",
];
const YEARS = [2025, 2026, 2027, 2028, 2029, 2030];
const EMPLOYED_PATHWAYS: Pathway[] = ["Wage Employment", "Wage & Venture"];
const VENTURE_PATHWAYS: Pathway[] = ["Enterprise", "Wage & Venture"];

// Youth and venture rows come from Supabase; until they load these lists are empty and the sections show "In coming data".
const VENTURES: Venture[] = [];
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DonutRing as Donut } from "@/components/charts/donut-chart";
import { ChartPeriodProvider, useChartScope, ChartCopy, useLinkedState } from "@/components/filters/chart-period";

/* ── palette ──────────────────────────────────────────── */
const NAVY = "var(--brand-secondary)";
const BAND = "var(--brand-secondary)";
const TICK = "#D17A86";
const C_BLUE = "#102C5E";
const C_GREEN = "#479BD6";
const C_VIOLET = "#D45F2C";
const C_AMBER = "#A81B2D";

const PROGRAM_COLOR: Record<Program, string> = { HEMP: "#102C5E", HENT: "#A81B2D", HECO: "#D45F2C" };
const GENDER_COLOR: Record<Gender, string> = { Female: "#102C5E", Male: "#479BD6", "Non-binary": "#D45F2C" };
/* gender splits report Female / Male only */
const GENDER_2: Gender[] = ["Female", "Male"];
const PATHWAY_COLOR: Record<string, string> = {
  "Wage Employment": "#102C5E", "Enterprise": "#479BD6", "Freelance": "#D17A86",
};
const OUTCOME_COLOR: Record<string, string> = { Employment: "#102C5E", Internships: "#479BD6", Ventures: "#D17A86" };
const WORKCAT_COLOR: Record<string, string> = {
  "Full-time": "#102C5E", "Part-time": "#479BD6", "Contract": "#D45F2C",
  "Internship": "#E0A458", "Self-employed": "#D17A86", "Enterprise": "#A81B2D",
  "Permanent": "#102C5E", "Freelance": "#479BD6", "Seasonal": "#E0A458",
  "Temporary": "#D45F2C", "Stability not known": "#9CA3AF",
};
const JOB_CATEGORY_NAMES = ["Full-time", "Part-time", "Seasonal"];
const JOBCAT_COLOR: Record<string, string> = { New: "#102C5E", Additional: "#479BD6", Improved: "#A81B2D", "Job category not known": "#9CA3AF" };
/* trend reporting window: 2022 → 2026 */
const TREND_YEARS = FILTER_YEARS;
const EMPLOYER_PALETTE = ["#102C5E", "#479BD6", "#D17A86", "#E0A458", "#A81B2D"];

/* ── helpers ─────────────────────────────────────────── */
const share = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);
const fmt = (n: number) => Math.round(n).toLocaleString();

const isEmployed = (y: Youth) => EMPLOYED_PATHWAYS.includes(y.pathway) || y.participantType === "Venture Employee";
const isInternship = (y: Youth) => y.pathway === "Internship";
const isVenture = (y: Youth) => VENTURE_PATHWAYS.includes(y.pathway);

/* derived work category (jobs-by-category view) */
function workCategory(y: Youth): string | null {
  if (isVenture(y)) return "Enterprise";
  if (isInternship(y)) return "Internship";
  if (y.participantType === "Venture Employee" || isEmployed(y)) {
    if (y.employmentType === "Part-time") return "Part-time";
    if (y.employmentType === "Contract") return "Contract";
    return "Full-time";
  }
  return null;
}
/* derived employment type (quality view) */
function qualityType(y: Youth): string | null {
  if (isVenture(y)) return "Enterprise";
  if (isInternship(y)) return "Internship";
  if (y.participantType === "Venture Employee" || isEmployed(y)) {
    if (y.employmentType === "Part-time") return "Freelance";
    if (y.employmentType === "Contract") return "Contract";
    return y.permanent ? "Permanent" : "Contract";
  }
  return null;
}
const QUALITY_TYPES = ["Permanent", "Contract", "Internship", "Freelance", "Enterprise"];

/* ════════════════════════════════════════════════════════
   Shared UI
═══════════════════════════════════════════════════════ */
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
  id?: string;
  title: string; subtitle: string; info?: string; children: React.ReactNode;
}) {
  const [tip, setTip] = useState(false);
  const scope = useChartScope(title);
  return (
    // No overflow clipping: the period dropdown must be able to open past a short panel's bottom edge.
    <div id={id} style={{ backgroundColor: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.08)", display: "flex", flexDirection: "column" }}>
      <div style={{ backgroundColor: BAND, borderRadius: "9px 9px 0 0", padding: "10px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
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
      </div>
      {scope.row()}
      <div data-chart-body onClick={chartClick(title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "16px 18px 18px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}><ChartSaveButton title={title} />{scope.body(children)}</div>
    </div>
  );
}

/* ♀ woman / female symbol icon (lucide has no female glyph in this version) */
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

/* white KPI card: blue border, consistent icon, info tooltip */
function WhiteKpi({ Icon, label, value, tooltip }: {
  Icon: React.ComponentType<any>; label: string; value: string; tooltip: string;
}) {
  const [tip, setTip] = useState(false);
  const ACCENT = "#102C5E";
  return (
    <div style={{ backgroundColor: "white", borderRadius: 10, border: `1px solid ${ACCENT}`, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
      <span style={{ width: 38, height: 38, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={21} color={ACCENT} />
      </span>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: 22, fontWeight: 800, color: NAVY, lineHeight: 1.05 }}>{value}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
          <p style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</p>
          <span style={{ position: "relative", cursor: "pointer", display: "flex", flexShrink: 0 }}
            onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
            <Info size={10} color="var(--text-muted)" />
            {tip && (
              <span style={{ position: "absolute", top: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "white", color: "var(--brand-secondary)", fontSize: 10, fontWeight: 400, textTransform: "none", letterSpacing: 0, lineHeight: 1.5, padding: "7px 10px", borderRadius: 6, width: 180, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: "1px solid #E0ECFF", zIndex: 100, textAlign: "left", pointerEvents: "none" }}>
                {tooltip}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

/* light section KPI strip card */
function MiniKpi({ Icon, label, value, center }: { Icon: React.ComponentType<any>; label: string; value: string; center?: boolean }) {
  return (
    <div style={{ backgroundColor: "white", borderRadius: 10, border: `1px solid ${C_BLUE}`, padding: "13px 15px", display: "flex",
      flexDirection: center ? "column" : "row", alignItems: "center", justifyContent: "center", gap: center ? 6 : 11, textAlign: center ? "center" : "left" }}>
      <span style={{ width: 36, height: 36, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={20} color={C_BLUE} />
      </span>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: 21, fontWeight: 800, color: NAVY, lineHeight: 1.05 }}>{value}</p>
        <p style={{ fontSize: 10, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: 2 }}>{label}</p>
      </div>
    </div>
  );
}

function ChartTip({ active, payload, label, pct }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ backgroundColor: "white", border: "1px solid rgba(0,33,71,0.1)", borderRadius: 6, padding: "8px 11px", fontSize: 11, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      {label != null && <p style={{ fontWeight: 700, color: NAVY, marginBottom: 4 }}>{label}</p>}
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: "#6B7280", display: "flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: p.color || p.fill, display: "inline-block" }} />
          {p.name}: <b style={{ color: NAVY }}>{fmt(p.value)}{pct ? "%" : ""}</b>
        </p>
      ))}
    </div>
  );
}
const PctTip = (props: any) => <ChartTip {...props} pct />;

/* tooltip for single-series coloured bars: header + coloured swatch + bar name */
function NamedBarTip({ active, payload, header, colorMap }: any) {
  if (!active || !payload?.length) return null;
  const name = payload[0]?.payload?.name;
  const value = payload[0]?.value;
  const color = (colorMap && colorMap[name]) || payload[0]?.color || payload[0]?.fill || "var(--chart-axis)";
  return (
    <div style={{ backgroundColor: "white", border: "1px solid rgba(0,33,71,0.1)", borderRadius: 6, padding: "8px 11px", fontSize: 11, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      <p style={{ fontWeight: 700, color: NAVY, marginBottom: 4 }}>{header}</p>
      <p style={{ color: "#6B7280", display: "flex", alignItems: "center", gap: 5 }}>
        <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: color, display: "inline-block" }} />
        {name}: <b style={{ color: NAVY }}>{fmt(value)}</b>
      </p>
    </div>
  );
}

const YIW_SECTIONS: { n: number; label: string }[] = [
  { n: 1, label: "Work Pathways" },
  { n: 2, label: "Jobs Created" },
  { n: 3, label: "Inclusion" },
  { n: 4, label: "Quality of Work" },
];

/* ════════════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════════ */
export default function YouthInWorkPage() {
  // Live progress against target for the stat cards, from v_progress (Executive rows).
  const [year, setYear] = useLinkedState<string>("period", "all");
  const progressRows = useProgress("EXEC", undefined, "Youth in Work", "Youth In Work Metrics", year);
  // Pathway targets (e.g. Internships) sit in the Employment Pathway Trend table, keyed by pathway.
  const pathwayProgress = useProgress("EXEC", undefined, "Youth in Work", "Employment Pathway Trend", year);
  const refreshTick = useRefreshTick();
  const dataSource = useDataSource("EXEC");
  const syncedAt = useSyncedAt("EXEC");
  // The header and footer show the chosen year, or the full period when all years are selected
  const periodLabel = periodText(year);
  const [program, setProgram] = useLinkedState<"all" | Program>("program", "all");
  const [ptype, setPtype] = useLinkedState<"all" | ParticipantType>("ptype", "all");
  const [gender, setGender] = useLinkedState<"all" | Gender>("gender", "all");
  const [country, setCountry] = useLinkedState<string>("country", "all");
  const [cohort, setCohort] = useLinkedState<"all" | number>("cohort", "all");
  const [pathway, setPathway] = useLinkedState<"all" | Pathway>("pathway", "all");
  const [activeSection, setActiveSection] = useLinkedState<number>("activeSection", 1);

  // A link from another page can name a chart (e.g. #graduation-status): open its section and scroll to it.
  useEffect(() => {
    const CHART_SECTION: Record<string, number> = { "work-pathway-distribution": 1, "employment-outcomes": 1, "primary-secondary-jobs": 2, "job-categories": 2 };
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
  const [youthData, setYouthData] = useState<any[]>([]);
  const [apiMetrics, setApiMetrics] = useState<any>({});
  const [metricsLoaded, setMetricsLoaded] = useState(false);
  const show = (n: number) => activeSection === n;

  // Fetch Youth in Work data from Supabase
  useEffect(() => {
    fetch(`/api/youth-in-work-participants${periodQuery(year)}`)
      .then(r => r.json())
      .then(result => {
        // A year with no figures leaves the values empty, so they show "In coming data".
        setApiMetrics(result.metrics ?? {});
        setMetricsLoaded(true);
        if (result.participants && result.participants.length > 0) {
          setYouthData(result.participants);
          if (result.rawData && result.rawData.length > 0) {
            const latestRecord = result.rawData[0];
            if (latestRecord.updated_at) {
              const date = new Date(latestRecord.updated_at);
              const dateOptions: Intl.DateTimeFormatOptions = {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                timeZone: 'Africa/Cairo'
              };
              const timeOptions: Intl.DateTimeFormatOptions = {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
                timeZone: 'Africa/Cairo'
              };
              const dateStr = new Intl.DateTimeFormat('en-US', dateOptions).format(date);
              const timeStr = new Intl.DateTimeFormat('en-US', timeOptions).format(date);
              setLastUpdated(`${dateStr}, ${timeStr} CAT`);
            }
            if (latestRecord.source) {
            }
          }
        }
      })
      .catch(err => console.error('Error fetching Youth in Work data:', err));
  }, [refreshTick, year]);

  const scope = useMemo(() =>
    youthData.filter(y => {
      if (!inPeriod(year, y.year)) return false;
      if (program !== "all" && y.program !== program) return false;
      if (ptype !== "all" && (y.participantType !== ptype && y.program !== ptype)) return false;
      if (gender !== "all" && y.gender !== gender) return false;
      if (country !== "all" && y.country !== country) return false;
      if (cohort !== "all" && y.cohort !== cohort) return false;
      if (pathway !== "all" && y.pathway !== pathway) return false;
      return true;
    }),
  [youthData, year, program, ptype, gender, country, cohort, pathway]);

  /* ── Executive snapshot KPIs ───────────────────────── */
  const totals = apiMetrics;

  const kpis = useMemo(() => ({
    total: totals.totalParticipants ?? null,
    employed: totals.employed ?? null,
    interns: totals.inInternships ?? null,
    totalInternships: totals.totalInternships ?? null,
    founders: totals.founders ?? null,
    jobsCreated: totals.jobsCreated ?? null,
    femalePct: totals.femalePct ?? null,
    africaPct: totals.africaPct ?? null,
  }), [totals]);


  /* Every chart below reads its own workbook table from Supabase (lib/exec-rows); a table with
     no rows stays null and the chart shows "In coming data". */
  const { rows, yearRows } = useExecSection("Youth in Work", year);
  const OUTCOME_KEY = (b: string | null) => (b === "Enterprise" ? "Ventures" : b);
  const GROUP_NAME: Record<string, string> = { female: "Women", refugee_idp: "Refugees / displaced", pwd: "Persons w/ disability" };
  const asPct = (list: { name: string; value: number }[] | null) =>
    list && list.every(d => d.value <= 1) ? list.map(d => ({ ...d, value: Math.round(d.value * 100) })) : list;

  /* ── Section 1: work pathways ──────────────────────── */
  const pathwayDist = useMemo(() => items(rows, "Pathway Distribution"), [rows]);

  const byProgram = useMemo(() => {
    const t = tableRows(rows, "Employment Outcomes By Programme").filter(r => r.segment === "all" && r.pillar);
    if (!t.length) return null;
    const by = new Map<string, Record<string, number | string>>();
    t.forEach(r => {
      const rec = by.get(r.pillar!) ?? { program: r.pillar!, Total: 0 };
      const k = OUTCOME_KEY(r.breakdown ?? r.item);
      if (k) { rec[k] = Number(r.value); rec.Total = Number(rec.Total) + Number(r.value); }
      by.set(r.pillar!, rec);
    });
    return Array.from(by.values());
  }, [rows]);

  const pathwayTrend = useMemo(() => trend(yearRows, "Employment Pathway Trend",
    r => (r.item === "Enterprise" ? "Ventures" : r.item === "Further Education" ? "Further Ed." : r.item)), [yearRows]);

  /* ── Section 2: jobs created ───────────────────────── */
  const jobs = useMemo(() => {
    const psItems = items(rows, "Primary & Secondary Jobs");
    const pick = (re: RegExp) => psItems?.find(d => re.test(d.name))?.value ?? null;
    const primaryJobs = pick(/^primary/i) ?? totals.primaryJobs ?? null;
    const secondaryJobs = pick(/^secondary/i) ?? totals.secondaryJobs ?? null;
    return {
      primary: primaryJobs,
      secondary: secondaryJobs,
      jobsCreated: totals.jobsCreated ?? null,
      youthEmployed: null,
      primaryFemale: null,
      secondaryFemale: null,
      primarySecondary: primaryJobs !== null && secondaryJobs !== null
        ? [{ name: "Primary Jobs", Total: primaryJobs }, { name: "Secondary Jobs", Total: secondaryJobs }]
        : null,
      // Full-time / Part-time / Seasonal, plus "Stability not known" (stored only under Work Stability).
      byCategory: (() => {
        const cats = (items(rows, "Job Categories - Full-Time, Part-Time, Seasonal") ?? []).filter(d => JOB_CATEGORY_NAMES.includes(d.name));
        const unknown = (items(rows, "Work Stability (Primary + Secondary)") ?? []).filter(d => d.name === "Stability not known");
        const all = [...cats, ...unknown];
        return all.length ? all : null;
      })(),
      createdByProgram: items(rows, "Jobs Created By Pillar", { nameOf: r => r.pillar ?? r.item })?.map(d => ({ program: d.name, jobs: d.value })) ?? null,
      // Totals only: the gender rows ("New - Female") are a split of these.
      // Plus "Job category not known", which the workbook keeps in the AHC Outcomes Survey table.
      jobCategories: (() => {
        const cats = (items(rows, "Job Categories - New, Additional, Improved") ?? []).filter(d => !d.name.includes(" - "));
        const unknown = (items(rows, "AHC Outcomes Survey - Work Status") ?? []).filter(d => d.name.toLowerCase() === "job category not known")
          .map(d => ({ ...d, name: "Job category not known" }));
        const all = [...cats, ...unknown];
        return all.length ? all : null;
      })(),
      youthTrend: totals.femaleYouthInWork != null || totals.refugeeYouthInWork != null || totals.pwdYouthInWork != null
        ? [
            { name: "Female", Total: totals.femaleYouthInWork ?? null },
            { name: "PWD", Total: totals.pwdYouthInWork ?? null },
            { name: "Refugee", Total: totals.refugeeYouthInWork ?? null },
          ]
        : null,
      psTrend: trend(yearRows, "Primary & Secondary Jobs", r => (/^primary/i.test(r.item ?? "") ? "Primary" : /^secondary/i.test(r.item ?? "") ? "Secondary" : null)),
    };
  }, [totals, rows, yearRows]);

  /* ── Section 3: inclusion ──────────────────────────── */
  const inclusion = useMemo(() => {
    const groupRows = (group: string, keyOf: (r: { item: string | null; breakdown?: string | null }) => string | null) => {
      const by = new Map<string, Record<string, number | string>>();
      tableRows(rows, group).filter(r => r.segment !== "all").forEach(r => {
        const k = keyOf(r);
        if (!k) return;
        const rec = by.get(r.segment) ?? { name: GROUP_NAME[r.segment] ?? r.segment };
        rec[k] = Number(r.value);
        by.set(r.segment, rec);
      });
      const out = Array.from(by.values());
      return out.length ? out : null;
    };
    return {
      cards: {
        female: totals.femaleYouthInWork ?? null,
        refugee: totals.refugeeYouthInWork ?? null,
        pwd: totals.pwdYouthInWork ?? null,
        scholar: null,
        africa: null,
      },
      priorityGroups: null,
      genderByPathway: null,
      africaSplit: items(rows, "Geographic Distribution"),
      topCountries: null,
      byProgram: null,
      primaryByGroup: groupRows("Primary & Secondary Jobs By Priority Group",
        r => (/^primary/i.test(r.item ?? "") ? "Primary" : /^secondary/i.test(r.item ?? "") ? "Secondary" : null)),
      femaleShare: null,
      outcomesByPriorityGroup: groupRows("Work Outcomes By Priority Group", r => r.breakdown ?? r.item),
    };
  }, [totals, rows]);

  /* ── Section 4: quality of work ────────────────────── */
  const quality = useMemo(() => ({
    empType: null,
    dignified: asPct(items(rows, "Dignified Work Status")),
    beforeAfter: null,
    sectors: null,
    employers: items(rows, "Employer Type"),
    location: items(rows, "Work Location (Primary Pathway)"),
    stability: items(rows, "Work Stability (Primary + Secondary)"),
    survey: tableRows(rows, "AHC Outcomes Survey - Work Status").filter(r => r.segment === "all"),
  }), [rows]);

  const activeCount = [program, ptype, gender, country, cohort, pathway].filter(v => v !== "all").length;
  const reset = () => { setYear("all"); setProgram("all"); setPtype("all"); setGender("all"); setCountry("all"); setCohort("all"); setPathway("all"); };

  return (
    <ChartCopy render={() => <YouthInWorkPage />}><ChartPeriodProvider value={year} onChange={setYear} allValue="all" accent="#0B2A55" dark="#0B2A55" border="rgba(0,33,71,0.12)">
    <div style={{ backgroundColor: "var(--bg-page)", minHeight: "100vh" }}>

      {/* ── Header ─────────────────────────────────────── */}
      <MetadataHeader
        title="Youth in Work"
        subtitle="How are CHII participants accessing and creating meaningful work?"
        dataSource={dataSource}
        lastUpdated={syncedAt}
        period={periodLabel}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7 space-y-10">

        {/* ════ EXECUTIVE SNAPSHOT ════ */}
        <section className="space-y-4">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12 }}>
            <StatsKpiCard missingText={metricsLoaded ? "In coming data" : ""} label="Participants" progress={progressInsight(progressFor(progressRows, "Participants", "Youth in Work"))} num={kpis.total} sub="students + alumni" Icon={Users}
              tooltip="Total youth tracked across the CHII ecosystem." />
            <StatsKpiCard missingText={metricsLoaded ? "In coming data" : ""} label="In Employment (Wage)" progress={progressInsight(progressFor(progressRows, "In Employment"))} num={kpis.employed} sub="primary employment" Icon={Briefcase}
              tooltip="Youth in wage employment, including those at supported enterprises." />
            <StatsKpiCard missingText={metricsLoaded ? "In coming data" : ""} label="Interns" progress={progressInsight(progressFor(progressRows, "Interns") ?? pathwayProgress["Internships"])} num={kpis.interns} sub="active internships" Icon={GraduationCap}
              tooltip="Youth currently in internship placements." />
            <StatsKpiCard missingText={metricsLoaded ? "In coming data" : ""} label="Total Internships" progress={progressInsight(progressFor(progressRows, "Total Internships"))} num={kpis.totalInternships} sub="internships to date" Icon={GraduationCap}
              tooltip="Every internship placement to date, counted once per placement. One person can hold more than one internship, so this can be higher than Interns, which counts people." />
            <StatsKpiCard missingText={metricsLoaded ? "In coming data" : ""} label="Enterprise" progress={progressInsight(progressFor(progressRows, "Enterprise"))} num={kpis.founders} sub="running enterprises" Icon={Rocket}
              tooltip="Participants founding or co-running an enterprise." />
            <StatsKpiCard missingText={metricsLoaded ? "In coming data" : ""} label="Jobs Created" progress={progressInsight(progressFor(progressRows, "Jobs Created"))} num={kpis.jobsCreated} sub="by supported enterprises" Icon={Hammer}
              tooltip="Positions created by enterprises CHII participants founded." />
            <StatsKpiCard missingText={metricsLoaded ? "–" : ""} label="Female" progress={progressInsight(progressFor(progressRows, "Female"))} num={kpis.femalePct} displayFmt={(n) => `${(Math.round((n + Number.EPSILON) * 10) / 10).toFixed(1)}%`} sub="of participants" Icon={WomanIcon}
              tooltip="Share of female participants." />
            <StatsKpiCard missingText={metricsLoaded ? "–" : ""} label="Based in Africa" progress={progressInsight(progressFor(progressRows, "Based in Africa"))} num={kpis.africaPct} displayFmt={(n) => `${(Math.round((n + Number.EPSILON) * 10) / 10).toFixed(1)}%`} sub="on the continent" Icon={Globe}
              tooltip="Share of youth currently based in Africa." />
          </div>

          {/* Section pills (left) + compact filters dropdown (right) */}
          <div className="chii-section-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div className="chii-section-pills" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {YIW_SECTIONS.map(({ n, label }) => {
                const on = activeSection === n;
                return (
                  <button key={n} onClick={() => setActiveSection(n)}
                    style={{ fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                      border: `1px solid ${on ? NAVY : "rgba(0,33,71,0.15)"}`,
                      backgroundColor: on ? NAVY : "white", color: on ? "white" : "#6B7280" }}>
                    {label}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <div style={{ position: "relative", flexShrink: 0 }}>
                <button onClick={() => setFiltersOpen(o => !o)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                    border: `1px solid ${activeCount || filtersOpen ? NAVY : "rgba(0,33,71,0.15)"}`,
                    backgroundColor: filtersOpen ? NAVY : "white", color: filtersOpen ? "white" : "#374151" }}>
                  <SlidersHorizontal size={13} />
                  Filters
                  {activeCount > 0 && (
                    <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: filtersOpen ? "rgba(255,255,255,0.25)" : C_BLUE, borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{activeCount}</span>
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
          </div>
        </section>

        {/* ════ SECTION 1 — WORK PATHWAYS ════ */}
        {show(1) && (
        <section className="space-y-4">
          <SectionHeader title="Work Pathways" blurb="How are participants progressing into work?" />
          <Panel title="AHC Outcomes Survey" subtitle="Work status of survey respondents"
            info="Results of the AHC Outcomes Survey, as reported in the workbook.">
            <TableFigures rows={quality.survey} perRow={5} />
          </Panel>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel id="work-pathway-distribution" title="Work Pathway Distribution" subtitle="Where are our youth today?"
              info="The mix of pathways youth follow: wage employment, internships, enterprises, further education, and more.">
              <ChartWithPlaceholder data={pathwayDist || []} height={300}>
                <Donut data={pathwayDist || []} colors={PATHWAY_COLOR} total={kpis.total} totalLabel="Youth" height={300} legendPercent />
              </ChartWithPlaceholder>
            </Panel>
            <Panel id="employment-outcomes" title="Employment Outcomes by Program" subtitle="Employment · Internships · Enterprise across HEMP · HENT · HECO"
              info="Participant counts for each work outcome, stacked within each program.">
              <ChartWithPlaceholder data={byProgram || []} height={270}>
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart data={byProgram || []} margin={{ top: 26, right: 12, bottom: 0, left: -12 }} barCategoryGap="40%">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                  <XAxis dataKey="program" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  {(["Employment", "Internships", "Ventures"] as const).map((k, i) => (
                    <Bar key={k} dataKey={k} name={k === "Ventures" ? "Enterprise" : k} stackId="o" fill={OUTCOME_COLOR[k]} barSize={46} radius={i === 2 ? [4, 4, 0, 0] : undefined}>
                      {i === 2 && <LabelList dataKey="Total" position="top" fontSize={11} fill={NAVY} fontWeight={700} />}
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
          <Panel title="Employment Pathway Trend" subtitle="How work pathways change over time"
            info="Annual trajectory of each pathway, by recorded year.">
            <ChartWithPlaceholder data={pathwayTrend || []} height={250}>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={pathwayTrend || []} margin={{ top: 10, right: 16, bottom: 0, left: -8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#374151" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Line type="monotone" dataKey="Employment" stroke="#102C5E" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Internships" stroke="#479BD6" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Ventures" name="Enterprise" stroke="#D17A86" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Further Ed." stroke="#E0A458" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </ChartWithPlaceholder>
          </Panel>
          </div>
        </section>
        )}

        {/* ════ SECTION 2 — JOBS CREATED ════ */}
        {show(2) && (
        <section className="space-y-4">
          <SectionHeader title="Jobs Created" blurb="How many work opportunities are being created across the ecosystem, and how is it trending?" />

          {/* Primary & secondary jobs + job categories */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
          <Panel id="primary-secondary-jobs" title="Primary &amp; Secondary Jobs" subtitle="Participants by job type"
            info="Participants holding a primary (main) or secondary (additional) job.">
            <ChartWithPlaceholder data={jobs.primarySecondary || []} height={250}>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={jobs.primarySecondary || []} margin={{ top: 18, right: 12, bottom: 0, left: -8 }} barGap={6} barCategoryGap="36%">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="Total" fill="#14306B" barSize={46} radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="Total" position="top" fontSize={10.5} fill={NAVY} fontWeight={700} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartWithPlaceholder>
          </Panel>
          <Panel id="job-categories" title="Job Categories" subtitle="New · Additional · Improved · Job category not known"
            info="New: first job or re-entry after a break. Additional: a second income source alongside existing work. Improved: better pay, conditions, or advancement. Job category not known: jobs where the category was not recorded (from the AHC Outcomes Survey numbers).">
            <ChartWithPlaceholder data={jobs.jobCategories || []} height={250}>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={jobs.jobCategories || []} margin={{ top: 18, right: 12, bottom: 0, left: -10 }} barCategoryGap="34%">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<NamedBarTip header="Jobs" colorMap={JOBCAT_COLOR} />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                  <Bar dataKey="value" name="Youth" barSize={56} radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="value" position="top" fontSize={11} fill={NAVY} fontWeight={700} />
                    {(jobs.jobCategories || []).map((d: any) => <Cell key={d.name} fill={JOBCAT_COLOR[d.name]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartWithPlaceholder>
            {(jobs.jobCategories || []).length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 8, justifyContent: "center" }}>
              {(jobs.jobCategories || []).map((d: any) => (
                <span key={d.name} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                  <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: JOBCAT_COLOR[d.name] }} />{d.name}
                </span>
              ))}
            </div>
            )}
          </Panel>
          </div>

          {/* Trends */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel title="Primary & Secondary Jobs Trend" subtitle="Primary vs secondary roles, by year"
              info="How primary and secondary job-holding changes over time.">
              <ChartWithPlaceholder data={jobs.psTrend || []} height={250}>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={jobs.psTrend || []} margin={{ top: 10, right: 16, bottom: 0, left: -8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" />
                    <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#374151" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Line type="monotone" dataKey="Primary" stroke={C_BLUE} strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Secondary" stroke={C_GREEN} strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>
            <Panel title="Youth in Work Trend by Inclusion" subtitle="Participants in work, by year"
              info="Youth holding a primary or secondary job each year, including female, PWD, and refugee participants.">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <ChartWithPlaceholder data={jobs.youthTrend || []} height={250}>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={jobs.youthTrend || []} margin={{ top: 18, right: 12, bottom: 0, left: -8 }} barCategoryGap="36%">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Bar dataKey="Total" barSize={46} radius={[4, 4, 0, 0]}>
                      {["#479BD6", "#E0A458", "#D45F2C"].map((c, i) => <Cell key={i} fill={c} />)}
                      <LabelList dataKey="Total" position="top" fontSize={10.5} fill={NAVY} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                {[{ label: "Female", color: "#479BD6" }, { label: "PWD", color: "#E0A458" }, { label: "Refugee", color: "#D45F2C" }].map(s => (
                  <span key={s.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                    <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, backgroundColor: s.color, flexShrink: 0 }} />
                    {s.label}
                  </span>
                ))}
              </div>
              </div>
            </Panel>
          </div>

          {/* Jobs by category + jobs created by program (with legends) */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel title="Jobs by Category" subtitle="Full-time · Part-time · Seasonal · Stability not known"
              info="Distribution of jobs by employment category type. Stability not known: jobs where it was not recorded whether the work is stable (from the Work Stability numbers).">
              <ChartWithPlaceholder data={(jobs.byCategory || [])} height={300}>
                {(jobs.byCategory || []).length > 0 && (
                  <Donut data={(jobs.byCategory || [])} colors={WORKCAT_COLOR} total={(jobs.byCategory || []).reduce((sum: number, d: any) => sum + d.value, 0)} totalLabel="Jobs" height={300} legendPercent />
                )}
              </ChartWithPlaceholder>
            </Panel>
            <Panel title="Jobs Created by Pillar" subtitle="Positions attributable to each program's enterprises"
              info="Total jobs created by enterprises, grouped by the founder's program.">
              <ChartWithPlaceholder data={jobs.createdByProgram || []} height={230}>
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart data={jobs.createdByProgram || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }} barCategoryGap="38%">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="program" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Bar dataKey="jobs" name="Jobs created" barSize={48} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="jobs" position="top" fontSize={10.5} fill={NAVY} fontWeight={700} />
                      {(jobs.createdByProgram || []).map((d: any) => <Cell key={d.program} fill={PROGRAM_COLOR[d.program as Program]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 8, justifyContent: "center" }}>
                {PROGRAMS.map(p => (
                  <span key={p} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: PROGRAM_COLOR[p] }} />{p}
                  </span>
                ))}
              </div>
            </Panel>
          </div>
        </section>
        )}

        {/* ════ SECTION 3 — INCLUSION ════ */}
        {show(3) && (
        <section className="space-y-4">
          <SectionHeader title="Inclusion Reach" blurb="Who is accessing work opportunities?" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel title="Work Outcomes by Priority Group" subtitle="Employment · Internships · Enterprise"
              info="Participants in each work outcome by priority group.">
              <ChartWithPlaceholder data={inclusion.outcomesByPriorityGroup || []} height={230}>
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart layout="vertical" data={inclusion.outcomesByPriorityGroup || []} margin={{ top: 4, right: 40, bottom: 0, left: 8 }}>
                    <XAxis type="number" tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10.5, fill: "#374151" }} width={140} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="Employment" name="Employment" stackId="o" fill={OUTCOME_COLOR.Employment} barSize={20} />
                    <Bar dataKey="Internships" name="Internships" stackId="o" fill={OUTCOME_COLOR.Internships} barSize={20} />
                    <Bar dataKey="Enterprise" name="Enterprise" stackId="o" fill={OUTCOME_COLOR.Ventures} barSize={20} />
                    <Bar dataKey="Freelance" name="Freelance" stackId="o" fill="#E0A458" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel title="Primary & Secondary Jobs by Priority Group" subtitle="Women · Refugees / displaced · Persons w/ disability"
              info="Primary and secondary job holders who belong to each priority group.">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <ChartWithPlaceholder data={inclusion.primaryByGroup || []} height={250}>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={inclusion.primaryByGroup || []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }} barCategoryGap="28%">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(16, 44, 94, 0.12)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 10.5, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                      <Bar dataKey="Primary" name="Primary jobs" fill={C_BLUE} barSize={20} radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="Primary" position="right" fontSize={10} fill="#0C447C" fontWeight={700} />
                      </Bar>
                      <Bar dataKey="Secondary" name="Secondary jobs" fill={C_GREEN} barSize={20} radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="Secondary" position="right" fontSize={10} fill="#0C447C" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                  {[{ label: "Primary jobs", color: C_BLUE }, { label: "Secondary jobs", color: C_GREEN }].map(s => (
                    <span key={s.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                      <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, backgroundColor: s.color, flexShrink: 0 }} />
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
            </Panel>
            <Panel title="Geographic Distribution" subtitle="Africa vs outside Africa"
              info="Share of participants based in Africa versus the diaspora.">
              <ChartWithPlaceholder data={inclusion.africaSplit || []} height={300}>
                <Donut data={inclusion.africaSplit || []} colors={[C_GREEN, "#C5D2E0"]} total={kpis.total} totalLabel="Youth" height={300} legendPercent />
              </ChartWithPlaceholder>
            </Panel>
          </div>
        </section>
        )}

        {/* ════ SECTION 4 — QUALITY OF WORK ════ */}
        {show(4) && (
        <section className="space-y-4">
          <SectionHeader title="Quality of Work" blurb="Are participants accessing meaningful and sustainable work?" />
          {/* Two charts per row (one per row on phones, via the shared grid rule) */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
            <Panel title="Dignified Work Status" subtitle="Accessing vs progressing"
              info="Working participants accessing dignified work versus those still progressing toward it. Dignified work is measured on four indicators: Reliable Income, Sense of Purpose Score, Workplace Respect Score and Reputation Score.">
              <ChartWithPlaceholder data={quality.dignified || []} height={340}>
                <Donut data={quality.dignified || []} colors={[C_BLUE, "#C5D2E0"]} total={(quality.dignified || []).reduce((sum: number, d: any) => sum + d.value, 0)} totalLabel="Working" height={340} legendPercent />
              </ChartWithPlaceholder>
            </Panel>
            <Panel title="Employment Sector" subtitle="Where working participants are placed"
              info="Distribution of primary jobs across sectors, sorted from most to least.">
              <ChartWithPlaceholder data={quality.sectors || []} height={Math.max(260, ((quality.sectors || []).length) * 30)}>
                <ResponsiveContainer width="100%" height={Math.max(260, ((quality.sectors || []).length) * 30)}>
                  <BarChart layout="vertical" data={quality.sectors || []} margin={{ top: 4, right: 40, bottom: 0, left: 8 }}>
                    <XAxis type="number" tick={{ fontSize: 10, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "#374151" }} width={200} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="value" name="Youth in primary jobs" fill={BAND} radius={[0, 4, 4, 0]} barSize={16}>
                      <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>
            <Panel title="Employer Type" subtitle="Startup · Corporate · Public · NGO · Self-employed"
              info="Type of employer for working participants.">
              <ChartWithPlaceholder data={quality.employers || []} height={340}>
                {(quality.employers || []).length > 0 && (
                  <Donut data={quality.employers || []} colors={EMPLOYER_PALETTE} total={(quality.employers || []).reduce((s: number, d: any) => s + d.value, 0)} totalLabel="Working" height={340} legendPercent />
                )}
              </ChartWithPlaceholder>
            </Panel>
            <Panel title="Work Location" subtitle="Urban · Rural · Peri-urban (primary pathway)"
              info="Where youth in work are based, for their primary pathway.">
              <ChartWithPlaceholder data={quality.location || []} height={340}>
                {(quality.location || []).length > 0 && (
                  <Donut data={quality.location || []} colors={EMPLOYER_PALETTE} total={(quality.location || []).reduce((s: number, d: any) => s + d.value, 0)} totalLabel="Youth" height={340} legendPercent />
                )}
              </ChartWithPlaceholder>
            </Panel>
            <Panel title="Work Stability" subtitle="Permanent · Temporary · Seasonal (primary + secondary)"
              info="How stable the work is, across primary and secondary jobs.">
              <ChartWithPlaceholder data={quality.stability || []} height={340}>
                {(quality.stability || []).length > 0 && (
                  <Donut data={quality.stability || []} colors={WORKCAT_COLOR} total={(quality.stability || []).reduce((s: number, d: any) => s + d.value, 0)} totalLabel="Jobs" height={340} legendPercent />
                )}
              </ChartWithPlaceholder>
            </Panel>
          </div>
        </section>
        )}

        <FeaturedImpactStory footer dataSynced={syncedAt} dataSource={dataSource} period={periodLabel} />
      </div>

      <style>{`
        @media (max-width: 860px) {
          .yiw-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
    </ChartPeriodProvider></ChartCopy>
  );
}

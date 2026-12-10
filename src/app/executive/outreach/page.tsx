"use client";
import { useProgress } from "@/hooks/useProgress";
import { progressInsight } from "@/lib/progressInsight";
import { progressFor } from "@/lib/progressLabels";
import { FILTER_YEARS, PERIOD_SELECT_OPTIONS, inPeriod, periodQuery, periodText } from "@/lib/filter-years";
import { FilterSelect } from "@/components/ui/executive";
import { useRefreshTick } from "@/hooks/useRefreshTick";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import { ChartTip } from "@/components/ui/executive";
import { MetadataHeader } from "@/components/MetadataHeader";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";

import { useExecSection, figure } from "@/lib/exec-rows";
import { useState, useMemo, useEffect } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, LabelList,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  Users, Info,
  SlidersHorizontal, X, Layers, BookOpen, Shield, Accessibility,
} from "lucide-react";
import { GENDERS, type Gender } from "@/types";

type Institution = "ALX" | "ALU" | "ALCHE" | "Other";
type Pillar = "HEMP" | "HENT" | "HECO";
type EngagementStatus = "Registered" | "Completed";

interface OutreachParticipant {
  id: string;
  institution: Institution;
  pillar: Pillar;
  intervention: string;
  gender: Gender;
  refugee: boolean;
  pwd: boolean;
  missionStudent: boolean;
  status: EngagementStatus;
  yearEngaged: number;
}

// Category labels for the filters and charts (not data).
const INSTITUTIONS: Institution[] = ["ALX", "ALU", "ALCHE", "Other"];
const PILLARS: Pillar[] = ["HEMP", "HENT", "HECO"];
const INTERVENTIONS_BY_PILLAR: Record<Pillar, string[]> = {
  HEMP: ["Career Workshops", "Exposure Events", "SIE", "Courses", "Internships"],
  HENT: ["Ventures", "Venture Funding", "Masterclasses", "Mentorship"],
  HECO: ["Hackathon", "Study Trips", "Exposure & Networking"],
};
const INTERVENTIONS: string[] = Object.values(INTERVENTIONS_BY_PILLAR).flat();
const STATUSES: EngagementStatus[] = ["Registered", "Completed"];
const TREND_YEARS = [2025, 2026, 2027, 2028, 2029, 2030];

import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import RankedBars from "@/components/charts/ranked-bars";
import { chartClick } from "@/lib/download-chart";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { ChartPeriodProvider, useChartScope, ChartCopy, useLinkedState } from "@/components/filters/chart-period";

/* ── palette ─────────────────────────────────────────── */
const NAVY = "var(--brand-secondary)";
const BAND = "var(--brand-secondary)";
const TICK = "#D17A86";
const C_FEMALE = "#102C5E";
const C_MALE = "#479BD6";
const C_NB = "#D45F2C";

const PILLAR_COLOR: Record<Pillar, string> = { HEMP: "#102C5E", HENT: "#A81B2D", HECO: "#D45F2C" };
// Colours for programmes beyond the three pillars (e.g. HM) when the data includes them.
const EXTRA_PROGRAM_COLORS = ["#479BD6", "#A6C13C", "#7C3AED", "#0F766E"];
const GENDER_COLOR: Record<Gender, string> = { Female: C_FEMALE, Male: C_MALE, "Non-binary": C_NB };
/* Reach & Participation reports gender as Female / Male only */
const REACH_GENDERS: Gender[] = ["Female", "Male"];
/* outreach reporting years: 2022 → 2026 */
const OA_YEARS = FILTER_YEARS;

const ENGAGEMENT_STATUSES = ["Registered", "Completed"] as const;
const STATUS_COLOR: Record<string, string> = {
  Registered: "#85B7EB", Completed: "#A81B2D",
};

/* ── helpers ─────────────────────────────────────────── */
const share = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);
const fmt = (n: number) => Math.round(n).toLocaleString();

const PILLAR_OF: Record<string, Pillar> = Object.fromEntries(
  (Object.entries(INTERVENTIONS_BY_PILLAR) as [Pillar, string[]][])
    .flatMap(([p, list]) => list.map(i => [i, p]))
);

type ProgramFilter = "All" | Pillar;
type PopulationFilter = "all" | "mission" | "non";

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
  id?: string; title: string; subtitle: string; info?: string; children: React.ReactNode }) {
  const [tip, setTip] = useState(false);
  const scope = useChartScope(title);
  return (
    <div id={id} style={{ backgroundColor: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.08)", overflow: "hidden" }}>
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
      {scope.row()}
      <div style={{ padding: "16px 18px 18px", cursor: "pointer" }}
        data-chart-body onClick={chartClick(title)}
        title="Click to download as PNG"><ChartSaveButton title={title} />
        {scope.body(children)}
      </div>
    </div>
  );
}

function PctTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ backgroundColor: "white", border: "1px solid rgba(0,33,71,0.1)", borderRadius: 6, padding: "8px 11px", fontSize: 11, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
      {label != null && <p style={{ fontWeight: 700, color: NAVY, marginBottom: 4 }}>{label}</p>}
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: "#6B7280", display: "flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: p.color || p.fill, display: "inline-block" }} />
          {p.name}: <b style={{ color: NAVY }}>{Math.round(p.value)}%</b>
        </p>
      ))}
    </div>
  );
}

/* labeled select for the filter bar */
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


const OA_SECTIONS: { n: number; label: string }[] = [
  { n: 1, label: "Reach & Participation" },
  { n: 2, label: "Engagement Outcomes" },
];

/* ════════════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════════ */
export default function OutreachPage() {
  // Live progress against target for the stat cards, from v_progress (Executive rows).
  const [year, setYear] = useLinkedState<string>("period", "all");
  const progressRows = useProgress("EXEC", undefined, "Outreach", undefined, year);
  const refreshTick = useRefreshTick();
  const dataSource = useDataSource("EXEC");
  const syncedAt = useSyncedAt("EXEC");
  const [program, setProgram] = useLinkedState<ProgramFilter>("program", "All");
  const [institution, setInstitution] = useLinkedState<string>("institution", "all");
  const [population, setPopulation] = useLinkedState<PopulationFilter>("population", "all");
  // The header and footer show the chosen year, or the full period when all years are selected
  const periodLabel = periodText(year);
  const [intervention, setIntervention] = useLinkedState<string>("intervention", "all");
  const [activeSection, setActiveSection] = useLinkedState<number>("activeSection", 1);

  // A link from another page can name a chart (e.g. #graduation-status): open its section and scroll to it.
  useEffect(() => {
    const CHART_SECTION: Record<string, number> = { "graduation-status": 1, "inclusion-by-program": 1, "engagement-status": 2, "participants-by-program": 1 };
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
  const { rows: outreachRows } = useExecSection("Outreach", year);
  const [supabaseData, setSupabaseData] = useState<any>(null);
  const [breakdownData, setBreakdownData] = useState<any>(null);
  const [participants, setParticipants] = useState<OutreachParticipant[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const show = (n: number) => activeSection === n;

  // Fetch Outreach data from Supabase
  useEffect(() => {
    const query = periodQuery(year);
    Promise.all([
      fetch(`/api/outreach-data${query}`).then(r => r.json()),
      fetch(`/api/outreach-breakdown${query}`).then(r => r.json()),
      fetch(`/api/outreach-participants${query}`).then(r => r.json()),
    ])
      .then(([headlinesResult, breakdownResult, participantsResult]) => {
        setSupabaseData(headlinesResult.headlines || []);
        setBreakdownData(breakdownResult);

        // Extract and format metadata
        if (breakdownResult.rawData && breakdownResult.rawData.length > 0) {
          const latestRecord = breakdownResult.rawData[0];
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


        // Use Supabase participants if available, otherwise fall back to hardcoded
        if (participantsResult.participants && participantsResult.participants.length > 0) {
          setParticipants(participantsResult.participants);
        }
      })
      .catch(err => console.error('Error fetching Outreach data:', err));
  }, [refreshTick, year]);

  const scope = useMemo(() =>
    participants.filter(p => {
      if (program !== "All" && p.pillar !== program) return false;
      if (institution !== "all" && p.institution !== institution) return false;
      if (population === "mission" && !p.missionStudent) return false;
      if (population === "non" && p.missionStudent) return false;
      if (!inPeriod(year, p.yearEngaged)) return false;
      if (intervention !== "all" && p.intervention !== intervention) return false;
      return true;
    }),
  [program, institution, population, year, intervention, participants]);

  /* ── Female participants: database headline (actual) ── */
  const femaleParticipants = supabaseData?.find((m: any) => m.metric === 'Female Participants')?.value ?? null;

  /* ── KPIs ─────────────────────────────────────────── */
  const kpis = useMemo(() => {
    // Use Supabase data if available, otherwise calculate from scope
    if (supabaseData && supabaseData.length > 0) {
      const total = supabaseData.find((m: any) => m.metric === 'Total Participants (All Programmes)')?.value ?? null;
      const femalePct = supabaseData.find((m: any) => m.metric === 'Female Share (%)')?.value ?? null;
      const missionCount = supabaseData.find((m: any) => m.metric === 'Mission Students')?.value ?? null;
      const interventionCount = supabaseData.find((m: any) => m.metric === 'Interventions (Types)')?.value ?? null;

      return {
        total,
        femalePct,
        missionPct: total && missionCount !== null ? Math.round((missionCount / total) * 100) : null,
        missionCount,
        interventionCount,
        institutionCount: null,
        completionPct: null,
      };
    }

    return {
      total: null, femalePct: null, missionPct: null, missionCount: null,
      interventionCount: null, institutionCount: null, completionPct: null,
    };
  }, [scope, supabaseData]);

  /* ── Section 2: reach ──────────────────────────────── */
  // Participants by program, stacked by gender
  const byProgram = useMemo(() => {
    // Use Supabase data if available
    if (breakdownData?.byProgram && breakdownData.byProgram.length > 0) {
      return breakdownData.byProgram;
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  // Stacked by gender only when Supabase has the gender split for each program;
  // otherwise the program totals are drawn as solid bars.
  const hasGenderSplit = !!byProgram?.some((r: any) => r.Female != null && r.Male != null);

  // Participation by intervention, coloured by program
  const EXCLUDED_INTERVENTIONS = ["Community Outreach", "STEM Clubs"];
  const byIntervention = useMemo(() => {
    // Use Supabase breakdown data if available
    if (breakdownData?.byIntervention && breakdownData.byIntervention.length > 0) {
      return breakdownData.byIntervention.map((item: any) => ({
        name: item.name || item.intervention,
        value: item.value,
        pillar: PILLAR_OF[item.name || item.intervention] || "HEMP",
      }));
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  /* ── Section 3: demographics ───────────────────────── */
  const inclusion = useMemo(() => {
    const headline = (metric: string) => supabaseData?.find((m: any) => m.metric === metric)?.value ?? null;
    // The workbook rows 'Refugee / IDP (%)' and 'Persons with Disability (%)' hold head counts
    // (e.g. 70), so the share is worked out against Total Participants for the same period.
    const total = headline('Total Participants (All Programmes)');
    const share = (count: number | null) => (count !== null && total ? (count / total) * 100 : null);
    const refugeeCount = headline('Refugee / IDP (%)');
    const pwdCount = headline('Persons with Disability (%)');
    return {
      female: headline('Female Share (%)'),
      refugee: share(refugeeCount),
      refugeeCount,
      pwd: share(pwdCount),
      pwdCount,
      total,
    };
  }, [supabaseData]);

  // Inclusion by program — grouped (metric rows × program series)
  const inclusionByProgram = useMemo(() => {
    // Use Supabase data if available
    if (breakdownData?.inclusionByProgram && breakdownData.inclusionByProgram.length > 0) {
      const metrics = ["Refugee / IDP", "PwD"];
      return metrics.map(metric => {
        const rec: Record<string, number | string> = { metric };
        breakdownData.inclusionByProgram.forEach((row: any) => {
          rec[row.program] = row[metric] ?? null;
        });
        return rec;
      });
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  // The programmes in the inclusion rows (HEMP, HENT, HECO, HM, ...), straight from Supabase.
  const inclusionPrograms: string[] = (breakdownData?.inclusionByProgram ?? []).map((r: any) => r.program);

  /* ── Section 5: engagement ─────────────────────────── */
  const byStatus = useMemo(() => {
    // Use Supabase data if available and not null
    if (breakdownData?.byStatus !== null && breakdownData?.byStatus && breakdownData.byStatus.length > 0) {
      return breakdownData.byStatus;
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  const completionByProgram = useMemo(() => {
    // Use Supabase data if available and not null
    if (breakdownData?.completionByProgram !== null && breakdownData?.completionByProgram && breakdownData.completionByProgram.length > 0) {
      return breakdownData.completionByProgram;
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  // Rural / urban split of participants; null until the workbook has the rows ("In coming data").
  const geographic = useMemo(() => breakdownData?.geographicDistribution ?? null, [breakdownData]);

  const byInstitution = useMemo(() => {
    // Use Supabase data if available
    if (breakdownData?.byInstitution && breakdownData.byInstitution.length > 0) {
      return breakdownData.byInstitution;
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  // Graduation status by program
  const graduationStatus = useMemo(() => {
    if (breakdownData?.graduationStatus && breakdownData.graduationStatus.length > 0) {
      return breakdownData.graduationStatus;
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  // Total per programme, shown at the end of each bar
  const graduationRows = useMemo(() => graduationStatus?.map((r: any) => {
    const graduated = r.Graduated ?? null;
    const notGraduated = r["Not graduated"] ?? null;
    const total = graduated === null && notGraduated === null ? null : (graduated ?? 0) + (notGraduated ?? 0);
    return { ...r, Total: total };
  }) ?? null, [graduationStatus]);
  // Gender split by program
  const genderSplit = useMemo(() => {
    if (breakdownData?.genderSplit && breakdownData.genderSplit.length > 0) {
      return breakdownData.genderSplit;
    }
    // No fallback - return null for ChartWithPlaceholder to show "In coming data"
    return null;
  }, [breakdownData]);

  // Total per programme across the three gender groups, shown at the end of each bar
  const genderRows = useMemo(() => genderSplit?.map((r: any) => {
    const parts = [r.Female, r.Male, r["Non-binary"]].filter((v: any) => v !== null && v !== undefined);
    return { ...r, Total: parts.length === 0 ? null : parts.reduce((sum: number, v: number) => sum + v, 0) };
  }) ?? null, [genderSplit]);

  const activeCount = [program !== "All", institution !== "all", population !== "all", year !== "all", intervention !== "all"].filter(Boolean).length;
  const reset = () => { setProgram("All"); setInstitution("all"); setPopulation("all"); setYear("all"); setIntervention("all"); };

  /* compact filters dropdown (button + popover), placed in the section-pills row */
  const renderFilters = () => (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <button onClick={() => setFiltersOpen(o => !o)}
        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
          border: `1px solid ${activeCount || filtersOpen ? NAVY : "rgba(0,33,71,0.15)"}`,
          backgroundColor: filtersOpen ? NAVY : "white", color: filtersOpen ? "white" : "#374151" }}>
        <SlidersHorizontal size={13} />
        Filters
        {activeCount > 0 && (
          <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: filtersOpen ? "rgba(255,255,255,0.25)" : C_FEMALE, borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{activeCount}</span>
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
  );

  return (
    <ChartCopy render={() => <OutreachPage />}><ChartPeriodProvider value={year} onChange={setYear} allValue="all" accent="#0B2A55" dark="#0B2A55" border="rgba(0,33,71,0.12)">
    <div style={{ backgroundColor: "var(--bg-page)", minHeight: "100vh" }}>

      {/* ── Header ─────────────────────────────────────── */}
      <MetadataHeader
        title="Outreach &amp; Access"
        subtitle="Outreach interventions across CHII's HEMP · HENT · HECO programs"
        dataSource={dataSource}
        lastUpdated={syncedAt}
        participantsCount={kpis.total}
        uniqueCount={figure(outreachRows, "Unique Individuals Reached (Excluding Events)", "Unique Individuals Reached (Excluding Events)")}
        period={periodLabel}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7 space-y-10">

        {/* ════ SECTION 1 — EXECUTIVE OVERVIEW ════ */}
        <section className="space-y-4">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: 12 }}>
            <StatsKpiCard missingText={supabaseData === null ? "" : "In coming data"} label="Total Participants" progress={progressInsight(progressFor(progressRows, "Total Participants"))} num={kpis.total} sub="People reached in scope" Icon={Users}
              tooltip="Unique participants engaged across CHII outreach interventions within the current filters." />
            <StatsKpiCard missingText={supabaseData === null ? "" : "In coming data"} label="Interventions" progress={progressInsight(progressFor(progressRows, "Interventions"))} num={kpis.interventionCount} sub="Active outreach programs" Icon={Layers}
              tooltip="Distinct outreach interventions in scope (HealthX, Masterclasses, Mentorship, Hackathons, and more)." />
            <StatsKpiCard missingText={supabaseData === null ? "" : "In coming data"} label="Mission Students" progress={progressInsight(progressFor(progressRows, "Mission Students"))} num={kpis.missionCount} sub="Also degree / mission students" Icon={BookOpen}
              tooltip="Number of participants who are also mission (degree) students." />
            <StatsKpiCard missingText={supabaseData === null ? "" : "In coming data"} label="Female Participants" progress={progressInsight(progressFor(progressRows, "Female Participants"))} num={femaleParticipants} displayFmt={(n) => Math.round(n).toLocaleString()} sub="Across outreach programmes" Icon={WomanIcon}
              tooltip="Female participants across outreach interventions in scope." />
            <StatsKpiCard missingText={supabaseData === null ? "" : "–"} label="Refugee / IDP" progress={progressInsight(progressFor(progressRows, "Refugee / IDP"), { countNoun: "refugee / IDP participants" })} num={inclusion.refugee} displayFmt={(n) => `${(Math.round((n + Number.EPSILON) * 10) / 10).toFixed(1)}%`} sub={inclusion.refugeeCount !== null && inclusion.total ? `${Math.round(inclusion.refugeeCount).toLocaleString()} of ${Math.round(inclusion.total).toLocaleString()} participants` : "Of participants"} Icon={Shield}
              tooltip="Refugee / IDP participants as a share of total participants (count ÷ total participants for the selected period)." />
            <StatsKpiCard missingText={supabaseData === null ? "" : "–"} label="Persons w/ Disability" progress={progressInsight(progressFor(progressRows, "Persons w/ Disability"), { countNoun: "participants with a disability" })} num={inclusion.pwd} displayFmt={(n) => `${(Math.round((n + Number.EPSILON) * 10) / 10).toFixed(1)}%`} sub={inclusion.pwdCount !== null && inclusion.total ? `${Math.round(inclusion.pwdCount).toLocaleString()} of ${Math.round(inclusion.total).toLocaleString()} participants` : "Of participants"} Icon={Accessibility}
              tooltip="Participants with a disability as a share of total participants (count ÷ total participants for the selected period)." />
          </div>

          {/* Section pills (left) + compact filters dropdown (right) */}
          <div className="chii-section-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div className="chii-section-pills" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {OA_SECTIONS.map(({ n, label }) => {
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
            {renderFilters()}
          </div>
        </section>

        {/* ════ SECTION 2 — REACH & PARTICIPATION ════ */}
        {show(1) && (
        <section className="space-y-4">
          <SectionHeader title="Reach & Participation" blurb="How many people we reached, who we're reaching, and the wider student population we draw from." />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel id="participants-by-program" title="Participants by Program" subtitle="HEMP · HENT · HECO, split by gender"
              info="Participant counts per program, split by gender (Female / Male).">
              <ChartWithPlaceholder data={byProgram || []} height={250}>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={byProgram || []} margin={{ top: 28, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke="rgba(16, 44, 94, 0.12)" />
                    <XAxis dataKey="program" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 1000]} tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    {hasGenderSplit && <Legend wrapperStyle={{ fontSize: 10 }} />}
                    {hasGenderSplit && REACH_GENDERS.map((g, i) => (
                      <Bar key={g} dataKey={g} stackId="g" fill={GENDER_COLOR[g]} barSize={46}
                        radius={i === REACH_GENDERS.length - 1 ? [4, 4, 0, 0] : undefined}>
                        {i === REACH_GENDERS.length - 1 && <LabelList dataKey="Total" position="top" fontSize={11} fill={NAVY} fontWeight={700} />}
                      </Bar>
                    ))}
                    {!hasGenderSplit && (
                      <Bar dataKey="Total" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]}>
                        <LabelList dataKey="Total" position="top" fontSize={11} fill="#0C447C" fontWeight={700} />
                      </Bar>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
              {!hasGenderSplit && (
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Count</span>
                </div>
              )}
            </Panel>

            <Panel title="Participation by Intervention" subtitle="Reach per outreach program"
              info="Reach per outreach intervention.">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <ChartWithPlaceholder data={byIntervention} height={300}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={byIntervention || []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(16, 44, 94, 0.12)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" width={200} tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="value" name="Participants" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#0C447C" fontWeight={700} />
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

          <Panel id="inclusion-by-program" title="Inclusion by Program" subtitle="Refugee / IDP and PwD share within each programme"
            info="Share of refugee / IDP participants and participants with a disability within each programme.">
            <ChartWithPlaceholder data={inclusionByProgram || []} height={280}>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart layout="vertical" data={inclusionByProgram || []} margin={{ top: 4, right: 36, bottom: 0, left: 8 }} barCategoryGap="26%">
                  <CartesianGrid horizontal={false} stroke="rgba(0,33,71,0.08)" />
                  <XAxis type="number" domain={[0, 100]} tickCount={6} tick={{ fontSize: 9, fill: "#9CA3AF" }} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="metric" tick={{ fontSize: 10, fill: "#374151" }} width={92} axisLine={false} tickLine={false} />
                  <Tooltip content={<PctTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  {inclusionPrograms.map((p, i) => (
                    <Bar key={p} dataKey={p} fill={(PILLAR_COLOR as Record<string, string>)[p] ?? EXTRA_PROGRAM_COLORS[i % EXTRA_PROGRAM_COLORS.length]} barSize={11} radius={[0, 3, 3, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </ChartWithPlaceholder>
          </Panel>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel id="graduation-status" title="Graduation Status" subtitle="Graduated vs current students per programme"
              info="Students per academic programme, split into graduated and current.">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <ChartWithPlaceholder data={graduationRows} height={300}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={graduationRows || []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(16, 44, 94, 0.12)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" width={200} tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="Graduated" name="Graduated" stackId="g" fill="#122B5E" />
                      <Bar dataKey="Not graduated" name="Not graduated" stackId="g" fill="#9FB4E0" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="Total" position="right" fontSize={10} fill="#0C447C" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                  {[{ label: "Graduated", color: "#122B5E" }, { label: "Not graduated", color: "#9FB4E0" }].map(s => (
                    <span key={s.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                      <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, backgroundColor: s.color, flexShrink: 0 }} />
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
            </Panel>

            <Panel title="Gender Split" subtitle="Female vs male per programme"
              info="Female vs male students per academic programme.">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <ChartWithPlaceholder data={genderRows} height={300}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={genderRows || []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(16, 44, 94, 0.12)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" width={200} tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="Female" name="Female" stackId="g" fill="#102C5E" />
                      <Bar dataKey="Male" name="Male" stackId="g" fill="#479BD6" />
                      <Bar dataKey="Non-binary" name="Non-binary" stackId="g" fill="#A6C13C" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="Total" position="right" fontSize={10} fill="#0C447C" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                  {[{ label: "Female", color: "#102C5E" }, { label: "Male", color: "#479BD6" }, { label: "Non-binary", color: "#A6C13C" }].map(s => (
                    <span key={s.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                      <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, backgroundColor: s.color, flexShrink: 0 }} />
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        </section>
        )}

        {/* ════ SECTION 3 — ENGAGEMENT OUTCOMES ════ */}
        {show(2) && (
        <section className="space-y-4">
          <SectionHeader title="Engagement Outcomes" blurb="What happened after people participated." />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <Panel id="engagement-status" title="Engagement Status by Intervention" subtitle="Registered → Completed"
              info="Participants at each stage of engagement: registered (enrolled) or completed the intervention.">
              <ChartWithPlaceholder data={byStatus || []} height={250}>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart layout="vertical" data={byStatus || []} margin={{ top: 4, right: 12, bottom: 0, left: 8 }}>
                    <CartesianGrid horizontal={false} stroke="rgba(0,33,71,0.08)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "#374151" }} width={140} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {ENGAGEMENT_STATUSES.map((st, i) => (
                      <Bar key={st} dataKey={st} stackId="s" barSize={15}
                        fill={STATUS_COLOR[st]}
                        radius={i === ENGAGEMENT_STATUSES.length - 1 ? [0, 4, 4, 0] : undefined} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>

            <Panel title="Completion Rate by Pillar" subtitle="Completed engagements as a share of each pillar"
              info="Overall and female completion rate for each program.">
              <ChartWithPlaceholder data={completionByProgram || []} height={250}>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={completionByProgram || []} margin={{ top: 16, right: 10, bottom: 0, left: -16 }} barGap={6} barCategoryGap="34%">
                    <CartesianGrid vertical={false} stroke="rgba(0,33,71,0.08)" />
                    <XAxis dataKey="program" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#9CA3AF" }} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
                    <Tooltip content={<PctTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="Overall" name="Overall" fill="#102C5E" barSize={26} radius={[4, 4, 0, 0]}
                      label={{ position: "top", fontSize: 10, fill: NAVY, fontWeight: 700, formatter: (v: number) => `${v}%` }} />
                    <Bar dataKey="Female" name="Female" fill="#102C5E" barSize={26} radius={[4, 4, 0, 0]}
                      label={{ position: "top", fontSize: 10, fill: NAVY, fontWeight: 700, formatter: (v: number) => `${v}%` }} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
          <Panel title="Participant Geographic Distribution" subtitle="Rural · Urban · Peri-urban · Not reported"
            info="Where participants live: rural, urban or peri-urban areas, and those who did not report it.">
            <ChartWithPlaceholder data={geographic} height={260}>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart layout="vertical" data={geographic || []} margin={{ top: 4, right: 40, bottom: 0, left: 8 }}>
                  <CartesianGrid horizontal={false} stroke="rgba(0,33,71,0.08)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "#374151" }} width={150} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                  <Bar dataKey="value" name="Participants" barSize={18} radius={[0, 4, 4, 0]}
                    label={{ position: "right", fontSize: 10, fill: NAVY, fontWeight: 700 }}>
                    {(geographic || []).map((r: any) => (
                      <Cell key={r.name} fill={/not reported/i.test(r.name) ? "#B8C2D3" : "#479BD6"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartWithPlaceholder>
            {(geographic || []).length > 0 && (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", paddingTop: 6 }}>
                {[{ label: "Participants", color: "#479BD6" }, ...((geographic || []).some((r: any) => /not reported/i.test(r.name)) ? [{ label: "Location not reported", color: "#B8C2D3" }] : [])].map(s => (
                  <span key={s.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#6B7280" }}>
                    <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, backgroundColor: s.color, flexShrink: 0 }} />
                    {s.label}
                  </span>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Intervention Participation by Institution" subtitle="ALU · ALX · ALCHE · Other"
            info="Interventions split across partner institutions.">
            <ChartWithPlaceholder data={byInstitution || []} height={260}>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart layout="vertical" data={byInstitution || []} margin={{ top: 4, right: 12, bottom: 0, left: 8 }}>
                  <CartesianGrid horizontal={false} stroke="rgba(0,33,71,0.08)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "#374151" }} width={104} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  {INSTITUTIONS.map((inst, i) => (
                    <Bar key={inst} dataKey={inst} stackId="i" barSize={15}
                      fill={["#102C5E", "#479BD6", "#D17A86", "#E0A458"][i]}
                      radius={i === INSTITUTIONS.length - 1 ? [0, 4, 4, 0] : undefined} />
                  ))}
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
    </ChartPeriodProvider></ChartCopy>
  );
}

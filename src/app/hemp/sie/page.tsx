"use client";
import { PeriodFilterPanel } from "@/components/hemp/period-filter-panel";
import { downloadChart } from "@/lib/download-chart";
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

function Panel({ title, subtitle, info, children, filterOptions, filterValue, onFilterChange, filterContent }: { title: string; subtitle: string; info?: string; children: React.ReactNode; filterOptions?: string[]; filterValue?: string; onFilterChange?: (v: string) => void; filterContent?: React.ReactNode }) {
  const [tip, setTip] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  return (
    <div style={{ backgroundColor: "white", borderRadius: 10, border: `1px solid ${LIGHT_BORDER}`, overflow: "hidden" }}>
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
      <div onClick={(e) => downloadChart(e.currentTarget, title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "12px 18px 18px" }}>
        {children}
      </div>
    </div>
  );
}

export default function HEMPSie() {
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
  const sieRows: { metric: string; label: string | null; year: number | null; period: string | null; value: number }[] = interventionData?.rows ?? [];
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
  const totalApplicants = Math.round(totalSelected * 1.3);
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
  const msAvgGPA = "3.2";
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
          title="Programme Overview"
          nowrap={false}
          cards={[
            {
              label: "Total Applicants",
              num: actualOf("Total Applicants"),
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: `Application volume | ${totalSelected} participants selected`,
              tip: "Total students who applied for SIE",
            },
            {
              label: "Participants Selected",
              num: actualOf("Participants Selected"),
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: msTotalEnrolled === null ? "In coming data" : `${msTotalEnrolled} mission students`,
              tip: "Total participants selected toward 2030 target",
            },
            {
              label: "Female Participation",
              num: pctOf(actualOf("Female Participation")),
              icon: WomanIcon,
              displayFmt: (n) => n + "%",
              sub: msFemalePct === null ? "In coming data" : `${msFemalePct}% mission students`,
              tip: "Percentage of female participants across all students and mission cohort",
            },
            {
              label: "Inclusion Reach",
              num: pctOf(actualOf("Inclusion Reach")),
              icon: Users,
              displayFmt: (n) => n + "%",
              sub: totalPWD === null ? "In coming data" : `PWD: ${totalPWD} | Refugee: ${totalRefugees}`,
              tip: "Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once.",
            },
            {
              label: "NPS Score",
              num: overallPerformanceScore,
              icon: TrendingUp,
              displayFmt: (n) => n.toFixed(1),
              sub: `Out of 10 | Based on satisfaction and inclusion`,
              tip: "Composite score based on satisfaction, female participation, inclusion, and employment outcomes",
            },
            {
              label: "Satisfaction Score",
              num: avgSatisfaction,
              icon: Briefcase,
              displayFmt: (n) => n.toFixed(1),
              sub: `Out of 5`,
              tip: "Average participant satisfaction rating",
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
              <Panel title="Participants by Health Interest Area" subtitle="Distribution across health specializations" info="Areas of health interest reported by SIE participants" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterHealthInterestYear} onFilterChange={setFilterHealthInterestYear}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={hasData ? true : null} height={300}><ResponsiveContainer width="100%" height={300}>
                    <BarChart data={hasData && filteredCohortsForHealthInterest.length ? Object.entries(filteredCohortsForHealthInterest.reduce((acc: Record<string, number>, c: any) => {
                      Object.entries(c.healthInterests || {}).forEach(([area, count]: any) => {
                        acc[area] = (acc[area] || 0) + count;
                      });
                      return acc;
                    }, {})).map(([area, count]: any) => ({ area, count })).sort((a, b: any) => b.count - a.count) : []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="area" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={130} />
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
              <Panel title="Participants by Academic Programmes" subtitle="Academic background distribution" info="Number of participants from each academic programme" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 300 }}>
                  <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                    <BarChart data={SIE_DISCIPLINES.map(disc => ({
                      name: disc,
                      count: hasData && filteredCohorts.length ? filteredCohorts.reduce((s, c) => s + c.disciplines[disc], 0) : null,
                    })).sort((a, b) => (b.count ?? 0) - (a.count ?? 0))} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 120 }} barCategoryGap="12%">
                      <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 9, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="count" fill={BRAND} radius={[0, 4, 4, 0]} name="Participants">
                        <LabelList dataKey="count" position="right" offset={5} fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer></ChartWithPlaceholder>
                </div>
              </Panel>
              <Panel title="Recruitment Funnel" subtitle="From application to selection to feedback" info="Participants at each stage: Applied, Selected, and Feedback (participants who gave feedback). Hover a point to see the share kept from the stage before." filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterOutcomeYear} onFilterChange={setFilterOutcomeYear}>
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
              <Panel title="Participants by Country" subtitle="Geographic distribution across African regions" info="Total participants per implementation country and region" filterOptions={["All Regions", ...regions]} filterValue={filterRegion} onFilterChange={setFilterRegion}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={countries.map(c => ({
                    name: c,
                    value: filteredCohorts.filter(co => co.country === c).reduce((s, co) => s + co.selected, 0),
                  }))} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]} name="Participants">
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Participants</span>
                </div>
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
              <Panel title="Exposure Area Scores" subtitle="Self-reported learning outcomes (1-5)" info="Average exposure gain across three key learning areas" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterExposureYear} onFilterChange={setFilterExposureYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={SIE_EXPOSURE_AREAS.map(area => ({
                    name: area,
                    score: avgOf(filteredCohorts, c => c.exposure[area]),
                  }))} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="score" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]} name="Exposure Score">
                      <LabelList dataKey="score" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Exposure Score</span>
                </div>
              </Panel>
              <Panel title="Employment & Internship Placements" subtitle="Post-SIE employment and internship outcomes" info="Number of participants securing employment or internship positions after SIE completion" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterPlacementYear} onFilterChange={setFilterPlacementYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={filteredCohortsForPlacement.map(c => ({
                    name: c.name.substring(0, 18),
                    employment: c.employmentPlacements,
                    internship: c.internshipPlacements,
                  }))} margin={{ top: 6, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="employment" fill="#1D9E75" barSize={30} name="Employment" />
                    <Bar dataKey="internship" fill="#479BD6" barSize={30} name="Internship" />
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex flex-wrap justify-center gap-4 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#1D9E75" }} /> Employment</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Internship</span>
                </div>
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
              <Panel title="Quality Ratings & Career Clarity" subtitle="Programme assessment and career outcome (1-5 scale)" info="Average ratings for relevance, quality, usefulness, and career direction clarity" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterQualityYear} onFilterChange={setFilterQualityYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={[]} margin={{ top: 24, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="rating" fill="#7FA5D6" barSize={46} radius={[4, 4, 0, 0]} name="Rating">
                      <LabelList dataKey="rating" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} offset={5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#7FA5D6" }} /> Rating (0-5 scale)</span>
                </div>
              </Panel>
              <Panel title="Skill Confidence & NPS" subtitle="Learning confidence and recommendation likelihood" info="5-point confidence scale and 0-10 Net Promoter Score" filterOptions={PERIOD_FILTER_OPTIONS} filterValue={filterConfidenceYear} onFilterChange={setFilterConfidenceYear}>
                <ChartWithPlaceholder data={hasData ? true : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={[]} margin={{ top: 24, right: 10, bottom: 0, left: -16 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, 5]} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill="#479BD6" barSize={46} radius={[4, 4, 0, 0]} name="Score">
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} offset={5} formatter={(v: number) => v.toFixed(1)} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: "#479BD6" }} /> Score</span>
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

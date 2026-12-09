"use client";
import React, { useState, useRef, useEffect } from "react";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import { Users, BookOpen, Briefcase, TrendingUp, Target, Award, Zap, MessageCircle, Info, ChevronRight, Accessibility, type LucideIcon } from "lucide-react";
import Link from "next/link";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import PortalNav from "@/components/layout/portal-nav";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import { PhoneMap } from "@/components/maps/phone-map";
import { hempMapLayers } from "@/lib/hemp-map-layers";
import { getHeadlines } from "@/lib/dashboardData";
import { useDashboardData } from "@/hooks/useDashboardData";
import { COUNTRY_COORDS } from "@/lib/country-coords";
import { progressInsight, type ProgressInsight, type ProgressStatus, PROGRESS_COLORS } from "@/lib/progressInsight";
import { progressFor } from "@/lib/progressLabels";
import { useProgress } from "@/hooks/useProgress";
import { FilterButton, FilterDropdown } from "@/components/ui/hemp";
import { PeriodPicker } from "@/components/filters/period-picker";
import { ALL_PERIODS, periodQuery, periodText } from "@/lib/filter-years";

// Fallback data for components
const missionStudents: any[] = [];
const hempParticipations: any[] = [];

// Fetch Mapbox token from server-side API on mount
let mapboxTokenReady = false;
const initMapboxToken = async () => {
  if (mapboxTokenReady) return;
  try {
    console.log("[HEMP] Fetching Mapbox token from API...");
    const response = await fetch("/api/mapbox-token");

    if (!response.ok) {
      const error = await response.json();
      console.error("[HEMP] API error:", error);
      throw new Error(`API error: ${error.error}`);
    }

    const data = await response.json();
    console.log("[HEMP] Token received, setting accessToken");
    mapboxgl.accessToken = data.token;
    mapboxTokenReady = true;
    console.log("[HEMP] Mapbox token ready");
  } catch (error) {
    console.error("[HEMP] Failed to fetch Mapbox token:", error);
    throw error;
  }
};

const HEADER_NAVY = "#042C53";
const RED_FEMALE = "#DC2626";
const BLUE_MALE = "#479BD6";

// Pace toward the 2025–2030 target period, from today's date and the database values
function calculatePace(current: number | null, target: number | null): { status: string; needed: number | null; color: string } {
  if (current === null || target === null || target === 0) {
    return { status: "In coming data", needed: null, color: "#9CA3AF" };
  }
  const start = Date.UTC(2025, 0, 1);
  const end = Date.UTC(2030, 0, 1);
  const elapsed = Math.min(1, Math.max(0, (Date.now() - start) / (end - start)));
  const requiredNow = target * elapsed;
  const progressRatio = requiredNow > 0 ? current / requiredNow : 1;
  const yearsRemaining = (1 - elapsed) * 5;
  const needed = yearsRemaining > 0 ? (target - current) / yearsRemaining : null;

  let status = "On Pace";
  let color = "#3B82F6";
  if (progressRatio >= 1.15) {
    status = "Ahead of Schedule";
    color = "#16A34A";
  } else if (progressRatio < 0.85) {
    status = "Behind Schedule";
    color = "#EA580C";
  }
  return { status, needed, color };
}


// Shared progress colours (same on every dashboard).
const PROGRESS_COLOR = PROGRESS_COLORS;

function KPICard({
  label,
  insight,
  value,
  femalePct,
  malePct,
  info,
  Icon,
  href,
  secondaryText,
  yoy,
  progress,
  progressTarget,
  detail,
  progressLabel,
  paceStatus,
  paceColor,
  secondaryTextColor,
  programmeText,
}: {
  label: string;
  value: number | string;
  femalePct?: number;
  malePct?: number;
  info?: string;
  Icon?: React.ComponentType<any>;
  href?: string;
  secondaryText?: string;
  yoy?: number;
  progress?: number;
  progressTarget?: number;
  detail?: string;
  progressLabel?: string;
  paceStatus?: string;
  paceColor?: string;
  secondaryTextColor?: string;
  programmeText?: string;
  insight?: ProgressInsight;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      className="chii-kpi"
      style={{
        backgroundColor: "#fff",
        borderRadius: 10,
        border: "1px solid #E5E7EB",
        borderLeft: `5px solid ${HEADER_NAVY}`,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 140,
        padding: "12px 14px",
        transition: "all 200ms ease",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = "#f9fafb";
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.08)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = "#fff";
        e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.06)";
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 3, marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2, flex: 1, minWidth: 0 }}>
          <p className="chii-kpi-label" style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.03em", color: "#06241A", lineHeight: 1.1, margin: 0 }}>{label}</p>
          {info && (
            <div style={{ position: "relative", flexShrink: 0, cursor: "pointer" }}>
              <button
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                style={{ display: "flex", cursor: "pointer", background: "none", padding: 0, width: 11, height: 11, borderRadius: "50%", backgroundColor: "#E5E7EB", border: "1px solid #D1D5DB", alignItems: "center", justifyContent: "center", fontSize: 7, fontWeight: 800, color: HEADER_NAVY, lineHeight: 1 }}
              >
                i
              </button>
              {showTooltip && (
                <div style={{position: "absolute", top: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "#fff", color: "#111", fontSize: 10.5, lineHeight: 1.55, padding: "9px 12px", borderRadius: 7, width: 200, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: "1px solid #E5E7EB", zIndex: 50, pointerEvents: "none", textAlign: "center"}}>
                  {info}
                </div>
              )}
            </div>
          )}
        </div>
        {href ? (
          <Link href={href} style={{ display: "flex", cursor: "pointer", flexShrink: 0, transition: "all 200ms ease" }}>
            <ChevronRight size={16} color={HEADER_NAVY} style={{ flexShrink: 0 }} />
          </Link>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flex: 1 }}>
        {Icon && <Icon size={16} color={HEADER_NAVY} style={{ flexShrink: 0, strokeWidth: 2 }} />}
        <p className="chii-kpi-value" style={{ fontSize: value === "In coming data" ? 13 : 28, fontWeight: 800, color: HEADER_NAVY, lineHeight: 1, margin: 0 }}>
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
      </div>

      {paceStatus ? (
        <p style={{ fontSize: 10, fontWeight: 700, color: paceColor, lineHeight: 1, marginBottom: 4, display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 11, fontWeight: 800 }}>●</span>
          <span>{paceStatus}</span>
        </p>
      ) : yoy !== undefined && yoy !== null && (
        <p style={{ fontSize: 10, fontWeight: 700, color: yoy >= 0 ? "#16A34A" : "#DC2626", lineHeight: 1, marginBottom: 4, display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 12 }}>{yoy >= 0 ? "↑" : "↓"}</span>
          <span>{Math.abs(yoy)}% vs last year</span>
        </p>
      )}

      {insight ? (
        <div style={{ marginBottom: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2, alignItems: "center" }}>
            <span style={{ fontSize: 9, fontWeight: 700, color: HEADER_NAVY, textAlign: "right" }}>{insight.caption}</span>
          </div>
          {insight.barPct != null && (
            <div style={{ width: "100%", height: 6, backgroundColor: "#E5E7EB", borderRadius: 2, overflow: "hidden" }}>
              <div style={{ height: "100%", backgroundColor: PROGRESS_COLOR[insight.status], width: `${insight.barPct}%`, transition: "width 300ms ease" }} />
            </div>
          )}
        </div>
      ) : (() => {
        const hasProgress = progress != null && progressTarget != null && progressTarget > 0;
        return (
          <div style={{ marginBottom: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2, alignItems: "center" }}>
              <span style={{ fontSize: 9, fontWeight: 700, color: HEADER_NAVY, textAlign: "right" }}>
                {progressLabel ? progressLabel : hasProgress ? `${Math.round((progress / progressTarget) * 100)}% of ${progressTarget.toLocaleString()}` : "In coming data"}
              </span>
            </div>
            <div style={{ width: "100%", height: 6, backgroundColor: "#E5E7EB", borderRadius: 2, overflow: "hidden" }}>
              <div style={{ height: "100%", backgroundColor: "#16A34A", width: hasProgress ? `${Math.min((progress / progressTarget) * 100, 100)}%` : "0%", transition: "width 200ms ease" }} />
            </div>
          </div>
        );
      })()}

      <div style={{ display: "flex", gap: 3, paddingTop: 4, justifyContent: "flex-start", alignItems: "center", minHeight: 14, flexWrap: "nowrap", overflow: "visible" }}>
        {femalePct !== undefined ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 1 }}>
              <svg width="11" height="11" viewBox="0 0 24 24" aria-label="Female">
                <circle cx="12" cy="4.5" r="3.5" fill={RED_FEMALE} />
                <path d="M8.5 9.5h7l2.5 11h-2.6l-.6 3.5h-4.6l-.6-3.5H6z" fill={RED_FEMALE} />
              </svg>
              <span style={{ fontSize: 10, fontWeight: 600, color: "#6B7280" }}>{femalePct}%</span>
            </div>
            {malePct !== undefined && (
              <div style={{ display: "flex", alignItems: "center", gap: 1 }}>
                <svg width="11" height="11" viewBox="0 0 24 24" aria-label="Male">
                  <circle cx="12" cy="4.5" r="3.5" fill={BLUE_MALE} />
                  <path d="M7.5 9h9a2 2 0 0 1 2 2v6.5h-2.2V23h-4.6v-5.5h-1.2V23H7.5v-7.5H5.5V11a2 2 0 0 1 2-2z" fill={BLUE_MALE} />
                </svg>
                <span style={{ fontSize: 10, fontWeight: 600, color: "#6B7280" }}>{malePct}%</span>
              </div>
            )}
            {programmeText && (
              <>
                <span style={{ fontSize: 8, fontWeight: 500, color: "#D1D5DB" }}>·</span>
                <span style={{ fontSize: 9, fontWeight: 600, color: "#6B7280", whiteSpace: "nowrap" }}>{programmeText}</span>
              </>
            )}
          </>
        ) : (
          <p style={{ fontSize: 9, fontWeight: 600, color: secondaryTextColor || "#6B7280", lineHeight: 1.2, margin: 0, textAlign: "center" }}>
            {secondaryText}
          </p>
        )}
      </div>
    </div>
  );
}

type MapCountry = {
  country: string;
  missionStudents: number | null;
  interventions: Record<string, number>;
  shares: Record<string, number | null>;
};

type MapData = {
  countries: MapCountry[];
  totals: Record<string, number>;
  unreported: Record<string, number>;
};

// Programme columns in the map popup, matching the intervention names in the database.

// Marker size and label: Mission Students when the workbook has it, otherwise the programme total.
const markerCount = (c: MapCountry) =>
  c.missionStudents ?? Object.values(c.interventions).reduce((sum, v) => sum + v, 0);

const POPUP_W = 330;

function MapContainer({
  countries,
  totals,
  unreported,
}: {
  countries: MapCountry[];
  totals: Record<string, number>;
  unreported: Record<string, number>;
}) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<any>(null);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const mapReady = useRef(false);

  // Draws one marker per country with participants. Runs once the map has loaded.
  const drawMarkers = (list: MapCountry[]) => {
    if (!map.current || !mapReady.current) return;
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];
    list.filter(c => markerCount(c) > 0).forEach(c => {
      const country = c.country;
      const count = markerCount(c);
      const coords = COUNTRY_COORDS[country];
      if (!coords) return;

      const el = document.createElement("div");
      const size = Math.min(8 + Math.log(count) * 2, 16) * 2;

      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.borderRadius = "50%";
      el.style.background = "#479BD6";
      el.style.border = "3px solid white";
      el.style.cursor = "pointer";
      el.style.boxShadow = "0 2px 10px rgba(71, 155, 214, 0.5)";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.fontSize = "11px";
      el.style.fontWeight = "700";
      el.style.color = "white";
      el.style.transition = "all 200ms ease";
      el.textContent = count.toString();

      const marker = new mapboxgl.Marker({ element: el }).setLngLat([coords[1], coords[0]]).addTo(map.current!);
      markersRef.current.push(marker);

      el.addEventListener("click", () => {
        const point = map.current!.project([coords[1], coords[0]]);
        map.current!.flyTo({ center: [coords[1], coords[0]], zoom: 4, duration: 1000 });
        setSelectedCountry(c);
        // Keep the pop-up inside the map so it never slides under the cards beside it.
        const box = mapContainer.current!.getBoundingClientRect();
        setPopupPos({
          top: Math.max(10, Math.min(point.y + 20, box.height - 230)),
          left: Math.max(10, Math.min(point.x + 20, box.width - POPUP_W - 10)),
        });
      });

      el.addEventListener("mouseenter", () => {
        el.style.opacity = "0.8";
        el.style.filter = "brightness(1.2)";
      });

      el.addEventListener("mouseleave", () => {
        el.style.opacity = "1";
        el.style.filter = "brightness(1)";
      });
    });
  };

  const countriesRef = useRef<MapCountry[]>(countries);
  useEffect(() => {
    countriesRef.current = countries;
    drawMarkers(countries);
  }, [countries]);

  useEffect(() => {
    if (!mapContainer.current) return;
    // Development mounts effects twice; a cancelled run must not create a second map.
    let cancelled = false;

    const initMap = async () => {
      await initMapboxToken();

      if (cancelled || !mapContainer.current) return;

      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/dark-v11",
        center: [20, 0],
        zoom: 3.2,
        attributionControl: false,
        cooperativeGestures: true,
      });
      // Zoom in / out buttons (top right; Reset sits top left).
      map.current.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

      map.current.on("style.load", () => {
        mapReady.current = true;
        drawMarkers(countriesRef.current);
      });
    };

    initMap();

    return () => {
      cancelled = true;
      mapReady.current = false;
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={mapContainer} style={{ width: "100%", height: "100%", borderRadius: 10, border: "1px solid #E5E7EB", overflow: "hidden" }} />

      {selectedCountry && popupPos && (() => {
        const c = selectedCountry as MapCountry;
        // Only programmes with a number for this country get a row; the rest are named once below.
        // Programmes come from the map rows: every programme any country has a row for.
        const MAP_PROGRAMMES = Array.from(new Set(countries.flatMap(k => Object.keys(k.interventions ?? {}))));
        const withData = MAP_PROGRAMMES.filter(p => c.interventions[p] !== undefined && c.interventions[p] !== null);
        const missing = MAP_PROGRAMMES.filter(p => !withData.includes(p));
        return (
          <div style={{ position: "absolute", top: popupPos.top, left: popupPos.left, backgroundColor: "#fff", borderRadius: 10, padding: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.15)", border: "1px solid #E5E7EB", width: POPUP_W, maxWidth: "calc(100% - 20px)", boxSizing: "border-box", zIndex: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: HEADER_NAVY }}>{c.country}</h2>
                <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", gap: 6 }}>
                  {c.missionStudents === null
                    ? <span style={{ fontSize: 11, fontStyle: "italic", color: "#9CA3AF" }}>No mission student data yet</span>
                    : <>
                        <span style={{ fontSize: 20, fontWeight: 800, color: HEADER_NAVY, lineHeight: 1 }}>{c.missionStudents.toLocaleString()}</span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.04em" }}>mission students</span>
                      </>}
                </div>
              </div>
              <button onClick={() => { setSelectedCountry(null); setPopupPos(null); }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "#9CA3AF", padding: 0, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>

            {withData.length > 0 ? (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #E5E7EB" }}>
                    <th style={{ textAlign: "left", padding: "4px 0", fontWeight: 600, color: "#6B7280", fontSize: 10 }}>Programme</th>
                    <th style={{ textAlign: "center", padding: "4px 6px", fontWeight: 600, color: "#6B7280", fontSize: 10 }}>Participants</th>
                    <th style={{ textAlign: "center", padding: "4px 0", fontWeight: 600, color: "#6B7280", fontSize: 10 }} title="Participants from this country as a share of its mission students">% of mission students</th>
                  </tr>
                </thead>
                <tbody>
                  {withData.map(p => {
                    // Calculated by /api/hemp-map: participants ÷ the country's mission students.
                    const share = c.shares?.[p];
                    return (
                      <tr key={p} style={{ borderBottom: "1px solid #F3F4F6" }}>
                        <td style={{ padding: "6px 0", color: HEADER_NAVY, fontWeight: 600 }}>{p}</td>
                        <td style={{ padding: "6px 6px", color: HEADER_NAVY, fontWeight: 500, textAlign: "center" }}>{c.interventions[p].toLocaleString()}</td>
                        <td style={{ padding: "6px 0", textAlign: "center" }}>
                          {share === undefined || share === null
                            ? <span style={{ color: "#9CA3AF", fontStyle: "italic" }}>n/a</span>
                            : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                <div style={{ width: 50, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", overflow: "hidden" }}>
                                  <div style={{ width: `${Math.min(share, 100)}%`, height: "100%", backgroundColor: "#479BD6" }} />
                                </div>
                                <span style={{ color: HEADER_NAVY, fontWeight: 700, minWidth: 38, textAlign: "left" }}>{share.toFixed(1)}%</span>
                              </div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p style={{ margin: 0, fontSize: 11, fontStyle: "italic", color: "#9CA3AF" }}>No programme participants recorded for this country yet.</p>
            )}

            {withData.length > 0 && missing.length > 0 && (
              <p style={{ margin: "8px 0 0", fontSize: 10, color: "#9CA3AF" }}>No data yet for {missing.join(", ")}.</p>
            )}
          </div>
        );
      })()}

      <button
        onClick={() => {
          if (map.current) {
            map.current.flyTo({ center: [20, 0], zoom: 3.2, duration: 1000 });
            setSelectedCountry(null);
          }
        }}
        title="Reset map view"
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          zIndex: 500,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 11.5,
          fontWeight: 700,
          color: HEADER_NAVY,
          backgroundColor: "#fff",
          border: "1px solid #E5E7EB",
          borderRadius: 8,
          padding: "6px 11px",
          cursor: "pointer",
          boxShadow: "0 1px 4px rgba(0,0,0,0.18)"
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        Reset
      </button>
    </div>
  );
}

/** Phones (≤640px) get the same At a Glance layout as the Executive dashboard. */
function usePhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone;
}

const GLANCE_GROUPS = ["Mission Students", "HEMP Engagement"] as const;

export default function HEMPPage() {
  const phone = usePhone();
  const [glanceTab, setGlanceTab] = useState(0);
  const dataSource = useDataSource("HEMP");
  const syncedAt = useSyncedAt("HEMP");
  // Period filter: Cumulative Total shows the cumulative figures against the overall targets;
  // a year or half shows that period's figures against that period's targets.
  const [period, setPeriod] = useState(ALL_PERIODS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Fetch headline data from Supabase
  const { data: headlineResult, loading, error } = useDashboardData(
    () => fetch(`/api/hemp-section/At%20a%20Glance${periodQuery(period)}`).then(r => r.json()),
    [period]
  );
  const headlines = headlineResult?.headlines;
  const headlineValue = (metric: string): number | null => headlines?.find((h: any) => h.metric === metric)?.value ?? null;
  const { data: workshopResult } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Career%20Workshops${periodQuery(period, "&")}`).then(r => r.json()),
    [period]
  );
  const workshopParticipants = workshopResult?.headlines?.find((h: any) => h.metric === "Total Participants")?.value ?? null;
  const { data: mapData } = useDashboardData<MapData>(
    () => fetch('/api/hemp-map').then(r => r.json()),
    []
  );
  // Insight cards are calculated from the synced data for the chosen period (src/lib/hemp-insights.ts).
  const { data: insightResult } = useDashboardData(
    () => fetch(`/api/hemp-insights${periodQuery(period)}`).then(r => r.json()),
    [period]
  );
  // Live progress against target for the stat cards, from v_progress (At a Glance rows).
  const progressRows = useProgress("HEMP", undefined, undefined, undefined, period);
  const INSIGHT_ACCENTS = ["#042C53", "#16A34A", "#3B82F6", "#9333EA"];
  const insightRows: any[] = insightResult?.insights ?? [];
  const insights = insightRows.length > 0
    ? insightRows.map((row: any, i: number) => ({
        title: row.title,
        figure: row.figure ?? null,
        detail: row.detail,
        copy: row.copy,
        accentColor: INSIGHT_ACCENTS[i % INSIGHT_ACCENTS.length],
      }))
    : [{ title: "In coming data", figure: null, detail: "", copy: "", accentColor: "#9CA3AF" }];

  const totalStudents = headlineValue("Total Students Reached");
  const femaleStudentsPct = headlineValue("Female %");
  const maleStudentsPct = headlineValue("Male %");
  const inclusionReachValue = headlineValue("Inclusion Reach");

  const uniqueHempStudents = null as number | null;

  const byInclusion = {
    pwd: missionStudents.filter(s => s.disability === "Yes").length,
    refugee: missionStudents.filter(s => s.humanitarianStatus === "Refugee").length,
  };

  const byAcademicStanding = {
    excellent: missionStudents.filter(s => s.academicStanding === "excellent").length,
    good: missionStudents.filter(s => s.academicStanding === "good").length,
    atRisk: missionStudents.filter(s => s.academicStanding === "at-risk").length,
  };

  const byEnrollmentStatus = {
    active: missionStudents.filter(s => s.enrollmentStatus === "active").length,
    completed: missionStudents.filter(s => s.enrollmentStatus === "completed").length,
  };

  // Calculate female % for HEMP activities
  const careerWorkshopsParticipants = hempParticipations.filter(p => p.activity === "Career Workshops");
  const careerWorkshopsCount: number | null = workshopParticipants;
  const careerWorkshopsFemale = careerWorkshopsParticipants.filter(p => {
    const student = missionStudents.find(s => s.id === p.studentId);
    return student?.gender === "Female";
  }).length;
  const careerWorkshopsFemalePercent = careerWorkshopsCount ? Math.round((careerWorkshopsFemale / careerWorkshopsCount) * 100) : null;

  const internshipsParticipants = hempParticipations.filter(p => p.activity === "Internships");
  const internshipsCount: number | null = null;
  const internshipsFemale = internshipsParticipants.filter(p => {
    const student = missionStudents.find(s => s.id === p.studentId);
    return student?.gender === "Female";
  }).length;
  const internshipsFemalePercent = internshipsCount ? Math.round((internshipsFemale / internshipsCount) * 100) : null;

  const sieParticipants = hempParticipations.filter(p => p.activity === "Student Immersive Experience");
  const sieCount: number | null = null;
  const sieFemale = sieParticipants.filter(p => {
    const student = missionStudents.find(s => s.id === p.studentId);
    return student?.gender === "Female";
  }).length;
  const sieFemalePercent = sieCount ? Math.round((sieFemale / sieCount) * 100) : null;

  const coursesParticipants = hempParticipations.filter(p => p.activity === "Courses");
  const coursesCount: number | null = null;
  const coursesFemale = coursesParticipants.filter(p => {
    const student = missionStudents.find(s => s.id === p.studentId);
    return student?.gender === "Female";
  }).length;
  const coursesFemalePercent = coursesCount ? Math.round((coursesFemale / coursesCount) * 100) : null;

  const studentsByCountry = new Map<string, number>();
  missionStudents.forEach(s => {
    studentsByCountry.set(s.countryOfResidence, (studentsByCountry.get(s.countryOfResidence) || 0) + 1);
  });

  const countries = headlineValue("Countries Reached");

  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);


  if (error) {
    return (
      <div style={{ backgroundColor: "#f8fafc", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 16, color: "#d32f2f" }}>Failed to load data: {error}</p>
        </div>
      </div>
    );
  }

  const filterControl = (
    <div style={{ position: "relative" }}>
      <FilterButton activeFilterCount={period === ALL_PERIODS ? 0 : 1} isOpen={filtersOpen} onClick={() => setFiltersOpen(o => !o)} />
      <FilterDropdown isOpen={filtersOpen} onResetFilters={() => setPeriod(ALL_PERIODS)}>
        <PeriodPicker value={period} onChange={setPeriod} accent="#14306B" dark="#0E2A5C" border="rgba(20,48,107,0.12)" />
      </FilterDropdown>
    </div>
  );
  // Phones show one card group at a time, picked with the section pills.
  const groupStyle = (i: number): React.CSSProperties => (phone && glanceTab !== i ? { display: "none" } : {});

  return (
    <div style={{ backgroundColor: "#f8fafc", minHeight: "100vh" }}>
      <PortalNav portal="hemp" />

      {/* Header */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-2">
        <header style={{ position: "relative", overflow: "hidden", backgroundColor: HEADER_NAVY, borderRadius: 12, minHeight: 120, display: "flex", alignItems: "center" }}>
          <HeaderDesign />
          <div className="chii-header-text px-5 sm:px-6 py-3.5 sm:py-6" style={{ position: "relative", zIndex: 10, width: "100%" }}>
            <div style={{ textAlign: "center" }}>
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}><span className="chii-long">CHII Health Missions and HEMP Programme Dashboard</span><span className="chii-short">HEMP At a Glance</span></h1>
              <p className="chii-header-sub text-[12px] sm:text-[13px] mt-1 sm:mt-2 font-medium" style={{ color: "rgba(215,225,245,0.8)" }}>
                Programme reach across Africa
              </p>
              <div className="chii-meta-row mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px]" style={{ color: "rgba(215,225,245,0.5)" }}>
                <span className="chii-meta-optional"><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Data source:</span> {dataSource}</span>
                <span aria-hidden="true" className="chii-meta-sep">·</span>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Period:</span> {periodText(period)}</span>
                <span aria-hidden="true" className="chii-meta-sep">·</span>
                <span className="chii-meta-optional">{countries === null ? "In coming data" : `${countries} countries active`}</span>
                <span aria-hidden="true" className="chii-meta-sep">·</span>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Last updated:</span> {syncedAt}</span>
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* Stats Cards Section */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-10 py-5 sm:py-7">
        {/* Period filter, same two-step picker as the other HEMP pages (on phones it sits beside "Where we reach") */}
        {!phone && <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>{filterControl}</div>}
        {/* Phones: a map preview that opens the full map page */}
        {phone && (
          <div style={{ marginBottom: 18 }}>
            <div className="chii-glance-mapbar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary, #111827)" }}>Where we reach</h2>
                <p style={{ fontSize: 11.5, color: "#6B7280" }}>Tap the map to explore by country</p>
              </div>
              {filterControl}
            </div>
            <PhoneMap variant="preview" layers={hempMapLayers(mapData)} href="/hemp/map" unit="students"
              headlines={{ students: { total: totalStudents, countries } }} />

            {/* The standard section filter pills; they name the group, so no section title below */}
            <div className="chii-section-pills" style={{ display: "flex", gap: 8, marginTop: 18 }}>
              {GLANCE_GROUPS.map((g, i) => {
                const on = glanceTab === i;
                return (
                  <button key={g} onClick={() => setGlanceTab(i)} aria-pressed={on}
                    style={{ border: `1px solid ${on ? HEADER_NAVY : "rgba(16,44,94,0.18)"}`, backgroundColor: on ? HEADER_NAVY : "white", color: on ? "white" : HEADER_NAVY, cursor: "pointer" }}>
                    {g}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="chii-glance-grid" style={{ display: "grid", gridTemplateColumns: "220px minmax(0, 1fr) 220px", gap: 24, alignItems: "end", overflowX: "hidden" }}>

          {/* Left Column: Mission Students */}
          <div style={{ display: "flex", flexDirection: "column", height: "100%", ...groupStyle(0) }}>
            <h2 className="chii-glance-heading" style={{ fontSize: 11, fontWeight: 800, color: HEADER_NAVY, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 14, flexShrink: 0, textAlign: "left" }}>Mission Students</h2>
            <div className="chii-glance-cards" style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1, justifyContent: "space-between" }}>
              <KPICard
                label="Total Students Reached"
                insight={progressInsight(progressFor(progressRows, "Total Students Reached"))}
                value={totalStudents ?? "In coming data"}
                info="Active health professions students."
                Icon={Users}
              />
              <KPICard
                label="Female %"
                insight={progressInsight(progressFor(progressRows, "Female %"))}
                value={(() => { const v = headlineValue("Female %"); return v === null ? "In coming data" : `${v}%`; })()}
                info="Share of enrolled students who are female."
                Icon={Users}
              />
              <KPICard
                label="Countries Reached"
                insight={progressInsight(progressFor(progressRows, "Countries Reached"))}
                value={countries ?? "In coming data"}
                info="Geographic distribution across Africa."
                Icon={Users}
              />
              <KPICard
                label="Employment Rate"
                insight={progressInsight(progressFor(progressRows, "Employment Rate"))}
                value={(() => { const v = headlineValue("Employment Rate"); return v === null ? "In coming data" : `${v}%`; })()}
                info="Graduates securing employment or self-employment."
                Icon={Briefcase}
              />
              <KPICard
                label="Students w/ Ventures"
                insight={progressInsight(progressFor(progressRows, "Students w/ Ventures"))}
                value={headlineValue("Students with ventures") ?? "In coming data"}
                info="Founders or co-founders of health ventures."
                Icon={Zap}
              />
              <KPICard
                label="Inclusion Reach"
                insight={progressInsight(progressFor(progressRows, "Inclusion Reach"))}
                value={(() => { const v = headlineValue("Inclusion Reach"); return v === null ? "In coming data" : `${Math.round(v * 10) / 10}%`; })()}
                info="Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once."
                Icon={Accessibility}
              />
            </div>
          </div>

          {/* Center Column: Map */}
          <div className="chii-glance-map" style={{ display: "flex", flexDirection: "column", height: "100%", flex: 1 }}>
            <MapContainer countries={mapData?.countries ?? []} totals={mapData?.totals ?? {}} unreported={mapData?.unreported ?? {}} />
          </div>

          {/* Right Column: HEMP Engagement */}
          <div style={{ display: "flex", flexDirection: "column", height: "100%", ...groupStyle(1) }}>
            <h2 className="chii-glance-heading" style={{ fontSize: 11, fontWeight: 800, color: HEADER_NAVY, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 14, flexShrink: 0, textAlign: "left" }}>HEMP Engagement</h2>
            <div className="chii-glance-cards" style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1, justifyContent: "space-between" }}>
              <KPICard
                label="HEMP Engagement Rate"
                insight={progressInsight(progressFor(progressRows, "HEMP Engagement Rate"))}
                value={(() => { const v = headlineValue("HEMP engagement rate"); return v === null ? "In coming data" : `${v}%`; })()}
                info="Students engaged in at least one HEMP activity."
                Icon={Briefcase}
              />
              <KPICard
                label="Career Exposure"
                insight={progressInsight(progressFor(progressRows, "Career Exposure"))}
                value={headlineValue("Career Exposure") ?? "In coming data"}
                info="Exposure events and workshop participation toward 2030 target."
                Icon={BookOpen}
                href="/hemp/career-workshops#participants-by-health-interest"
              />
              <KPICard
                label="Internships"
                insight={progressInsight(progressFor(progressRows, "Internships"))}
                value={headlineValue("Internships") ?? "In coming data"}
                info="Internship placements toward 2030 target."
                Icon={Briefcase}
                href="/hemp/internships#interns-per-window"
              />
              <KPICard
                label="SIE Placements"
                insight={progressInsight(progressFor(progressRows, "SIE Placements"))}
                value={headlineValue("SIE placements") ?? "In coming data"}
                info="SIE programme placements toward 2030 target."
                Icon={TrendingUp}
                href="/hemp/sie#sie-funnel"
              />
              <KPICard
                label="Courses"
                insight={progressInsight(progressFor(progressRows, "Courses"))}
                value={headlineValue("Courses") ?? "In coming data"}
                info="Course enrollments toward 2030 target."
                Icon={BookOpen}
                href="/hemp/course#enrolment-funnel"
              />
              <KPICard
                label="Event Registrations"
                insight={progressInsight(progressFor(progressRows, "Event Registrations"))}
                value={headlineValue("Event Registrations") ?? "In coming data"}
                info="Registrations for HEMP events."
                Icon={Users}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Insights Section (phones: a stacked list, as on the Executive dashboard) */}
      {phone && (
        <div className="px-4" style={{ marginTop: 6 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary, #111827)", marginBottom: 8 }}>Key insights</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {insights.map((insight, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 12, border: "1px solid #E5E7EB", borderLeft: `4px solid ${["#042C53", "#16A34A", "#3B82F6", "#9333EA"][i % 4]}`, padding: "10px 12px" }}>
                <p style={{ fontSize: insight.figure === null ? 11 : 19, fontWeight: 800, color: "#042C53", lineHeight: 1.1, minWidth: 58, flexShrink: 0 }}>{insight.figure ?? "In coming data"}</p>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#042C53", lineHeight: 1.25 }}>{insight.title}</p>
                  {insight.detail && <p style={{ fontSize: 10.5, fontWeight: 500, color: "#6B7280", marginTop: 2, lineHeight: 1.35 }}>{insight.detail}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {!phone && (
      <div className="max-w-[1600px] mx-auto px-10" style={{ marginTop: 24, marginBottom: 0 }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 0,
          backgroundColor: "#fff",
          borderRadius: 10,
          border: "1px solid #E5E7EB",
          padding: "20px 0",
          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
          transition: "all 200ms ease",
          overflow: "hidden",
          backgroundImage: "linear-gradient(to right, #042C53 0%, #042C53 25%, #16A34A 25%, #16A34A 50%, #3B82F6 50%, #3B82F6 75%, #9333EA 75%, #9333EA 100%)",
          backgroundSize: "100% 5px",
          backgroundPosition: "0 0",
          backgroundRepeat: "no-repeat"
        }}>
          {insights.map((insight, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
                padding: "0 16px",
                position: "relative",
                textAlign: "center",
                borderRight: i < 3 ? "1px solid #E5E7EB" : "none"
              }}
            >
              <p style={{ fontSize: insight.figure === null ? 14 : 32, fontWeight: 800, color: "#042C53", lineHeight: 1, margin: 0, marginTop: 8 }}>
                {insight.figure ?? "In coming data"}
              </p>
              <p style={{ fontSize: 13, fontWeight: 700, color: "#042C53", lineHeight: 1.2, margin: 0 }}>
                {insight.title}
              </p>
              <p style={{ fontSize: 11, fontWeight: 500, color: "#6B7280", lineHeight: 1.3, margin: 0 }}>
                {insight.detail}
              </p>
              <p style={{ fontSize: 11, color: "#6B7280", lineHeight: 1.4, margin: 0, marginBottom: 8 }}>
                {insight.copy}
              </p>
            </div>
          ))}
        </div>
      </div>

      )}

      <div className="max-w-[1600px] mx-auto px-10" style={{ paddingTop: 16, paddingBottom: 16 }}>
        {/* Footer placeholder */}
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-10">
        <FeaturedImpactStory footer dataSynced={syncedAt} dataSource={dataSource} period={periodText(period)} />
      </div>
    </div>
  );
}

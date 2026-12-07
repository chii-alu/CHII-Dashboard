"use client";
import React, { useState, useEffect, useRef, type ComponentType, createContext, useContext } from "react";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import { Info, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import HeaderDesign from "@/components/layout/header-design";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import { MetadataHeader } from "@/components/MetadataHeader";
import { COUNTRY_COORDS } from "@/lib/country-coords";
import { useCountUp } from "@/components/ui/stat-kpi-card";
import { getHeadlines } from "@/lib/dashboardData";
import { useDashboardData } from "@/hooks/useDashboardData";
import { createClient } from "@/lib/supabase-client";
import { FilterSelect } from "@/components/ui/executive";
import { FILTER_YEARS, PERIOD_SELECT_OPTIONS, inPeriod, periodQuery, periodText, periodHasTargets } from "@/lib/filter-years";
import { useProgress } from "@/hooks/useProgress";
import { isMetric } from "@/lib/progressLabels";
import { progressInsight, type ProgressInsight, type ProgressStatus, PROGRESS_COLORS } from "@/lib/progressInsight";
import { Users, BookOpen, Briefcase, TrendingUp, Zap, Target, Award, MessageCircle } from "lucide-react";

let mapboxTokenReady = false;
const initMapboxToken = async () => {
  if (mapboxTokenReady) return;
  try {
    console.log("[AtAGlance] Fetching Mapbox token from API...");
    const response = await fetch("/api/mapbox-token");

    if (!response.ok) {
      const error = await response.json();
      console.error("[AtAGlance] API error:", error);
      throw new Error(`API error: ${error.error}`);
    }

    const data = await response.json();
    console.log("[AtAGlance] Token received, setting accessToken");
    mapboxgl.accessToken = data.token;
    mapboxTokenReady = true;
    console.log("[AtAGlance] Mapbox token ready");
  } catch (error) {
    console.error("[AtAGlance] Failed to fetch Mapbox token:", error);
    throw error;
  }
};

/* ─ Colors ─ */
const HEADER_NAVY = "#102C5E"; // Primary brand navy (from header)
const RED_FEMALE = "#DC2626"; // Female red
const BLUE_MALE = "#479BD6"; // Male blue
const GREEN_UP = "#16A34A"; // Green for positive YoY
const RED_DOWN = "#DC2626"; // Red for negative YoY

/* ─ Country Coordinates ─ */


const shownValue = (v: number | null) => (v === null ? "In coming data" : v.toLocaleString());
const shownPct = (v: number | null) => (v === null ? "In coming data" : `${v}%`);
const femalePctOf = (row: any): number | null => {
  if (!row || row.female == null) return null;
  if (!row.value) return 0;
  return Math.round((row.female / row.value) * 1000) / 10;
};

/* ─ Map Container Component ─ */
const POPUP_W = 340;
function MapContainer({
  mapContainer,
  map,
  countryData,
  outreachData,
  youthData,
  wageData,
  entrepreneurshipData,
  furtherEducationData
}: {
  mapContainer: React.RefObject<HTMLDivElement>;
  map: React.MutableRefObject<any>;
  countryData: Map<string, number>;
  outreachData: any[];
  youthData: any[];
  wageData: any[];
  entrepreneurshipData: any[];
  furtherEducationData: any[];
}) {
  const [selectedCountry, setSelectedCountry] = useState<{ name: string; count: number; outreach: number | null; outreachPct: number | null; youthInWork: number | null; youthPct: number | null; wageEmployment: number | null; wagePct: number | null; entrepreneurs: number | null; entrepreneurPct: number | null; furtherEducation: number | null; educationPct: number | null; lng: number; lat: number } | null>(null);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);

  const handleReset = () => {
    map.current?.flyTo({
      center: [20, 0],
      zoom: 3.2,
      duration: 1000
    });
    setSelectedCountry(null);
  };

  const dataKey = JSON.stringify([Array.from(countryData.entries()), outreachData, youthData, wageData, entrepreneurshipData, furtherEducationData]);

  useEffect(() => {
    if (!mapContainer.current) return;
    let cancelled = false;

    const initMap = async () => {
      if (!mapContainer.current) return;

      await initMapboxToken();

      if (cancelled || !mapContainer.current) return;

      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/dark-v11",
        center: [20, 0],
        zoom: 3.2,
        attributionControl: false,
        cooperativeGestures: true
      });

      setTimeout(() => {
        map.current?.resize();
      }, 100);

      const resizeObserver = new ResizeObserver(() => {
        map.current?.resize();
      });
      resizeObserver.observe(mapContainer.current);

      map.current.on("style.load", () => {
        // Convert countryData to array and create markers with real coordinates
        const countries = Array.from(countryData.entries())
          .filter(([country]) => COUNTRY_COORDS[country])
          .map(([country, count]) => {
            const coords = COUNTRY_COORDS[country];
            return {
              country,
              count,
              lat: coords[0],
              lng: coords[1]
            };
          });

        countries.forEach(({ country, count, lat, lng }) => {
          // Create marker element with dynamic sizing
          const el = document.createElement("div");
          const size = Math.min(8 + Math.log(Math.max(count, 1)) * 2, 16) * 2;

          el.style.width = `${size}px`;
          el.style.height = `${size}px`;
          el.style.borderRadius = "50%";
          el.style.background = "#479BD6";
          el.style.border = "3px solid white";
          el.style.cursor = "pointer";
          el.style.boxShadow = "0 2px 10px rgba(71, 155, 214, 0.5), 0 0 0 2px #479BD6";
          el.style.display = "flex";
          el.style.alignItems = "center";
          el.style.justifyContent = "center";
          el.style.fontSize = "11px";
          el.style.fontWeight = "700";
          el.style.color = "white";
          el.style.transition = "all 200ms ease";
          el.style.pointerEvents = "auto";
          el.style.userSelect = "none";
          el.textContent = count.toString();

          // Get actual data from Supabase for each intervention by country
          const outreachCountryData = outreachData?.find(d => d.country === country);
          const youthCountryData = youthData?.find(d => d.country === country);
          const wageCountryData = wageData?.find(d => d.country === country);
          const entrepreneurCountryData = entrepreneurshipData?.find(d => d.country === country);
          const educationCountryData = furtherEducationData?.find(d => d.country === country);

          const outreachCount = outreachCountryData ? outreachCountryData.value : null;
          const youthCount = youthCountryData ? youthCountryData.value : null;
          const wageCount = wageCountryData ? wageCountryData.value : null;
          const entrepreneurCount = entrepreneurCountryData ? entrepreneurCountryData.value : null;
          const educationCount = educationCountryData ? educationCountryData.value : null;

          const outcomes = {
            outreach: { count: outreachCount },
            youthInWork: { count: youthCount },
            wageEmployment: { count: wageCount },
            entrepreneurs: { count: entrepreneurCount },
            furtherEducation: { count: educationCount }
          };

          const offsetY = Math.floor(-(size / 2 + 10));
          const popup = new mapboxgl.Popup({
            offset: [0, offsetY],
            closeButton: true,
            maxWidth: 320
          } as any);

          // Build HTML manually to avoid type issues
          const html = "<strong>" + country + "</strong><br><br>" +
            "Total: " + count + " beneficiaries<br><br>" +
            "Youth in Work: " + shownValue(outcomes.youthInWork.count) + "<br>" +
            "Wage Employment: " + shownValue(outcomes.wageEmployment.count) + "<br>" +
            "Enterprises: " + shownValue(outcomes.entrepreneurs.count) + "<br>" +
            "Further Education: " + shownValue(outcomes.furtherEducation.count);

          const marker = new mapboxgl.Marker({ element: el, draggable: false })
            .setLngLat([lng, lat])
            .addTo(map.current!);

          el.addEventListener("click", (e) => {
            e.stopPropagation();
            map.current!.flyTo({ center: [lng, lat], zoom: 4, duration: 1000 });

            // Calculate pixel position of the clicked location
            const canvas = map.current!.getCanvas();
            const point = map.current!.project([lng, lat]);

            setSelectedCountry({
              name: country,
              count,
              outreach: outcomes.outreach.count,
              youthInWork: outcomes.youthInWork.count,
              wageEmployment: outcomes.wageEmployment.count,
              entrepreneurs: outcomes.entrepreneurs.count,
              furtherEducation: outcomes.furtherEducation.count,
              outreachPct: femalePctOf(outreachCountryData),
              youthPct: femalePctOf(youthCountryData),
              wagePct: femalePctOf(wageCountryData),
              entrepreneurPct: femalePctOf(entrepreneurCountryData),
              educationPct: femalePctOf(educationCountryData),
              lng,
              lat
            });

            // Keep the pop-up inside the map so it never slides under the cards beside it.
            const box = mapContainer.current!.getBoundingClientRect();
            setPopupPos({
              top: Math.max(10, Math.min(point.y + 20, box.height - 250)),
              left: Math.max(10, Math.min(point.x + 20, box.width - POPUP_W - 10))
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
      });

      return () => {
        resizeObserver.disconnect();
      };
    };

    initMap();

    return () => {
      cancelled = true;
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, [dataKey]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={mapContainer} style={{ width: "100%", height: "100%", borderRadius: 10, border: "1px solid var(--border-subtle)", overflow: "hidden", backgroundColor: "var(--bg-surface-raised)" }} />

      {selectedCountry && popupPos && (() => {
        const c = selectedCountry;
        const outcomes = [
          { label: "Outreach", value: c.outreach, female: c.outreachPct },
          { label: "Youth in Work", value: c.youthInWork, female: c.youthPct },
          { label: "Wage Employment", value: c.wageEmployment, female: c.wagePct },
          { label: "Enterprises", value: c.entrepreneurs, female: c.entrepreneurPct },
          { label: "Further Education", value: c.furtherEducation, female: c.educationPct },
        ];
        // Only outcomes with a number for this country get a row; the rest are named once below.
        const withData = outcomes.filter(o => o.value !== null && o.value !== undefined);
        const missing = outcomes.filter(o => o.value === null || o.value === undefined).map(o => o.label);
        const muted = { color: "var(--text-muted, #9CA3AF)" };
        return (
          <div style={{ position: "absolute", top: popupPos.top, left: popupPos.left, backgroundColor: "var(--bg-surface)", borderRadius: 10, padding: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.15)", border: "1px solid var(--border-subtle)", width: POPUP_W, maxWidth: "calc(100% - 20px)", boxSizing: "border-box", zIndex: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "var(--brand-secondary)" }}>{c.name}</h2>
                <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", gap: 6 }}>
                  <span style={{ fontSize: 20, fontWeight: 800, color: "var(--brand-secondary)", lineHeight: 1 }}>{c.count.toLocaleString()}</span>
                  <span style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>beneficiaries</span>
                </div>
              </div>
              <button onClick={() => { setSelectedCountry(null); setPopupPos(null); }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "var(--text-muted, #9CA3AF)", padding: 0, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>

            {withData.length > 0 ? (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <th style={{ textAlign: "left", padding: "4px 0", fontWeight: 600, color: "var(--text-secondary)", fontSize: 10 }}>Outcome</th>
                    <th style={{ textAlign: "center", padding: "4px 6px", fontWeight: 600, color: "var(--text-secondary)", fontSize: 10 }}>Beneficiaries</th>
                    <th style={{ textAlign: "center", padding: "4px 0", fontWeight: 600, color: "var(--text-secondary)", fontSize: 10 }}>Female %</th>
                  </tr>
                </thead>
                <tbody>
                  {withData.map(o => (
                    <tr key={o.label} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "6px 0", color: "var(--brand-secondary)", fontWeight: 600 }}>{o.label}</td>
                      <td style={{ padding: "6px 6px", color: "var(--text-primary)", fontWeight: 500, textAlign: "center" }}>{o.value!.toLocaleString()}</td>
                      <td style={{ padding: "6px 0", textAlign: "center" }}>
                        {o.female === null
                          ? <span style={{ ...muted, fontStyle: "italic" }}>n/a</span>
                          : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                              <div style={{ width: 50, height: 4, borderRadius: 2, backgroundColor: "var(--border-subtle)", overflow: "hidden" }}>
                                <div style={{ width: `${Math.min(o.female, 100)}%`, height: "100%", backgroundColor: RED_FEMALE }} />
                              </div>
                              <span style={{ color: "var(--brand-secondary)", fontWeight: 700, minWidth: 38, textAlign: "left" }}>{o.female}%</span>
                            </div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ margin: 0, fontSize: 11, fontStyle: "italic", ...muted }}>No outcome data recorded for this country yet.</p>
            )}

            {withData.length > 0 && missing.length > 0 && (
              <p style={{ margin: "8px 0 0", fontSize: 10, ...muted }}>No data yet for {missing.join(", ")}.</p>
            )}
          </div>
        );
      })()}

      <button
        onClick={handleReset}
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
          color: "var(--brand-primary)",
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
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

/* ─ KPI Card Component (Navy fill, like Outreach StatsKpiCard) ─ */
const KpiLoadingContext = createContext(false);
// The chosen year's progress for each card, keyed by At a Glance metric. Null when Cumulative Total is selected (no bars).
const YearProgressContext = createContext<Record<string, ProgressInsight> | null>(null);
// Shared progress colours (same on every dashboard).
const PROGRESS_COLOR = PROGRESS_COLORS;

function KPICard({
  label,
  value,
  yoy,
  femalePct,
  malePct,
  otherPct,
  info,
  Icon,
  href,
  secondaryText,
  metric,
}: {
  label: string;
  value: number | string | null;
  yoy?: number | null;
  femalePct?: number | null;
  malePct?: number | null;
  otherPct?: number;
  info?: string;
  Icon?: ComponentType<any>;
  href?: string;
  secondaryText?: string;
  /** The At a Glance metric this card shows; used to find its target for the chosen year. */
  metric?: string;
}) {
  const yearProgress = useContext(YearProgressContext);
  const progress = yearProgress && metric ? yearProgress[metric] ?? progressInsight(null) : null;
  const animated = useCountUp(typeof value === "number" ? value : 0);
  const kpiLoading = useContext(KpiLoadingContext);
  const [showTooltip, setShowTooltip] = useState(false);
  const LIGHT_BLUE = "#B5D4F4";

  return (
    <div
      style={{
        backgroundColor: "var(--bg-surface-raised)",
        borderRadius: 10,
        border: "1px solid var(--border-subtle)",
        borderLeft: "5px solid var(--brand-secondary)",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        minHeight: 130,
        padding: "14px 16px",
        transition: "all 200ms ease",
        boxShadow: "var(--shadow-md)",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = "var(--bg-surface)";
        e.currentTarget.style.boxShadow = "var(--shadow-lg)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = "var(--bg-surface-raised)";
        e.currentTarget.style.boxShadow = "var(--shadow-md)";
      }}
    >
      {/* Row 1: Label + Info icon + Chevron */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 3, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 3, flex: 1 }}>
          <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--brand-secondary)", lineHeight: 1.2 }}>{label}</p>
          {info && (
            <div style={{ position: "relative", flexShrink: 0, cursor: "pointer" }}>
              <button
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                style={{ display: "flex", cursor: "pointer", background: "none", padding: 0, width: 11, height: 11, borderRadius: "50%", backgroundColor: "var(--border-subtle)", border: `1px solid var(--border-default)`, alignItems: "center", justifyContent: "center", fontSize: 7, fontWeight: 800, color: "var(--brand-secondary)", lineHeight: 1 }}
                aria-label={`${label} information`}
              >
                i
              </button>
              {showTooltip && (
                <div style={{position: "absolute", top: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "var(--bg-surface)", color: "var(--text-primary)", fontSize: 10.5, lineHeight: 1.55, padding: "9px 12px", borderRadius: 7, width: 200, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: "1px solid var(--border-subtle)", zIndex: 50, pointerEvents: "none", textAlign: "center"}}>
                  {info}
                </div>
              )}
            </div>
          )}
        </div>
        {href ? (
          <Link href={href} style={{ display: "flex", cursor: "pointer", flexShrink: 0, transition: "all 200ms ease" }}>
            <ChevronRight size={16} color="var(--brand-secondary)" style={{ flexShrink: 0 }} />
          </Link>
        ) : (
          <ChevronRight size={16} color="#D1D5DB" style={{ flexShrink: 0 }} />
        )}
      </div>

      {/* Row 2: Icon + value (centered, navy) */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 8, flex: 1 }}>
        {Icon && <Icon size={18} color="var(--brand-secondary)" style={{ flexShrink: 0, strokeWidth: 2 }} />}
        <p style={{ fontSize: value === null ? 13 : 28, fontWeight: 800, color: "var(--brand-secondary)", lineHeight: 1 }}>
          {value === null ? (kpiLoading ? "" : "In coming data") : typeof value === "number" ? Math.round(animated).toLocaleString() : value}
        </p>
      </div>

      {/* Year progress: the chosen year's total against that year's target */}
      {progress && (
        <div style={{ marginBottom: 6 }}>
          {progress.barPct != null && (
            <div style={{ height: 4, borderRadius: 2, backgroundColor: "var(--border-subtle)", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 2, width: `${progress.barPct}%`, backgroundColor: PROGRESS_COLOR[progress.status], transition: "width 300ms ease" }} />
            </div>
          )}
          <p style={{ fontSize: 9.5, color: "var(--text-muted)", marginTop: 4, textAlign: "center", lineHeight: 1.3 }}>{progress.caption}</p>
        </div>
      )}

      {/* Row 3: YoY trend (color-coded: green up, red down) */}
      {yoy !== undefined && yoy !== null && (
        <p style={{ fontSize: 10, fontWeight: 600, color: yoy >= 0 ? GREEN_UP : RED_DOWN, lineHeight: 1, marginBottom: 8 }}>
          {yoy >= 0 ? "↑" : "↓"} {Math.abs(yoy)}% YoY
        </p>
      )}

      {/* Row 4: Gender split or secondary text */}
      <div style={{ display: "flex", gap: 8, paddingTop: 8, justifyContent: "center", alignItems: "center", minHeight: 16 }}>
        {femalePct !== undefined && malePct !== undefined ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" aria-label="Female">
                <circle cx="12" cy="4.5" r="3.5" fill={RED_FEMALE} />
                <path d="M8.5 9.5h7l2.5 11h-2.6l-.6 3.5h-4.6l-.6-3.5H6z" fill={RED_FEMALE} />
              </svg>
              <span style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)" }}>{femalePct === null ? "—" : `${femalePct}%`}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" aria-label="Male">
                <circle cx="12" cy="4.5" r="3.5" fill={BLUE_MALE} />
                <path d="M7.5 9h9a2 2 0 0 1 2 2v6.5h-2.2V23h-4.6v-5.5h-1.2V23H7.5v-7.5H5.5V11a2 2 0 0 1 2-2z" fill={BLUE_MALE} />
              </svg>
              <span style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)" }}>{malePct === null ? "—" : `${malePct}%`}</span>
            </div>
            {otherPct !== undefined && otherPct > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5M9 12h6" />
                </svg>
                <span style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)" }}>{otherPct}%</span>
              </div>
            )}
          </>
        ) : (
          <p style={{ fontSize: 10, fontWeight: 500, color: "var(--text-muted)", lineHeight: 1 }}>
            {secondaryText || "—"}
          </p>
        )}
      </div>
    </div>
  );
}

/* ─ Phones (≤640px) ──────────────────────────────────────────────────────────
   The desktop three-column layout does not fit a phone, so At a Glance gets its own:
   a full-width reach map first, then compact KPI tiles and swipeable insights. */
function usePhone(): boolean | null {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone;
}

type MapLayer = { key: string; label: string; rows: any[] };
type CountryRow = { country: string; value: number; female: number | null };

/** One row per country (the API can send a country more than once), largest first, only countries we can place. */
function byCountry(rows: any[]): CountryRow[] {
  const m = new Map<string, CountryRow>();
  for (const r of rows ?? []) {
    if (!r?.country || !COUNTRY_COORDS[r.country]) continue;
    const prev = m.get(r.country) ?? { country: r.country, value: 0, female: null };
    prev.value += Number(r.value) || 0;
    if (r.female != null) prev.female = (prev.female ?? 0) + Number(r.female);
    m.set(r.country, prev);
  }
  return Array.from(m.values()).sort((a, b) => b.value - a.value);
}

/**
 * Phone reach map: the map fills the card; chips on top switch what it shows (Outreach, Youth in Work…);
 * a rail of country cards along the bottom is the legend. Swiping the rail flies the map to that
 * country, tapping a marker brings its card into view, and the first card shows every country.
 */
function PhoneReachMap({ layers }: { layers: MapLayer[] }) {
  const box = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markers = useRef<{ country: string; el: HTMLDivElement; marker: any }[]>([]);
  const [ready, setReady] = useState(false);
  const [layerKey, setLayerKey] = useState<string | null>(null);
  const [selected, setSelected] = useState(0); // 0 = all countries, n = the nth country
  const layer = layers.find(l => l.key === layerKey) ?? layers[0];
  const rows = layer ? byCountry(layer.rows) : [];
  const total = rows.reduce((s, r) => s + r.value, 0);
  const others = layers.filter(l => l !== layer).map(l => ({ label: l.label, rows: byCountry(l.rows) }));
  const rowsKey = JSON.stringify(rows);

  // The map is made once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await initMapboxToken().catch(() => null);
      if (cancelled || !box.current || !mapboxTokenReady) return;
      const m = new mapboxgl.Map({
        container: box.current,
        style: "mapbox://styles/mapbox/dark-v11",
        center: [20, 2],
        zoom: 1.9,
        projection: "mercator" as any,
        attributionControl: false,
        cooperativeGestures: true,
      });
      mapRef.current = m;
      m.on("load", () => { if (!cancelled) setReady(true); });
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markers.current = [];
    };
  }, []);

  const showAll = (animate = true) => {
    const m = mapRef.current;
    if (!m || !rows.length) return;
    const b = new mapboxgl.LngLatBounds();
    // Frame Africa, where nearly all participants are; countries elsewhere are a swipe away on the rail.
    const inAfrica = (r: CountryRow) => { const [lat, lng] = COUNTRY_COORDS[r.country]; return lat > -36 && lat < 38 && lng > -20 && lng < 55; };
    const framed = rows.some(inAfrica) ? rows.filter(inAfrica) : rows;
    framed.forEach(r => { const [lat, lng] = COUNTRY_COORDS[r.country]; b.extend([lng, lat]); });
    m.fitBounds(b, { padding: { top: 60, bottom: 110, left: 30, right: 30 }, maxZoom: 4, duration: animate ? 900 : 0 });
  };

  // Markers follow the chosen layer.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    markers.current.forEach(x => x.marker.remove());
    const max = Math.max(1, ...rows.map(r => r.value));
    markers.current = rows.map((r, i) => {
      const [lat, lng] = COUNTRY_COORDS[r.country];
      const el = document.createElement("div");
      const size = Math.round(22 + 20 * Math.sqrt(r.value / max));
      Object.assign(el.style, {
        width: `${size}px`, height: `${size}px`, borderRadius: "50%", background: "#479BD6",
        border: "2px solid white", boxShadow: "0 0 0 4px rgba(71,155,214,0.28)", color: "white",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "800",
        transition: "transform 200ms ease, background 200ms ease", cursor: "pointer",
      } as CSSStyleDeclaration);
      el.textContent = r.value >= 1000 ? `${(r.value / 1000).toFixed(1)}k` : String(r.value);
      el.setAttribute("aria-label", `${r.country}: ${r.value.toLocaleString()}`);
      el.addEventListener("click", e => { e.stopPropagation(); scrollToCard(i + 1); });
      const marker = new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(m);
      return { country: r.country, el, marker };
    });
    setSelected(0);
    rail.current?.scrollTo({ left: 0 });
    showAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, rowsKey]);

  // The chosen card drives the map.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    markers.current.forEach((x, i) => {
      const on = i + 1 === selected;
      x.el.style.transform = on ? "scale(1.25)" : "scale(1)";
      x.el.style.background = on ? "#F59E0B" : "#479BD6";
      x.el.style.zIndex = on ? "2" : "1";
    });
    if (selected === 0) return showAll();
    const r = rows[selected - 1];
    if (!r) return;
    const [lat, lng] = COUNTRY_COORDS[r.country];
    m.flyTo({ center: [lng, lat], zoom: 4.2, offset: [0, -35], duration: 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, ready]);

  const scrollToCard = (i: number) => {
    const card = rail.current?.children[i] as HTMLElement | undefined;
    if (!card || !rail.current) return;
    rail.current.scrollTo({ left: card.offsetLeft - (rail.current.clientWidth - card.clientWidth) / 2, behavior: "smooth" });
    setSelected(i);
  };

  // Which card is in the middle of the rail once a swipe settles.
  const settle = useRef<ReturnType<typeof setTimeout>>();
  const onRailScroll = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = rail.current;
      if (!el) return;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0, dist = Infinity;
      Array.from(el.children).forEach((c, i) => {
        const h = c as HTMLElement;
        const d = Math.abs(h.offsetLeft + h.clientWidth / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      setSelected(best);
    }, 120);
  };

  const cardStyle: React.CSSProperties = {
    width: "58%", backgroundColor: "var(--bg-surface)", borderRadius: 11, padding: "7px 10px",
    boxShadow: "0 4px 14px rgba(0,0,0,0.3)", border: "1px solid var(--border-subtle)",
  };

  return (
    <div style={{ position: "relative", height: "min(56vh, 480px)", minHeight: 380, borderRadius: 16, overflow: "hidden", backgroundColor: "#1f2937", boxShadow: "var(--shadow-md)" }}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />

      {/* Layer chips */}
      <div className="chii-rail" style={{ position: "absolute", top: 10, left: 0, right: 0, gap: 6, padding: "0 10px", zIndex: 3 }}>
        {layers.map(l => {
          const on = l === layer;
          return (
            <button key={l.key} onClick={() => setLayerKey(l.key)}
              style={{ fontSize: 12, fontWeight: 700, padding: "7px 12px", borderRadius: 999, whiteSpace: "nowrap", cursor: "pointer",
                border: on ? "1px solid white" : "1px solid rgba(255,255,255,0.25)",
                backgroundColor: on ? "white" : "rgba(15,23,42,0.6)", color: on ? HEADER_NAVY : "white", backdropFilter: "blur(6px)" }}>
              {l.label}
            </button>
          );
        })}
      </div>

      {/* Country rail */}
      <div ref={rail} onScroll={onRailScroll} className="chii-rail"
        style={{ position: "absolute", left: 0, right: 0, bottom: 10, gap: 8, padding: "0 21%", zIndex: 3 }}>
        <div style={cardStyle} onClick={() => scrollToCard(0)}>
          <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{layer?.label ?? "Reach"} · all countries</p>
          <p style={{ fontSize: 17, fontWeight: 800, color: "var(--brand-secondary)", lineHeight: 1.15, marginTop: 1 }}>
            {layer ? total.toLocaleString() : "In coming data"}
          </p>
          <p style={{ fontSize: 10, color: "var(--text-secondary)", marginTop: 1, whiteSpace: "nowrap" }}>
            {rows.length ? `${rows.length} ${rows.length === 1 ? "country" : "countries"} · swipe →` : "No country data yet"}
          </p>
        </div>
        {rows.map((r, i) => {
          const pct = r.female != null && r.value ? Math.round((r.female / r.value) * 1000) / 10 : null;
          const more = others
            .map(o => ({ label: o.label, v: o.rows.find(x => x.country === r.country)?.value }))
            .filter(o => o.v != null);
          return (
            <div key={r.country} style={cardStyle} onClick={() => scrollToCard(i + 1)}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.country}</p>
                <span style={{ fontSize: 9, fontWeight: 800, color: "var(--text-muted)" }}>#{i + 1}</span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 5, marginTop: 1 }}>
                <span style={{ fontSize: 17, fontWeight: 800, color: "var(--brand-secondary)", lineHeight: 1.15 }}>{r.value.toLocaleString()}</span>
                <span style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)" }}>{layer?.label}</span>
              </div>
              <p style={{ fontSize: 9.5, color: "var(--text-muted)", marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {pct !== null && <span style={{ color: RED_FEMALE, fontWeight: 700 }}>{pct}% female · </span>}
                {more.length ? more.map(o => `${o.label} ${o.v!.toLocaleString()}`).join(" · ") : `${Math.round((r.value / Math.max(total, 1)) * 100)}% of all ${layer?.label.toLowerCase()}`}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type KpiSpec = React.ComponentProps<typeof KPICard>;

/** Phone KPI tile: the same numbers as KPICard, half the size, the whole tile is the link. */
function MiniKpi({ label, value, femalePct, malePct, Icon, href, secondaryText, metric }: KpiSpec) {
  const yearProgress = useContext(YearProgressContext);
  const progress = yearProgress && metric ? yearProgress[metric] ?? progressInsight(null) : null;
  const animated = useCountUp(typeof value === "number" ? value : 0);
  const loading = useContext(KpiLoadingContext);
  const body = (
    <div style={{ height: "100%", backgroundColor: "var(--bg-surface-raised)", borderRadius: 12, border: "1px solid var(--border-subtle)", padding: "11px 12px", display: "flex", flexDirection: "column", gap: 6, boxShadow: "var(--shadow-sm, 0 1px 2px rgba(0,0,0,0.05))" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {Icon && <span style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: "var(--bg-tint)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon size={12} color="var(--brand-secondary)" /></span>}
        <p style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--text-secondary)", lineHeight: 1.15, flex: 1 }}>{label}</p>
      </div>
      <p style={{ fontSize: value === null ? 12 : 22, fontWeight: 800, color: "var(--brand-secondary)", lineHeight: 1.1, minHeight: 24 }}>
        {value === null ? (loading ? "" : "In coming data") : typeof value === "number" ? Math.round(animated).toLocaleString() : value}
      </p>
      {progress?.barPct != null && (
        <div style={{ height: 3, borderRadius: 2, backgroundColor: "var(--border-subtle)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${progress.barPct}%`, backgroundColor: PROGRESS_COLOR[progress.status] }} />
        </div>
      )}
      <p style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-muted)", lineHeight: 1.25, marginTop: "auto" }}>
        {femalePct !== undefined && malePct !== undefined
          ? <><span style={{ color: RED_FEMALE }}>●</span> {femalePct ?? "—"}{femalePct != null && "%"} &nbsp;<span style={{ color: BLUE_MALE }}>●</span> {malePct ?? "—"}{malePct != null && "%"}</>
          : progress?.caption ?? secondaryText ?? "—"}
      </p>
    </div>
  );
  return href ? <Link href={href} style={{ display: "block" }}>{body}</Link> : body;
}

/** Phone KPIs: one segmented switch between the two groups, tiles two across. */
function PhoneKpis({ groups }: { groups: { title: string; cards: KpiSpec[] }[] }) {
  const [tab, setTab] = useState(0);
  return (
    <div>
      <div style={{ display: "flex", padding: 3, borderRadius: 12, backgroundColor: "var(--bg-surface-raised)", border: "1px solid var(--border-subtle)", marginBottom: 12 }}>
        {groups.map((g, i) => (
          <button key={g.title} onClick={() => setTab(i)}
            style={{ flex: 1, padding: "8px 6px", borderRadius: 9, fontSize: 12, fontWeight: 800, cursor: "pointer", border: "none",
              backgroundColor: tab === i ? "var(--brand-secondary)" : "transparent", color: tab === i ? "white" : "var(--text-secondary)" }}>
            {g.title}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {groups[tab].cards.map(c => <MiniKpi key={c.label} {...c} />)}
      </div>
    </div>
  );
}

export default function AtAGlancePage() {
  const dataSource = useDataSource("EXEC");
  const phone = usePhone();
  const syncedAt = useSyncedAt("EXEC");
  const [responsive, setResponsive] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);

  const [refreshKey, setRefreshKey] = useState(0);
  // Cumulative Total: no progress bars. A year or half: no progress bars. A year: that year's totals, each against that year's target.
  const [year, setYear] = useState<string>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const yearQuery = periodQuery(year);
  const yearProgressRows = useProgress("EXEC", undefined, "At a Glance", undefined, year);
  useEffect(() => {
    const id = setInterval(() => setRefreshKey(k => k + 1), 30000);
    return () => clearInterval(id);
  }, []);

  // Fetch all KPI data from "At a Glance" section (contains all program outcome metrics)
  const { data: atAGlanceHeadlines } = useDashboardData(
    () => fetch(`/api/exec-section/At%20a%20Glance${yearQuery}`).then(r => r.json()).then(result => result.headlines || []),
    [refreshKey, yearQuery]
  );

  const { data: atAGlanceSegments } = useDashboardData(
    () => fetch(`/api/exec-section/At%20a%20Glance${yearQuery}`).then(r => r.json()).then(result => result.segments || []),
    [refreshKey, yearQuery]
  );

  // CSAT Score: the sheet's own value when one is typed in, else the simple average of the
  // interventions' ratings out of 5 (HEMP, HENT, HECO) for the chosen period.
  const { data: csatResult } = useDashboardData<{ score: number | null; parts: { dashboard: string; intervention: string }[] }>(
    () => fetch(`/api/exec-csat${yearQuery}`).then(r => r.json()),
    [refreshKey, yearQuery]
  );

  // Fetch Outreach data via API endpoint (which can use service role key to bypass RLS)
  const { data: outreachHeadlines, loading: outreachLoading, error: outreachError } = useDashboardData(
    () => fetch('/api/outreach-data').then(r => r.json()).then(result => result.headlines || []),
    [refreshKey]
  );

  // Fetch Youth in Work data via API endpoint (uses service role key)
  const { data: youthHeadlines } = useDashboardData(
    () => fetch('/api/youth-in-work-data').then(r => r.json()).then(result => result.headlines || []),
    [refreshKey]
  );

  // For map, try different section or use map function with different params
  const { data: outreachMapData } = useDashboardData(
    () => fetch('/api/exec-map?breakdown=Outreach').then(r => r.json()).then(rows => Array.isArray(rows) ? rows : []),
    [refreshKey]
  );

  const { data: youthMapData } = useDashboardData(
    () => fetch('/api/exec-map?breakdown=Youth%20in%20Work').then(r => r.json()).then(rows => Array.isArray(rows) ? rows : []),
    [refreshKey]
  );

  const { data: wageMapData } = useDashboardData(
    () => Promise.resolve([]),
    [refreshKey]
  );

  const { data: entrepreneurshipMapData } = useDashboardData(
    () => fetch('/api/exec-map?breakdown=Entrepreneurs').then(r => r.json()).then(rows => Array.isArray(rows) ? rows : []),
    [refreshKey]
  );

  const { data: furtherEducationMapData } = useDashboardData(
    () => Promise.resolve([]),
    [refreshKey]
  );

  // Fetch demographic breakdowns from Supabase

  // Last sync time comes from the workbook sync record (v_last_sync), not from a data row
  useEffect(() => {
    fetch('/api/exec-section/At%20a%20Glance')
      .then(r => r.json())
      .then(result => {
        if (!result.lastSynced) return;
        const date = new Date(result.lastSynced);
        const dateStr = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Africa/Kigali' }).format(date);
        const timeStr = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Kigali' }).format(date);
        setLastUpdated(`${dateStr}, ${timeStr} CAT`);
      })
      .catch(err => console.error('Error fetching sync time:', err));
  }, []);





  // Aggregate country data
  const countries = outreachMapData ? new Set(outreachMapData.map(d => d.country)).size : 0;

  // Calculate metrics from outreach headlines data
  const glance = (metric: string): number | null => atAGlanceHeadlines?.find((h: any) => h.metric === metric)?.value ?? null;
  // Row 6 is 'Total Work-Enabling Outreach' in the half-year workbook ('Total Outreach' before).
  const outreachRow = atAGlanceHeadlines?.find((h: any) => isMetric(h.metric, 'Total Work-Enabling Outreach'))?.metric ?? 'Total Work-Enabling Outreach';
  const totalBeneficiaries = year === "all"
    ? outreachHeadlines?.find((h: any) => h.metric === 'Total Participants (All Programmes)')?.value ?? null
    : glance(outreachRow);

  // Calculate Youth in Work metrics
  const youthInWorkTotal = year === "all"
    ? youthHeadlines?.find((h: any) => isMetric(h.metric, 'Beneficiaries'))?.value ?? null
    : glance('Youth in Work (Total)');

  // Extract all KPI values from At a Glance section
  const wageEmploymentTotal = atAGlanceHeadlines?.find((h: any) => h.metric === 'Wage Employment')?.value ?? null;
  const entrepreneursTotal = atAGlanceHeadlines?.find((h: any) => h.metric === 'Entrepreneurs')?.value ?? null;
  const jobsCreatedTotal = atAGlanceHeadlines?.find((h: any) => h.metric === 'Jobs Created (Total)')?.value ?? null;
  // Row 23 is 'Enterprises Supported' in the workbook ('Enterprises' before).
  const enterprisesRow = atAGlanceHeadlines?.find((h: any) => isMetric(h.metric, 'Enterprises Supported'))?.metric ?? 'Enterprises Supported';
  const enterprisesTotal = glance(enterprisesRow);
  const jobSeekingTotal = atAGlanceHeadlines?.find((h: any) => h.metric === 'Job Seeking')?.value ?? null;
  const furtherEducationTotal = atAGlanceHeadlines?.find((h: any) => h.metric === 'Further Education')?.value ?? null;
  const segmentPct = (metric: string, segment: 'female' | 'male'): number | null => {
    const total = atAGlanceHeadlines?.find((h: any) => h.metric === metric)?.value;
    const count = atAGlanceSegments?.find((s: any) => s.metric === metric && s.segment === segment)?.value;
    if (!total || count === undefined) return null;
    return Math.round((count / total) * 1000) / 10;
  };

  const femaleShare = segmentPct(outreachRow, 'female');
  // Total Outreach: male % is the rest of 100 once the female % is known (the sheet only reliably gives the female split).
  const maleShare = femaleShare !== null ? Math.round((100 - femaleShare) * 10) / 10 : segmentPct(outreachRow, 'male');

  const currentlyEnrolled = atAGlanceHeadlines?.find((h: any) => h.metric === 'Currently Enrolled')?.value ?? null;
  const enrolledFemalePct = segmentPct('Currently Enrolled', 'female');
  const enrolledMalePct = segmentPct('Currently Enrolled', 'male');

  const sheetCsat = atAGlanceHeadlines?.find((h: any) => h.metric === 'CSAT Score (0-5)')?.value ?? null;
  const csatScore = sheetCsat !== null ? Number(sheetCsat) : csatResult?.score ?? null;
  const csatSources = (() => {
    const parts = csatResult?.parts ?? [];
    if (sheetCsat !== null || !parts.length) return undefined;
    const dashboards = Array.from(new Set(parts.map(p => p.dashboard))).join(", ");
    return parts.length === 1
      ? `Out of 5 · from 1 ${dashboards} intervention`
      : `Out of 5 · avg of ${parts.length} ${dashboards} interventions`;
  })();
  const graduates = atAGlanceHeadlines?.find((h: any) => h.metric === 'Graduates')?.value ?? null;
  const graduatesFemalePct = segmentPct('Graduates', 'female');
  const graduatesMalePct = segmentPct('Graduates', 'male');

  const youthDisability = atAGlanceHeadlines?.find((h: any) => h.metric === 'Youth with Disability')?.value ?? null;
  const disabilityFemalePct = segmentPct('Youth with Disability', 'female');
  const disabilityMalePct = segmentPct('Youth with Disability', 'male');

  const refugeeIdp = atAGlanceHeadlines?.find((h: any) => h.metric === 'Refugee / IDP')?.value ?? null;
  const refugeeFemalePct = segmentPct('Refugee / IDP', 'female');
  const refugeeMalePct = segmentPct('Refugee / IDP', 'male');

  // Key Performance Insights are calculated from the synced data for the selected period (lib/exec-insights).
  const { data: insightResult } = useDashboardData(
    () => fetch(`/api/exec-insights${periodQuery(year)}`).then(r => r.json()),
    [year]
  );
  const INSIGHT_ACCENTS = ["var(--brand-secondary)", "#16A34A", "#9333EA", "#EAB308"];
  const insightRows: any[] = insightResult?.insights ?? [];
  const insightCards = insightRows.length > 0
    ? insightRows.map((row: any, i: number) => ({
        title: row.title,
        figure: row.figure ?? null,
        detail: row.detail,
        copy: row.copy,
        accentColor: INSIGHT_ACCENTS[i % INSIGHT_ACCENTS.length],
      }))
    : [{ title: "In coming data", figure: null, detail: "", copy: "", accentColor: "#9CA3AF" }];

  /* ─ Country data aggregation for all interventions ─ */
  const countryData = new Map<string, number>();

  if (outreachMapData) {
    outreachMapData.forEach(d => {
      countryData.set(d.country, (countryData.get(d.country) || 0) + d.value);
    });
  }

  if (outreachError) {
    return (
      <div style={{ backgroundColor: `var(--bg-tint)`, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 16, color: "#d32f2f" }}>Failed to load data: {outreachError}</p>
        </div>
      </div>
    );
  }

  const kpiLoading = !atAGlanceHeadlines || !outreachHeadlines || !youthHeadlines;
  const yearProgress: Record<string, ProgressInsight> | null = year === "all" || !periodHasTargets(year)
    ? null
    : Object.fromEntries(Object.entries(yearProgressRows).map(([m, row]) => [m, progressInsight(row)]));
  const periodLabel = periodText(year);

  // The 14 headline cards, shown as KPICards on desktop and MiniKpi tiles on phones.
  const outreachCards: KpiSpec[] = [
    { label: "Total Outreach", metric: outreachRow, value: totalBeneficiaries, femalePct: femaleShare, malePct: maleShare, info: "Total individuals reached across all CHII outreach programs.", Icon: Users, href: "/executive/outreach" },
    { label: "Youth w/ Disability", metric: "Youth with Disability", value: youthDisability, femalePct: disabilityFemalePct, malePct: disabilityMalePct, info: "Youth with disability reached through outreach.", Icon: Users, href: "/executive/outreach#inclusion-by-program" },
    { label: "Refugee / IDP", metric: "Refugee / IDP", value: refugeeIdp, femalePct: refugeeFemalePct, malePct: refugeeMalePct, info: "Refugees and internally displaced persons reached.", Icon: Users, href: "/executive/outreach#inclusion-by-program" },
    { label: "Currently Enrolled", metric: "Currently Enrolled", value: currentlyEnrolled, femalePct: enrolledFemalePct, malePct: enrolledMalePct, info: "Participants currently active in outreach programs.", Icon: BookOpen, href: "/executive/outreach#graduation-status" },
    { label: "Graduates", metric: "Graduates", value: graduates, femalePct: graduatesFemalePct, malePct: graduatesMalePct, info: "Participants who completed outreach programs.", Icon: Award, href: "/executive/outreach#graduation-status" },
    { label: "CSAT Score", metric: "CSAT Score", value: csatScore === null ? null : csatScore.toFixed(2), secondaryText: csatSources ?? (csatScore !== null ? "Out of 5" : undefined), info: "Average participant satisfaction rating (out of 5) across the programmes that report one, each programme counted equally.", Icon: MessageCircle, href: "/executive/outreach" },
    { label: "Employer Rating", metric: "Employer Rating", value: null, info: "Employer satisfaction with graduate preparedness.", Icon: Award, href: "/executive/outreach" },
  ];
  const outcomeCards: KpiSpec[] = [
    { label: "Youth in Work", metric: "Youth in Work (Total)", value: youthInWorkTotal, info: "Participants employed or running enterprises.", Icon: Briefcase, href: "/executive/youth-in-work#work-pathway-distribution", secondaryText: "Active workforce" },
    { label: "Wage Employment", metric: "Wage Employment", value: wageEmploymentTotal, info: "Participants in paid employment.", Icon: Briefcase, href: "/executive/wage-employment#employment-rate-by-program", secondaryText: "Employed" },
    { label: "Entrepreneurs", metric: "Entrepreneurs", value: entrepreneursTotal, info: "Participants running their own enterprise.", Icon: TrendingUp, href: "/executive/entrepreneurship#founder-profile", secondaryText: "Business owners" },
    { label: "Jobs Created", metric: "Jobs Created (Total)", value: jobsCreatedTotal, info: "Jobs created by founders: the founders themselves (self-employed, including secondary jobs) plus the people they employ.", Icon: Zap, href: "/executive/entrepreneurship#jobs-by-employment-type", secondaryText: "Direct employment · Founders + their employees" },
    { label: "Enterprises Supported", metric: enterprisesRow, value: enterprisesTotal, info: "Enterprises supported by CHII programmes.", Icon: Target, href: "/executive/entrepreneurship#enterprise-status", secondaryText: "Active ventures" },
    { label: "Job Seeking", metric: "Job Seeking", value: jobSeekingTotal, info: "Participants actively seeking employment.", Icon: Users, href: "/executive/youth-in-work#work-pathway-distribution", secondaryText: "In transition" },
    { label: "Further Education", metric: "Further Education", value: furtherEducationTotal, info: "Participants pursuing further study.", Icon: BookOpen, href: "/executive/further-education#qualification-level", secondaryText: "Continuing studies" },
  ];

  const filtersControl = (
          <div style={{ position: "relative", flexShrink: 0 }}>
            <button onClick={() => setFiltersOpen(o => !o)}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                border: `1px solid ${year !== "all" || filtersOpen ? "var(--brand-secondary)" : "rgba(0,33,71,0.15)"}`,
                backgroundColor: filtersOpen ? "var(--brand-secondary)" : "white", color: filtersOpen ? "white" : "#374151" }}>
              <SlidersHorizontal size={13} />
              Filters
              {year !== "all" && (
                <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: filtersOpen ? "rgba(255,255,255,0.25)" : "#102C5E", borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>1</span>
              )}
            </button>
            {filtersOpen && (
              <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 50, width: 320, backgroundColor: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.12)", boxShadow: "0 10px 30px rgba(0,0,0,0.14)", overflow: "hidden" }}>
                <div style={{ backgroundColor: "var(--brand-secondary)", padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "white", textTransform: "uppercase", letterSpacing: "0.04em" }}>Filters</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {year !== "all" && (
                      <button onClick={() => setYear("all")} style={{ fontSize: 10, fontWeight: 600, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "3px 8px", backgroundColor: "rgba(255,255,255,0.08)", cursor: "pointer" }}>Reset</button>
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

  // Phones: map first (layers with data only), then the KPI tiles.
  const mapLayers: MapLayer[] = [
    { key: "outreach", label: "Outreach", rows: outreachMapData ?? [] },
    { key: "youth", label: "Youth in Work", rows: youthMapData ?? [] },
    { key: "wage", label: "Wage Employment", rows: wageMapData ?? [] },
    { key: "entrepreneurs", label: "Entrepreneurs", rows: entrepreneurshipMapData ?? [] },
    { key: "education", label: "Further Education", rows: furtherEducationMapData ?? [] },
  ].filter(l => l.rows.length > 0);

  return (
    <KpiLoadingContext.Provider value={kpiLoading}>
    <YearProgressContext.Provider value={yearProgress}>
    <div style={{ backgroundColor: `var(--bg-tint)`, minHeight: "100vh" }}>

      {/* ── Header ─────────────────────────────────────── */}
      <MetadataHeader
        title="At a Glance"
        subtitle="Where CHII is reaching, across HEMP, HENT &amp; HECO programs"
        dataSource={dataSource}
        lastUpdated={syncedAt}
        period={periodLabel}
      />

      {phone && (
        <div className="px-4 pt-4 pb-2" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)" }}>Where we reach</h2>
                <p style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Swipe the cards or tap a country</p>
              </div>
              {filtersControl}
            </div>
            {mapLayers.length > 0
              ? <PhoneReachMap layers={mapLayers} />
              : <div style={{ height: 120, borderRadius: 16, border: "1px dashed var(--border-default)", display: "grid", placeItems: "center", fontSize: 12, color: "var(--text-muted)" }}>{outreachMapData ? "In coming data" : "Loading map…"}</div>}
          </section>

          <section>
            <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)", marginBottom: 10 }}>Headline numbers</h2>
            <PhoneKpis groups={[{ title: "Outreach & Access", cards: outreachCards }, { title: "Program Outcomes", cards: outcomeCards }]} />
          </section>

          <section>
            <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)", marginBottom: 10 }}>Key insights</h2>
            <div className="chii-rail" style={{ gap: 10, margin: "0 -16px", padding: "0 16px 4px" }}>
              {insightCards.map((insight, i) => (
                <div key={i} style={{ width: "82%", backgroundColor: "var(--bg-surface-raised)", borderRadius: 14, border: "1px solid var(--border-subtle)", borderTop: `4px solid ${insight.accentColor}`, padding: "14px 14px 12px", boxShadow: "var(--shadow-md)" }}>
                  <p style={{ fontSize: insight.figure === null ? 14 : 26, fontWeight: 800, color: "var(--text-primary)", lineHeight: 1.1 }}>{insight.figure ?? "In coming data"}</p>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", marginTop: 6 }}>{insight.title}</p>
                  {insight.detail && <p style={{ fontSize: 11.5, fontWeight: 500, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.35 }}>{insight.detail}</p>}
                  {insight.copy && <p style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.45 }}>{insight.copy}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {phone === false && (<>
      {/* ── Stats Cards Section ─────────────────────────── */}
      <div className="max-w-[1600px] mx-auto px-10 py-7">
        {/* Period filter: Cumulative Total shows cumulative totals; a year or half shows that year's totals against its targets */}
        {/* Same Filters button and popover as the Outreach page */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
          {filtersControl}
        </div>
        {/* Three-Column Grid: Left (210px) | Center (1fr) | Right (210px) */}
        <div style={{ display: "grid", gridTemplateColumns: "210px minmax(0, 1fr) 210px", gap: 24, alignItems: "end", overflowX: "hidden" }}>

        {/* Left Column: Outreach & Access */}
        <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
          <h2 style={{ fontSize: 11, fontWeight: 800, color: HEADER_NAVY, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 14, flexShrink: 0, textAlign: "center" }}>Outreach & Access</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
            {outreachCards.map(c => <KPICard key={c.label} {...c} />)}
          </div>
        </div>

        {/* Center Column: Map */}
        <div style={{ display: "flex", flexDirection: "column", height: "100%", flex: 1 }}>
          <MapContainer
            mapContainer={mapContainer}
            map={map}
            countryData={countryData}
            outreachData={outreachMapData || []}
            youthData={youthMapData || []}
            wageData={wageMapData || []}
            entrepreneurshipData={entrepreneurshipMapData || []}
            furtherEducationData={furtherEducationMapData || []}
          />
        </div>

        {/* Right Column: Program Outcomes */}
        <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
          <h2 style={{ fontSize: 11, fontWeight: 800, color: HEADER_NAVY, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 14, flexShrink: 0, textAlign: "center" }}>Program Outcomes</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
            {outcomeCards.map(c => <KPICard key={c.label} {...c} />)}
          </div>
        </div>
        </div>
      </div>

      {/* ── Insights Section (Merged Card Style) ──────────────────────────── */}
      <div className="max-w-[1600px] mx-auto px-10 py-0" style={{ marginTop: 5, marginBottom: 5 }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 0,
          backgroundColor: "var(--bg-surface-raised)",
          borderRadius: 10,
          border: "1px solid var(--border-subtle)",
          padding: "20px 0",
          boxShadow: "var(--shadow-md)",
          transition: "all 200ms ease",
          overflow: "hidden",
          backgroundImage: "linear-gradient(to right, var(--brand-secondary) 0%, var(--brand-secondary) 25%, #16A34A 25%, #16A34A 50%, #9333EA 50%, #9333EA 75%, #EAB308 75%, #EAB308 100%)",
          backgroundSize: "100% 5px",
          backgroundPosition: "0 0",
          backgroundRepeat: "no-repeat"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = "var(--bg-surface)";
          e.currentTarget.style.boxShadow = "var(--shadow-lg)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = "var(--bg-surface-raised)";
          e.currentTarget.style.boxShadow = "var(--shadow-md)";
        }}>
          {insightCards.map((insight, i) => (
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
                borderRight: i < 3 ? "1px solid rgba(20,48,107,0.1)" : "none"
              }}
            >

              {/* Hero figure */}
              <p style={{ fontSize: insight.figure === null ? 14 : 32, fontWeight: 800, color: "var(--text-primary)", lineHeight: 1, margin: 0, marginTop: 8 }}>
                {insight.figure ?? "In coming data"}
              </p>

              {/* Label */}
              <p style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.2, margin: 0 }}>
                {insight.title}
              </p>

              {/* Detail line */}
              <p style={{ fontSize: 11, fontWeight: 500, color: "var(--text-muted)", lineHeight: 1.3, margin: 0 }}>
                {insight.detail}
              </p>

              {/* Supporting copy */}
              <p style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.4, margin: 0, marginBottom: 8 }}>
                {insight.copy}
              </p>
            </div>
          ))}
        </div>
      </div>

      </>)}

      {/* ── Footer Section ─────────────────────────────── */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-10">
        <FeaturedImpactStory footer dataSynced={syncedAt} dataSource={dataSource} period={periodLabel} />
      </div>
    </div>
    </YearProgressContext.Provider>
    </KpiLoadingContext.Provider>
  );
}

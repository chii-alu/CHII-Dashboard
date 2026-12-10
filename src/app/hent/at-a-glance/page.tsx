"use client";
import { progressInsight, type ProgressInsight, type ProgressStatus, PROGRESS_COLORS } from "@/lib/progressInsight";
import { progressFor } from "@/lib/progressLabels";
import { useProgress } from "@/hooks/useProgress";
import { useEffect, useRef, useState } from "react";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import { Users, Briefcase, TrendingUp, Zap, Target, Award, Handshake, Info, type LucideIcon } from "lucide-react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import PortalNav from "@/components/layout/portal-nav";
import { PhoneMap } from "@/components/maps/phone-map";
import { hentMapLayers } from "@/lib/hent-map-layers";
import PortalFooter from "@/components/layout/portal-footer";
import { useDashboardData } from "@/hooks/useDashboardData";
import { getPortalTheme } from "@/theme/portals";
import { COUNTRY_COORDS } from "@/lib/country-coords";


/** Shorter section names on phones (the full name stays on desktop). */
const SHORT_SECTION: Record<string, string> = {
  "HENT Engagement": "Engagement"
};
const sectionLabel = (name: string) =>
  SHORT_SECTION[name] ? <><span className="chii-long">{name}</span><span className="chii-short">{SHORT_SECTION[name]}</span></> : name;

const theme = getPortalTheme("hent");
const HERO = "#2D6A4F";
const HEADER_NAVY = theme.deep;
const RED_FEMALE = "#DC2626";
const BLUE_MALE = "#479BD6";
const NOT_AVAILABLE = "In coming data";

const PROGRAMMES = ["Masterclasses", "Mentorship", "Hackathons", "Ventures", "Venture Funding", "Exposure & Networking"];

let mapboxTokenReady = false;
const initMapboxToken = async () => {
  if (mapboxTokenReady) return;
  const response = await fetch("/api/mapbox-token");
  if (!response.ok) throw new Error("Mapbox token unavailable");
  const data = await response.json();
  mapboxgl.accessToken = data.token;
  mapboxTokenReady = true;
};

const fetchSection = (section: string) =>
  fetch(`/api/hent-section/${encodeURIComponent(section)}`).then(r => r.json());

// Shared progress colours (same on every dashboard).
const PROGRESS_COLOR = PROGRESS_COLORS;

function KPICard({ label, value, unit, info, Icon, secondaryText, insight }: {
  label: string;
  value: number | null;
  unit?: string;
  info?: string;
  Icon?: LucideIcon;
  secondaryText?: string;
  insight?: ProgressInsight;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  return (
    <div
      className="chii-kpi"
      style={{
        backgroundColor: isHovered ? "#f9fafb" : "#fff",
        borderRadius: 10,
        border: "1px solid #E5E7EB",
        borderLeft: `5px solid ${theme.brand}`,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 140,
        padding: "12px 14px",
        transition: "all 200ms ease",
        boxShadow: isHovered ? "0 4px 12px rgba(0,0,0,0.08)" : "0 1px 3px rgba(0,0,0,0.06)",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 3, marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2, flex: 1, minWidth: 0 }}>
          <p className="chii-kpi-label" style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.03em", color: "#06241A", lineHeight: 1.1, margin: 0 }}>{label}</p>
          {info && (
            <div style={{ position: "relative", flexShrink: 0, cursor: "pointer" }}>
              <button
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                style={{ display: "flex", cursor: "pointer", background: "none", padding: 0, width: 11, height: 11, borderRadius: "50%", backgroundColor: "#E5E7EB", border: "1px solid #D1D5DB", alignItems: "center", justifyContent: "center", fontSize: 7, fontWeight: 700, color: "#6B7280" }}
                aria-label={`${label} information`}
              >
                i
              </button>
              {showTooltip && (
                <div style={{ position: "absolute", top: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "#fff", color: "#111", fontSize: 10.5, lineHeight: 1.55, padding: "9px 12px", borderRadius: 7, width: 210, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: "1px solid #E5E7EB", zIndex: 100, textAlign: "left", pointerEvents: "none" }}>
                  {info}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flex: 1 }}>
        {Icon && <Icon size={16} color={HEADER_NAVY} style={{ flexShrink: 0, strokeWidth: 2 }} />}
        <p className={value === null ? undefined : "chii-kpi-value"} style={{ fontSize: value === null ? 14 : 28, fontWeight: 800, color: HEADER_NAVY, lineHeight: 1, margin: 0 }}>
          {value === null ? NOT_AVAILABLE : `${value.toLocaleString()}${unit ?? ""}`}
        </p>
      </div>

      {insight ? (
        <div style={{ paddingTop: 4 }}>
          {insight.barPct != null && (
            <div style={{ height: 6, borderRadius: 2, backgroundColor: "#E5E7EB", overflow: "hidden", marginBottom: 4 }}>
              <div style={{ height: "100%", width: `${insight.barPct}%`, backgroundColor: PROGRESS_COLOR[insight.status], transition: "width 300ms ease" }} />
            </div>
          )}
          <p style={{ fontSize: 9, fontWeight: 600, color: "#6B7280", lineHeight: 1.2, margin: 0, textAlign: "center" }}>{insight.caption}</p>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 3, paddingTop: 4, justifyContent: "flex-start", alignItems: "center", minHeight: 14 }}>
          <p style={{ fontSize: 9, fontWeight: 600, color: "#6B7280", lineHeight: 1.2, margin: 0, textAlign: "center", width: "100%" }}>
            {secondaryText || "—"}
          </p>
        </div>
      )}
    </div>
  );
}

/** One country on the HENT map (from /api/hent-map); a figure with no row in the workbook is null. */
type HentCountry = { country: string; ventures: number | null; funding: number | null; jobs: number | null; femaleLedPct: number | null };

const POPUP_W = 300;
const fmtMoneyUsd = (n: number) => `$${Math.round(n).toLocaleString()}`;

/** HENT map, built like the HEMP one. A country's figures are for ventures whose founders come from it
 *  (founder nationality), not where the ventures operate. One marker per country sized by its ventures; a click
 *  zooms in and opens a card with the country's ventures, venture funding, jobs and female-led share. */
function HentMap({ countries }: { countries: HentCountry[] }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<mapboxgl.Marker[]>([]);
  const mapReady = useRef(false);
  const countriesRef = useRef<HentCountry[]>(countries);
  const [selected, setSelected] = useState<HentCountry | null>(null);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);

  // Draws one marker per country with ventures. Runs once the map has loaded.
  const drawMarkers = (rows: HentCountry[]) => {
    if (!map.current || !mapReady.current) return;
    markers.current.forEach(m => m.remove());
    markers.current = [];
    rows.filter(r => (r.ventures ?? 0) > 0).forEach(row => {
      const coords = COUNTRY_COORDS[row.country];
      if (!coords) return;
      const [lat, lng] = coords;
      const count = Math.round(row.ventures!);
      const size = Math.min(8 + Math.log(count) * 2, 16) * 2;
      const el = document.createElement("div");
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.borderRadius = "50%";
      el.style.background = HERO;
      el.style.border = "3px solid white";
      el.style.cursor = "pointer";
      el.style.boxShadow = "0 2px 10px rgba(45,106,79,0.5)";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      el.style.fontSize = "11px";
      el.style.fontWeight = "700";
      el.style.color = "white";
      el.style.transition = "all 200ms ease";
      el.textContent = count.toString();

      el.addEventListener("click", e => {
        e.stopPropagation();
        const point = map.current!.project([lng, lat]);
        map.current!.flyTo({ center: [lng, lat], zoom: 4, duration: 1000 });
        setSelected(row);
        // Keep the card inside the map so it never slides under the cards beside it.
        const box = container.current!.getBoundingClientRect();
        setPopupPos({
          top: Math.max(10, Math.min(point.y + 20, box.height - 220)),
          left: Math.max(10, Math.min(point.x + 20, box.width - POPUP_W - 10)),
        });
      });
      el.addEventListener("mouseenter", () => { el.style.opacity = "0.8"; el.style.filter = "brightness(1.2)"; });
      el.addEventListener("mouseleave", () => { el.style.opacity = "1"; el.style.filter = "brightness(1)"; });

      markers.current.push(new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map.current!));
    });
  };

  useEffect(() => {
    countriesRef.current = countries;
    drawMarkers(countries);
  }, [countries]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!container.current) return;
    // Development mounts effects twice; a cancelled run must not create a second map.
    let cancelled = false;
    (async () => {
      await initMapboxToken();
      if (cancelled || !container.current) return;
      map.current = new mapboxgl.Map({
        container: container.current,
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
    })();
    return () => {
      cancelled = true;
      mapReady.current = false;
      markers.current.forEach(m => m.remove());
      markers.current = [];
      map.current?.remove();
      map.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The country card: each figure the workbook has for the country (0 shows as 0); missing ones are named below.
  const rowsFor = (c: HentCountry) => [
    { label: "Ventures", value: c.ventures, text: (n: number) => Math.round(n).toLocaleString() },
    { label: "Venture funding", value: c.funding, text: fmtMoneyUsd },
    { label: "Jobs created", value: c.jobs, text: (n: number) => Math.round(n).toLocaleString() },
    { label: "Female-led", value: c.femaleLedPct, text: (n: number) => `${Math.round(n * 10) / 10}%`, bar: true },
  ];

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={container} style={{ width: "100%", height: "100%", borderRadius: 10, border: "1px solid #E5E7EB", overflow: "hidden", background: "#0B1A33" }} />
      <button
        onClick={() => { map.current?.flyTo({ center: [20, 0], zoom: 3.2 }); setSelected(null); setPopupPos(null); }}
        title="Reset map view"
        style={{
          position: "absolute", top: 10, left: 10, zIndex: 500,
          display: "inline-flex", alignItems: "center", gap: 5,
          fontSize: 11.5, fontWeight: 700, color: HEADER_NAVY,
          backgroundColor: "white", border: "1px solid rgba(0,33,71,0.12)",
          borderRadius: 8, padding: "6px 11px", cursor: "pointer",
          boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        Reset
      </button>
      {/* What the numbers mean: the founders' nationality, not where the ventures operate. */}
      <div style={{ position: "absolute", left: 10, bottom: 10, zIndex: 5, maxWidth: "calc(100% - 20px)", padding: "6px 11px", borderRadius: 8, backgroundColor: "rgba(15,23,42,0.78)", color: "white", fontSize: 11, fontWeight: 600, lineHeight: 1.4, pointerEvents: "none" }}>
        Ventures by founder nationality · not where the ventures operate
      </div>

      {selected && popupPos && (() => {
        const c = selected;
        const rows = rowsFor(c);
        const withData = rows.filter(r => r.value !== null);
        const missing = rows.filter(r => r.value === null).map(r => r.label.toLowerCase());
        return (
          <div style={{ position: "absolute", top: popupPos.top, left: popupPos.left, backgroundColor: "#fff", borderRadius: 10, padding: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.15)", border: "1px solid #E5E7EB", width: POPUP_W, maxWidth: "calc(100% - 20px)", boxSizing: "border-box", zIndex: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: HEADER_NAVY }}>Founders from {c.country}</h2>
                <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", gap: 6 }}>
                  {c.ventures === null
                    ? <span style={{ fontSize: 11, fontStyle: "italic", color: "#9CA3AF" }}>No venture data yet</span>
                    : <>
                        <span style={{ fontSize: 20, fontWeight: 800, color: HERO, lineHeight: 1 }}>{Math.round(c.ventures).toLocaleString()}</span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: "#6B7280", textTransform: "uppercase", letterSpacing: "0.04em" }}>ventures</span>
                      </>}
                </div>
              </div>
              <button onClick={() => { setSelected(null); setPopupPos(null); }} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "#9CA3AF", padding: 0, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #E5E7EB" }}>
                  <th style={{ textAlign: "left", padding: "4px 0", fontWeight: 600, color: "#6B7280", fontSize: 10 }}>Measure</th>
                  <th style={{ textAlign: "right", padding: "4px 0", fontWeight: 600, color: "#6B7280", fontSize: 10 }}>Value</th>
                </tr>
              </thead>
              <tbody>
                {withData.map(r => (
                  <tr key={r.label} style={{ borderBottom: "1px solid #F3F4F6" }}>
                    <td style={{ padding: "6px 0", color: HEADER_NAVY, fontWeight: 600 }}>{r.label}</td>
                    <td style={{ padding: "6px 0", textAlign: "right" }}>
                      {r.bar
                        ? <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                            <div style={{ width: 50, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", overflow: "hidden" }}>
                              <div style={{ width: `${Math.min(r.value!, 100)}%`, height: "100%", backgroundColor: HERO }} />
                            </div>
                            <span style={{ color: HEADER_NAVY, fontWeight: 700, minWidth: 38, textAlign: "right" }}>{r.text(r.value!)}</span>
                          </div>
                        : <span style={{ color: HEADER_NAVY, fontWeight: 700 }}>{r.text(r.value!)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {missing.length > 0 && (
              <p style={{ margin: "8px 0 0", fontSize: 10, color: "#9CA3AF" }}>No data yet for {missing.join(", ")}.</p>
            )}
            <p style={{ margin: "8px 0 0", fontSize: 10, color: "#6B7280" }}>Ventures whose founders are from {c.country}. The ventures may operate elsewhere.</p>
          </div>
        );
      })()}
    </div>
  );
}

/** Phones (≤640px) get the same At a Glance layout as the Executive and HEMP dashboards. */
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

const GLANCE_GROUPS = ["Participation", "HENT Engagement"] as const;

export default function HENTAtAGlance() {
  const phone = usePhone();
  const [glanceTab, setGlanceTab] = useState(0);
  // Phones show one card group at a time, picked with the section pills.
  // Phones show one group at a time. A class (not inline display) so it beats the phone grid rule.
  const groupClass = (i: number) => (phone && glanceTab !== i ? " chii-group-off" : "");
  // Live progress against target for the stat cards, from v_progress (HENT rows).
  const progressRows = useProgress("HENT");
  const dataSource = useDataSource("HENT");
  const syncedAt = useSyncedAt("HENT");
  const { data: headlines } = useDashboardData(() => fetchSection("At a Glance").then(r => r.headlines || []), []);
  const { data: segments } = useDashboardData(() => fetchSection("At a Glance").then(r => r.segments || []), []);

  const { data: hentCountries } = useDashboardData(
    () => fetch("/api/hent-map").then(r => r.json()).then(r => (Array.isArray(r?.countries) ? r.countries : [])),
    []
  );

  const headline = (metric: string): number | null =>
    headlines?.find((h: any) => h.metric === metric)?.value ?? null;

  const segmentPct = (metric: string, segment: "female" | "male"): number | null => {
    const total = headline(metric);
    const count = segments?.find((s: any) => s.metric === metric && s.segment === segment)?.value;
    if (!total || count === undefined || count === null) return null;
    return Math.round((count / total) * 1000) / 10;
  };

  const totalParticipants = headline("Total Participants");
  const femaleShare = segmentPct("Total Participants", "female");
  const maleShare = segmentPct("Total Participants", "male");

  // Key insights are calculated from the synced HENT data (lib/hent-insights), like the Executive's.
  const { data: insightResult } = useDashboardData<{ insights: any[] }>(
    () => fetch("/api/hent-insights").then(r => r.json()),
    []
  );
  const insightRows = insightResult?.insights ?? [];
  const insights = insightRows.length > 0
    ? insightRows.map((row: any) => ({ title: row.title, figure: row.figure ?? null, detail: row.detail, copy: row.copy }))
    : [
        { title: "In coming data", figure: null, detail: "", copy: "" },
      ];

  return (
    <div style={{ backgroundColor: "#f8fafc" }}>
      <PortalNav portal="hent" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-2">
        <header style={{ position: "relative", overflow: "hidden", backgroundColor: HERO, borderRadius: 12, minHeight: 120, display: "flex", alignItems: "center" }}>
          <div style={{ position: "absolute", inset: 0, zIndex: 3, pointerEvents: "none", backgroundImage: "url('/images/Pat.png')", backgroundSize: "auto 100%", backgroundRepeat: "repeat", backgroundPosition: "center", opacity: 0.12 }} />
          <img className="chii-header-art chii-header-art-left" src="/images/design1.png" alt="" aria-hidden="true"
            style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", height: "100%", width: "auto", zIndex: 1, pointerEvents: "none", userSelect: "none" }} />
          <img className="chii-header-art chii-header-art-right" src="/images/design1.png" alt="" aria-hidden="true"
            style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%) scaleX(-1)", height: "100%", width: "auto", zIndex: 1, pointerEvents: "none", userSelect: "none" }} />
          <div className="chii-header-fade" style={{ ["--chii-fade" as any]: HERO, position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none", background: "linear-gradient(90deg, rgba(45,106,79,0) 0%, #2D6A4F 34%, #2D6A4F 66%, rgba(45,106,79,0) 100%)" }} />
          <div className="chii-header-text px-4 sm:px-6 py-6" style={{ position: "relative", zIndex: 10, width: "100%" }}>
            <div style={{ textAlign: "center" }}>
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>HENT At a Glance</h1>
              <p className="chii-header-sub text-[13px] mt-2 font-medium" style={{ color: "rgba(190,228,214,0.78)" }}>
                Health Entrepreneurship Programme Dashboard
              </p>
              <div className="chii-meta-row mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px]" style={{ color: "rgba(190,228,214,0.5)" }}>
                <span className="chii-meta-optional"><span style={{ color: "rgba(190,228,214,0.8)", fontWeight: 600 }}>Data source:</span> {dataSource}</span>
                <span aria-hidden="true" className="chii-meta-sep">·</span>
                <span><span style={{ color: "rgba(190,228,214,0.8)", fontWeight: 600 }}>Period:</span> 2025–2030</span>
                <span aria-hidden="true" className="chii-meta-sep">·</span>
                <span><span style={{ color: "rgba(190,228,214,0.8)", fontWeight: 600 }}>Last updated:</span> {syncedAt}</span>
              </div>
            </div>
          </div>
        </header>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-10 py-5 sm:py-7">
        {/* Phones: map preview (opens the map page), then the section pills */}
        {phone && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ marginBottom: 10 }}>
              <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary, #111827)" }}>Founder nationality</h2>
              <p style={{ fontSize: 11.5, color: "#6B7280" }}>Ventures by the country their founders come from, not where the ventures operate</p>
            </div>
            <PhoneMap variant="preview" href="/hent/map" unit="ventures" color={HERO} basis="by founder nationality"
              layers={hentMapLayers({ countries: hentCountries ?? [] })}
              headlines={{ ventures: { total: headline("Ventures Supported"), countries: (hentCountries ?? []).filter((c: any) => (c.ventures ?? 0) > 0).length } }} />
            {/* The standard section filter pills; they name the group, so no section title below */}
            <div className="chii-section-pills" style={{ display: "flex", gap: 8, marginTop: 18 }}>
              {GLANCE_GROUPS.map((g, i) => {
                const on = glanceTab === i;
                return (
                  <button key={g} onClick={() => setGlanceTab(i)} aria-pressed={on}
                    style={{ border: `1px solid ${on ? HERO : "rgba(45,106,79,0.25)"}`, backgroundColor: on ? HERO : "white", color: on ? "white" : HERO, cursor: "pointer" }}>
                    {sectionLabel(g)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="chii-glance-grid" style={{ display: "grid", gridTemplateColumns: "210px minmax(0, 1fr) 210px", gap: 24, alignItems: "stretch" }}>
          <div className={"chii-glance-cards" + groupClass(0)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 className="chii-glance-heading" style={{ fontSize: 11, fontWeight: 800, color: HEADER_NAVY, textTransform: "uppercase", letterSpacing: "0.04em", textAlign: "center" }}>Participation</h2>
            <KPICard label="Total Participants" insight={progressInsight(progressFor(progressRows, "Total Participants"))} value={totalParticipants} Icon={Users} info="Total participants across all HENT programmes." />
            <KPICard label="Countries Reached" insight={progressInsight(progressFor(progressRows, "Countries Reached"))} value={headline("Countries Reached")} Icon={Target} info="Countries where HENT participants are based." />
            <KPICard label="Ventures Supported" insight={progressInsight(progressFor(progressRows, "Ventures Supported"))} value={headline("Ventures Supported")} Icon={Briefcase} info="Ventures receiving HENT support." />
            <KPICard label="Ventures Funded" insight={progressInsight(progressFor(progressRows, "Ventures Funded"))} value={headline("Ventures Funded")} Icon={Award} info="Ventures that received capital." />
            <KPICard label="Total Jobs Created" insight={progressInsight(progressFor(progressRows, "Total Jobs Created"))} value={headline("Total Jobs Created")} Icon={TrendingUp} info="Jobs created across HENT ventures." />
            <KPICard label="Capital Deployed" insight={progressInsight(progressFor(progressRows, "Capital Deployed"))} value={headline("Capital Deployed")} Icon={Zap} info="Capital deployed to HENT ventures." />
            <KPICard label="Employment Rate" insight={progressInsight(progressFor(progressRows, "Employment Rate"))} value={headline("Employment Rate")} unit="%" Icon={Briefcase} info="Share of participants in employment." />
          </div>

          <div className="chii-glance-map" style={{ display: "flex", minHeight: 0 }}><HentMap countries={hentCountries || []} /></div>

          <div className={"chii-glance-cards" + groupClass(1)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 className="chii-glance-heading" style={{ fontSize: 11, fontWeight: 800, color: HEADER_NAVY, textTransform: "uppercase", letterSpacing: "0.04em", textAlign: "center" }}>HENT ENGAGEMENT</h2>
            {PROGRAMMES.map(name => (
              <KPICard key={name} label={name} insight={progressInsight(progressFor(progressRows, name))} value={headline(name)} Icon={Users} />
            ))}
          </div>
        </div>
      </div>

      {phone && (
        <div className="px-4" style={{ marginTop: 6 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary, #111827)", marginBottom: 8 }}>Key insights</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {insights.map((insight, i) => (
              <div key={insight.title} style={{ display: "flex", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 12, border: "1px solid #E5E7EB", borderLeft: `4px solid ${["#042C53", "#16A34A", "#3B82F6", "#9333EA"][i % 4]}`, padding: "10px 12px" }}>
                <p style={{ fontSize: insight.figure ? 19 : 11, fontWeight: 800, color: "#042C53", lineHeight: 1.1, minWidth: 58, flexShrink: 0 }}>{insight.figure ?? NOT_AVAILABLE}</p>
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
              key={insight.title}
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
              <p style={{ fontSize: insight.figure ? 28 : 14, fontWeight: 800, color: "#042C53", lineHeight: 1.2, margin: 0, marginTop: 8 }}>
                {insight.figure ?? NOT_AVAILABLE}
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

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-10">
        <PortalFooter source={dataSource} portal="hent" synced={syncedAt} />
      </div>
    </div>
  );
}

"use client";
// The reach map for phones, shared by the Executive and HEMP dashboards.
//  - variant "full": the map page (/executive/at-a-glance/map, /hemp/map). Chips on top switch what
//    the map shows. Tapping a country flies there and shows that country's card; Reset (or closing
//    the card) returns to Africa.
//  - variant "preview": a small still map on At a Glance that opens the map page.
// The map always opens, and resets, on Africa.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ArrowLeft, Maximize2, RotateCcw, X } from "lucide-react";
import { COUNTRY_COORDS } from "@/lib/country-coords";

export type MapLayer = { key: string; label: string; rows: { country: string; value: number; female?: number | null }[] };
type CountryRow = { country: string; value: number; female: number | null };

const NAVY = "#102C5E";
const FEMALE = "#DC2626";
// West, south, east, north edges of Africa.
const AFRICA: [[number, number], [number, number]] = [[-18, -35], [52, 37.5]];

let tokenReady = false;
async function loadToken() {
  if (tokenReady) return true;
  const res = await fetch("/api/mapbox-token").catch(() => null);
  const body = res?.ok ? await res.json().catch(() => null) : null;
  if (!body?.token) return false;
  mapboxgl.accessToken = body.token;
  tokenReady = true;
  return true;
}

/** One row per country, largest first, only countries we can place. */
function byCountry(rows: MapLayer["rows"]): CountryRow[] {
  const m = new Map<string, CountryRow>();
  for (const r of rows ?? []) {
    if (!r?.country || !COUNTRY_COORDS[r.country]) continue;
    const prev = m.get(r.country) ?? { country: r.country, value: 0, female: null };
    prev.value += Number(r.value) || 0;
    if (r.female != null) prev.female = (prev.female ?? 0) + Number(r.female);
    m.set(r.country, prev);
  }
  return Array.from(m.values()).filter(r => r.value > 0).sort((a, b) => b.value - a.value);
}

const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export function PhoneMap({
  layers,
  variant = "full",
  href,
  backHref,
  backLabel = "At a Glance",
  unit = "reached",
  headlines,
  color = "#479BD6",
  basis,
}: {
  layers: MapLayer[];
  variant?: "full" | "preview";
  /** preview: the map page it opens */
  href?: string;
  /** full: where the back button goes */
  backHref?: string;
  backLabel?: string;
  /** preview: the word after the total, e.g. "reached" or "students" */
  unit?: string;
  /** The dashboard's own headline figures per layer key, shown instead of the sum of the mapped
   *  countries (a participant with no country is in the headline but not on the map). */
  headlines?: Record<string, { total?: number | null; countries?: number | null }>;
  /** Marker colour (HENT uses its green). */
  color?: string;
  /** What a country's number is based on when that isn't obvious, e.g. "by founder nationality"
   *  (HENT: the founders' country, not where the venture operates). Shown in the hint and the country card. */
  basis?: string;
}) {
  const full = variant === "full";
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<{ country: string; el: HTMLDivElement; marker: mapboxgl.Marker }[]>([]);
  const [ready, setReady] = useState(false);
  const [layerKey, setLayerKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null); // the tapped country
  const layer = layers.find(l => l.key === layerKey) ?? layers[0];
  const rows = layer ? byCountry(layer.rows) : [];
  const total = rows.reduce((s, r) => s + r.value, 0);
  const head = layer ? headlines?.[layer.key] : undefined;
  const shownTotal = head?.total ?? total;
  // A country count only when we know one: a headline, or the countries on the map. Never "0 countries".
  const shownCountries = head?.countries || rows.length || null;
  const countriesText = shownCountries ? ` · ${shownCountries} ${shownCountries === 1 ? "country" : "countries"}` : "";
  // Nothing mapped and no headline yet (still loading, or no data): say so instead of showing 0.
  const hasData = rows.length > 0 || head?.total != null;
  const others = layers.filter(l => l !== layer).map(l => ({ label: l.label, rows: byCountry(l.rows) }));
  const rowsKey = JSON.stringify(rows);
  const padding = full ? { top: 56, bottom: 20, left: 12, right: 12 } : { top: 8, bottom: 44, left: 8, right: 8 };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!(await loadToken()) || cancelled || !box.current) return;
      const m = new mapboxgl.Map({
        container: box.current,
        style: "mapbox://styles/mapbox/dark-v11",
        bounds: AFRICA,
        fitBoundsOptions: { padding },
        projection: "mercator" as any,
        attributionControl: false,
        logoPosition: "bottom-left",
        interactive: full,
        cooperativeGestures: false,
      });
      // Full map: zoom in / out buttons on the right, below the layer chips (see .chii-phone-map in globals.css).
      if (full) m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = m;
      m.on("load", () => { if (!cancelled) setReady(true); });
      if (full) m.on("click", () => setSelected(null));
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showAfrica = (animate = true) => mapRef.current?.fitBounds(AFRICA, { padding, duration: animate ? 900 : 0 });

  // Markers follow the chosen layer.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    markers.current.forEach(x => x.marker.remove());
    const max = Math.max(1, ...rows.map(r => r.value));
    markers.current = rows.map(r => {
      const [lat, lng] = COUNTRY_COORDS[r.country];
      const el = document.createElement("div");
      const size = full ? Math.round(20 + 18 * Math.sqrt(r.value / max)) : Math.round(8 + 10 * Math.sqrt(r.value / max));
      Object.assign(el.style, {
        width: `${size}px`, height: `${size}px`, borderRadius: "50%", background: color,
        border: full ? "2px solid white" : "1.5px solid white", boxShadow: "0 0 0 3px rgba(71,155,214,0.28)",
        color: "white", display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "9.5px", fontWeight: "800", cursor: full ? "pointer" : "default",
        transition: "transform 200ms ease, background 200ms ease",
      });
      if (full) {
        el.textContent = short(r.value);
        el.setAttribute("aria-label", `${r.country}: ${r.value.toLocaleString()}`);
        el.addEventListener("click", e => { e.stopPropagation(); setSelected(r.country); });
      }
      const marker = new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(m);
      return { country: r.country, el, marker };
    });
    setSelected(null);
    showAfrica(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, rowsKey]);

  // The tapped country drives the map.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || !full) return;
    markers.current.forEach(x => {
      const on = x.country === selected;
      x.el.style.transform = on ? "scale(1.25)" : "scale(1)";
      x.el.style.background = on ? "#F59E0B" : color;
      x.el.style.zIndex = on ? "2" : "1";
    });
    if (!selected) { showAfrica(); return; }
    const [lat, lng] = COUNTRY_COORDS[selected];
    m.flyTo({ center: [lng, lat], zoom: 4.3, offset: [0, -70], duration: 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, ready]);

  const reset = () => setSelected(null);

  /* ── Preview: a still map that opens the map page ── */
  if (!full) {
    const preview = (
      <div style={{ position: "relative", height: 210, borderRadius: 14, overflow: "hidden", backgroundColor: "#1f2937", boxShadow: "var(--shadow-md)" }}>
        <div ref={box} style={{ position: "absolute", inset: 0 }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, padding: "10px 12px 22px", color: "white",
          background: "linear-gradient(to bottom, rgba(10,20,40,0.9), rgba(10,20,40,0))" }}>
          <p style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>
            {hasData ? shownTotal.toLocaleString() : <span style={{ fontSize: 13 }}>In coming data</span>} <span style={{ fontSize: 11.5, fontWeight: 600, opacity: 0.8 }}>{hasData ? unit : ""}</span>
            {hasData && <span style={{ fontSize: 11.5, fontWeight: 600, opacity: 0.8 }}>{countriesText}</span>}
          </p>
          {hasData && rows.length === 0 && (
            <p style={{ fontSize: 11, fontWeight: 600, opacity: 0.75, marginTop: 3 }}>Country breakdown: In coming data</p>
          )}
        </div>
        <span style={{ position: "absolute", right: 10, bottom: 10, display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 800, color: NAVY, backgroundColor: "white", borderRadius: 999, padding: "7px 12px", boxShadow: "0 2px 8px rgba(0,0,0,0.3)" }}>
          <Maximize2 size={13} /> Open map
        </span>
      </div>
    );
    return href ? <Link href={href} aria-label="Open the map" style={{ display: "block" }}>{preview}</Link> : preview;
  }

  /* ── Full map page ── */
  const floating: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, height: 34, borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.96)", color: NAVY, fontSize: 12, fontWeight: 800, border: "none",
    boxShadow: "0 2px 8px rgba(0,0,0,0.3)", cursor: "pointer", flexShrink: 0,
  };
  const pick = rows.find(r => r.country === selected) ?? null;
  const rank = pick ? rows.indexOf(pick) + 1 : 0;
  const pickPct = pick && pick.female != null && pick.value ? Math.round((pick.female / pick.value) * 1000) / 10 : null;
  const pickOthers = pick
    ? others.map(o => ({ label: o.label, v: o.rows.find(x => x.country === pick.country)?.value ?? null }))
    : [];

  return (
    <div className="chii-phone-map" style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", backgroundColor: "#1f2937" }}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />

      {/* Back + layer chips */}
      <div style={{ position: "absolute", top: 10, left: 10, right: 10, display: "flex", gap: 6, zIndex: 3 }}>
        {backHref && (
          <Link href={backHref} aria-label={`Back to ${backLabel}`} style={{ ...floating, width: 34 }}>
            <ArrowLeft size={16} />
          </Link>
        )}
        <div className="chii-rail" style={{ gap: 6, flex: 1, minWidth: 0 }}>
          {layers.map(l => {
            const on = l === layer;
            return (
              <button key={l.key} onClick={() => setLayerKey(l.key)}
                style={{ height: 34, fontSize: 12, fontWeight: 700, padding: "0 12px", borderRadius: 999, whiteSpace: "nowrap", cursor: "pointer",
                  border: on ? "1px solid white" : "1px solid rgba(255,255,255,0.25)",
                  backgroundColor: on ? "white" : "rgba(15,23,42,0.65)", color: on ? NAVY : "white", backdropFilter: "blur(6px)" }}>
                {l.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Reset to Africa */}
      <button onClick={reset} title="Reset map view" style={{ ...floating, position: "absolute", right: 10, bottom: pick ? 158 : 14, padding: "0 12px", zIndex: 3, transition: "bottom 250ms ease" }}>
        <RotateCcw size={14} /> Reset
      </button>

      {/* Hint, then the tapped country's card */}
      {!pick && rows.length > 0 && (
        <div style={{ position: "absolute", left: 10, top: 52, zIndex: 3, height: 28, display: "flex", alignItems: "center", padding: "0 11px", borderRadius: 999, backgroundColor: "rgba(15,23,42,0.7)", color: "white", fontSize: 11, fontWeight: 600, backdropFilter: "blur(6px)" }}>
          {shownTotal.toLocaleString()} {layer?.label.toLowerCase()}{basis ? ` ${basis}` : ""}{countriesText} · tap one
        </div>
      )}
      {!pick && rows.length === 0 && hasData && (
        <div style={{ position: "absolute", left: 10, top: 52, zIndex: 3, height: 28, display: "flex", alignItems: "center", padding: "0 11px", borderRadius: 999, backgroundColor: "rgba(15,23,42,0.7)", color: "white", fontSize: 11, fontWeight: 600, backdropFilter: "blur(6px)" }}>
          {shownTotal.toLocaleString()} {layer?.label.toLowerCase()} · country breakdown: In coming data
        </div>
      )}
      {pick && (
        <div role="dialog" aria-label={pick.country}
          style={{ position: "absolute", left: 10, right: 10, bottom: 10, zIndex: 4, backgroundColor: "var(--bg-surface, #fff)", borderRadius: 14, padding: "11px 13px 12px", boxShadow: "0 8px 24px rgba(0,0,0,0.35)", borderLeft: `4px solid ${NAVY}` }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted, #6B7280)" }}>#{rank} of {rows.length} · {layer?.label}</p>
              <p style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary, #111827)", marginTop: 1 }}>{pick.country}</p>
            </div>
            <button onClick={reset} aria-label="Close" style={{ width: 28, height: 28, borderRadius: 999, border: "none", backgroundColor: "var(--bg-tint, #F3F4F6)", color: "var(--text-secondary, #374151)", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
              <X size={14} />
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 2 }}>
            <span style={{ fontSize: 24, fontWeight: 800, color: NAVY, lineHeight: 1.1 }}>{pick.value.toLocaleString()}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted, #6B7280)" }}>{Math.round((pick.value / Math.max(total, 1)) * 1000) / 10}% of all</span>
            {pickPct !== null && <span style={{ fontSize: 11, fontWeight: 700, color: FEMALE, marginLeft: "auto" }}>{pickPct}% female</span>}
          </div>
          {basis && <p style={{ fontSize: 10.5, color: "var(--text-muted, #6B7280)", marginTop: 3 }}>Counted {basis}, not where the venture operates.</p>}
          {pickOthers.length > 0 && (
            <div style={{ display: "flex", gap: 6, marginTop: 8, overflowX: "auto", scrollbarWidth: "none" }}>
              {pickOthers.map(o => (
                <div key={o.label} style={{ flexShrink: 0, padding: "5px 9px", borderRadius: 8, backgroundColor: "var(--bg-tint, #F3F4F6)" }}>
                  <p style={{ fontSize: 9, fontWeight: 700, color: "var(--text-muted, #6B7280)", whiteSpace: "nowrap" }}>{o.label}</p>
                  <p style={{ fontSize: 13, fontWeight: 800, color: o.v === null ? "var(--text-muted, #9CA3AF)" : NAVY }}>{o.v === null ? "—" : o.v.toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

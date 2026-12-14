"use client";

// Shared pieces of the Control Panel pages (/admin and /admin/logs), styled like the Executive dashboard:
// navy-banded panels, section headers, section pills with a Filters dropdown, tables and formatting helpers.
import { useState } from "react";
import { Info, RefreshCw, SlidersHorizontal, X, Search } from "lucide-react";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { chartClick } from "@/lib/download-chart";
import type { Role } from "@/lib/access";

export type Where = { city: string | null; region: string | null; country: string | null };

/* ── palette (matches the Executive pages) ── */
export const NAVY = "var(--brand-secondary)";
export const BAND = "var(--brand-secondary)";
export const TICK = "#D17A86";
export const C_BLUE = "#102C5E";
export const LINE = "rgba(0,33,71,0.08)";
export const DAY = 86_400_000;

export const METHOD_LABEL: Record<string, string> = { password: "Password", otp: "Email link", magiclink: "Email link", oauth: "Google" };
export const METHOD_COLOR: Record<string, string> = { Password: "#102C5E", "Email link": "#479BD6", Google: "#E0A458", Other: "#9CA3AF" };
export const methodName = (m: string | null) => (m && METHOD_LABEL[m]) || "Other";
export const PROVIDER_LABEL: Record<string, string> = { email: "Email", google: "Google" };
export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };
export const ROLE_COLOR: Record<string, string> = { Admin: "#102C5E", Executive: "#479BD6", HEMP: "#0D9488", HENT: "#7C3AED", HECO: "#2563EB", HM: "#E0A458", "No access": "#C5D2E0" };
export const DASH_LABEL: Record<string, string> = { EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };

/* ── formatting ── */
/** Times are shown in Central Africa Time, like the rest of the dashboard. */
export function fmtTime(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " CAT";
}
export function ago(iso: string | null): string {
  if (!iso) return "";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
/** A short device description from the browser's user agent. */
export function device(ua: string | null): string {
  if (!ua) return "—";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}
/** "Kigali, Rwanda" from Vercel's location (country is a 2-letter code). Empty for local or older sign-ins. */
export const COUNTRY_NAME = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export const countryName = (code: string | null) => (code ? (COUNTRY_NAME?.of(code) ?? code) : null);
export function place(p: Where): string | null {
  const parts = [p.city, countryName(p.country)].filter(Boolean) as string[];
  return parts.length ? parts.join(", ") : p.region;
}
/** Kigali calendar day (YYYY-MM-DD) for grouping. */
export const kigaliDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });

/* ── shared pieces, as on the Executive pages ── */
export function SectionHeader({ title, blurb }: { title: string; blurb: string }) {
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

/** Navy-banded panel. Charts can be clicked to save as PNG; tables (`table`) cannot, so their buttons work. */
export function Panel({ title, subtitle, info, right, table = false, children }: {
  title: string; subtitle: string; info?: string; right?: React.ReactNode; table?: boolean; children: React.ReactNode;
}) {
  const [tip, setTip] = useState(false);
  return (
    <div style={{ backgroundColor: "var(--bg-surface, white)", borderRadius: 10, border: `1px solid ${LINE}`, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ backgroundColor: BAND, padding: "10px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: TICK, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", lineHeight: 1.2 }}>{title}</p>
              {info && (
                <span style={{ position: "relative", display: "flex", cursor: "pointer" }} onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
                  <Info size={11} color="rgba(181,212,244,0.85)" />
                  {tip && (
                    <span style={{ position: "absolute", top: "calc(100% + 7px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "white", color: "var(--brand-secondary)", fontSize: 10.5, fontWeight: 400, textTransform: "none", letterSpacing: 0, lineHeight: 1.5, padding: "8px 11px", borderRadius: 7, width: 220, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: "1px solid #E0ECFF", zIndex: 100, textAlign: "left", pointerEvents: "none" }}>
                      {info}
                    </span>
                  )}
                </span>
              )}
            </div>
            <p style={{ fontSize: 9.5, color: "rgba(181,212,244,0.7)", marginTop: 1 }}>{subtitle}</p>
          </div>
        </div>
        {right}
      </div>
      {table ? (
        <div style={{ padding: "14px 18px 18px", flex: 1 }}>{children}</div>
      ) : (
        <div data-chart-body onClick={chartClick(title)} title="Click to download as PNG"
          style={{ cursor: "pointer", padding: "16px 18px 18px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <ChartSaveButton title={title} />{children}
        </div>
      )}
    </div>
  );
}

export function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ backgroundColor: "white", border: "1px solid #E0ECFF", borderRadius: 8, padding: "8px 11px", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", fontSize: 11 }}>
      {label && <p style={{ fontWeight: 700, color: C_BLUE, marginBottom: 4 }}>{label}</p>}
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: "#374151", display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: p.color ?? p.fill }} />{p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
}

export function Pill({ label, color }: { label: string; color: string }) {
  return <span style={{ display: "inline-block", fontSize: 10.5, fontWeight: 700, color, border: `1px solid ${color}55`, backgroundColor: `${color}14`, borderRadius: 999, padding: "2px 8px", marginRight: 4, marginBottom: 2, whiteSpace: "nowrap" }}>{label}</span>;
}
export function PlaceCell({ p }: { p: Where }) {
  const where = place(p);
  return where ? <span>{where}</span> : <span style={{ color: "#9CA3AF" }}>Unknown</span>;
}
export function Empty({ text }: { text: string }) {
  return <p style={{ textAlign: "center", color: "#9CA3AF", fontSize: 13, padding: "36px 0" }}>{text}</p>;
}

export const th: React.CSSProperties = { textAlign: "left", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#6B7280", padding: "9px 10px", borderBottom: `1px solid ${LINE}`, whiteSpace: "nowrap", backgroundColor: "rgba(0,33,71,0.025)" };
export const td: React.CSSProperties = { fontSize: 12.5, color: "var(--text-primary, #111827)", padding: "10px", borderBottom: "1px solid rgba(0,33,71,0.05)", verticalAlign: "middle" };
export const controlStyle: React.CSSProperties = { fontSize: 12, border: "1px solid rgba(0,33,71,0.15)", borderRadius: 8, padding: "6px 9px", backgroundColor: "var(--bg-surface, #fff)", color: "var(--text-primary, #111827)" };

/** Section pills on the left; Refresh and a Filters dropdown on the right (the dashboards' section bar). */
export function SectionBar<S extends string>({ sections, section, onSection, badges = {}, loading, onRefresh, activeCount, onReset, children }: {
  sections: readonly S[]; section: S; onSection: (s: S) => void; badges?: Partial<Record<S, number>>;
  loading: boolean; onRefresh: () => void; activeCount: number; onReset: () => void; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="chii-section-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
      <div className="chii-section-pills" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {sections.map(s => {
          const on = section === s;
          const badge = badges[s] ?? 0;
          return (
            <button key={s} onClick={() => onSection(s)} aria-pressed={on}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                border: `1px solid ${on ? NAVY : "rgba(0,33,71,0.15)"}`, backgroundColor: on ? NAVY : "white", color: on ? "white" : "#6B7280" }}>
              {s}
              {badge > 0 && <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: TICK, borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{badge}</span>}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={onRefresh} disabled={loading} title="Reload"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: loading ? "wait" : "pointer", border: "1px solid rgba(0,33,71,0.15)", backgroundColor: "white", color: "#374151" }}>
          <RefreshCw size={13} className={loading ? "animate-spin" : undefined} /><span className="hidden sm:inline">Refresh</span>
        </button>
        <div style={{ position: "relative", flexShrink: 0 }}>
          <button onClick={() => setOpen(o => !o)}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
              border: `1px solid ${activeCount || open ? NAVY : "rgba(0,33,71,0.15)"}`, backgroundColor: open ? NAVY : "white", color: open ? "white" : "#374151" }}>
            <SlidersHorizontal size={13} /> Filters
            {activeCount > 0 && (
              <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: open ? "rgba(255,255,255,0.25)" : C_BLUE, borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{activeCount}</span>
            )}
          </button>
          {open && (
            <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 50, width: 320, maxWidth: "calc(100vw - 32px)", backgroundColor: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.12)", boxShadow: "0 10px 30px rgba(0,0,0,0.14)", overflow: "hidden" }}>
              <div style={{ backgroundColor: BAND, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: "white", textTransform: "uppercase", letterSpacing: "0.04em" }}>Filters</p>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {activeCount > 0 && (
                    <button onClick={onReset} style={{ fontSize: 10, fontWeight: 600, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "3px 8px", backgroundColor: "rgba(255,255,255,0.08)", cursor: "pointer" }}>Reset</button>
                  )}
                  <button onClick={() => setOpen(false)} title="Close" style={{ color: "white", display: "flex", cursor: "pointer", background: "none", border: "none", padding: 0 }}><X size={13} /></button>
                </div>
              </div>
              <div style={{ padding: "12px 14px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>{children}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Email search box for the Filters dropdown. */
export function EmailSearch({ value, onChange, label = "Email", placeholder = "Search by email…" }: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string }) {
  return (
    <label style={{ position: "relative", display: "block" }}>
      <span style={{ display: "block", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#6B7280", marginBottom: 4 }}>{label}</span>
      <Search size={13} style={{ position: "absolute", left: 9, bottom: 9, color: "#9CA3AF" }} />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder.replace("…", "")}
        style={{ ...controlStyle, width: "100%", paddingLeft: 28 }} />
    </label>
  );
}

export const PERIODS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

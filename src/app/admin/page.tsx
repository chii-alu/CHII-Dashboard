"use client";

// Control Panel (CONTROL_PANEL_USERS only): accounts, dashboard access, access requests and sign-in activity.
// Laid out like the Executive pages: header, stat cards, section pills with Filters on the right,
// navy-banded panels and the shared footer.
// Data: /api/admin/overview. Actions: /api/admin/role (change a role), /api/admin/requests (approve etc.).
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, LogIn, UserPlus, Activity, Search, RefreshCw, MailQuestion, Info, SlidersHorizontal, X } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList } from "recharts";
import { MetadataHeader } from "@/components/MetadataHeader";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DonutRing as Donut } from "@/components/charts/donut-chart";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { FilterSelect } from "@/components/ui/executive";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import { chartClick } from "@/lib/download-chart";
import { ROLES, NEW_ALU_EMAIL_ROLE, dashboardsFor, type Role } from "@/lib/access";

type AdminUser = {
  id: string; email: string | null; role: Role | null; providers: string[];
  createdAt: string | null; lastSignInAt: string | null; signIns90d: number;
};
type Where = { city: string | null; region: string | null; country: string | null };
type AccessRequest = Where & {
  id: number; email: string; method: string | null; status: "pending" | "approved" | "rejected"; role: Role | null;
  requested_at: string; last_seen_at: string; attempts: number; decided_at: string | null; decided_by: string | null;
};
type SignInEvent = Where & { id: number; user_id: string | null; email: string | null; method: string | null; ip: string | null; user_agent: string | null; created_at: string };

/* ── palette (matches the Executive pages) ── */
const NAVY = "var(--brand-secondary)";
const BAND = "var(--brand-secondary)";
const TICK = "#D17A86";
const C_BLUE = "#102C5E";
const LINE = "rgba(0,33,71,0.08)";
const DAY = 86_400_000;

const METHOD_LABEL: Record<string, string> = { password: "Password", otp: "Email link", magiclink: "Email link", oauth: "Google" };
const METHOD_COLOR: Record<string, string> = { Password: "#102C5E", "Email link": "#479BD6", Google: "#E0A458", Other: "#9CA3AF" };
const methodName = (m: string | null) => (m && METHOD_LABEL[m]) || "Other";
const PROVIDER_LABEL: Record<string, string> = { email: "Email", google: "Google" };
const ROLE_LABEL: Record<Role, string> = { admin: "Admin", EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };
const ROLE_COLOR: Record<string, string> = { Admin: "#102C5E", Executive: "#479BD6", HEMP: "#0D9488", HENT: "#7C3AED", HECO: "#2563EB", HM: "#E0A458", "No access": "#C5D2E0" };
const DASH_LABEL: Record<string, string> = { EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };

const SECTIONS = ["Overview", "Access Requests", "Accounts", "Sign-in Activity"] as const;
type Section = (typeof SECTIONS)[number];
const PERIODS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

/* ── formatting ── */
/** Times are shown in Central Africa Time, like the rest of the dashboard. */
function fmtTime(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " CAT";
}
function ago(iso: string | null): string {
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
function device(ua: string | null): string {
  if (!ua) return "—";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}
/** "Kigali, Rwanda" from Vercel's location (country is a 2-letter code). Empty for local or older sign-ins. */
const COUNTRY_NAME = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (code: string | null) => (code ? (COUNTRY_NAME?.of(code) ?? code) : null);
function place(p: Where): string | null {
  const parts = [p.city, countryName(p.country)].filter(Boolean) as string[];
  return parts.length ? parts.join(", ") : p.region;
}
/** Kigali calendar day (YYYY-MM-DD) for grouping. */
const kigaliDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });

/* ── shared pieces, as on the Executive pages ── */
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

/** Navy-banded panel. Charts can be clicked to save as PNG; tables (`table`) cannot, so their buttons work. */
function Panel({ title, subtitle, info, right, table = false, children }: {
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

function ChartTip({ active, payload, label }: any) {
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

function Pill({ label, color }: { label: string; color: string }) {
  return <span style={{ display: "inline-block", fontSize: 10.5, fontWeight: 700, color, border: `1px solid ${color}55`, backgroundColor: `${color}14`, borderRadius: 999, padding: "2px 8px", marginRight: 4, marginBottom: 2, whiteSpace: "nowrap" }}>{label}</span>;
}
function PlaceCell({ p }: { p: Where }) {
  const where = place(p);
  return where ? <span>{where}</span> : <span style={{ color: "#9CA3AF" }}>Unknown</span>;
}
function Empty({ text }: { text: string }) {
  return <p style={{ textAlign: "center", color: "#9CA3AF", fontSize: 13, padding: "36px 0" }}>{text}</p>;
}

const th: React.CSSProperties = { textAlign: "left", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#6B7280", padding: "9px 10px", borderBottom: `1px solid ${LINE}`, whiteSpace: "nowrap", backgroundColor: "rgba(0,33,71,0.025)" };
const td: React.CSSProperties = { fontSize: 12.5, color: "var(--text-primary, #111827)", padding: "10px", borderBottom: "1px solid rgba(0,33,71,0.05)", verticalAlign: "middle" };
const controlStyle: React.CSSProperties = { fontSize: 12, border: "1px solid rgba(0,33,71,0.15)", borderRadius: 8, padding: "6px 9px", backgroundColor: "var(--bg-surface, #fff)", color: "var(--text-primary, #111827)" };

export default function ControlPanelPage() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [events, setEvents] = useState<SignInEvent[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedAt, setLoadedAt] = useState<string>("");

  const [section, setSection] = useState<Section>("Overview");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [period, setPeriod] = useState("30");
  const [methodFilter, setMethodFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [query, setQuery] = useState("");

  const [requestTab, setRequestTab] = useState<AccessRequest["status"]>("pending");
  const [requestRole, setRequestRole] = useState<Record<number, Role>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Could not load the Control Panel.");
      setUsers(json.users);
      setEvents(json.events);
      setRequests(json.requests ?? []);
      setMe(json.me);
      setError(null);
      setLoadedAt(fmtTime(new Date().toISOString()));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  /* ── actions ── */
  async function changeRole(u: AdminUser, next: string) {
    const role = next === "none" ? null : (next as Role);
    const nextLabel = role ? ROLE_LABEL[role] : "No access";
    if (!window.confirm(`Change ${u.email ?? "this account"} to "${nextLabel}"?`)) return;
    setSaving(u.id);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: u.id, role }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Could not save the role.");
      setUsers(list => (list ?? []).map(x => (x.id === u.id ? { ...x, role } : x)));
      const mail = json.emailSent ? " Their access request was approved and a sign-in link was emailed."
        : json.emailSent === false ? ` Their access request was approved, but the sign-in email failed (${json.emailError}). Use "Resend link" under Access Requests.` : "";
      setNotice(`${u.email ?? "Account"} is now "${nextLabel}".${mail}`);
      if (json.emailSent !== undefined) load();
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setSaving(null);
    }
  }

  async function decide(r: AccessRequest, action: "approve" | "resend" | "reject" | "revoke") {
    const role = requestRole[r.id] ?? NEW_ALU_EMAIL_ROLE;
    const question = {
      approve: `Give ${r.email} the "${ROLE_LABEL[role]}" role and email them a sign-in link?`,
      resend: `Email ${r.email} a new sign-in link?`,
      reject: `Reject the request from ${r.email}?`,
      revoke: `Remove ${r.email}'s access to every dashboard?`,
    }[action];
    if (!window.confirm(question)) return;
    setSaving(`req-${r.id}`);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, action, role }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Could not save the decision.");
      const mail = json.emailSent === false ? ` Access was given, but the email could not be sent (${json.emailError}). Use "Resend link" later.` : json.emailSent ? " A sign-in link was emailed." : "";
      setNotice({ approve: `${r.email} approved.`, resend: `Sign-in link sent to ${r.email}.`, reject: `${r.email} rejected.`, revoke: `${r.email} no longer has access.` }[action] + (action === "resend" ? "" : mail));
      await load();
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setSaving(null);
    }
  }

  /* ── filters ── */
  const now = Date.now();
  const days = Number(period);
  const q = query.trim().toLowerCase();
  const matchesEmail = (email: string | null) => !q || (email ?? "").toLowerCase().includes(q);
  const activeCount = [period !== "30", methodFilter !== "All", roleFilter !== "All", q !== ""].filter(Boolean).length;
  const resetFilters = () => { setPeriod("30"); setMethodFilter("All"); setRoleFilter("All"); setQuery(""); };

  const periodEvents = useMemo(() => events.filter(e =>
    now - new Date(e.created_at).getTime() < days * DAY
    && (methodFilter === "All" || methodName(e.method) === methodFilter)
    && matchesEmail(e.email)), [events, now, days, methodFilter, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownUsers = useMemo(() => (users ?? [])
    .filter(u => (roleFilter === "All" ? true : roleFilter === "none" ? !u.role : u.role === roleFilter))
    .filter(u => matchesEmail(u.email))
    .sort((a, b) => (b.lastSignInAt ?? "").localeCompare(a.lastSignInAt ?? "")), [users, roleFilter, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownRequests = useMemo(() => requests.filter(r => matchesEmail(r.email)), [requests, q]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── headline numbers (always the full picture, not the filters) ── */
  const todayKey = kigaliDay(new Date());
  const stats = useMemo(() => users && ({
    accounts: users.length,
    noRole: users.filter(u => !u.role).length,
    active7: users.filter(u => u.lastSignInAt && now - new Date(u.lastSignInAt).getTime() < 7 * DAY).length,
    today: events.filter(e => kigaliDay(new Date(e.created_at)) === todayKey).length,
    week: events.filter(e => now - new Date(e.created_at).getTime() < 7 * DAY).length,
    pending: requests.filter(r => r.status === "pending").length,
    newUsers: users.filter(u => u.createdAt && now - new Date(u.createdAt).getTime() < 7 * DAY).length,
  }), [users, events, requests, now, todayKey]);

  /* ── chart data (follow the filters) ── */
  const daily = useMemo(() => {
    const rows: Record<string, any>[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * DAY);
      rows.push({ key: kigaliDay(d), day: d.toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short" }) });
    }
    const byKey = new Map(rows.map(r => [r.key, r]));
    periodEvents.forEach(e => {
      const row = byKey.get(kigaliDay(new Date(e.created_at)));
      if (row) { const m = methodName(e.method); row[m] = (row[m] ?? 0) + 1; }
    });
    return rows;
  }, [periodEvents, days, now]);
  const methodsSeen = useMemo(() => Array.from(new Set(periodEvents.map(e => methodName(e.method)))), [periodEvents]);

  const methodMix = useMemo(() => {
    const c = new Map<string, number>();
    periodEvents.forEach(e => c.set(methodName(e.method), (c.get(methodName(e.method)) ?? 0) + 1));
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [periodEvents]);

  const roleMix = useMemo(() => {
    const c = new Map<string, number>();
    (users ?? []).forEach(u => { const k = u.role ? ROLE_LABEL[u.role] : "No access"; c.set(k, (c.get(k) ?? 0) + 1); });
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [users]);

  const byCountry = useMemo(() => {
    const c = new Map<string, number>();
    periodEvents.forEach(e => { const k = countryName(e.country) ?? "Unknown"; c.set(k, (c.get(k) ?? 0) + 1); });
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [periodEvents]);
  const knownCountries = byCountry.filter(c => c.name !== "Unknown");

  const topUsers = useMemo(() => {
    const c = new Map<string, number>();
    periodEvents.forEach(e => e.email && c.set(e.email, (c.get(e.email) ?? 0) + 1));
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [periodEvents]);

  const periodLabel = PERIODS.find(p => p.value === period)?.label ?? "";
  const missing = loading ? "" : "—";

  /* ── render ── */
  return (
    <div style={{ backgroundColor: "var(--bg-page, #F7F8FA)", minHeight: "100vh" }}>
      <MetadataHeader title="Control Panel" subtitle="Accounts, dashboard access, access requests and sign-in activity"
        dataSource="Supabase Auth" lastUpdated={loadedAt} period={periodLabel} />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {error && <div role="alert" style={{ border: "1px solid #FCA5A5", backgroundColor: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: "10px 14px", fontSize: 13 }}>{error}</div>}

        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
            <StatsKpiCard label="Accounts" num={stats?.accounts ?? null} sub={stats ? `${stats.noRole} without access` : ""} Icon={Users} tooltip="Every account in Supabase Auth." missingText={missing} />
            <StatsKpiCard label="Active (7 days)" num={stats?.active7 ?? null} sub="signed in this week" Icon={Activity} tooltip="Accounts whose last sign-in was in the last 7 days." missingText={missing} />
            <StatsKpiCard label="Sign-ins Today" num={stats?.today ?? null} sub="since midnight CAT" Icon={LogIn} tooltip="Sign-ins today, Central Africa Time." missingText={missing} />
            <StatsKpiCard label="Sign-ins (7 days)" num={stats?.week ?? null} sub="all methods" Icon={LogIn} tooltip="Sign-ins in the last 7 days, by any method." missingText={missing} />
            <StatsKpiCard label="Pending Requests" num={stats?.pending ?? null} sub="awaiting approval" Icon={MailQuestion} tooltip="People without an ALU email waiting for approval." missingText={missing} />
            <StatsKpiCard label="New Accounts" num={stats?.newUsers ?? null} sub="created this week" Icon={UserPlus} tooltip="Accounts created in the last 7 days." missingText={missing} />
          </div>

          {/* Section pills (left) + Refresh and Filters (right) */}
          <div className="chii-section-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div className="chii-section-pills" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {SECTIONS.map(s => {
                const on = section === s;
                const badge = s === "Access Requests" && stats?.pending ? stats.pending : 0;
                return (
                  <button key={s} onClick={() => setSection(s)} aria-pressed={on}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                      border: `1px solid ${on ? NAVY : "rgba(0,33,71,0.15)"}`, backgroundColor: on ? NAVY : "white", color: on ? "white" : "#6B7280" }}>
                    {s}
                    {badge > 0 && <span style={{ fontSize: 9.5, fontWeight: 800, color: "white", backgroundColor: TICK, borderRadius: 999, minWidth: 16, height: 16, padding: "0 4px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{badge}</span>}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button onClick={load} disabled={loading} title="Reload accounts and sign-ins"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: loading ? "wait" : "pointer", border: "1px solid rgba(0,33,71,0.15)", backgroundColor: "white", color: "#374151" }}>
                <RefreshCw size={13} className={loading ? "animate-spin" : undefined} /> Refresh
              </button>
              <div style={{ position: "relative", flexShrink: 0 }}>
                <button onClick={() => setFiltersOpen(o => !o)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer",
                    border: `1px solid ${activeCount || filtersOpen ? NAVY : "rgba(0,33,71,0.15)"}`, backgroundColor: filtersOpen ? NAVY : "white", color: filtersOpen ? "white" : "#374151" }}>
                  <SlidersHorizontal size={13} /> Filters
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
                          <button onClick={resetFilters} style={{ fontSize: 10, fontWeight: 600, color: "white", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "3px 8px", backgroundColor: "rgba(255,255,255,0.08)", cursor: "pointer" }}>Reset</button>
                        )}
                        <button onClick={() => setFiltersOpen(false)} title="Close" style={{ color: "white", display: "flex", cursor: "pointer", background: "none", border: "none", padding: 0 }}><X size={13} /></button>
                      </div>
                    </div>
                    <div style={{ padding: "12px 14px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
                      <label style={{ position: "relative", display: "block" }}>
                        <span style={{ display: "block", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#6B7280", marginBottom: 4 }}>Email</span>
                        <Search size={13} style={{ position: "absolute", left: 9, bottom: 9, color: "#9CA3AF" }} />
                        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by email…" aria-label="Search by email"
                          style={{ ...controlStyle, width: "100%", paddingLeft: 28 }} />
                      </label>
                      <FilterSelect label="Period" value={period} onChange={setPeriod} options={PERIODS} />
                      <FilterSelect label="Sign-in method" value={methodFilter} onChange={setMethodFilter}
                        options={[{ value: "All", label: "All methods" }, ...["Email link", "Google", "Password"].map(m => ({ value: m, label: m }))]} />
                      <FilterSelect label="Role" value={roleFilter} onChange={setRoleFilter}
                        options={[{ value: "All", label: "All roles" }, ...ROLES.map(r => ({ value: r, label: ROLE_LABEL[r] })), { value: "none", label: "No access" }]} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          {notice && <p role="status" style={{ fontSize: 12.5, fontWeight: 600, color: C_BLUE, backgroundColor: "#EEF4FB", border: "1px solid #D6E4F5", borderRadius: 8, padding: "8px 12px" }}>{notice}</p>}
        </section>

        {/* ════ OVERVIEW ════ */}
        {section === "Overview" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Overview" blurb={`How people are signing in · ${periodLabel.toLowerCase()}`} />
            <Panel title="Sign-ins per Day" subtitle="By sign-in method, Central Africa Time"
              info="Each bar is one day. Colours show how people signed in: an emailed link, Google, or (before passwords were removed) a password.">
              <ChartWithPlaceholder data={periodEvents.length ? daily : null} height={260}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={daily} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {methodsSeen.map((m, i) => (
                      <Bar key={m} dataKey={m} name={m} stackId="m" fill={METHOD_COLOR[m] ?? METHOD_COLOR.Other} radius={i === methodsSeen.length - 1 ? [3, 3, 0, 0] : undefined} maxBarSize={28} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
              <Panel title="Sign-in Methods" subtitle="Email link · Google · Password" info="Share of sign-ins in the period by method.">
                <ChartWithPlaceholder data={methodMix.length ? methodMix : null} height={300}>
                  <Donut data={methodMix} colors={METHOD_COLOR} total={methodMix.reduce((a, d) => a + d.value, 0)} totalLabel="Sign-ins" height={300} legendPercent />
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Accounts by Role" subtitle="What each account can open" info="Every account by its dashboard role. Admin and Executive open Executive, HEMP, HENT and HECO.">
                <ChartWithPlaceholder data={roleMix.length ? roleMix : null} height={300}>
                  <Donut data={roleMix} colors={ROLE_COLOR} total={users?.length ?? 0} totalLabel="Accounts" height={300} legendPercent />
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Sign-ins by Country" subtitle="From the visitor's location on the live site"
                info="Worked out by Vercel from each visitor's IP address. Sign-ins from before location tracking, or made locally, count as Unknown.">
                <ChartWithPlaceholder data={knownCountries.length ? byCountry : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart layout="vertical" data={byCountry} margin={{ top: 4, right: 36, bottom: 0, left: 8 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 10, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Sign-ins" fill="#479BD6" radius={[0, 4, 4, 0]} barSize={16}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Most Active Accounts" subtitle="Sign-ins per account in the period" info="The accounts that signed in most often in the selected period.">
                <ChartWithPlaceholder data={topUsers.length ? topUsers : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart layout="vertical" data={topUsers} margin={{ top: 4, right: 36, bottom: 0, left: 8 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Sign-ins" fill={C_BLUE} radius={[0, 4, 4, 0]} barSize={16}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {/* ════ ACCESS REQUESTS ════ */}
        {section === "Access Requests" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Access Requests" blurb="People without an ALU email who asked to open the dashboard" />
            <Panel table title="Requests" subtitle="Approve gives them a role and emails a sign-in link; after that they sign in with their email any time"
              info="A request is created the first time someone without an ALU email tries to sign in. Approvers get an email for each new request."
              right={
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(["pending", "approved", "rejected"] as const).map(t => {
                    const on = requestTab === t;
                    return (
                      <button key={t} onClick={() => setRequestTab(t)} aria-pressed={on}
                        style={{ fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "4px 11px", cursor: "pointer", border: "1px solid rgba(255,255,255,0.45)", backgroundColor: on ? "white" : "transparent", color: on ? C_BLUE : "white" }}>
                        {t[0].toUpperCase() + t.slice(1)} ({shownRequests.filter(r => r.status === t).length})
                      </button>
                    );
                  })}
                </div>
              }>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 940 }}>
                  <thead>
                    <tr>
                      <th style={th}>Email</th><th style={th}>Tried with</th><th style={th}>Location</th><th style={th}>Last tried</th><th style={{ ...th, textAlign: "right" }}>Attempts</th>
                      <th style={th}>{requestTab === "pending" ? "Role to give" : "Decision"}</th><th style={th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownRequests.filter(r => r.status === requestTab).map(r => {
                      const busy = saving === `req-${r.id}`;
                      const btn = (label: string, action: "approve" | "resend" | "reject" | "revoke", primary = false) => (
                        <button key={action} disabled={busy} onClick={() => decide(r, action)}
                          style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: "5px 12px", marginRight: 6, cursor: busy ? "wait" : "pointer",
                            border: `1px solid ${primary ? C_BLUE : "rgba(0,33,71,0.15)"}`, backgroundColor: primary ? C_BLUE : "white",
                            color: primary ? "white" : action === "reject" || action === "revoke" ? "#B91C1C" : C_BLUE }}>
                          {label}
                        </button>
                      );
                      return (
                        <tr key={r.id}>
                          <td style={{ ...td, fontWeight: 600 }}>{r.email}</td>
                          <td style={td}><Pill label={r.method === "google" ? "Google" : "Email"} color={r.method === "google" ? "#B7791F" : "#2563EB"} /></td>
                          <td style={td}><PlaceCell p={r} /></td>
                          <td style={td}><div>{fmtTime(r.last_seen_at)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>first {fmtTime(r.requested_at)}</div></td>
                          <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{r.attempts}</td>
                          <td style={td}>
                            {requestTab === "pending" ? (
                              <select aria-label={`Role for ${r.email}`} value={requestRole[r.id] ?? NEW_ALU_EMAIL_ROLE}
                                onChange={e => setRequestRole(m => ({ ...m, [r.id]: e.target.value as Role }))} style={controlStyle}>
                                {ROLES.map(x => <option key={x} value={x}>{ROLE_LABEL[x]}</option>)}
                              </select>
                            ) : (
                              <span style={{ fontSize: 12 }}>
                                {r.status === "approved" ? `Approved${r.role ? ` as ${ROLE_LABEL[r.role]}` : ""}` : "Rejected"}
                                <span style={{ display: "block", fontSize: 11, color: "#6B7280" }}>{fmtTime(r.decided_at)}{r.decided_by ? ` · ${r.decided_by}` : ""}</span>
                              </span>
                            )}
                          </td>
                          <td style={{ ...td, whiteSpace: "nowrap" }}>
                            {r.status === "pending" && [btn("Approve", "approve", true), btn("Reject", "reject")]}
                            {r.status === "approved" && [btn("Resend link", "resend"), btn("Revoke", "revoke")]}
                            {r.status === "rejected" && btn("Approve", "approve", true)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!loading && shownRequests.filter(r => r.status === requestTab).length === 0 && <Empty text={`No ${requestTab} requests`} />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ ACCOUNTS ════ */}
        {section === "Accounts" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Accounts" blurb="Who can open which dashboard. A role change takes effect on their next page load." />
            <Panel table title="All Accounts" subtitle={`${shownUsers.length} of ${users?.length ?? 0} accounts · newest sign-in first`}
              info="Change a role with the drop-down. You can't change your own role, so the panel can't lock everyone out.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
                  <thead>
                    <tr>
                      <th style={th}>Email</th><th style={th}>Role</th><th style={th}>Can open</th><th style={th}>Signs in with</th>
                      <th style={th}>Last sign-in</th><th style={{ ...th, textAlign: "right" }}>Sign-ins (90 d)</th><th style={th}>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownUsers.map(u => (
                      <tr key={u.id}>
                        <td style={{ ...td, fontWeight: 600 }}>{u.email ?? "—"}{u.id === me && <span style={{ color: "#6B7280", fontWeight: 500 }}> (you)</span>}</td>
                        <td style={td}>
                          <select aria-label={`Role for ${u.email ?? "account"}`} value={u.role ?? "none"} disabled={u.id === me || saving === u.id}
                            onChange={e => changeRole(u, e.target.value)} title={u.id === me ? "You can't change your own role" : undefined}
                            style={{ ...controlStyle, minWidth: 120 }}>
                            {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                            <option value="none">No access</option>
                          </select>
                        </td>
                        <td style={td}>{u.role ? dashboardsFor(u.role).map(d => <Pill key={d} label={DASH_LABEL[d] ?? d} color={C_BLUE} />) : <span style={{ color: "#9CA3AF" }}>Nothing</span>}</td>
                        <td style={td}>{u.providers.length ? u.providers.map(p => <Pill key={p} label={PROVIDER_LABEL[p] ?? p} color={p === "google" ? "#B7791F" : "#2563EB"} />) : "—"}</td>
                        <td style={td}><div>{fmtTime(u.lastSignInAt)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(u.lastSignInAt)}</div></td>
                        <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{u.signIns90d}</td>
                        <td style={{ ...td, color: "#6B7280" }}>{fmtTime(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loading && shownUsers.length === 0 && <Empty text="No accounts match the filters" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ SIGN-IN ACTIVITY ════ */}
        {section === "Sign-in Activity" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Sign-in Activity" blurb={`Every sign-in · ${periodLabel.toLowerCase()}`} />
            <Panel table title="Recent Sign-ins" subtitle={`${periodEvents.length} sign-ins · newest first (latest 200 shown)`}
              info="Recorded by the database on every sign-in. Location comes from the live site (Vercel); local and older sign-ins show Unknown.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 880 }}>
                  <thead>
                    <tr><th style={th}>When</th><th style={th}>Email</th><th style={th}>Method</th><th style={th}>Location</th><th style={th}>Device</th><th style={th}>IP address</th></tr>
                  </thead>
                  <tbody>
                    {periodEvents.slice(0, 200).map(e => {
                      const m = methodName(e.method);
                      return (
                        <tr key={e.id}>
                          <td style={td}><div>{fmtTime(e.created_at)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(e.created_at)}</div></td>
                          <td style={{ ...td, fontWeight: 600 }}>{e.email ?? "—"}</td>
                          <td style={td}><Pill label={m} color={METHOD_COLOR[m] ?? METHOD_COLOR.Other} /></td>
                          <td style={td}><PlaceCell p={e} /></td>
                          <td style={td}>{device(e.user_agent)}</td>
                          <td style={{ ...td, color: "#6B7280", fontVariantNumeric: "tabular-nums" }}>{e.ip ?? "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!loading && periodEvents.length === 0 && <Empty text="No sign-ins match the filters" />}
              </div>
            </Panel>
          </section>
        )}

        <FeaturedImpactStory footer dataSynced={loadedAt} dataSource="Supabase Auth" period={periodLabel} />
      </div>
    </div>
  );
}

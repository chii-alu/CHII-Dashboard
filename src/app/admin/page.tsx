"use client";

// Control Panel (admin role only): who has an account, what each account can open, and sign-in activity.
// Data: /api/admin/overview (accounts + the sign-in log). Role changes: /api/admin/role.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, LogIn, UserPlus, Activity, Search, RefreshCw } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { MetadataHeader } from "@/components/MetadataHeader";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { ROLES, dashboardsFor, type Role } from "@/lib/access";

type AdminUser = {
  id: string; email: string | null; role: Role | null; providers: string[];
  createdAt: string | null; lastSignInAt: string | null; signIns90d: number;
};
type SignInEvent = { id: number; user_id: string | null; email: string | null; method: string | null; ip: string | null; user_agent: string | null; created_at: string };

const NAVY = "#102C5E";
const BORDER = "rgba(16,44,94,0.12)";
const DAY = 86_400_000;

const METHOD_LABEL: Record<string, string> = { password: "Password", otp: "Email link", magiclink: "Email link", oauth: "Google" };
const METHOD_COLOR: Record<string, string> = { Password: "#102C5E", "Email link": "#479BD6", Google: "#E0A458", Other: "#9CA3AF" };
const methodName = (m: string | null) => (m && METHOD_LABEL[m]) || "Other";
const PROVIDER_LABEL: Record<string, string> = { email: "Email", google: "Google" };

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };
const DASH_LABEL: Record<string, string> = { EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };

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
/** Kigali calendar day (YYYY-MM-DD) for grouping. */
const kigaliDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });

function Panel({ title, subtitle, children, right }: { title: string; subtitle?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section style={{ backgroundColor: "var(--bg-surface, #fff)", border: `1px solid ${BORDER}`, borderRadius: 12, overflow: "hidden" }}>
      <div style={{ backgroundColor: NAVY, padding: "12px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ color: "white", fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", margin: 0 }}>{title}</h2>
          {subtitle && <p style={{ color: "rgba(215,225,245,0.8)", fontSize: 11, margin: "2px 0 0" }}>{subtitle}</p>}
        </div>
        {right}
      </div>
      <div style={{ padding: 16 }}>{children}</div>
    </section>
  );
}

const th: React.CSSProperties = { textAlign: "left", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", color: "#6B7280", padding: "8px 10px", borderBottom: `1px solid ${BORDER}`, whiteSpace: "nowrap" };
const td: React.CSSProperties = { fontSize: 12.5, color: "var(--text-primary, #111827)", padding: "9px 10px", borderBottom: "1px solid rgba(16,44,94,0.06)", verticalAlign: "middle" };

function Pill({ label, color }: { label: string; color: string }) {
  return <span style={{ display: "inline-block", fontSize: 10.5, fontWeight: 700, color, border: `1px solid ${color}55`, backgroundColor: `${color}14`, borderRadius: 999, padding: "2px 8px", marginRight: 4, whiteSpace: "nowrap" }}>{label}</span>;
}

export default function ControlPanelPage() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [events, setEvents] = useState<SignInEvent[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("All");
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
      setMe(json.me);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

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
      setNotice(`${u.email ?? "Account"} is now "${nextLabel}".`);
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setSaving(null);
    }
  }

  // ── headline numbers ──
  const now = Date.now();
  const todayKey = kigaliDay(new Date());
  const stats = useMemo(() => {
    if (!users) return null;
    return {
      accounts: users.length,
      active7: users.filter(u => u.lastSignInAt && now - new Date(u.lastSignInAt).getTime() < 7 * DAY).length,
      today: events.filter(e => kigaliDay(new Date(e.created_at)) === todayKey).length,
      week: events.filter(e => now - new Date(e.created_at).getTime() < 7 * DAY).length,
      newUsers: users.filter(u => u.createdAt && now - new Date(u.createdAt).getTime() < 7 * DAY).length,
      noRole: users.filter(u => !u.role).length,
    };
  }, [users, events, now, todayKey]);

  // ── sign-ins per day, last 30 days, by method ──
  const daily = useMemo(() => {
    const days: Record<string, any>[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now - i * DAY);
      days.push({ key: kigaliDay(d), day: d.toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short" }) });
    }
    const byKey = new Map(days.map(d => [d.key, d]));
    events.forEach(e => {
      const row = byKey.get(kigaliDay(new Date(e.created_at)));
      if (!row) return;
      const m = methodName(e.method);
      row[m] = (row[m] ?? 0) + 1;
    });
    return days;
  }, [events, now]);
  const methodsSeen = useMemo(() => Array.from(new Set(events.map(e => methodName(e.method)))), [events]);

  // ── account list ──
  const shownUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users ?? [])
      .filter(u => (roleFilter === "All" ? true : roleFilter === "none" ? !u.role : u.role === roleFilter))
      .filter(u => !q || (u.email ?? "").toLowerCase().includes(q))
      .sort((a, b) => (b.lastSignInAt ?? "").localeCompare(a.lastSignInAt ?? ""));
  }, [users, query, roleFilter]);

  const roleCounts = useMemo(() => {
    const c: Record<string, number> = {};
    (users ?? []).forEach(u => { const k = u.role ?? "none"; c[k] = (c[k] ?? 0) + 1; });
    return c;
  }, [users]);

  const inputStyle: React.CSSProperties = { fontSize: 12.5, border: `1px solid ${BORDER}`, borderRadius: 8, padding: "7px 10px", backgroundColor: "var(--bg-surface, #fff)", color: "var(--text-primary, #111827)" };

  return (
    <div style={{ backgroundColor: "var(--bg-page, #F7F8FA)", minHeight: "100vh" }}>
      <MetadataHeader title="Control Panel" subtitle="Accounts, dashboard access and sign-in activity" dataSource="Supabase Auth" lastUpdated={loading ? "" : fmtTime(new Date().toISOString())} period="Last 90 days" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {error && <div role="alert" style={{ border: "1px solid #FCA5A5", backgroundColor: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: "10px 14px", fontSize: 13 }}>{error}</div>}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
          <StatsKpiCard label="Accounts" num={stats?.accounts ?? null} sub={stats ? `${stats.noRole} without access` : ""} Icon={Users} tooltip="Every account in Supabase Auth." missingText={loading ? "" : "—"} />
          <StatsKpiCard label="Active (7 days)" num={stats?.active7 ?? null} sub="accounts signed in this week" Icon={Activity} tooltip="Accounts whose last sign-in was in the last 7 days." missingText={loading ? "" : "—"} />
          <StatsKpiCard label="Sign-ins today" num={stats?.today ?? null} sub="since midnight CAT" Icon={LogIn} tooltip="Sign-ins today, Central Africa Time." missingText={loading ? "" : "—"} />
          <StatsKpiCard label="Sign-ins (7 days)" num={stats?.week ?? null} sub="all methods" Icon={LogIn} tooltip="Sign-ins in the last 7 days, by any method." missingText={loading ? "" : "—"} />
          <StatsKpiCard label="New accounts" num={stats?.newUsers ?? null} sub="created this week" Icon={UserPlus} tooltip="Accounts created in the last 7 days." missingText={loading ? "" : "—"} />
        </div>

        <Panel title="Sign-ins per day" subtitle="Last 30 days, by sign-in method (CAT)">
          {events.length === 0 && !loading ? (
            <p style={{ textAlign: "center", color: "#9CA3AF", fontSize: 13, padding: 40 }}>No sign-ins recorded yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={daily} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#6B7280" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "rgba(0,33,71,0.04)" }} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {methodsSeen.map((m, i) => (
                  <Bar key={m} dataKey={m} stackId="m" fill={METHOD_COLOR[m] ?? METHOD_COLOR.Other} radius={i === methodsSeen.length - 1 ? [3, 3, 0, 0] : undefined} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </Panel>

        <Panel title="Accounts" subtitle="Who can open which dashboard. Changing a role takes effect on their next page load."
          right={
            <button onClick={load} disabled={loading} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "white", border: "1px solid rgba(255,255,255,0.4)", borderRadius: 8, padding: "6px 10px", background: "transparent", cursor: loading ? "wait" : "pointer" }}>
              <RefreshCw size={13} /> Refresh
            </button>
          }>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
            <label style={{ position: "relative", flex: "1 1 240px", maxWidth: 360 }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#9CA3AF" }} />
              <input aria-label="Search by email" placeholder="Search by email…" value={query} onChange={e => setQuery(e.target.value)} style={{ ...inputStyle, width: "100%", paddingLeft: 30 }} />
            </label>
            <select aria-label="Filter by role" value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={inputStyle}>
              <option value="All">All roles ({users?.length ?? 0})</option>
              {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]} ({roleCounts[r] ?? 0})</option>)}
              <option value="none">No access ({roleCounts.none ?? 0})</option>
            </select>
            {notice && <span role="status" style={{ fontSize: 12, color: NAVY, fontWeight: 600 }}>{notice}</span>}
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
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
                        style={{ ...inputStyle, padding: "5px 8px", minWidth: 120 }}>
                        {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        <option value="none">No access</option>
                      </select>
                    </td>
                    <td style={td}>{u.role ? dashboardsFor(u.role).map(d => <Pill key={d} label={DASH_LABEL[d] ?? d} color={NAVY} />) : <span style={{ color: "#9CA3AF" }}>Nothing</span>}</td>
                    <td style={td}>{u.providers.length ? u.providers.map(p => <Pill key={p} label={PROVIDER_LABEL[p] ?? p} color={p === "google" ? "#B7791F" : "#2563EB"} />) : "—"}</td>
                    <td style={td}><div>{fmtTime(u.lastSignInAt)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(u.lastSignInAt)}</div></td>
                    <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{u.signIns90d}</td>
                    <td style={{ ...td, color: "#6B7280" }}>{fmtTime(u.createdAt)}</td>
                  </tr>
                ))}
                {!loading && shownUsers.length === 0 && (
                  <tr><td colSpan={7} style={{ ...td, textAlign: "center", color: "#9CA3AF", padding: 24 }}>No accounts match</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Recent sign-ins" subtitle="The latest 100 sign-ins, newest first">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
              <thead>
                <tr><th style={th}>When</th><th style={th}>Email</th><th style={th}>Method</th><th style={th}>Device</th><th style={th}>IP address</th></tr>
              </thead>
              <tbody>
                {events.slice(0, 100).map(e => {
                  const m = methodName(e.method);
                  return (
                    <tr key={e.id}>
                      <td style={td}><div>{fmtTime(e.created_at)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(e.created_at)}</div></td>
                      <td style={{ ...td, fontWeight: 600 }}>{e.email ?? "—"}</td>
                      <td style={td}><Pill label={m} color={METHOD_COLOR[m] ?? METHOD_COLOR.Other} /></td>
                      <td style={td}>{device(e.user_agent)}</td>
                      <td style={{ ...td, color: "#6B7280", fontVariantNumeric: "tabular-nums" }}>{e.ip ?? "—"}</td>
                    </tr>
                  );
                })}
                {!loading && events.length === 0 && (
                  <tr><td colSpan={5} style={{ ...td, textAlign: "center", color: "#9CA3AF", padding: 24 }}>No sign-ins recorded yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}

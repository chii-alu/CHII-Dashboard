"use client";

// Control Panel (CONTROL_PANEL_USERS only): accounts, dashboard access, access requests and sign-in activity.
// Laid out like the Executive pages: header, stat cards, section pills with Filters on the right,
// navy-banded panels and the shared footer.
// Data: /api/admin/overview. Actions: /api/admin/role (change a role), /api/admin/requests (approve etc.).
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, LogIn, UserPlus, Activity, MailQuestion, MonitorSmartphone } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList } from "recharts";
import { MetadataHeader } from "@/components/MetadataHeader";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DonutRing as Donut } from "@/components/charts/donut-chart";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { FilterSelect } from "@/components/ui/executive";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import { canOpenAluChii } from "@/lib/alu-chii-access";
import { ROLES, NEW_ALU_EMAIL_ROLE, DASHBOARDS, dashboardsFor, roleDashboards, type DashboardCode, type Role } from "@/lib/access";
import {
  type Where, C_BLUE, DAY, METHOD_COLOR, methodName, PROVIDER_LABEL, ROLE_LABEL, ROLE_COLOR, DASH_LABEL,
  fmtTime, ago, device, countryName, kigaliDay, SectionHeader, Panel, ChartTip, Pill, PlaceCell, Empty, th, td, controlStyle,
  SectionBar, EmailSearch, PERIODS,
} from "@/components/admin/control-panel-ui";

type AdminUser = {
  id: string; email: string | null; role: Role | null; providers: string[];
  createdAt: string | null; lastSignInAt: string | null; signIns90d: number;
  /** Dashboards set by hand in the Control Panel (null = the role's dashboards). */
  dashboards: string[] | null;
  /** ALU-CHII set by hand (null = the default email list). */
  aluChii: boolean | null;
};
type AccessRequest = Where & {
  id: number; email: string; method: string | null; status: "pending" | "approved" | "rejected"; role: Role | null;
  requested_at: string; last_seen_at: string; attempts: number; decided_at: string | null; decided_by: string | null;
};
/** One open sign-in session (a person on one device) that has not signed out. */
type OpenSession = {
  id: string; userId: string; email: string | null; role: Role | null;
  signedInAt: string; sessionSeenAt: string | null; pageSeenAt: string | null;
  userAgent: string | null; ip: string | null;
};
/** Active now: a dashboard page in use in the last 2 minutes (same rule as Logs "Online Now"). */
const ACTIVE_MS = 2 * 60_000;
/** Tab open: the session was refreshed recently (the app refreshes it about hourly while a tab is open). */
const OPEN_MS = 65 * 60_000;
type SignInEvent = Where & { id: number; user_id: string | null; email: string | null; method: string | null; ip: string | null; user_agent: string | null; created_at: string };

const SECTIONS = ["Overview", "Signed In Now", "Access Requests", "Accounts", "Sign-in Activity"] as const;
type Section = (typeof SECTIONS)[number];

export default function ControlPanelPage() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [events, setEvents] = useState<SignInEvent[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [sessions, setSessions] = useState<OpenSession[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedAt, setLoadedAt] = useState<string>("");

  const [section, setSection] = useState<Section>("Overview");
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
      setSessions(json.sessions ?? []);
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
      const mail = json.approved ? " Their access request was approved; they can now sign in with their email." : "";
      setNotice(`${u.email ?? "Account"} is now "${nextLabel}".${mail}`);
      if (json.approved) load();
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setSaving(null);
    }
  }

  /** Turn one dashboard on or off for an account (`null` = back to the role's dashboards). */
  async function changeDashboards(u: AdminUser, change: { dashboards?: DashboardCode[] | null; aluChii?: boolean | null; reset?: true }) {
    const next = change.dashboards;
    if (next && next.length === 0) {
      setNotice(`${u.email ?? "The account"} needs at least one dashboard. To remove all access, set the role to No access.`);
      return;
    }
    setSaving(u.id);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/dashboards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: u.id, ...change }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Could not save the dashboards.");
      setUsers(list => (list ?? []).map(x => (x.id !== u.id ? x : change.reset ? { ...x, dashboards: null, aluChii: null }
        : { ...x, ...("dashboards" in change ? { dashboards: change.dashboards ?? null } : {}), ...("aluChii" in change ? { aluChii: change.aluChii ?? null } : {}) })));
      const names = (json.dashboards as string[]).map(d => DASH_LABEL[d] ?? d).join(", ");
      setNotice(`${u.email ?? "Account"} can now open: ${names}${change.reset ? " (defaults)" : ""}. It applies on their next page load.`);
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setSaving(null);
    }
  }

  async function decide(r: AccessRequest, action: "approve" | "reject" | "revoke") {
    const role = requestRole[r.id] ?? NEW_ALU_EMAIL_ROLE;
    const question = {
      approve: `Give ${r.email} the "${ROLE_LABEL[role]}" role? They can then sign in with their email.`,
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
      setNotice({ approve: `${r.email} approved. They can now sign in with their email; let them know.`, reject: `${r.email} rejected.`, revoke: `${r.email} no longer has access.` }[action]);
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
    signedIn: new Set(sessions.map(x => x.userId)).size,
    activeNow: new Set(sessions.filter(x => x.pageSeenAt && now - new Date(x.pageSeenAt).getTime() < ACTIVE_MS).map(x => x.userId)).size,
  }), [users, events, requests, sessions, now, todayKey]);

  /* ── signed in now: open sessions, most recently active first (follow the email and role filters) ── */
  const shownSessions = useMemo(() => sessions
    .map(x => {
      const times = [x.sessionSeenAt, x.pageSeenAt].filter(Boolean).map(t => new Date(t as string).getTime());
      const last = times.length ? Math.max(...times) : new Date(x.signedInAt).getTime();
      const status = x.pageSeenAt && now - new Date(x.pageSeenAt).getTime() < ACTIVE_MS ? "Active now"
        : now - last < OPEN_MS ? "Tab open" : "Idle";
      return { ...x, last, status };
    })
    .filter(x => (roleFilter === "All" ? true : roleFilter === "none" ? !x.role : x.role === roleFilter))
    .filter(x => !q || (x.email ?? "").toLowerCase().includes(q))
    .sort((a, b) => b.last - a.last), [sessions, roleFilter, q, now]); // eslint-disable-line react-hooks/exhaustive-deps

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
            <StatsKpiCard label="Signed In Now" num={stats?.signedIn ?? null} sub={stats ? `${stats.activeNow} active now` : ""} Icon={MonitorSmartphone} tooltip="People with a session that has not signed out, on any device. Active now: using a dashboard in the last 2 minutes." missingText={missing} />
            <StatsKpiCard label="Pending Requests" num={stats?.pending ?? null} sub="awaiting approval" Icon={MailQuestion} tooltip="People without an ALU email waiting for approval." missingText={missing} />
            <StatsKpiCard label="New Accounts" num={stats?.newUsers ?? null} sub="created this week" Icon={UserPlus} tooltip="Accounts created in the last 7 days." missingText={missing} />
          </div>

          <SectionBar sections={SECTIONS} section={section} onSection={setSection} badges={{ "Access Requests": stats?.pending ?? 0, "Signed In Now": stats?.signedIn ?? 0 }}
            loading={loading} onRefresh={load} activeCount={activeCount} onReset={resetFilters}>
            <EmailSearch value={query} onChange={setQuery} />
            <FilterSelect label="Period" value={period} onChange={setPeriod} options={PERIODS} />
            <FilterSelect label="Sign-in method" value={methodFilter} onChange={setMethodFilter}
              options={[{ value: "All", label: "All methods" }, ...["Email link", "Google", "Password"].map(m => ({ value: m, label: m }))]} />
            <FilterSelect label="Role" value={roleFilter} onChange={setRoleFilter}
              options={[{ value: "All", label: "All roles" }, ...ROLES.map(r => ({ value: r, label: ROLE_LABEL[r] })), { value: "none", label: "No access" }]} />
          </SectionBar>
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
            <Panel table title="Requests" subtitle="Approve gives them a role; from then on they sign in with their email (nothing is emailed, so let them know)"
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
                      const btn = (label: string, action: "approve" | "reject" | "revoke", primary = false) => (
                        <button key={action} disabled={busy} onClick={() => decide(r, action)}
                          style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: "5px 12px", marginRight: 6, cursor: busy ? "wait" : "pointer",
                            border: `1px solid ${primary ? C_BLUE : "rgba(0,33,71,0.15)"}`, backgroundColor: primary ? C_BLUE : "white",
                            color: primary ? "white" : "#B91C1C" }}>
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
                            {r.status === "approved" && btn("Revoke", "revoke")}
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
              info="Role: the drop-down. Can open: click a dashboard to give or remove it for that account only (marked Custom; Reset goes back to the role's dashboards). You can't change your own role (so the panel can't lock everyone out), but you can change your own Can open.">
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
                        <td style={td}>
                          {u.role ? (() => {
                            const role = u.role;
                            const allowed = dashboardsFor(role, u.dashboards);
                            const locked = saving === u.id; // your own dashboards can be changed too (not your role)
                            const custom = !!u.dashboards || u.aluChii !== null;
                            const aluOn = canOpenAluChii(u.email, u.aluChii);
                            return (
                              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
                                {DASHBOARDS.map(d => {
                                  const on = allowed.includes(d);
                                  return (
                                    <button key={d} type="button" disabled={locked} aria-pressed={on}
                                      onClick={() => changeDashboards(u, { dashboards: on ? allowed.filter(x => x !== d) : DASHBOARDS.filter(x => x === d || allowed.includes(x)) })}
                                      title={`${on ? "Remove" : "Give"} ${DASH_LABEL[d] ?? d}`}
                                      style={{ fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "2px 8px", cursor: locked ? "default" : "pointer", whiteSpace: "nowrap",
                                        border: `1px solid ${on ? C_BLUE : "rgba(0,33,71,0.15)"}`, backgroundColor: on ? C_BLUE : "transparent",
                                        color: on ? "white" : "#9CA3AF", opacity: locked ? 0.6 : 1 }}>
                                      {DASH_LABEL[d] ?? d}
                                    </button>
                                  );
                                })}
                                <button type="button" disabled={locked} aria-pressed={aluOn}
                                  onClick={() => changeDashboards(u, { aluChii: !aluOn })}
                                  title={`${aluOn ? "Remove" : "Give"} ALU-CHII`}
                                  style={{ fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "2px 8px", cursor: locked ? "default" : "pointer", whiteSpace: "nowrap",
                                    border: `1px solid ${aluOn ? "#D17A86" : "rgba(0,33,71,0.15)"}`, backgroundColor: aluOn ? "#D17A86" : "transparent",
                                    color: aluOn ? "white" : "#9CA3AF", opacity: locked ? 0.6 : 1 }}>
                                  ALU-CHII
                                </button>
                                {custom && (
                                  <span style={{ fontSize: 10.5, color: "#B7791F", fontWeight: 700, marginLeft: 2 }}>
                                    Custom
                                    {!locked && (
                                      <button type="button" onClick={() => changeDashboards(u, { reset: true })} title={`Back to the ${ROLE_LABEL[role]} role's dashboards (${roleDashboards(role).map(d => DASH_LABEL[d] ?? d).join(", ")}) and the default ALU-CHII list`}
                                        style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 600, color: C_BLUE, textDecoration: "underline", background: "none", border: "none", padding: 0, cursor: "pointer" }}>
                                        Reset
                                      </button>
                                    )}
                                  </span>
                                )}
                              </div>
                            );
                          })() : <span style={{ color: "#9CA3AF" }}>Nothing</span>}
                        </td>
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

        {/* ════ SIGNED IN NOW ════ */}
        {section === "Signed In Now" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Signed In Now" blurb="Everyone who signed in and has not logged out, one row per device" />
            <Panel table title="Open Sessions" subtitle={`${shownSessions.length} session${shownSessions.length === 1 ? "" : "s"} · ${new Set(shownSessions.map(x => x.userId)).size} people · most recently active first`}
              info="From Supabase Auth. A session stays open until the person logs out. Active now: a dashboard page in use in the last 2 minutes. Tab open: the session was refreshed in the last hour (the app does this while a tab is open). Idle: still signed in, but not seen for over an hour (often a closed browser).">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 880 }}>
                  <thead>
                    <tr><th style={th}>Email</th><th style={th}>Role</th><th style={th}>Status</th><th style={th}>Last active</th><th style={th}>Signed in</th><th style={th}>Device</th><th style={th}>IP address</th></tr>
                  </thead>
                  <tbody>
                    {shownSessions.map(x => (
                      <tr key={x.id}>
                        <td style={{ ...td, fontWeight: 600 }}>{x.email ?? "—"}</td>
                        <td style={td}>{x.role ? <Pill label={ROLE_LABEL[x.role]} color={ROLE_COLOR[ROLE_LABEL[x.role]]} /> : <span style={{ color: "#6B7280" }}>No access</span>}</td>
                        <td style={td}><Pill label={x.status} color={x.status === "Active now" ? "#16A34A" : x.status === "Tab open" ? C_BLUE : "#9CA3AF"} /></td>
                        <td style={td}><div>{ago(new Date(x.last).toISOString())}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{fmtTime(new Date(x.last).toISOString())}</div></td>
                        <td style={td}><div>{fmtTime(x.signedInAt)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(x.signedInAt)}</div></td>
                        <td style={td}>{device(x.userAgent)}</td>
                        <td style={{ ...td, color: "#6B7280", fontVariantNumeric: "tabular-nums" }}>{x.ip ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loading && shownSessions.length === 0 && <Empty text={sessions.length ? "No open sessions match the filters" : "No one is signed in"} />}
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

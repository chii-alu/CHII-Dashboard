"use client";

// Control Panel (CONTROL_PANEL_USERS only): who is viewing the dashboards, and the accounts.
// The dashboards need no sign-in (since 14 Dec 2026), so viewers are known by IP address; signed-in
// Control Panel accounts show by email. Laid out like the Executive pages: header, stat cards, section
// pills with Filters on the right, navy-banded panels and the shared footer.
// Data: /api/admin/overview. Actions: /api/admin/role (change a role), /api/admin/dashboards.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, Eye, Radio, Clock, MonitorSmartphone, CalendarDays } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList } from "recharts";
import { MetadataHeader } from "@/components/MetadataHeader";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DonutRing as Donut } from "@/components/charts/donut-chart";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { FilterSelect } from "@/components/ui/executive";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import { canOpenAluChii } from "@/lib/alu-chii-access";
import { dashboardOf, pageOf } from "@/lib/activity";
import { ROLES, DASHBOARDS, dashboardsFor, roleDashboards, type DashboardCode, type Role } from "@/lib/access";
import {
  C_BLUE, DAY, PROVIDER_LABEL, ROLE_LABEL, DASH_LABEL,
  fmtTime, ago, kigaliDay, SectionHeader, Panel, ChartTip, Pill, Empty, th, td, controlStyle,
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
/** One page view. `visitor` is the email of a signed-in account, otherwise "IP 1.2.3.4". */
type View = { id: string; path: string; startedAt: string; lastSeenAt: string; seconds: number; ip: string | null; email: string | null; visitor: string };

/** Viewing now: a dashboard page in use in the last 2 minutes (same rule as Logs "Online Now"). */
const ACTIVE_MS = 2 * 60_000;
/** Recently: seen in the last 30 minutes (the same gap that starts a new visit). */
const RECENT_MS = 30 * 60_000;
const DASH_COLOR: Record<string, string> = {
  Executive: "#102C5E", HEMP: "#0D9488", HENT: "#7C3AED", HECO: "#2563EB", HM: "#E0A458", "ALU-CHII": "#D17A86", "Control Panel": "#9CA3AF", Other: "#C5D2E0",
};
const ms = (iso: string) => new Date(iso).getTime();
const mins = (sec: number) => Math.round(sec / 60);
const duration = (sec: number) => sec < 60 ? `${sec}s` : sec < 3600 ? `${Math.round(sec / 60)} min` : `${(sec / 3600).toFixed(1)} h`;

const SECTIONS = ["Overview", "Viewing Now", "Visitors", "Accounts"] as const;
type Section = (typeof SECTIONS)[number];

type VisitorRow = {
  visitor: string; ip: string | null; email: string | null; views: number; seconds: number; visits: number;
  first: number; last: number; lastPath: string; dashboards: Map<string, number>;
};
/** Groups page views by visitor (newest activity first). A gap of over 30 minutes starts a new visit. */
function byVisitor(views: View[]): VisitorRow[] {
  const m = new Map<string, VisitorRow & { starts: number[] }>();
  views.forEach(v => {
    let r = m.get(v.visitor);
    if (!r) { r = { visitor: v.visitor, ip: v.ip, email: v.email, views: 0, seconds: 0, visits: 0, first: Infinity, last: 0, lastPath: v.path, dashboards: new Map(), starts: [] }; m.set(v.visitor, r); }
    r.views++; r.seconds += v.seconds; r.starts.push(ms(v.startedAt));
    r.first = Math.min(r.first, ms(v.startedAt));
    if (ms(v.lastSeenAt) > r.last) { r.last = ms(v.lastSeenAt); r.lastPath = v.path; }
    if (!r.ip && v.ip) r.ip = v.ip;
    const d = dashboardOf(v.path); r.dashboards.set(d, (r.dashboards.get(d) ?? 0) + 1);
  });
  return Array.from(m.values()).map(({ starts, ...r }) => {
    starts.sort((a, b) => a - b);
    const visits = starts.filter((t, i) => i === 0 || t - starts[i - 1] > RECENT_MS).length;
    return { ...r, visits };
  }).sort((a, b) => b.last - a.last);
}

export default function ControlPanelPage() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [views, setViews] = useState<View[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedAt, setLoadedAt] = useState<string>("");

  const [section, setSection] = useState<Section>("Overview");
  const [period, setPeriod] = useState("30");
  const [dashFilter, setDashFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [query, setQuery] = useState("");

  const [saving, setSaving] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Could not load the Control Panel.");
      setUsers(json.users);
      setViews(json.views ?? []);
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
  // Viewing Now refreshes itself every 30 seconds while that section is open.
  useEffect(() => {
    if (section !== "Viewing Now") return;
    const t = window.setInterval(load, 30_000);
    return () => window.clearInterval(t);
  }, [section, load]);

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
      const mail = json.approved ? "" : "";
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

  /* ── filters ── */
  const now = Date.now();
  const days = Number(period);
  const q = query.trim().toLowerCase();
  const matches = (text: string | null) => !q || (text ?? "").toLowerCase().includes(q);
  const activeCount = [period !== "30", dashFilter !== "All", roleFilter !== "All", q !== ""].filter(Boolean).length;
  const resetFilters = () => { setPeriod("30"); setDashFilter("All"); setRoleFilter("All"); setQuery(""); };

  const periodViews = useMemo(() => views.filter(v =>
    now - ms(v.startedAt) < days * DAY
    && (dashFilter === "All" || dashboardOf(v.path) === dashFilter)
    && matches(v.visitor)), [views, now, days, dashFilter, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownUsers = useMemo(() => (users ?? [])
    .filter(u => (roleFilter === "All" ? true : roleFilter === "none" ? !u.role : u.role === roleFilter))
    .filter(u => matches(u.email))
    .sort((a, b) => (b.lastSignInAt ?? "").localeCompare(a.lastSignInAt ?? "")), [users, roleFilter, q]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── headline numbers (always the full picture, not the filters) ── */
  const todayKey = kigaliDay(new Date());
  const stats = useMemo(() => {
    if (!users) return null;
    const week = views.filter(v => now - ms(v.startedAt) < 7 * DAY);
    return {
      viewingNow: new Set(views.filter(v => now - ms(v.lastSeenAt) < ACTIVE_MS).map(v => v.visitor)).size,
      recent: new Set(views.filter(v => now - ms(v.lastSeenAt) < RECENT_MS).map(v => v.visitor)).size,
      today: new Set(views.filter(v => kigaliDay(new Date(v.startedAt)) === todayKey).map(v => v.visitor)).size,
      viewsToday: views.filter(v => kigaliDay(new Date(v.startedAt)) === todayKey).length,
      week: new Set(week.map(v => v.visitor)).size,
      viewsWeek: week.length,
      minutesWeek: mins(week.reduce((a, v) => a + v.seconds, 0)),
      accounts: users.length,
    };
  }, [users, views, now, todayKey]);

  /* ── viewing now: everyone seen in the last 30 minutes (follows the search and dashboard filters) ── */
  const nowRows = useMemo(() => byVisitor(views.filter(v => now - ms(v.lastSeenAt) < RECENT_MS
    && (dashFilter === "All" || dashboardOf(v.path) === dashFilter) && matches(v.visitor))), [views, now, dashFilter, q]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── visitors in the period ── */
  const visitors = useMemo(() => byVisitor(periodViews), [periodViews]);

  /* ── chart data (follow the filters) ── */
  const dayRows = useMemo(() => {
    const rows: Record<string, any>[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * DAY);
      rows.push({ key: kigaliDay(d), day: d.toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short" }), _who: new Set<string>() });
    }
    const byKey = new Map(rows.map(r => [r.key, r]));
    periodViews.forEach(v => {
      const row = byKey.get(kigaliDay(new Date(v.startedAt)));
      if (!row) return;
      const d = dashboardOf(v.path);
      row[d] = (row[d] ?? 0) + 1;
      row._who.add(v.visitor);
    });
    return rows.map(({ _who, ...r }) => ({ ...r, Visitors: _who.size }));
  }, [periodViews, days, now]);
  const dashSeen = useMemo(() => Object.keys(DASH_COLOR).filter(d => periodViews.some(v => dashboardOf(v.path) === d)), [periodViews]);

  const dashMix = useMemo(() => {
    const c = new Map<string, number>();
    periodViews.forEach(v => { const d = dashboardOf(v.path); c.set(d, (c.get(d) ?? 0) + 1); });
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [periodViews]);

  const topPages = useMemo(() => {
    const c = new Map<string, number>();
    periodViews.forEach(v => { const k = `${dashboardOf(v.path)} · ${pageOf(v.path)}`; c.set(k, (c.get(k) ?? 0) + 1); });
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [periodViews]);

  const topVisitors = useMemo(() => visitors.map(v => ({ name: v.visitor, value: mins(v.seconds) }))
    .filter(v => v.value > 0).sort((a, b) => b.value - a.value).slice(0, 8), [visitors]);

  const periodLabel = PERIODS.find(p => p.value === period)?.label ?? "";
  const missing = loading ? "" : "—";
  const hasViews = periodViews.length > 0;
  const axis = { fontSize: 10, fill: "var(--chart-axis, #6B7280)" };
  const visitorCell = (v: { visitor: string; email: string | null; ip: string | null }) => (
    <td style={{ ...td, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
      {v.email ?? v.ip ?? "Unknown IP"}
      {v.email && <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 500 }}>Signed in{v.ip ? ` · ${v.ip}` : ""}</div>}
    </td>
  );
  const dashPills = (m: Map<string, number>) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {Array.from(m).sort((a, b) => b[1] - a[1]).map(([d]) => <Pill key={d} label={d} color={DASH_COLOR[d] ?? DASH_COLOR.Other} />)}
    </div>
  );

  /* ── render ── */
  return (
    <div style={{ backgroundColor: "var(--bg-page, #F7F8FA)", minHeight: "100vh" }}>
      <MetadataHeader title="Control Panel" subtitle="Who is viewing the dashboards, and the Control Panel accounts"
        dataSource="Dashboard activity log" lastUpdated={loadedAt} period={periodLabel} />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {error && <div role="alert" style={{ border: "1px solid #FCA5A5", backgroundColor: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: "10px 14px", fontSize: 13 }}>{error}</div>}

        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
            <StatsKpiCard label="Viewing Now" num={stats?.viewingNow ?? null} sub={stats ? `${stats.recent} in the last 30 min` : ""} Icon={Radio} tooltip="Visitors with a dashboard page open and in use in the last 2 minutes." missingText={missing} />
            <StatsKpiCard label="Visitors Today" num={stats?.today ?? null} sub="since midnight CAT" Icon={CalendarDays} tooltip="Different visitors (by IP address) who opened a dashboard page today, Central Africa Time." missingText={missing} />
            <StatsKpiCard label="Page Views Today" num={stats?.viewsToday ?? null} sub="since midnight CAT" Icon={Eye} tooltip="Dashboard pages opened today, Central Africa Time." missingText={missing} />
            <StatsKpiCard label="Visitors (7 days)" num={stats?.week ?? null} sub="by IP address" Icon={Users} tooltip="Different visitors in the last 7 days. The dashboards need no sign-in, so each visitor is counted by IP address; people sharing a network (e.g. an office) count as one." missingText={missing} />
            <StatsKpiCard label="Page Views (7 days)" num={stats?.viewsWeek ?? null} sub="page openings" Icon={Eye} tooltip="Dashboard pages opened in the last 7 days." missingText={missing} />
            <StatsKpiCard label="Time Viewed (7 days)" num={stats?.minutesWeek ?? null} sub="minutes" Icon={Clock} tooltip="Minutes with a dashboard page visible and in use. Stops counting after 5 minutes without a click, key press or scroll." missingText={missing} />
            <StatsKpiCard label="Accounts" num={stats?.accounts ?? null} sub="Control Panel sign-in" Icon={MonitorSmartphone} tooltip="Accounts in Supabase Auth. Only the Control Panel needs a sign-in now." missingText={missing} />
          </div>

          <SectionBar sections={SECTIONS} section={section} onSection={setSection} badges={{ "Viewing Now": stats?.viewingNow ?? 0 }}
            loading={loading} onRefresh={load} activeCount={activeCount} onReset={resetFilters}>
            <EmailSearch value={query} onChange={setQuery} label="Visitor" placeholder="Search by IP or email…" />
            <FilterSelect label="Period" value={period} onChange={setPeriod} options={PERIODS} />
            <FilterSelect label="Dashboard" value={dashFilter} onChange={setDashFilter}
              options={[{ value: "All", label: "All dashboards" }, ...["Executive", "HEMP", "HENT", "HECO", "HM", "ALU-CHII", "Control Panel"].map(d => ({ value: d, label: d }))]} />
            {section === "Accounts" && <FilterSelect label="Role" value={roleFilter} onChange={setRoleFilter}
              options={[{ value: "All", label: "All roles" }, ...ROLES.map(r => ({ value: r, label: ROLE_LABEL[r] })), { value: "none", label: "No access" }]} />}
          </SectionBar>
          {notice && <p role="status" style={{ fontSize: 12.5, fontWeight: 600, color: C_BLUE, backgroundColor: "#EEF4FB", border: "1px solid #D6E4F5", borderRadius: 8, padding: "8px 12px" }}>{notice}</p>}
        </section>

        {/* ════ OVERVIEW ════ */}
        {section === "Overview" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Overview" blurb={`Who is viewing the dashboards · ${periodLabel.toLowerCase()}`} />
            <Panel title="Page Views per Day" subtitle="By dashboard, Central Africa Time"
              info="Each bar is one day of page openings, coloured by dashboard.">
              <ChartWithPlaceholder data={hasViews ? dayRows : null} height={260}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={dayRows} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                    <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {dashSeen.map((d, i) => (
                      <Bar key={d} dataKey={d} name={d} stackId="d" fill={DASH_COLOR[d]} radius={i === dashSeen.length - 1 ? [3, 3, 0, 0] : undefined} maxBarSize={28} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
              <Panel title="Visitors per Day" subtitle="Different visitors (by IP address) each day"
                info="A visitor who opens several pages in a day counts once that day.">
                <ChartWithPlaceholder data={hasViews ? dayRows : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={dayRows} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                      <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                      <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="Visitors" name="Visitors" fill="#479BD6" radius={[3, 3, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Views by Dashboard" subtitle="Share of page views in the period" info="Which dashboards people open most.">
                <ChartWithPlaceholder data={dashMix.length ? dashMix : null} height={260}>
                  <Donut data={dashMix} colors={DASH_COLOR} total={dashMix.reduce((a, d) => a + d.value, 0)} totalLabel="Page views" height={260} legendPercent />
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Most Viewed Pages" subtitle="Page views in the period" info="The pages opened most often.">
                <ChartWithPlaceholder data={topPages.length ? topPages : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart layout="vertical" data={topPages} margin={{ top: 4, right: 36, bottom: 0, left: 8 }}>
                      <XAxis type="number" allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Page views" fill={C_BLUE} radius={[0, 4, 4, 0]} barSize={16}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Most Engaged Visitors" subtitle="Minutes viewed in the period" info="Visitors by time with a dashboard page visible and in use.">
                <ChartWithPlaceholder data={topVisitors.length ? topVisitors : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart layout="vertical" data={topVisitors} margin={{ top: 4, right: 36, bottom: 0, left: 8 }}>
                      <XAxis type="number" allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Minutes" fill="#479BD6" radius={[0, 4, 4, 0]} barSize={16}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {/* ════ VIEWING NOW ════ */}
        {section === "Viewing Now" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Viewing Now" blurb="Everyone seen on a dashboard in the last 30 minutes, one row per visitor. Refreshes every 30 seconds." />
            <Panel table title="Current Visitors" subtitle={`${nowRows.length} visitor${nowRows.length === 1 ? "" : "s"} · ${nowRows.filter(r => now - r.last < ACTIVE_MS).length} viewing now · most recently active first`}
              info="Viewing now: a dashboard page in use in the last 2 minutes. Recently: seen in the last 30 minutes. Visitors are known by IP address; people sharing a network (e.g. an office) show as one.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 880 }}>
                  <thead>
                    <tr><th style={th}>Visitor</th><th style={th}>Status</th><th style={th}>On page</th><th style={th}>Last active</th><th style={{ ...th, textAlign: "right" }}>Pages (30 min)</th><th style={{ ...th, textAlign: "right" }}>Time (30 min)</th><th style={th}>Dashboards</th></tr>
                  </thead>
                  <tbody>
                    {nowRows.map(r => {
                      const live = now - r.last < ACTIVE_MS;
                      return (
                        <tr key={r.visitor}>
                          {visitorCell(r)}
                          <td style={td}><Pill label={live ? "Viewing now" : "Recently"} color={live ? "#16A34A" : "#9CA3AF"} /></td>
                          <td style={td}><div style={{ fontWeight: 600 }}>{pageOf(r.lastPath)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{dashboardOf(r.lastPath)}</div></td>
                          <td style={td}><div>{ago(new Date(r.last).toISOString())}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{fmtTime(new Date(r.last).toISOString())}</div></td>
                          <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{r.views}</td>
                          <td style={{ ...td, textAlign: "right" }}>{duration(r.seconds)}</td>
                          <td style={td}>{dashPills(r.dashboards)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!loading && nowRows.length === 0 && <Empty text={q || dashFilter !== "All" ? "No current visitors match the filters" : "No one is viewing the dashboards right now"} />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ VISITORS ════ */}
        {section === "Visitors" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Visitors" blurb={`Everyone who viewed the dashboards · ${periodLabel.toLowerCase()}`} />
            <Panel table title="All Visitors" subtitle={`${visitors.length} visitor${visitors.length === 1 ? "" : "s"} · most recently active first`}
              info="One row per IP address (or per signed-in account). A visit is a run of page views with no break longer than 30 minutes. The Logs page has every page view.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 920 }}>
                  <thead>
                    <tr><th style={th}>Visitor</th><th style={th}>Last active</th><th style={th}>Last page</th><th style={{ ...th, textAlign: "right" }}>Visits</th><th style={{ ...th, textAlign: "right" }}>Page views</th><th style={{ ...th, textAlign: "right" }}>Time viewed</th><th style={th}>Dashboards</th><th style={th}>First seen</th></tr>
                  </thead>
                  <tbody>
                    {visitors.slice(0, 300).map(r => (
                      <tr key={r.visitor}>
                        {visitorCell(r)}
                        <td style={td}><div>{ago(new Date(r.last).toISOString())}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{fmtTime(new Date(r.last).toISOString())}</div></td>
                        <td style={td}><div>{pageOf(r.lastPath)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{dashboardOf(r.lastPath)}</div></td>
                        <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{r.visits}</td>
                        <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{r.views}</td>
                        <td style={{ ...td, textAlign: "right" }}>{duration(r.seconds)}</td>
                        <td style={td}>{dashPills(r.dashboards)}</td>
                        <td style={{ ...td, color: "#6B7280" }}>{fmtTime(new Date(r.first).toISOString())}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loading && visitors.length === 0 && <Empty text="No visitors match the filters" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ ACCOUNTS ════ */}
        {section === "Accounts" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Accounts" blurb="Accounts only matter for the Control Panel and the hidden dashboards (HM, ALU-CHII). Changes apply on their next page load." />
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


        <FeaturedImpactStory footer dataSynced={loadedAt} dataSource="Dashboard activity log" period={periodLabel} />
      </div>
    </div>
  );
}

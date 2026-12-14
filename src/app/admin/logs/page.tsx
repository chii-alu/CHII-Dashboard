"use client";

// Control Panel → Logs: what signed-in people did on the dashboards and how long they stayed.
// Data: /api/admin/activity (page views and chart downloads from public.activity_events, sign-ins from
// public.sign_in_events). Time on a page counts only while the tab is visible and in use (see ActivityTracker).
// A visit is a run of page views with no gap longer than 30 minutes.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, Clock, Eye, Timer, Download, Radio, FileDown, Mail } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList } from "recharts";
import { MetadataHeader } from "@/components/MetadataHeader";
import StatsKpiCard from "@/components/ui/stat-kpi-card";
import { DonutRing as Donut } from "@/components/charts/donut-chart";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { FilterSelect } from "@/components/ui/executive";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import { isRole } from "@/lib/access";
import { dashboardOf, pageOf, DOWNLOAD_LABEL, type DownloadType } from "@/lib/activity";
import {
  type Where, C_BLUE, DAY, METHOD_COLOR, methodName, ROLE_LABEL, fmtTime, ago, device, kigaliDay, place,
  SectionHeader, Panel, ChartTip, Pill, Empty, th, td, SectionBar, EmailSearch, PERIODS,
} from "@/components/admin/control-panel-ui";

type Act = { id: string; user_id: string; email: string | null; kind: "view" | "download"; path: string; detail: string | null; download_type: DownloadType | null; started_at: string; last_seen_at: string; seconds: number };
type SignIn = Where & { id: number; user_id: string | null; email: string | null; method: string | null; ip: string | null; user_agent: string | null; created_at: string };
type Visit = { user: string; email: string; start: number; end: number; seconds: number; views: Act[]; downloads: number };

const SECTIONS = ["Overview", "Security", "People", "Visits", "Downloads", "Activity Log"] as const;

/* ── security log ── */
type Sec = Where & {
  id: number; created_at: string; category: "admin" | "blocked" | "unusual"; kind: string; severity: "info" | "warning" | "alert";
  summary: string; actor_email: string | null; target_email: string | null; path: string | null; detail: Record<string, unknown> | null;
  ip: string | null; user_agent: string | null; emailed: boolean;
};
const SEC_CATEGORIES = [
  { value: "all", label: "All" },
  { value: "admin", label: "Control Panel actions" },
  { value: "blocked", label: "Failed & blocked" },
  { value: "unusual", label: "Unusual sign-ins" },
] as const;
const SEVERITY_LABEL: Record<Sec["severity"], string> = { alert: "Alert", warning: "Warning", info: "Info" };
const SEVERITY_COLOR: Record<string, string> = { Alert: "#DC2626", Warning: "#D97706", Info: "#2563EB" };
const KIND_LABEL: Record<string, string> = {
  role_changed: "Role changed", dashboards_changed: "Dashboards changed", request_approved: "Request approved", request_rejected: "Request rejected", access_revoked: "Access removed",
  link_resent: "Sign-in link resent", control_panel_opened: "Control Panel opened", logs_opened: "Logs opened", csv_exported: "CSV exported",
  access_requested: "Access requested", access_request_repeat: "Pending request, tried again", rejected_retry: "Rejected email tried again",
  sign_in_failed: "Sign-in failed", blocked_page: "Blocked page", blocked_data: "Blocked data request", blocked_control_panel: "Blocked from Control Panel",
  new_country: "New country", impossible_travel: "Two countries, short time", new_device: "New device", night_sign_in: "Night-time sign-in",
};
const kindLabel = (k: string) => KIND_LABEL[k] ?? k.replace(/_/g, " ");
type Section = (typeof SECTIONS)[number];
const VISIT_GAP = 30 * 60_000;
const ONLINE_MS = 2 * 60_000;
const DASHBOARDS = ["Executive", "HEMP", "HENT", "HECO", "HM", "ALU-CHII", "Control Panel", "Other"];
const DASH_COLOR: Record<string, string> = {
  Executive: "#102C5E", HEMP: "#0D9488", HENT: "#7C3AED", HECO: "#2563EB", HM: "#E0A458", "ALU-CHII": "#D17A86", "Control Panel": "#9CA3AF", Other: "#C5D2E0",
};
const ms = (iso: string) => new Date(iso).getTime();
const DOWNLOAD_COLOR: Record<string, string> = { Chart: "#B7791F", "Whole page": "#7C3AED", Image: "#0D9488" };
const downloadLabel = (a: Act) => DOWNLOAD_LABEL[a.download_type ?? "chart"] ?? "Chart";
/** What was downloaded: the chart's title, or the page's name for a whole-page download. */
const downloadWhat = (a: Act) => (a.download_type === "page" ? `${pageOf(a.path)} (whole page)` : (a.detail ?? pageOf(a.path)));

/** Saves rows as a CSV file (opens in Excel / Google Sheets). */
function downloadCsv(name: string, rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    const t = v === null ? "" : String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const blob = new Blob(["\uFEFF" + rows.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" })}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  // The file holds people's emails and locations, so the export goes in the security log.
  fetch("/api/admin/audit", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "csv_exported", file: `${name}.csv`, rows: rows.length - 1 }) }).catch(() => {});
}

function ExportButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} title="Download as a CSV file (Excel, Google Sheets)"
      style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "4px 11px", cursor: "pointer", border: "1px solid rgba(255,255,255,0.45)", backgroundColor: "white", color: C_BLUE }}>
      <FileDown size={12} /> Export CSV
    </button>
  );
}

/** 42 s · 12 min · 1 h 05 min */
function dur(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}
const mins = (seconds: number) => Math.round((seconds / 60) * 10) / 10;

/** Pages shown in a collapsed visit path before "+N more". */
const PATH_PREVIEW = 4;

export default function LogsPage() {
  const [activity, setActivity] = useState<Act[]>([]);
  const [security, setSecurity] = useState<Sec[]>([]);
  const [secCategory, setSecCategory] = useState<(typeof SEC_CATEGORIES)[number]["value"]>("all");
  const [severity, setSeverity] = useState("All");
  const [signIns, setSignIns] = useState<SignIn[]>([]);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState("");

  const [section, setSection] = useState<Section>("Overview");
  const [period, setPeriod] = useState("30");
  const [dashboard, setDashboard] = useState("All");
  const [query, setQuery] = useState("");
  // Visits table: each path starts collapsed to its first few pages.
  const [openPaths, setOpenPaths] = useState<Set<string>>(new Set());
  const [allPathsOpen, setAllPathsOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/activity", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Could not load the activity log.");
      setActivity(json.activity);
      setSignIns(json.signIns);
      setRoles(json.roles ?? {});
      setSecurity(json.security ?? []);
      setError(null);
      setLoaded(true);
      setLoadedAt(fmtTime(new Date().toISOString()));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  /* ── filters ── */
  const now = Date.now();
  const days = Number(period);
  const q = query.trim().toLowerCase();
  const activeCount = [period !== "30", dashboard !== "All", q !== "", severity !== "All"].filter(Boolean).length;
  const resetFilters = () => { setPeriod("30"); setDashboard("All"); setQuery(""); setSeverity("All"); };
  const periodLabel = PERIODS.find(p => p.value === period)?.label ?? "";
  const inPeriod = (iso: string) => now - ms(iso) < days * DAY;
  const emailOk = (e: string | null) => !q || (e ?? "").toLowerCase().includes(q);

  const acts = useMemo(() => activity.filter(a =>
    inPeriod(a.started_at) && emailOk(a.email) && (dashboard === "All" || dashboardOf(a.path) === dashboard)),
  [activity, days, q, dashboard, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const views = useMemo(() => acts.filter(a => a.kind === "view"), [acts]);
  const downloads = useMemo(() => acts.filter(a => a.kind === "download"), [acts]);
  const shownSignIns = useMemo(() => (dashboard === "All" ? signIns : []).filter(s => inPeriod(s.created_at) && emailOk(s.email)),
    [signIns, days, q, dashboard, now]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── visits: page views per person with no gap over 30 minutes ── */
  const visits = useMemo(() => {
    const byUser = new Map<string, Act[]>();
    acts.forEach(a => byUser.set(a.user_id, [...(byUser.get(a.user_id) ?? []), a]));
    const out: Visit[] = [];
    byUser.forEach((list, user) => {
      const sorted = [...list].sort((a, b) => ms(a.started_at) - ms(b.started_at));
      let cur: Visit | null = null;
      for (const a of sorted) {
        const start = ms(a.started_at), end = Math.max(ms(a.last_seen_at), start);
        if (!cur || start - cur.end > VISIT_GAP) {
          cur = { user, email: a.email ?? "—", start, end, seconds: 0, views: [], downloads: 0 };
          out.push(cur);
        }
        cur.end = Math.max(cur.end, end);
        if (a.kind === "view") { cur.views.push(a); cur.seconds += a.seconds; } else cur.downloads++;
      }
    });
    return out.sort((a, b) => b.start - a.start);
  }, [acts]);

  /* ── people ── */
  const people = useMemo(() => {
    const m = new Map<string, { user: string; email: string; visits: number; views: number; seconds: number; downloads: number; last: number; pages: Map<string, number> }>();
    const get = (user: string, email: string | null) => {
      if (!m.has(user)) m.set(user, { user, email: email ?? "—", visits: 0, views: 0, seconds: 0, downloads: 0, last: 0, pages: new Map() });
      return m.get(user)!;
    };
    visits.forEach(v => { get(v.user, v.email).visits++; });
    acts.forEach(a => {
      const p = get(a.user_id, a.email);
      p.last = Math.max(p.last, ms(a.last_seen_at));
      if (a.kind === "download") { p.downloads++; return; }
      p.views++; p.seconds += a.seconds;
      p.pages.set(a.path, (p.pages.get(a.path) ?? 0) + a.seconds);
    });
    return Array.from(m.values()).map(p => {
      const top = Array.from(p.pages).sort((a, b) => b[1] - a[1])[0]?.[0];
      return { ...p, top, online: now - p.last < ONLINE_MS };
    }).sort((a, b) => b.last - a.last);
  }, [visits, acts, now]);

  /* ── headline numbers (follow the filters) ── */
  const totalSeconds = views.reduce((s, a) => s + a.seconds, 0);
  const online = people.filter(p => p.online).length;
  const avgVisit = visits.length ? totalSeconds / visits.length : null;

  /* ── charts ── */
  // "By person": one coloured part per person (top 8 by time, the rest as "Others"). Keys are p0, p1…
  // because emails contain dots, which the chart would read as nested fields.
  const [dailyBy, setDailyBy] = useState<"dashboard" | "person">("dashboard");
  const dailyPeople = useMemo(() => {
    const total = new Map<string, number>();
    views.forEach(a => total.set(a.email ?? "—", (total.get(a.email ?? "—") ?? 0) + a.seconds));
    const ranked = Array.from(total).sort((a, b) => b[1] - a[1]).map(([email]) => email);
    return { top: ranked.slice(0, 8), others: ranked.length > 8 };
  }, [views]);
  const personKey = (email: string | null) => {
    const i = dailyPeople.top.indexOf(email ?? "—");
    return i >= 0 ? `p${i}` : "others";
  };
  const daily = useMemo(() => {
    const rows: Record<string, any>[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * DAY);
      rows.push({ key: kigaliDay(d), day: d.toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short" }) });
    }
    const byKey = new Map(rows.map(r => [r.key, r]));
    views.forEach(a => {
      const row = byKey.get(kigaliDay(new Date(a.started_at)));
      if (row) { const d = dailyBy === "person" ? personKey(a.email) : dashboardOf(a.path); row[d] = mins((row[d] ?? 0) * 60 + a.seconds); }
    });
    return rows;
  }, [views, days, now, dailyBy, dailyPeople]); // eslint-disable-line react-hooks/exhaustive-deps
  const PERSON_COLORS = ["#102C5E", "#479BD6", "#0D9488", "#7C3AED", "#E0A458", "#D17A86", "#2563EB", "#16A34A"];
  const dailySeries = dailyBy === "person"
    ? [...dailyPeople.top.map((email, i) => ({ key: `p${i}`, name: email, color: PERSON_COLORS[i % PERSON_COLORS.length] })),
       ...(dailyPeople.others ? [{ key: "others", name: "Others", color: "#C5D2E0" }] : [])]
    : DASHBOARDS.filter(d => views.some(a => dashboardOf(a.path) === d)).map(d => ({ key: d, name: d, color: DASH_COLOR[d] }));
  const dashSeen = useMemo(() => DASHBOARDS.filter(d => views.some(a => dashboardOf(a.path) === d)), [views]);

  const byDashboard = useMemo(() => dashSeen.map(d => ({
    name: d, value: mins(views.filter(a => dashboardOf(a.path) === d).reduce((s, a) => s + a.seconds, 0)),
  })).filter(d => d.value > 0).sort((a, b) => b.value - a.value), [views, dashSeen]);

  /* ── downloads ── */
  const downloadsByType = useMemo(() => {
    const c = new Map<string, number>();
    downloads.forEach(a => c.set(downloadLabel(a), (c.get(downloadLabel(a)) ?? 0) + 1));
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [downloads]);
  const topDownloads = useMemo(() => {
    const c = new Map<string, number>();
    downloads.forEach(a => { const k = downloadWhat(a); c.set(k, (c.get(k) ?? 0) + 1); });
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [downloads]);
  const exportDownloads = () => downloadCsv("chii-downloads", [
    ["When (CAT)", "Email", "Type", "What", "Dashboard", "Page", "Address"],
    ...downloads.map(a => [fmtTime(a.started_at).replace(" CAT", ""), a.email, downloadLabel(a), downloadWhat(a), dashboardOf(a.path), pageOf(a.path), a.path]),
  ]);

  const byPerson = useMemo(() => people.filter(p => p.seconds > 0).slice().sort((a, b) => b.seconds - a.seconds).slice(0, 8)
    .map(p => ({ name: p.email, value: mins(p.seconds) })), [people]);

  const pages = useMemo(() => {
    const m = new Map<string, { path: string; views: number; seconds: number; people: Set<string> }>();
    views.forEach(a => {
      const p = m.get(a.path) ?? { path: a.path, views: 0, seconds: 0, people: new Set<string>() };
      p.views++; p.seconds += a.seconds; p.people.add(a.user_id);
      m.set(a.path, p);
    });
    return Array.from(m.values()).sort((a, b) => b.seconds - a.seconds || b.views - a.views);
  }, [views]);

  /* ── activity log: sign-ins, page views and downloads, newest first ── */
  const log = useMemo(() => {
    const rows = [
      ...acts.map(a => ({ key: a.id, at: ms(a.started_at), email: a.email, kind: a.kind as "view" | "download" | "signin", act: a, signIn: null as SignIn | null })),
      ...shownSignIns.map(s => ({ key: `s${s.id}`, at: ms(s.created_at), email: s.email, kind: "signin" as const, act: null as Act | null, signIn: s })),
    ];
    return rows.sort((a, b) => b.at - a.at);
  }, [acts, shownSignIns]);

  // "Still there": the person's latest page, still in use in the last 2 minutes.
  const latestView = useMemo(() => {
    const m = new Map<string, Act>();
    activity.forEach(a => { if (a.kind === "view" && (!m.has(a.user_id) || ms(a.started_at) > ms(m.get(a.user_id)!.started_at))) m.set(a.user_id, a); });
    return new Set(Array.from(m.values()).filter(a => now - ms(a.last_seen_at) < ONLINE_MS).map(a => a.id));
  }, [activity, now]);

  /* ── security ── */
  const secInPeriod = useMemo(() => security.filter(e =>
    inPeriod(e.created_at) && (!q || [e.actor_email, e.target_email].some(x => (x ?? "").includes(q))) && (severity === "All" || e.severity === severity)),
  [security, days, q, severity, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const secShown = useMemo(() => secInPeriod.filter(e => secCategory === "all" || e.category === secCategory), [secInPeriod, secCategory]);
  const secAlerts = secInPeriod.filter(e => e.severity === "alert").length;
  const secDaily = useMemo(() => {
    const rows: Record<string, any>[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * DAY);
      rows.push({ key: kigaliDay(d), day: d.toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short" }) });
    }
    const byKey = new Map(rows.map(r => [r.key, r]));
    secShown.forEach(e => {
      const row = byKey.get(kigaliDay(new Date(e.created_at)));
      if (row) { const k = SEVERITY_LABEL[e.severity]; row[k] = (row[k] ?? 0) + 1; }
    });
    return rows;
  }, [secShown, days, now]);
  const secLevels = (["Alert", "Warning", "Info"] as const).filter(l => secShown.some(e => SEVERITY_LABEL[e.severity] === l));
  const secByKind = useMemo(() => {
    const c = new Map<string, number>();
    secShown.forEach(e => c.set(kindLabel(e.kind), (c.get(kindLabel(e.kind)) ?? 0) + 1));
    return Array.from(c, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [secShown]);
  const exportSecurity = () => downloadCsv("chii-security-log", [
    ["When (CAT)", "Level", "Type", "Event", "Account", "Affecting", "Page", "Location", "Device", "IP address", "Emailed"],
    ...secShown.map(e => [fmtTime(e.created_at).replace(" CAT", ""), SEVERITY_LABEL[e.severity], kindLabel(e.kind), e.summary, e.actor_email, e.target_email,
      e.path, place(e), device(e.user_agent), e.ip, e.emailed ? "Yes" : ""]),
  ]);

  const openPerson = (email: string) => { setQuery(email); setSection("Activity Log"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const missing = loading && !loaded ? "" : "—";
  const stat = (n: number | null) => (loaded ? n : null);

  return (
    <div style={{ backgroundColor: "var(--bg-page, #F7F8FA)", minHeight: "100vh" }}>
      <MetadataHeader title="Logs" subtitle="What people did on the dashboards and how long they stayed"
        dataSource="CHII activity log" lastUpdated={loadedAt} period={periodLabel} />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {error && <div role="alert" style={{ border: "1px solid #FCA5A5", backgroundColor: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: "10px 14px", fontSize: 13 }}>{error}</div>}

        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
            <StatsKpiCard label="Online Now" num={stat(online)} sub="active in the last 2 min" Icon={Radio} tooltip="People with a dashboard open and in use in the last 2 minutes." missingText={missing} />
            <StatsKpiCard label="Visitors" num={stat(people.length)} sub="by IP address" Icon={Users} tooltip="Visitors who opened at least one page in the period. The dashboards need no sign-in, so each visitor is counted by IP address (signed-in Control Panel accounts by email)." missingText={missing} />
            <StatsKpiCard label="Visits" num={stat(visits.length)} sub="30 min gap = new visit" Icon={Eye} tooltip="A visit is a run of page views with no break longer than 30 minutes." missingText={missing} />
            <StatsKpiCard label="Pages Viewed" num={stat(views.length)} sub="page openings" Icon={Eye} tooltip="Every time a dashboard page was opened." missingText={missing} />
            <StatsKpiCard label={totalSeconds < 3600 ? "Minutes on Dashboards" : "Hours on Dashboards"}
              num={stat(totalSeconds < 3600 ? Math.round(totalSeconds / 60) : Math.round((totalSeconds / 3600) * 10) / 10)} sub={avgVisit !== null ? `${dur(avgVisit)} per visit` : "time in use"} Icon={Clock}
              tooltip="Time with a dashboard page visible and in use. Stops counting after 5 minutes without a click, key press or scroll." missingText={missing} />
            <StatsKpiCard label="Downloads" num={stat(downloads.length)} sub="charts, pages and images" Icon={Download} tooltip="Charts, whole pages and images downloaded from any dashboard." missingText={missing} />
          </div>

          <SectionBar sections={SECTIONS} section={section} onSection={setSection} badges={{ Security: secAlerts }} loading={loading} onRefresh={load} activeCount={activeCount} onReset={resetFilters}>
            <EmailSearch value={query} onChange={setQuery} />
            <FilterSelect label="Period" value={period} onChange={setPeriod} options={PERIODS} />
            <FilterSelect label="Dashboard" value={dashboard} onChange={setDashboard}
              options={[{ value: "All", label: "All dashboards" }, ...DASHBOARDS.map(d => ({ value: d, label: d }))]} />
            <FilterSelect label="Security level" value={severity} onChange={setSeverity}
              options={[{ value: "All", label: "All levels" }, { value: "alert", label: "Alerts" }, { value: "warning", label: "Warnings" }, { value: "info", label: "Info" }]} />
          </SectionBar>
          {loaded && activity.length === 0 && (
            <p role="status" style={{ fontSize: 12.5, color: C_BLUE, backgroundColor: "#EEF4FB", border: "1px solid #D6E4F5", borderRadius: 8, padding: "8px 12px" }}>
              Page activity is recorded from today (8 Dec 2026), so this fills up as people use the dashboards. Sign-ins from before are in the Activity Log.
            </p>
          )}
        </section>

        {/* ════ OVERVIEW ════ */}
        {section === "Overview" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Overview" blurb={`Where time is spent · ${periodLabel.toLowerCase()}`} />
            <Panel title="Time on Dashboards per Day" subtitle={`Minutes in use, by ${dailyBy}, Central Africa Time`}
              info="Minutes with a dashboard page visible and in use each day. Switch between dashboards and people at the top right."
              right={
                <div style={{ display: "flex", gap: 6 }}>
                  {(["dashboard", "person"] as const).map(b => (
                    <button key={b} onClick={() => setDailyBy(b)} aria-pressed={dailyBy === b}
                      style={{ fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "4px 11px", cursor: "pointer", border: "1px solid rgba(255,255,255,0.45)",
                        backgroundColor: dailyBy === b ? "white" : "transparent", color: dailyBy === b ? C_BLUE : "white" }}>
                      By {b}
                    </button>
                  ))}
                </div>
              }>
              <ChartWithPlaceholder data={views.length ? daily : null} height={260}>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={daily} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {dailySeries.map((sr, i) => (
                      <Bar key={sr.key} dataKey={sr.key} name={`${sr.name} (min)`} stackId="d" fill={sr.color} radius={i === dailySeries.length - 1 ? [3, 3, 0, 0] : undefined} maxBarSize={28} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </ChartWithPlaceholder>
            </Panel>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
              <Panel title="Time by Dashboard" subtitle="Share of minutes in use" info="Which dashboards people spend their time on.">
                <ChartWithPlaceholder data={byDashboard.length ? byDashboard : null} height={300}>
                  <Donut data={byDashboard} colors={DASH_COLOR} total={mins(totalSeconds)} totalLabel="Minutes" height={300} legendPercent />
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Time by Person" subtitle="Minutes in use, top 8" info="The people who spent the most time on the dashboards in the period.">
                <ChartWithPlaceholder data={byPerson.length ? byPerson : null} height={300}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart layout="vertical" data={byPerson} margin={{ top: 4, right: 40, bottom: 0, left: 8 }}>
                      <XAxis type="number" tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Minutes" fill={C_BLUE} radius={[0, 4, 4, 0]} barSize={16}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>

            <Panel table title="Pages" subtitle="Every page opened in the period · most time first" info="Views: times the page was opened. Average time is per view.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
                  <thead><tr>
                    <th style={th}>Dashboard</th><th style={th}>Page</th><th style={{ ...th, textAlign: "right" }}>Views</th>
                    <th style={{ ...th, textAlign: "right" }}>People</th><th style={{ ...th, textAlign: "right" }}>Total time</th><th style={{ ...th, textAlign: "right" }}>Average time</th>
                  </tr></thead>
                  <tbody>
                    {pages.map(p => (
                      <tr key={p.path}>
                        <td style={td}><Pill label={dashboardOf(p.path)} color={DASH_COLOR[dashboardOf(p.path)]} /></td>
                        <td style={{ ...td, fontWeight: 600 }}>{pageOf(p.path)}<span style={{ display: "block", fontSize: 10.5, color: "#9CA3AF", fontWeight: 400 }}>{p.path}</span></td>
                        <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{p.views}</td>
                        <td style={{ ...td, textAlign: "right" }}>{p.people.size}</td>
                        <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{dur(p.seconds)}</td>
                        <td style={{ ...td, textAlign: "right" }}>{dur(p.seconds / p.views)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {loaded && pages.length === 0 && <Empty text="No pages viewed in this period" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ SECURITY ════ */}
        {section === "Security" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Security" blurb={`Control Panel actions, failed and blocked attempts, unusual sign-ins · ${periodLabel.toLowerCase()}`} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
              {SEC_CATEGORIES.filter(c => c.value !== "all").map(c => {
                const list = secInPeriod.filter(e => e.category === c.value);
                const alerts = list.filter(e => e.severity === "alert").length;
                const warnings = list.filter(e => e.severity === "warning").length;
                const on = secCategory === c.value;
                return (
                  <button key={c.value} onClick={() => setSecCategory(on ? "all" : c.value)} aria-pressed={on}
                    style={{ textAlign: "left", cursor: "pointer", backgroundColor: on ? "#EEF4FB" : "var(--bg-surface, white)", borderRadius: 10,
                      border: `1px solid ${on ? C_BLUE : "rgba(0,33,71,0.08)"}`, borderLeft: `4px solid ${alerts ? SEVERITY_COLOR.Alert : warnings ? SEVERITY_COLOR.Warning : C_BLUE}`, padding: "12px 16px" }}>
                    <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: C_BLUE }}>{c.label}</p>
                    <p style={{ fontSize: 24, fontWeight: 800, color: C_BLUE, marginTop: 4, lineHeight: 1 }}>{loaded ? list.length : "—"}</p>
                    <p style={{ fontSize: 11, color: "#6B7280", marginTop: 6 }}>
                      <span style={{ color: alerts ? SEVERITY_COLOR.Alert : undefined, fontWeight: alerts ? 700 : 400 }}>{alerts} alert{alerts === 1 ? "" : "s"}</span>
                      {" · "}
                      <span style={{ color: warnings ? SEVERITY_COLOR.Warning : undefined, fontWeight: warnings ? 700 : 400 }}>{warnings} warning{warnings === 1 ? "" : "s"}</span>
                    </p>
                  </button>
                );
              })}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
              <Panel title="Security Events per Day" subtitle="By level: alert · warning · info" info="Alerts are also emailed to the Control Panel accounts (at most once an hour per alert and account).">
                <ChartWithPlaceholder data={secShown.length ? secDaily : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={secDaily} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,33,71,0.06)" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {secLevels.map((l, i) => (
                        <Bar key={l} dataKey={l} name={l} stackId="s" fill={SEVERITY_COLOR[l]} radius={i === secLevels.length - 1 ? [3, 3, 0, 0] : undefined} maxBarSize={28} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Events by Type" subtitle="Most frequent first" info="What kinds of security events happened in the period.">
                <ChartWithPlaceholder data={secByKind.length ? secByKind : null} height={260}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart layout="vertical" data={secByKind} margin={{ top: 4, right: 36, bottom: 0, left: 8 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Events" fill={C_BLUE} radius={[0, 4, 4, 0]} barSize={14}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>

            <Panel table title="Security Log" subtitle={`${secShown.length} events · newest first (latest 500 shown; the CSV has all)`}
              info="Control Panel actions (who changed what), failed sign-ins and blocked pages, and sign-ins from a new country or device, two countries close together, or at night (midnight to 5 a.m. CAT)."
              right={
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  {SEC_CATEGORIES.map(c => {
                    const on = secCategory === c.value;
                    return (
                      <button key={c.value} onClick={() => setSecCategory(c.value)} aria-pressed={on}
                        style={{ fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "4px 11px", cursor: "pointer", border: "1px solid rgba(255,255,255,0.45)", backgroundColor: on ? "white" : "transparent", color: on ? C_BLUE : "white" }}>
                        {c.label}
                      </button>
                    );
                  })}
                  <ExportButton onClick={exportSecurity} />
                </div>
              }>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
                  <thead><tr>
                    <th style={th}>When</th><th style={th}>Level</th><th style={th}>Event</th><th style={th}>Where from</th>
                  </tr></thead>
                  <tbody>
                    {secShown.slice(0, 500).map(e => {
                      const lvl = SEVERITY_LABEL[e.severity];
                      const from = [place(e), device(e.user_agent) !== "—" ? device(e.user_agent) : null, e.ip].filter(Boolean).join(" · ");
                      return (
                        <tr key={e.id} style={{ backgroundColor: e.severity === "alert" ? "rgba(220,38,38,0.04)" : undefined }}>
                          <td style={{ ...td, whiteSpace: "nowrap" }}><div>{fmtTime(e.created_at)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(e.created_at)}</div></td>
                          <td style={td}>
                            <Pill label={lvl} color={SEVERITY_COLOR[lvl]} />
                            {e.emailed && <span title="Emailed to the Control Panel accounts" style={{ display: "inline-flex", verticalAlign: "middle", color: "#6B7280" }}><Mail size={13} /></span>}
                          </td>
                          <td style={td}>
                            <div style={{ fontWeight: 600 }}>{e.summary}</div>
                            <div style={{ fontSize: 11, color: "#6B7280", marginTop: 2 }}>{kindLabel(e.kind)}{e.path ? ` · ${e.path}` : ""}</div>
                          </td>
                          <td style={{ ...td, color: "#6B7280", fontSize: 12 }}>{from || "Unknown"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {loaded && secShown.length === 0 && <Empty text="No security events match the filters" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ PEOPLE ════ */}
        {section === "People" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="People" blurb="How much each person used the dashboards · click a row to see everything they did" />
            <Panel table title="People" subtitle={`${people.length} people · most recently active first`}
              info="Time counts only while a page is visible and in use. Online means active in the last 2 minutes.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
                  <thead><tr>
                    <th style={th}>Email</th><th style={th}>Role</th><th style={th}>Last active</th><th style={{ ...th, textAlign: "right" }}>Visits</th>
                    <th style={{ ...th, textAlign: "right" }}>Pages viewed</th><th style={{ ...th, textAlign: "right" }}>Time on dashboards</th>
                    <th style={{ ...th, textAlign: "right" }}>Per visit</th><th style={{ ...th, textAlign: "right" }}>Downloads</th><th style={th}>Most time on</th>
                  </tr></thead>
                  <tbody>
                    {people.map(p => {
                      const role = roles[p.user];
                      return (
                        <tr key={p.user} onClick={() => openPerson(p.email)} style={{ cursor: "pointer" }} title="See everything this person did">
                          <td style={{ ...td, fontWeight: 600 }}>{p.email}{p.online && <span style={{ marginLeft: 6 }}><Pill label="Online" color="#16A34A" /></span>}</td>
                          <td style={td}>{isRole(role) ? ROLE_LABEL[role] : <span style={{ color: "#9CA3AF" }}>No access</span>}</td>
                          <td style={td}><div>{fmtTime(new Date(p.last).toISOString())}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(new Date(p.last).toISOString())}</div></td>
                          <td style={{ ...td, textAlign: "right" }}>{p.visits}</td>
                          <td style={{ ...td, textAlign: "right" }}>{p.views}</td>
                          <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{dur(p.seconds)}</td>
                          <td style={{ ...td, textAlign: "right" }}>{p.visits ? dur(p.seconds / p.visits) : "—"}</td>
                          <td style={{ ...td, textAlign: "right" }}>{p.downloads}</td>
                          <td style={td}>{p.top ? <><Pill label={dashboardOf(p.top)} color={DASH_COLOR[dashboardOf(p.top)]} />{pageOf(p.top)}</> : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {loaded && people.length === 0 && <Empty text="No dashboard activity in this period" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ VISITS ════ */}
        {section === "Visits" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Visits" blurb="Each sitting on the dashboards and the pages opened, in order" />
            <Panel table title="Visits" subtitle={`${visits.length} visits · newest first (latest 200 shown)`}
              info="A visit ends after 30 minutes with no page open. Length is the time in use, not just open.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 940 }}>
                  <thead><tr>
                    <th style={th}>Started</th><th style={th}>Email</th><th style={{ ...th, textAlign: "right" }}>Time in use</th>
                    <th style={{ ...th, textAlign: "right" }}>Pages</th>
                    <th style={th}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                        Path through the dashboards
                        <button type="button" onClick={() => { setAllPathsOpen(o => !o); setOpenPaths(new Set()); }}
                          style={{ fontSize: 10.5, fontWeight: 600, color: "#002147", background: "#F3F4F6", border: "1px solid #E5E7EB", borderRadius: 6, padding: "2px 8px", cursor: "pointer", textTransform: "none", letterSpacing: 0 }}>
                          {allPathsOpen ? "Collapse all" : "Expand all"}
                        </button>
                      </span>
                    </th>
                  </tr></thead>
                  <tbody>
                    {visits.slice(0, 200).map(v => {
                      const key = `${v.user}-${v.start}`;
                      const open = allPathsOpen !== openPaths.has(key);
                      const shown = open ? v.views : v.views.slice(0, PATH_PREVIEW);
                      const hidden = v.views.length - shown.length;
                      const toggle = () => setOpenPaths(prev => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
                      return (
                      <tr key={key}>
                        <td style={{ ...td, whiteSpace: "nowrap" }}><div>{fmtTime(new Date(v.start).toISOString())}</div><div style={{ fontSize: 11, color: "#6B7280" }}>open for {dur((v.end - v.start) / 1000)}</div></td>
                        <td style={{ ...td, fontWeight: 600 }}>{v.email}</td>
                        <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{dur(v.seconds)}</td>
                        <td style={{ ...td, textAlign: "right" }}>{v.views.length}{v.downloads ? <span style={{ display: "block", fontSize: 11, color: "#6B7280" }}>{v.downloads} downloaded</span> : null}</td>
                        <td style={{ ...td, fontSize: 11.5, lineHeight: 1.7 }}><div style={{ display: "flex", flexWrap: "wrap", columnGap: 0, rowGap: 2 }}>
                          {shown.map((a, i) => (
                            <span key={a.id} style={{ whiteSpace: "nowrap" }}>
                              {i > 0 && <span style={{ color: "#9CA3AF", margin: "0 5px" }}>→</span>}
                              <span style={{ color: DASH_COLOR[dashboardOf(a.path)], fontWeight: 700 }}>{dashboardOf(a.path)}</span> {pageOf(a.path)}
                              <span style={{ color: "#9CA3AF" }}> ({dur(a.seconds)})</span>
                            </span>
                          ))}
                          {v.views.length > PATH_PREVIEW && (
                            <button type="button" onClick={toggle}
                              style={{ marginLeft: 8, fontSize: 11, fontWeight: 600, color: "#2563EB", background: "none", border: "none", padding: 0, cursor: "pointer", whiteSpace: "nowrap" }}>
                              {open ? "Show less ▲" : `+${hidden} more ▼`}
                            </button>
                          )}
                        </div></td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
                {loaded && visits.length === 0 && <Empty text="No visits in this period" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ DOWNLOADS ════ */}
        {section === "Downloads" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Downloads" blurb={`What people took away from the dashboards · ${periodLabel.toLowerCase()}`} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
              <Panel title="Downloads by Type" subtitle="Chart · Whole page · Image" info="Chart: one chart saved as a PNG. Whole page: the full page saved from the download button in the top bar. Image: ALU-CHII images.">
                <ChartWithPlaceholder data={downloadsByType.length ? downloadsByType : null} height={280}>
                  <Donut data={downloadsByType} colors={DOWNLOAD_COLOR} total={downloads.length} totalLabel="Downloads" height={280} legendPercent />
                </ChartWithPlaceholder>
              </Panel>
              <Panel title="Most Downloaded" subtitle="Top 8 charts and pages" info="The charts and pages downloaded most often in the period.">
                <ChartWithPlaceholder data={topDownloads.length ? topDownloads : null} height={280}>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart layout="vertical" data={topDownloads} margin={{ top: 4, right: 36, bottom: 0, left: 8 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "var(--chart-axis, #6B7280)" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 9.5, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(0,33,71,0.04)" }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="value" name="Downloads" fill="#B7791F" radius={[0, 4, 4, 0]} barSize={16}>
                        <LabelList dataKey="value" position="right" fontSize={10} fill="#374151" fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartWithPlaceholder>
              </Panel>
            </div>
            <Panel table title="Download Log" subtitle={`${downloads.length} downloads · newest first`}
              info="Every chart, page and image downloaded, by whom and from which page."
              right={<ExportButton onClick={exportDownloads} />}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
                  <thead><tr>
                    <th style={th}>When</th><th style={th}>Email</th><th style={th}>Type</th><th style={th}>What</th><th style={th}>From</th>
                  </tr></thead>
                  <tbody>
                    {downloads.slice(0, 500).map(a => {
                      const d = dashboardOf(a.path), t = downloadLabel(a);
                      return (
                        <tr key={a.id}>
                          <td style={{ ...td, whiteSpace: "nowrap" }}><div>{fmtTime(a.started_at)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(a.started_at)}</div></td>
                          <td style={{ ...td, fontWeight: 600 }}>{a.email ?? "—"}</td>
                          <td style={td}><Pill label={t} color={DOWNLOAD_COLOR[t]} /></td>
                          <td style={{ ...td, fontWeight: 600 }}>{downloadWhat(a)}</td>
                          <td style={td}><Pill label={d} color={DASH_COLOR[d]} />{pageOf(a.path)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {loaded && downloads.length === 0 && <Empty text="No downloads in this period" />}
              </div>
            </Panel>
          </section>
        )}

        {/* ════ ACTIVITY LOG ════ */}
        {section === "Activity Log" && (
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SectionHeader title="Activity Log" blurb={q ? `Everything ${query.trim()} did · ${periodLabel.toLowerCase()}` : `Sign-ins, pages and downloads · ${periodLabel.toLowerCase()}`} />
            <Panel table title="Activity Log" subtitle={`${log.length} entries · newest first (latest 300 shown; the CSV has all)`}
              right={<ExportButton onClick={() => downloadCsv("chii-activity-log", [
                ["When (CAT)", "Email", "Activity", "Dashboard", "Page", "Seconds on page", "Details"],
                ...log.map(r => r.signIn
                  ? [fmtTime(r.signIn.created_at).replace(" CAT", ""), r.email, "Signed in", "", "", "", [methodName(r.signIn.method), place(r.signIn), device(r.signIn.user_agent)].filter(Boolean).join(" · ")]
                  : [fmtTime(r.act!.started_at).replace(" CAT", ""), r.email, r.act!.kind === "view" ? "Viewed page" : `Downloaded ${downloadLabel(r.act!).toLowerCase()}`,
                     dashboardOf(r.act!.path), pageOf(r.act!.path), r.act!.kind === "view" ? r.act!.seconds : "", r.act!.kind === "download" ? downloadWhat(r.act!) : ""]),
              ])} />}
              info="Sign-ins come from the sign-in log; pages and downloads from the dashboards. Use the email filter to follow one person.">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
                  <thead><tr>
                    <th style={th}>When</th><th style={th}>Email</th><th style={th}>Activity</th><th style={th}>Where</th><th style={th}>Details</th>
                  </tr></thead>
                  <tbody>
                    {log.slice(0, 300).map(r => {
                      const iso = new Date(r.at).toISOString();
                      let activityCell: React.ReactNode, whereCell: React.ReactNode, detailCell: React.ReactNode;
                      if (r.signIn) {
                        const m = methodName(r.signIn.method);
                        activityCell = <Pill label="Signed in" color="#16A34A" />;
                        whereCell = <Pill label={m} color={METHOD_COLOR[m] ?? METHOD_COLOR.Other} />;
                        detailCell = <span style={{ color: "#6B7280" }}>{[place(r.signIn), device(r.signIn.user_agent)].filter(Boolean).join(" · ")}</span>;
                      } else if (r.act) {
                        const d = dashboardOf(r.act.path);
                        const live = latestView.has(r.act.id);
                        activityCell = r.act.kind === "view" ? <Pill label="Viewed page" color={C_BLUE} /> : <Pill label={`Downloaded ${downloadLabel(r.act).toLowerCase()}`} color={DOWNLOAD_COLOR[downloadLabel(r.act)]} />;
                        whereCell = <span><Pill label={d} color={DASH_COLOR[d]} /><span style={{ fontWeight: 600 }}>{pageOf(r.act.path)}</span></span>;
                        detailCell = r.act.kind === "view"
                          ? <span><Timer size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4, color: "#6B7280" }} />{dur(r.act.seconds)} on page{live && <span style={{ marginLeft: 6 }}><Pill label="Still there" color="#16A34A" /></span>}</span>
                          : <span style={{ color: "#6B7280" }}>{downloadWhat(r.act)}</span>;
                      }
                      return (
                        <tr key={r.key}>
                          <td style={{ ...td, whiteSpace: "nowrap" }}><div>{fmtTime(iso)}</div><div style={{ fontSize: 11, color: "#6B7280" }}>{ago(iso)}</div></td>
                          <td style={{ ...td, fontWeight: 600 }}>{r.email ?? "—"}</td>
                          <td style={td}>{activityCell}</td>
                          <td style={td}>{whereCell}</td>
                          <td style={td}>{detailCell}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {loaded && log.length === 0 && <Empty text="Nothing matches the filters" />}
              </div>
            </Panel>
          </section>
        )}

        <FeaturedImpactStory footer dataSynced={loadedAt} dataSource="CHII activity log" period={periodLabel} />
      </div>
    </div>
  );
}

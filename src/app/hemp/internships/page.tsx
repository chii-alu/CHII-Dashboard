"use client";
import { useScrollToHash } from "@/lib/scroll-to-hash";
import { PeriodFilterPanel } from "@/components/hemp/period-filter-panel";
import { chartClick } from "@/lib/download-chart";
import ChartSaveButton from "@/components/charts/chart-save-button";
import { FILTER_YEARS, periodQuery, ALL_PERIODS, PERIOD_FILTER_OPTIONS, PERIOD_LABELS, inPeriod, rowInPeriod, parsePeriod, periodText, halfOfMonth } from "@/lib/filter-years";
import { ChartWithPlaceholder } from "@/components/ChartWithPlaceholder";
import { ChartTip, HeaderStatsPanel, FilterButton, FilterDropdown } from "@/components/ui/hemp";
import { useDataSource, useSyncedAt } from "@/hooks/useDataSource";
import PortalNav from "@/components/layout/portal-nav";
import FeaturedImpactStory from "@/components/layout/featured-impact-story";
import HeaderDesign from "@/components/layout/header-design";
import { getInternshipsFromSupabase } from "@/lib/dashboardDataMapper";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useProgress } from "@/hooks/useProgress";
import { useState, useMemo } from "react";
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Legend, Tooltip, ResponsiveContainer, LabelList, ReferenceLine,
  PieChart, Pie, PolarAngleAxis, RadialBarChart, RadialBar,
} from "recharts";
import { Cell } from "recharts";
import { hostNameList, hostBars, hostColor, hasMetric, topWithOther, departmentBars, type HostMetrics } from "@/lib/hostChart";
import { Briefcase, Target, TrendingUp, Users, Info, type LucideIcon, ChevronDown } from "lucide-react";
import { PeriodPicker, isPeriodOptions } from "@/components/filters/period-picker";

function WomanIcon({ size = 20, color, style }: { size?: number; color?: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color ?? "currentColor"} stroke={color ?? "currentColor"} style={style}>
      <circle cx="12" cy="3.4" r="3.25" stroke="none" />
      <path d="M8.3 7.1 L15.7 7.1 L14.24 12.2 L17.15 18.3 L6.85 18.3 L9.76 12.2 Z" stroke="none" />
      <path d="M8.98 7.5 C7.07 9.8 6.29 12.45 6.29 15.5" fill="none" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15.02 7.5 C16.93 9.8 17.71 12.45 17.71 15.5" fill="none" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10.21 18.3 L10.21 22.3" fill="none" strokeWidth="2.7" strokeLinecap="round" />
      <path d="M13.79 18.3 L13.79 22.3" fill="none" strokeWidth="2.7" strokeLinecap="round" />
    </svg>
  );
}

const HERO = "#102C5E";
const BRAND = "#14306B";
const BRAND_DK = "#0C447C";
const LIGHT_BORDER = "rgba(16, 44, 94, 0.12)";
const LIGHT_BG = "#F8F9FA";

const ROW_H = 20;
// SVG text in the PNG download can't use the page's web font, so name a matching system stack.
const SVG_FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthOf = (s: string) => MONTH_ABBR.findIndex(m => m.toLowerCase() === s.trim().slice(0, 3).toLowerCase());

/** Internship windows on a month timeline: one bar per window from its first to its last month,
 *  labelled with its interns. Overlapping windows and their lengths stay visible. */
function WindowTimeline({ windows }: { windows: { name: string; year: number; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = windows.map(w => {
    const [from, to] = w.name.split(/\s*[-–—]\s*/);
    const sm = monthOf(from ?? ""), emRaw = monthOf((to ?? "").replace(/\d{4}/, ""));
    const em = emRaw < 0 ? sm : emRaw;
    const start = w.year * 12 + sm;
    const end = (em < sm ? w.year + 1 : w.year) * 12 + em; // a window like Nov–Feb runs into the next year
    return { ...w, start, end, months: end - start + 1 };
  }).filter(r => r.start >= 0).sort((a, b) => a.start - b.start || a.end - b.end);
  if (rows.length === 0) return null;
  const min = Math.min(...rows.map(r => r.start));
  const max = Math.max(...rows.map(r => r.end));
  const span = max - min + 1;
  const top = Math.max(...rows.map(r => r.value));
  const total = rows.reduce((a, r) => a + r.value, 0);
  const busiest = rows.reduce((a, r) => (r.value > a.value ? r : a), rows[0]);
  const months = Array.from({ length: span }, (_, i) => min + i);
  const pos = (m: number) => `${((m - min) / span) * 100}%`;
  const LABEL_W = 92;

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 11, color: "#374151" }}>
        <b style={{ color: BRAND_DK }}>{total.toLocaleString()}</b> interns across <b style={{ color: BRAND_DK }}>{rows.length}</b> {rows.length === 1 ? "window" : "windows"}
        {rows.length > 1 && <> · Busiest: <b style={{ color: BRAND_DK }}>{busiest.name}</b> ({busiest.value})</>}
      </p>
      <div style={{ display: "flex" }}>
        <div style={{ width: LABEL_W, flexShrink: 0 }} />
        {/* Month scale; the year is shown under January and under the first month */}
        <div style={{ position: "relative", flex: 1, height: 26, borderBottom: `1px solid ${LIGHT_BORDER}` }}>
          {months.map((m, i) => (
            <div key={m} style={{ position: "absolute", left: pos(m), width: `${100 / span}%`, textAlign: "center", fontSize: 9, color: "#6B7280", lineHeight: 1.2 }}>
              {MONTH_ABBR[m % 12].charAt(0)}
              {(i === 0 || m % 12 === 0) && <div style={{ fontWeight: 700, color: BRAND_DK }}>{Math.floor(m / 12)}</div>}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "relative" }}>
        {/* Rows are drawn as SVG so the PNG download (html2canvas) matches the page exactly. */}
        <div style={{ display: "flex" }}>
          <svg width={LABEL_W} height={rows.length * ROW_H} style={{ flexShrink: 0, display: "block", overflow: "visible" }} fontFamily={SVG_FONT}>
            {rows.map((r, i) => (
              <text key={r.name} x={0} y={i * ROW_H + ROW_H / 2} dominantBaseline="central" fontSize={9.5} fontWeight={500} fill="#374151">{r.name}</text>
            ))}
          </svg>
          <svg width="100%" height={rows.length * ROW_H} style={{ flex: 1, display: "block", overflow: "visible" }} fontFamily={SVG_FONT}>
            {/* month gridlines, with a stronger line at each new year */}
            {months.map(m => (
              <line key={m} x1={pos(m)} x2={pos(m)} y1={0} y2={rows.length * ROW_H}
                stroke={m % 12 === 0 ? "rgba(16,44,94,0.25)" : LIGHT_BORDER} strokeDasharray={m % 12 === 0 ? undefined : "3 3"} />
            ))}
            {rows.map((r, i) => {
              const left = ((r.start - min) / span) * 100;
              const width = (r.months / span) * 100;
              const inside = left + width > 82;
              const y = i * ROW_H;
              return (
                <g key={r.name} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <rect x={0} y={y} width="100%" height={ROW_H} fill={hover === i ? "rgba(16, 44, 94, 0.04)" : "transparent"} />
                  <rect x={`${left}%`} y={y + 3} width={`${width}%`} height={ROW_H - 6} rx={4}
                    fill="#479BD6" fillOpacity={0.35 + 0.65 * (r.value / top)}
                    stroke={hover === i ? BRAND_DK : "none"} strokeWidth={2} />
                  <text x={`${left + width}%`} dx={inside ? -5 : 4} y={y + ROW_H / 2} dominantBaseline="central"
                    textAnchor={inside ? "end" : "start"} fontSize={9.5} fontWeight={700}
                    // inside the bar near the right edge: white on dark bars, navy on pale ones
                    fill={inside && r.value / top > 0.5 ? "white" : BRAND_DK}>{r.value}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {/* Hover card for the window under the pointer */}
        {hover !== null && rows[hover] && (() => {
          const r = rows[hover];
          const mid = ((r.start - min + r.months / 2) / span) * 100;
          const fmt = (m: number) => `${MONTH_ABBR[m % 12]} ${Math.floor(m / 12)}`;
          return (
            <div style={{
              position: "absolute", zIndex: 20, pointerEvents: "none", whiteSpace: "nowrap",
              // lower half of the rows: open upward, so the card is never cut off at the bottom
              ...(hover >= rows.length / 2 ? { bottom: (rows.length - hover) * 20 + 4 } : { top: hover * 20 + 24 }),
              // bars on the right half: open to the left, so the card stays inside the chart
              left: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${mid / 100})`,
              transform: mid > 50 ? "translateX(-100%)" : undefined,
            }}>
              {/* the same tooltip card as every other chart */}
              <ChartTip
                active
                label={r.name}
                payload={[
                  { name: "Interns", value: r.value, color: "#479BD6" },
                  { name: "Share of shown", value: `${Math.round((r.value / total) * 100)}%`, color: "#479BD6" },
                  { name: "Runs", value: `${fmt(r.start)} – ${fmt(r.end)} (${r.months} ${r.months === 1 ? "month" : "months"})`, color: "#479BD6" },
                ]}
              />
            </div>
          );
        })()}
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 9.5, color: "#9CA3AF", textAlign: "center" }}>Bars run from the first to the last month of each window · darker = more interns</p>
    </div>
  );
}

/** Horizontal bars for ratings and percentages: one row per organisation or item, value at the end of the bar.
 *  `color` gives each row its colour (organisation colours), `max` fixes the scale (5 for 1–5 ratings, 100 for %). */
function ValueBars({ data, max, unit = "", color, legend, labelWidth = 130 }: {
  data: { name: string; value: number }[] | null;
  max: number;
  unit?: string;
  color: (name: string, i: number) => string;
  legend: string;
  labelWidth?: number;
}) {
  const height = Math.max(120, (data?.length ?? 0) * 34 + 30);
  const fmt = (v: number) => `${Math.round(v * 100) / 100}${unit}`;
  return (
    <>
      <ChartWithPlaceholder data={data && data.length ? data : null} height={height}><ResponsiveContainer width="100%" height={height}>
        <BarChart data={data ?? []} layout="vertical" margin={{ top: 6, right: 44, bottom: 0, left: 0 }} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
          <XAxis type="number" domain={[0, max]} ticks={max === 5 ? [0, 1, 2, 3, 4, 5] : max === 100 ? [0, 25, 50, 75, 100] : undefined} allowDecimals={false}
            tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}${unit}`} />
          <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={labelWidth} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length
            ? <ChartTip active label={payload[0].payload.name} payload={[{ name: legend, value: fmt(payload[0].value), color: color(payload[0].payload.name, data!.indexOf(payload[0].payload)) }]} />
            : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={26}>
            {(data ?? []).map((d, i) => <Cell key={d.name} fill={color(d.name, i)} />)}
            <LabelList dataKey="value" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={5} formatter={(v: any) => fmt(Number(v))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer></ChartWithPlaceholder>
      <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-3 pt-2">
        <span>{legend}</span>
      </div>
    </>
  );
}

type NamedValue = { name: string; value: number };
const fmt2 = (v: number) => String(Math.round(v * 100) / 100);

/** Lollipop: a thin stem and a dot per row on a 0–5 scale. `color` per row; `emphasis` greys every row but the top one. */
function Lollipop({ data, color, emphasis = false, labelWidth = 130 }: { data: NamedValue[] | null; color: (name: string, i: number) => string; emphasis?: boolean; labelWidth?: number }) {
  const height = Math.max(140, (data?.length ?? 0) * 36 + 30);
  const top = data && data.length ? Math.max(...data.map(d => d.value)) : 0;
  const fill = (d: NamedValue, i: number) => (emphasis ? (d.value === top ? BRAND : "#B8C2D1") : color(d.name, i));
  return (
    <ChartWithPlaceholder data={data && data.length ? data : null} height={height}><ResponsiveContainer width="100%" height={height}>
      <BarChart data={data ?? []} layout="vertical" margin={{ top: 6, right: 44, bottom: 0, left: 0 }}>
        <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
        <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
        <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={labelWidth} />
        <Tooltip content={({ active, payload }: any) => active && payload?.length
          ? <ChartTip active label={payload[0].payload.name} payload={[{ name: "Average rating", value: `${fmt2(payload[0].value)} / 5`, color: fill(payload[0].payload, data!.indexOf(payload[0].payload)) }]} />
          : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
        <Bar dataKey="value" isAnimationActive={false}
          shape={(p: any) => {
            const c = fill(p.payload, data!.indexOf(p.payload));
            const cy = p.y + p.height / 2;
            return <g><rect x={p.x} y={cy - 1} width={Math.max(0, p.width)} height={2} fill={c} /><circle cx={p.x + p.width} cy={cy} r={6} fill={c} stroke="white" strokeWidth={2} /></g>;
          }}>
          <LabelList dataKey="value" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={12} formatter={(v: any) => fmt2(Number(v))} />
        </Bar>
      </BarChart>
    </ResponsiveContainer></ChartWithPlaceholder>
  );
}

/** Radial rings: one ring per % measure (0–100), labelled with its name and figure. */
function RadialRings({ data }: { data: NamedValue[] | null }) {
  const colors = ["#14306B", "#479BD6", "#7FB3E3"];
  const rings = (data ?? []).map((d, i) => ({ ...d, fill: colors[i % colors.length] }));
  return (
    <ChartWithPlaceholder data={rings.length ? rings : null} height={240}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ flex: "0 0 56%", height: 240 }}>
          <ResponsiveContainer width="100%" height={240}>
            <RadialBarChart data={[...rings].reverse()} innerRadius="38%" outerRadius="100%" startAngle={90} endAngle={-270} barSize={16}>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar dataKey="value" background={{ fill: "#EEF2F8" }} cornerRadius={8} isAnimationActive={false} />
              <Tooltip content={({ active, payload }: any) => active && payload?.length
                ? <ChartTip active label={payload[0].payload.name} payload={[{ name: "Share of interns", value: `${fmt2(payload[0].payload.value)}%`, color: payload[0].payload.fill }]} />
                : null} />
            </RadialBarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
          {rings.map(r => (
            <div key={r.name}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#6B7280", fontWeight: 600 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: r.fill }} />{r.name}
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: BRAND_DK, marginLeft: 16 }}>{fmt2(r.value)}%</div>
            </div>
          ))}
        </div>
      </div>
    </ChartWithPlaceholder>
  );
}

/** Donut of the scores 1–5 (share of interns), with the average score in the centre. */
function ScoreDonut({ data }: { data: NamedValue[] | null }) {
  const shades = ["#DCEAF7", "#B5D3EF", "#7FB3E3", "#479BD6", "#14306B"];
  const total = (data ?? []).reduce((s, d) => s + d.value, 0);
  const mean = total ? (data ?? []).reduce((s, d) => s + Number(d.name) * d.value, 0) / total : null;
  const slices = (data ?? []).filter(d => d.value > 0).map(d => ({ ...d, fill: shades[Number(d.name) - 1] }));
  return (
    <ChartWithPlaceholder data={total ? slices : null} height={240}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ position: "relative", flex: "0 0 56%", height: 240 }}>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={slices} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" startAngle={90} endAngle={-270} paddingAngle={1.5} stroke="white" strokeWidth={2} isAnimationActive={false}>
                {slices.map(s => <Cell key={s.name} fill={s.fill} />)}
              </Pie>
              <Tooltip content={({ active, payload }: any) => active && payload?.length
                ? <ChartTip active label={`Score ${payload[0].payload.name}`} payload={[
                    { name: "Interns", value: payload[0].payload.value, color: payload[0].payload.fill },
                    { name: "Share", value: `${Math.round((payload[0].payload.value / total) * 100)}%`, color: payload[0].payload.fill },
                  ]} />
                : null} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <span style={{ fontSize: 28, fontWeight: 800, color: BRAND_DK, lineHeight: 1 }}>{mean !== null ? mean.toFixed(2) : "–"}</span>
            <span style={{ fontSize: 10, color: "#6B7280", marginTop: 4 }}>average of 5</span>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
          {[...(data ?? [])].reverse().map(d => (
            <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "#374151" }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: shades[Number(d.name) - 1], border: "1px solid rgba(16,44,94,0.1)" }} />
              <span style={{ flex: 1 }}>Score {d.name}</span>
              <b style={{ color: BRAND_DK }}>{d.value}</b>
              <span style={{ color: "#9CA3AF", width: 34, textAlign: "right" }}>{total ? `${Math.round((d.value / total) * 100)}%` : ""}</span>
            </div>
          ))}
          <span style={{ fontSize: 10, color: "#9CA3AF", marginTop: 4 }}>{total} responses</span>
        </div>
      </div>
    </ChartWithPlaceholder>
  );
}

/** Vertical lollipop on a 0–5 scale: a thin stem and a dot per organisation, figure above the dot. */
function StemColumns({ data, color }: { data: NamedValue[] | null; color: (name: string, i: number) => string }) {
  return (
    <ChartWithPlaceholder data={data && data.length ? data : null} height={260}>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data ?? []} margin={{ top: 26, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length
            ? <ChartTip active label={payload[0].payload.name} payload={[{ name: "Average rating", value: `${fmt2(payload[0].value)} / 5`, color: color(payload[0].payload.name, data!.indexOf(payload[0].payload)) }]} />
            : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
          <Bar dataKey="value" isAnimationActive={false}
            shape={(p: any) => {
              const c = color(p.payload.name, data!.indexOf(p.payload));
              const cx = p.x + p.width / 2;
              return <g><rect x={cx - 1.5} y={p.y} width={3} height={Math.max(0, p.height)} rx={1.5} fill={c} /><circle cx={cx} cy={p.y} r={9} fill={c} stroke="white" strokeWidth={2.5} /></g>;
            }}>
            <LabelList dataKey="value" position="top" fontSize={10} fill={BRAND_DK} fontWeight={700} offset={14} formatter={(v: any) => fmt2(Number(v))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-center text-[10px] text-gray-400 mt-2"><span>Average rating (1–5)</span></div>
    </ChartWithPlaceholder>
  );
}

/** Vertical columns on a 0–5 scale, one per organisation in its colour. */
function RatingColumns({ data, color }: { data: NamedValue[] | null; color: (name: string, i: number) => string }) {
  return (
    <ChartWithPlaceholder data={data && data.length ? data : null} height={260}>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data ?? []} margin={{ top: 20, right: 12, bottom: 0, left: -18 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length
            ? <ChartTip active label={payload[0].payload.name} payload={[{ name: "Average rating", value: `${fmt2(payload[0].value)} / 5`, color: color(payload[0].payload.name, data!.indexOf(payload[0].payload)) }]} />
            : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {(data ?? []).map((d, i) => <Cell key={d.name} fill={color(d.name, i)} />)}
            <LabelList dataKey="value" position="top" fontSize={10} fill={BRAND_DK} fontWeight={700} formatter={(v: any) => fmt2(Number(v))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-center text-[10px] text-gray-400 mt-2"><span>Average rating (1–5)</span></div>
    </ChartWithPlaceholder>
  );
}

/** Dot on a 1–5 track per organisation; the figure sits at the end of the row. */
function DotTrack({ data, color }: { data: NamedValue[] | null; color: (name: string, i: number) => string }) {
  const pos = (v: number) => `${((Math.max(1, Math.min(5, v)) - 1) / 4) * 100}%`;
  return (
    <ChartWithPlaceholder data={data && data.length ? data : null} height={200}>
      <div style={{ padding: "6px 4px" }}>
        {(data ?? []).map((d, i) => (
          <div key={d.name} title={`${d.name}: ${fmt2(d.value)} / 5`} style={{ display: "flex", alignItems: "center", gap: 12, height: 36 }}>
            <span style={{ width: 110, flexShrink: 0, fontSize: 10.5, fontWeight: 600, color: "#374151", textAlign: "right" }}>{d.name}</span>
            <div style={{ position: "relative", flex: 1, height: 14 }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 6, height: 2, backgroundColor: "#E5E9F0", borderRadius: 1 }} />
              {[1, 2, 3, 4, 5].map(t => <div key={t} style={{ position: "absolute", left: pos(t), top: 3, width: 1, height: 8, backgroundColor: "#D1D5DB" }} />)}
              <div style={{ position: "absolute", left: pos(d.value), top: 0, width: 14, height: 14, marginLeft: -7, borderRadius: "50%", backgroundColor: color(d.name, i), border: "2px solid white", boxShadow: "0 0 0 1px rgba(16,44,94,0.15)" }} />
            </div>
            <span style={{ width: 34, flexShrink: 0, fontSize: 11, fontWeight: 800, color: BRAND_DK }}>{fmt2(d.value)}</span>
          </div>
        ))}
        <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
          <span style={{ width: 110, flexShrink: 0 }} />
          <div style={{ position: "relative", flex: 1, height: 12 }}>
            {[1, 2, 3, 4, 5].map(t => <span key={t} style={{ position: "absolute", left: pos(t), transform: "translateX(-50%)", fontSize: 9.5, color: "#9CA3AF" }}>{t}</span>)}
          </div>
          <span style={{ width: 34, flexShrink: 0 }} />
        </div>
      </div>
    </ChartWithPlaceholder>
  );
}

function Panel({ id, title, subtitle, info, children, filterOptions, filterValue, onFilterChange, center }: { id?: string; title: string; subtitle: string; info?: string; children: React.ReactNode; filterOptions?: string[]; filterValue?: string; onFilterChange?: (v: string) => void;
  /** Centre the chart vertically when the card is stretched taller by a neighbour in the same row. */
  center?: boolean }) {
  const [tip, setTip] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  return (
    <div id={id} style={{ backgroundColor: "white", borderRadius: 10, border: `1px solid ${LIGHT_BORDER}`, overflow: "hidden", ...(center ? { display: "flex", flexDirection: "column" } : {}) }}>
      <div style={{ backgroundColor: BRAND, padding: "12px 20px", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2.5, minWidth: 0, flex: 1 }}>
          <div style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: "#479BD6", flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", lineHeight: 1.2 }}>{title}</p>
              {info && (
                <span style={{ position: "relative", display: "flex", cursor: "pointer" }}
                  onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
                  <Info size={12} color="white" opacity={0.6} />
                  {tip && (
                    <span style={{ position: "absolute", top: "calc(100% + 7px)", left: "50%", transform: "translateX(-50%)", backgroundColor: "white", color: BRAND_DK, fontSize: 10.5, fontWeight: 400, textTransform: "none", letterSpacing: 0, lineHeight: 1.5, padding: "8px 11px", borderRadius: 7, width: 210, boxShadow: "0 4px 12px rgba(0,0,0,0.12)", border: `1px solid ${LIGHT_BORDER}`, zIndex: 100, textAlign: "left", pointerEvents: "none" }}>
                      {info}
                    </span>
                  )}
                </span>
              )}
            </div>
            <p style={{ fontSize: 10, color: "rgba(255,255,255,0.75)", marginTop: 1 }}>{subtitle}</p>
          </div>
        </div>
      </div>
      {filterOptions && filterValue && onFilterChange && (
        <div style={{ padding: "8px 18px", display: "flex", justifyContent: "flex-end" }}>
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setFilterOpen(!filterOpen)}
              style={{
                fontSize: 10,
                fontWeight: 600,
                padding: "5px 10px",
                borderRadius: 10,
                border: `1px solid ${LIGHT_BORDER}`,
                borderLeft: `5px solid ${BRAND}`,
                backgroundColor: "white",
                color: BRAND_DK,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 4,
                whiteSpace: "nowrap",
              }}
            >
              {filterValue} <ChevronDown size={12} />
            </button>
            {filterOpen && (
              <div style={{
                position: "absolute",
                top: "calc(100% + 4px)",
                right: 0,
                backgroundColor: "white",
                border: `1px solid ${LIGHT_BORDER}`,
                borderLeft: `5px solid ${BRAND}`,
                borderRadius: 10,
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                zIndex: 10,
                minWidth: 140,
                overflow: "hidden",
              }}>
                {isPeriodOptions(filterOptions) && <PeriodPicker value={String(filterValue)} onChange={v => onFilterChange(v)} accent={BRAND} dark={BRAND_DK} border={LIGHT_BORDER} padding={12} options={filterOptions} />}{!isPeriodOptions(filterOptions) && filterOptions.map(opt => (
                  <button
                    key={opt}
                    onClick={() => {
                      onFilterChange(opt);
                      setFilterOpen(false);
                    }}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "8px 12px",
                      fontSize: 11,
                      fontWeight: opt === filterValue ? 700 : 500,
                      backgroundColor: opt === filterValue ? BRAND : "white",
                      color: opt === filterValue ? "white" : BRAND_DK,
                      border: `1px solid ${LIGHT_BORDER}`,
                      borderLeft: `5px solid ${BRAND}`,
                      cursor: "pointer",
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <div data-chart-body onClick={chartClick(title)} title="Click to download as PNG" style={{ cursor: "pointer", padding: "12px 18px 18px", ...(center ? { flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" } : {}) }}><ChartSaveButton title={title} />
        {children}
      </div>
    </div>
  );
}

export default function HEMPInternships() {
  useScrollToHash();
  // Page period filter: Cumulative Total, a year, or a half. Drives the stat cards, their targets and the header period.
  const [filterYear, setFilterYear] = useState(ALL_PERIODS);
  const progressRows = useProgress("HEMP", "Internships", undefined, undefined, filterYear);
  const { data: interventionData } = useDashboardData(
    () => fetch(`/api/hemp-intervention?intervention=Internships${periodQuery(filterYear, "&")}`).then(r => r.json()),
    [filterYear]
  );
  // Every Internships row in every period (see /api/hemp-intervention).
  type DataRow = { metric: string; label: string | null; organization: string | null; breakdown: string | null; year: number | null; period: string | null; value: number };
  const allRows: DataRow[] = interventionData?.rows ?? [];
  const rowsOf = (metric: string | RegExp) => allRows.filter(r => (typeof metric === "string" ? r.metric === metric : metric.test(r.metric)) && r.label && !r.breakdown);

  // Each chart has its own period. It offers only the periods it has data for; when the chosen period has none
  // (e.g. Cumulative Total for a table only filled for H1 2026), it shows the latest period that has data.
  const [chartPeriods, setChartPeriods] = useState<Record<string, string>>({});
  function chartPeriod<R extends { year?: number | null; period?: string | null }>(key: string, rows: R[]) {
    const choices = PERIOD_FILTER_OPTIONS.filter(p => rows.some(r => rowInPeriod(p, r)));
    const chosen = chartPeriods[key] ?? ALL_PERIODS;
    const value = choices.includes(chosen) ? chosen : (choices[choices.length - 1] ?? chosen);
    return {
      value,
      rows: rows.filter(r => rowInPeriod(value, r)),
      panel: {
        filterOptions: [ALL_PERIODS, ...choices.filter(c => c !== ALL_PERIODS)],
        filterValue: value,
        onFilterChange: (v: string) => setChartPeriods(p => ({ ...p, [key]: v })),
      },
    };
  }
  // Rows for one period as { name, value } bars, largest first (or in sheet order).
  const toBars = (rows: DataRow[], sort = true) => {
    const bars = rows.map(r => ({ name: String(r.label), value: r.value }));
    return sort ? bars.sort((a, b) => b.value - a.value) : bars;
  };

  const academicPeriod = chartPeriod("academic", rowsOf("Participants By Academic Programmes"));
  const academicProgrammeRows = toBars(academicPeriod.rows).map(b => ({ programme: b.name, count: b.value }));
  // Workbook table "Participants By Health Interests" (matched loosely, the name can change), largest first.
  const healthPeriod = chartPeriod("health", rowsOf(/health\s*interest/i));
  const healthInterestRows = toBars(healthPeriod.rows).map(b => ({ area: b.name, count: b.value }));
  // Inclusion Reach: % of interns who are refugees, female or living with a disability (sheet order).
  const inclusionAll = (interventionData?.segments ?? []).filter((r: any) => r.metric === "Inclusion Reach" && r.segment !== "all");
  const inclusionPeriod = chartPeriod("inclusion", inclusionAll as { year: number | null; period: string | null; segment: string; value: number }[]);
  const segmentValue = (segment: string): number | null => {
    const v = inclusionPeriod.rows.find(r => r.segment === segment)?.value;
    return v == null ? null : Number(v);
  };
  const inclusionBars = inclusionPeriod.rows.length > 0
    ? [
        { name: "Refugee/IDP", value: segmentValue("refugee_idp") },
        { name: "Female", value: segmentValue("female") },
        { name: "PWD", value: segmentValue("pwd") },
      ].filter((b): b is { name: string; value: number } => b.value !== null)
    : null;
  const actualOf = (metric: string): number | null => interventionData?.headlines?.find((h: any) => h.metric === metric)?.value ?? null;
  const pctOf = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);

  // A headline for the page period from the per-period rows; a full year with no full-year row adds up its halves.
  const headlineFor = (metric: string): number | null => {
    const p = parsePeriod(filterYear);
    if (p.year === null) return actualOf(metric);
    const rs = allRows.filter(r => r.metric === metric && !r.label && !r.breakdown && r.year === p.year);
    if (p.half) return rs.find(r => r.period === p.half)?.value ?? null;
    const full = rs.find(r => !r.period);
    if (full) return full.value;
    const halves = rs.filter(r => r.period);
    return halves.length ? halves.reduce((s, r) => s + r.value, 0) : null;
  };
  const cumulative = parsePeriod(filterYear).year === null;
  const uniqueParticipants = headlineFor("Unique Participants");
  // The sheet holds the female % in Cumulative Total and the number of female interns in each period column.
  const femaleCount = cumulative ? null : headlineFor("Female Participation");
  const femalePctCard: number | null = cumulative
    ? actualOf("Female Participation")
    : femaleCount !== null && uniqueParticipants ? (femaleCount / uniqueParticipants) * 100 : null;
  const femaleSub = femalePctCard === null || !uniqueParticipants ? ""
    : `${cumulative ? Math.round((femalePctCard / 100) * uniqueParticipants) : femaleCount} of ${uniqueParticipants} interns`;
  const inclusionCardSegs = inclusionAll.filter((r: any) => rowInPeriod(filterYear, r));
  const inclusionSegPct = (segment: string) => { const v = inclusionCardSegs.find((r: any) => r.segment === segment)?.value; return v == null ? null : `${pctOf(Number(v))}%`; };
  const inclusionSub = [["Refugee", inclusionSegPct("refugee_idp")], ["PWD", inclusionSegPct("pwd")]]
    .filter(([, v]) => v !== null).map(([k, v]) => `${k}: ${v}`).join(" · ");
  const dataSource = useDataSource("HEMP");
  const syncedAt = useSyncedAt("HEMP");
  const categories = ["Reach & Engagement", "Partner Organizations", "Employer Feedback", "Student Feedback"];
  const [activeCategory, setActiveCategory] = useState(categories[0]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterOrganization, setFilterOrganization] = useState("All");
  const [filterDepartment, setFilterDepartment] = useState("All");
  const [filterCohort, setFilterCohort] = useState("All");
  const [filterFemale, setFilterFemale] = useState("All");
  const [filterIDP, setFilterIDP] = useState("All");
  const [filterPLWD, setFilterPLWD] = useState("All");
  // Participant Trend: one point per time window in the workbook (e.g. "Aug–Nov 2026"), in date order.
  // Each window is stored under its year and the half it starts in, so the chart filter can pick a year or a half.
  const [filterTrend, setFilterTrend] = useState(ALL_PERIODS);
  const MONTH_INDEX: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const windowStart = (name: string, year: number) => year * 100 + (MONTH_INDEX[name.trim().slice(0, 3).toLowerCase()] ?? 0);
  const windowEnd = (name: string, year: number) => {
    const m = name.match(/[-–—]\s*([A-Za-z]{3})/);
    return year * 100 + (m ? MONTH_INDEX[m[1].toLowerCase()] ?? 0 : 0);
  };
  const trendWindows: { name: string; year: number; half: string | null; value: number }[] =
    (interventionData?.segments ?? [])
      .filter((r: any) => r.metric === "Participant Trend" && r.segment === "all" && r.year != null && r.breakdown && r.value !== null)
      .map((r: any) => ({ name: String(r.breakdown), year: Number(r.year), half: r.period ?? null, value: Number(r.value) }))
      .sort((a: any, b: any) => windowStart(a.name, a.year) - windowStart(b.name, b.year) || windowEnd(a.name, a.year) - windowEnd(b.name, b.year));
  const inTrendPeriod = (w: { year: number; half: string | null }, value: string) => {
    const p = parsePeriod(value);
    if (p.year === null) return true;
    return w.year === p.year && (!p.half || w.half === p.half);
  };
  // Filter choices: Cumulative Total plus only the years / halves that have a window.
  const trendFilterOptions = [ALL_PERIODS, ...PERIOD_LABELS.filter(label => trendWindows.some(w => inTrendPeriod(w, label)))];
  const trendTimeline = trendWindows.filter(w => inTrendPeriod(w, filterTrend));
  // Host organisations and their per-host rows, read from the database (see /api/internships-hosts).
  const { data: hostData } = useDashboardData<{ hosts: string[]; metrics: HostMetrics }>(
    () => fetch('/api/internships-hosts').then(r => r.json()),
    []
  );
  const hostMetrics: HostMetrics = hostData?.metrics ?? {};
  const hosts = hostNameList(hostData?.hosts ?? [], hostMetrics);
  const placementPeriod = chartPeriod("placements", hostMetrics["Placement By Organization"] ?? []);
  const placementBars = topWithOther(hostBars(hostMetrics, { Placements: "Placement By Organization" }, placementPeriod.value, hosts), "Placements", 8);
  const departmentPeriod = chartPeriod("departments", hostMetrics["Departments By Organization"] ?? []);
  const departmentData = departmentBars(hostMetrics, "Departments By Organization", departmentPeriod.value, hosts);
  // The workbook can give either a department count per organisation (no department names) or one row per department.
  const departmentCountBars = hostBars(hostMetrics, { Departments: "Departments By Organization" }, departmentPeriod.value, hosts);
  const departmentsByName = departmentData.departments.length > 0;
  // Same colour for an organisation as in Placements by Organization.
  const orgColor = (name: unknown, i: number) => { const at = placementBars.findIndex(p => p.name === name); return hostColor(at >= 0 ? at : i); };
  // Roles per organisation: one bar per organisation, split into its roles (largest organisation first).
  const roleRows = departmentData.data
    .map(row => {
      const roles = departmentData.departments.filter(d => row[d] !== null && row[d] !== undefined);
      const total = roles.reduce((sum, d) => sum + Number(row[d]), 0);
      return { ...row, __roles: roles, __total: total, __end: 0 } as Record<string, any>;
    })
    .sort((a, b) => b.__total - a.__total);
  // Per-organisation tables (one value per organisation): rating charts and Placement After Internship.
  // Cumulative Total uses an organisation's own Cumulative Total cell; when that cell is empty it is worked out
  // from the organisation's period columns (average for ratings, sum for counts), so no organisation drops out.
  const orgChart = (key: string, metric: string, combine: "avg" | "sum" = "avg") => {
    const all = (hostMetrics[metric] ?? []).filter(r => r.item == null);
    // Cumulative Total is always on offer once any period has data (it is worked out below if the sheet's cell is empty).
    const cp = chartPeriod(key, all.length ? [...all, { year: null, period: null } as typeof all[number]] : all);
    let bars: { name: string; value: number }[];
    if (cp.value === ALL_PERIODS) {
      bars = Array.from(new Set(all.map(r => r.organization))).flatMap(org => {
        const own = all.find(r => r.organization === org && r.year == null);
        if (own) return [{ name: org, value: own.value }];
        // period columns: halves, plus whole years that have no halves (2025)
        const rs = all.filter(r => r.organization === org && r.year != null && (r.period || !all.some(h => h.organization === org && h.year === r.year && h.period)));
        if (!rs.length) return [];
        const total = rs.reduce((s, r) => s + r.value, 0);
        return [{ name: org, value: combine === "sum" ? total : Math.round((total / rs.length) * 100) / 100 }];
      });
    } else {
      bars = cp.rows.map(r => ({ name: r.organization, value: r.value }));
    }
    bars.sort((a, b) => b.value - a.value);
    return { ...cp, bars: bars.length ? bars : null };
  };
  const overallRating = orgChart("overallEmployer", "Overall Employer Rating");
  const workplaceSkills = orgChart("workplaceSkills", "Workplace Skills");
  const healthReadiness = orgChart("healthReadiness", "Health Sector Readiness");
  const placementAfter = orgChart("placementAfter", "Placement After Internship", "sum");
  const studentRatingByOrg = orgChart("studentRatingOrg", "Student Rating By Organization");
  const objectiveAchievement = orgChart("objective", "Objective Achievement");
  const supervisorRelationship = orgChart("supervisor", "Supervisor Relationship");
  const departmentSupport = orgChart("deptSupport", "Department Support");
  const recommendPeriod = chartPeriod("recommend", hostMetrics["Employer Recommendation & Hiring"] ?? []);
  const recommendBars = hostBars(hostMetrics, { "Recommend ALU": "Employer Recommendation & Hiring" }, recommendPeriod.value, hosts);
  // Item tables (one value per row label).
  const itemChart = (key: string, metric: string, sort = true) => {
    const cp = chartPeriod(key, rowsOf(metric));
    const bars = toBars(cp.rows, sort);
    return { ...cp, bars: bars.length ? bars : null };
  };
  const qualityRelevance = itemChart("quality", "Internship Quality & Relevance", false);
  const competencies = itemChart("competencies", "Self-Rated Competencies", false);
  // Satisfaction Scores: number of interns giving each score 1–5, always shown 1 to 5.
  const satisfaction = itemChart("satisfaction", "Satisfaction Scores", false);
  const satisfactionBars = satisfaction.bars
    ? ["1", "2", "3", "4", "5"].map(s => ({ name: s, value: satisfaction.bars!.find(b => b.name === s)?.value ?? 0 }))
    : null;
  // Intern Outcomes: rows of the key-metrics kind (no label), each a %.
  const outcomeMetrics = ["Placement Rate", "Intern Satisfaction", "More Job Ready"];
  const outcomesPeriod = chartPeriod("outcomes", allRows.filter(r => outcomeMetrics.includes(r.metric) && !r.label));
  const outcomeBars = outcomeMetrics
    .map(m => ({ name: m, value: outcomesPeriod.rows.find(r => r.metric === m)?.value ?? null }))
    .filter((b): b is { name: string; value: number } => b.value !== null);
  const ratingColor = (name: string, i: number) => orgColor(name, i);
  const [filterHealthInterestYear, setFilterHealthInterestYear] = useState(ALL_PERIODS);

  const show = (category: string) => activeCategory === category;
  const activeFilterCount = [filterYear !== ALL_PERIODS, filterOrganization !== "All", filterDepartment !== "All", filterCohort !== "All", filterFemale !== "All", filterIDP !== "All", filterPLWD !== "All"].filter(Boolean).length;

  // Fetch data from Supabase
  const { data: internships, loading, error } = useDashboardData(() => getInternshipsFromSupabase(), []);

  const years = FILTER_YEARS;
  const cohorts = internships ? Array.from(new Set(internships.map(i => {
    const cohortNum = parseInt(i.id.substring(1));
    return Math.ceil(cohortNum / 5);
  }))).filter(c => !Number.isNaN(c)).sort((a, b) => a - b) : [];

  const filteredInternships = useMemo(() => {
    if (!internships) return [];
    return internships.filter(i => {
      if (!inPeriod(filterYear, i.year)) return false;
      if (filterOrganization !== "All" && i.organization !== filterOrganization) return false;
      if (filterDepartment !== "All" && i.department !== filterDepartment) return false;
      if (filterCohort !== "All") {
        const cohortNum = Math.ceil(parseInt(i.id.substring(1)) / 5);
        if (cohortNum !== parseInt(filterCohort.replace("Cohort ", ""))) return false;
      }
      if (filterFemale === "Yes" && i.femaleStudents === 0) return false;
      if (filterIDP === "Yes" && i.idpParticipants === 0) return false;
      if (filterPLWD === "Yes" && i.plwdParticipants === 0) return false;
      return true;
    });
  }, [filterYear, filterOrganization, filterDepartment, filterCohort, filterFemale, filterIDP, filterPLWD, internships]);

  const hasData = (internships?.length ?? 0) > 0;
  const totalStudents = filteredInternships.reduce((s, i) => s + i.students, 0);
  const femaleStudents = filteredInternships.reduce((s, i) => s + i.femaleStudents, 0);
  const femalePct: number | null = hasData && totalStudents ? Math.round((femaleStudents / totalStudents) * 100) : null;
  const avgSatisfaction = filteredInternships.length ? parseFloat((filteredInternships.reduce((s, i) => s + i.satisfactionScore, 0) / filteredInternships.length).toFixed(1)) : 0;
  const totalConversions = filteredInternships.reduce((s, i) => s + i.employmentConversions, 0);
  const conversionRate: number | null = hasData && totalStudents ? Math.round((totalConversions / totalStudents) * 100) : null;
  const mentorshipCount = filteredInternships.filter(i => i.hasMentor).length;
  const avgDuration = filteredInternships.length ? Math.round(filteredInternships.reduce((s, i) => s + i.durationWeeks, 0) / filteredInternships.length) : 0;

  const filteredInternshipsForHealthInterest = useMemo(() => {
    if (!internships) return [];
    return internships.filter(i => {
      if (!inPeriod(filterHealthInterestYear, i.year)) return false;
      return true;
    });
  }, [filterHealthInterestYear, internships]);

  const totalApplicants: number | null = null;
  const placementsSecured: number | null = hasData ? filteredInternships.length : null;
  const uniquePartners = hosts.length;
  const avgEmployerRating: number | null = hasData && filteredInternships.length ? parseFloat(((filteredInternships.reduce((s, i) => s + i.recommendationScore + i.likelyToHire * 2 + i.healthSystemsUnderstanding + i.appliesToHealthProblems, 0) / (filteredInternships.length * 6)) * 2).toFixed(1)) : null;

  // Fallback values for Mission Students (will be replaced with Supabase data)
  const msTotalEnrolled = null;
  const msFemaleStudents = null;
  const msFemalePct = null;
  const msCompleted = null;
  const msCompletionRate = null;
  const msEmployed = null;
  const msEmploymentRate = null;
  const msAvgGPA: string | null = null;
  const msVenturesCreated = null;


  if (error) {
    return (
      <div style={{ backgroundColor: LIGHT_BG, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 16, color: "#d32f2f" }}>Failed to load data: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: LIGHT_BG, minHeight: "100vh" }}>
      <PortalNav portal="hemp" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-2">
        <header style={{ position: "relative", overflow: "hidden", backgroundColor: HERO, borderRadius: 12, minHeight: 120, display: "flex", alignItems: "center" }}>
          <HeaderDesign />
          <div className="px-4 sm:px-6 py-6" style={{ position: "relative", zIndex: 10, width: "100%" }}>
            <div style={{ textAlign: "center" }}>
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>Internships</h1>
              <p className="text-[13px] mt-2 font-medium" style={{ color: "rgba(215,225,245,0.8)" }}>
                Placements, student outcomes and employment partnerships
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px]" style={{ color: "rgba(215,225,245,0.5)" }}>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Data source:</span> {dataSource}</span>
                <span aria-hidden="true">·</span>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Period:</span> {periodText(filterYear)}</span>
                <span aria-hidden="true">·</span>
                <span><span style={{ color: "rgba(181,212,244,0.8)", fontWeight: 600 }}>Last updated:</span> {syncedAt}</span>
              </div>
            </div>
          </div>
        </header>
      </div>

      <div className="max-w-[1440px] mx-auto px-6 py-7">
<HeaderStatsPanel
        progressRows={progressRows}
        columns={4}
          title="Programme Overview"
          nowrap={false}
          cards={[
            {
              label: "Total Applicants",
              num: headlineFor("Total Applicants"),
              icon: Users,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Total students who applied for internships",
            },
            {
              label: "Unique Participants",
              num: uniqueParticipants,
              icon: Briefcase,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Students who took part in an internship, each counted once",
            },
            {
              label: "Female Participation",
              num: pctOf(femalePctCard),
              icon: WomanIcon,
              displayFmt: (n) => n + "%",
              sub: femaleSub,
              tip: "Share of interns who are female. For a single period it is that period's female interns divided by its unique participants.",
            },
            {
              label: "Inclusion Reach",
              num: pctOf(headlineFor("Inclusion Reach")),
              icon: Users,
              displayFmt: (n) => n + "%",
              sub: inclusionSub,
              tip: "Share of participants with a disability or humanitarian (refugee / IDP) status. A participant counts if Disability Status = 1 (Yes) or Has Humanitarian Status = 1 (Yes). A participant with both counts once.",
            },
            {
              label: "Employment Conversions",
              num: pctOf(headlineFor("Employment Conversions")),
              icon: Briefcase,
              displayFmt: (n) => n + "%",
              sub: ``,
              tip: "Percentage securing employment after internship",
            },
            {
              label: "Employer Rating",
              num: pctOf(headlineFor("Employer Rating")),
              icon: TrendingUp,
              displayFmt: (n) => n + "%",
              sub: `Based on employer feedback`,
              tip: "Average employer satisfaction rating",
            },
            {
              label: "Student Rating",
              num: headlineFor("Student Rating"),
              icon: TrendingUp,
              displayFmt: (n) => n.toFixed(2),
              sub: `Out of 5`,
              tip: "Average rating given by students who completed an internship",
            },
            {
              label: "Partners",
              num: headlineFor("Partners"),
              icon: Briefcase,
              displayFmt: (n) => n.toLocaleString(),
              sub: ``,
              tip: "Partner organisations offering internships",
            },
          ]}
        />

        <div className="chii-section-bar" style={{ marginBottom: 32, display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <div className="chii-section-pills" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                style={{
                  fontSize: 11,
                  fontWeight: activeCategory === cat ? 700 : 600,
                  padding: "8px 14px",
                  borderRadius: 20,
                  border: `1px solid ${activeCategory === cat ? BRAND : LIGHT_BORDER}`,
                  backgroundColor: activeCategory === cat ? BRAND : "white",
                  color: activeCategory === cat ? "white" : BRAND_DK,
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
              >
                {cat}
              </button>
            ))}
          </div>
          <div style={{ position: "relative" }}>
            <FilterButton
              activeFilterCount={activeFilterCount}
              isOpen={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            />
            <PeriodFilterPanel
              isOpen={filtersOpen}
              period={filterYear}
              onPeriodChange={setFilterYear}
              extraFilters={[
                { label: "Organization", value: filterOrganization, setValue: setFilterOrganization, options: ["All", ...hosts] },
                { label: "Department", value: filterDepartment, setValue: setFilterDepartment, options: ["All", ...departmentData.departments] },
                { label: "Cohort", value: filterCohort, setValue: setFilterCohort, options: ["All", ...cohorts.map(c => `Cohort ${c}`)] },
                { label: "Female", value: filterFemale, setValue: setFilterFemale, options: ["All", "Yes"] },
                { label: "IDP", value: filterIDP, setValue: setFilterIDP, options: ["All", "Yes"] },
                { label: "PLWD", value: filterPLWD, setValue: setFilterPLWD, options: ["All", "Yes"] },
              ]}
              onReset={() => { setFilterYear(ALL_PERIODS); setFilterOrganization("All"); setFilterDepartment("All"); setFilterCohort("All"); setFilterFemale("All"); setFilterIDP("All"); setFilterPLWD("All"); }}
            />
          </div>
        </div>

        {show("Reach & Engagement") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Reach & Engagement
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Student participation and engagement outcomes</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Participants by Academic Programmes" subtitle="Participant distribution across programmes" info="Internship participants by primary academic programme" {...academicPeriod.panel}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={academicProgrammeRows.length ? academicProgrammeRows : null} height={300}><ResponsiveContainer width="100%" height={300}>
                    <BarChart data={academicProgrammeRows ?? []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="programme" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={210} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="count" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer></ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Participant Count</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel title="Participants by Health Interest Area" subtitle="Distribution across health specializations" info="Internship participants by health interest" {...healthPeriod.panel}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <ChartWithPlaceholder data={healthInterestRows.length ? healthInterestRows : null} height={300}><ResponsiveContainer width="100%" height={300}>
                    <BarChart data={healthInterestRows ?? []} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="area" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={170} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="count" fill="#479BD6" radius={[0, 4, 4, 0]}>
                        <LabelList dataKey="count" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer></ChartWithPlaceholder>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: "#479BD6", borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>Participant Count</span>
                    </div>
                  </div>
                </div>
              </Panel>
              <Panel id="interns-per-window" title="Participant Trend" subtitle="Interns per internship window, on a timeline" info="Each bar is one internship window, from its first to its last month, with its number of interns. Overlapping bars ran at the same time. The filter picks windows by the half-year they start in." filterOptions={trendFilterOptions} filterValue={filterTrend} onFilterChange={setFilterTrend}>
                <ChartWithPlaceholder data={trendTimeline.length ? trendTimeline : null} height={250}>
                  <WindowTimeline windows={trendTimeline} />
                </ChartWithPlaceholder>
              </Panel>
              <Panel center title="Inclusion Reach" subtitle="Share of interns by group" info="Percentage of interns who are refugees / IDPs, female, or persons with a disability (PWD)" {...inclusionPeriod.panel}>
                <ChartWithPlaceholder data={inclusionBars && inclusionBars.length ? inclusionBars : null} height={250}><ResponsiveContainer width="100%" height={250}>
                  <BarChart data={inclusionBars ?? []} margin={{ top: 18, right: 10, bottom: 0, left: -10 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke={LIGHT_BORDER} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} domain={[0, (dataMax: number) => Math.min(100, Math.ceil(dataMax / 10) * 10 + 10)]} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} />
                    <Tooltip content={({ active, payload }: any) => active && payload?.length
                      ? <ChartTip active label={payload[0].payload.name} payload={[{ name: "Share of interns", value: `${Math.round(payload[0].value * 100) / 100}%`, color: BRAND }]} />
                      : null} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="value" fill={BRAND} barSize={46} radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="value" position="top" fontSize={11} fill={BRAND_DK} fontWeight={700} formatter={(v: any) => `${Math.round(Number(v) * 100) / 100}%`} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div className="flex items-center justify-center gap-5 text-[10px] text-gray-400 mt-4 pt-3">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ backgroundColor: BRAND }} /> % of interns</span>
                </div>
              </Panel>
            </div>
          </section>
        )}

        {show("Partner Organizations") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Partner Organizations
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Internship partner distribution and engagement</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 24 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Placements by Organization" subtitle="Distribution across partner organizations" info="Number of placements across different organizations" {...placementPeriod.panel}>
                <ChartWithPlaceholder data={placementBars} height={300}><ResponsiveContainer width="100%" height={300}>
                  <BarChart data={placementBars} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={170} />
                                        <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Bar dataKey="Placements" fill="#479BD6" radius={[0, 4, 4, 0]}>
                      {placementBars.map((d, i) => <Cell key={d.name} fill={hostColor(i)} />)}
                      <LabelList dataKey="Placements" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                  {placementBars.map((d, i) => (
                    <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 12, height: 12, backgroundColor: hostColor(i), borderRadius: 2 }} />
                      <span style={{ fontSize: 10, color: "#6B7280" }}>{d.name}</span>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel title="Placement After Internship" subtitle="Interns hired after their internship, by organization" info="Number of interns who secured positions following internship completion" {...placementAfter.panel}>
                <ValueBars data={placementAfter.bars} max={Math.max(1, ...(placementAfter.bars ?? []).map(b => b.value))} color={ratingColor} legend="Interns placed" />
              </Panel>
              <div style={{ gridColumn: "1 / -1" }}>
              <Panel title="Departments by Organization" subtitle="Interns per role at each partner organization" info="Each bar is one partner organization, split into the roles (departments) that hosted interns. Bar length is the number of interns; hover to see every role." {...departmentPeriod.panel}>
                {departmentsByName ? (
                  <>
                    <ChartWithPlaceholder data={roleRows} height={300}><ResponsiveContainer width="100%" height={300}>
                      <BarChart data={roleRows} layout="vertical" margin={{ top: 6, right: 40, bottom: 0, left: 0 }} barCategoryGap="22%">
                        <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <YAxis dataKey="organization" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={120} />
                        <Tooltip
                          cursor={{ fill: "rgba(16, 44, 94, 0.04)" }}
                          content={({ active, payload }: any) => {
                            if (!active || !payload?.length) return null;
                            const row = payload[0].payload;
                            return (
                              <div style={{ backgroundColor: "white", border: `1px solid ${LIGHT_BORDER}`, borderRadius: 8, padding: "8px 10px", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", fontSize: 11, maxWidth: 300 }}>
                                <div style={{ fontWeight: 800, color: BRAND_DK, marginBottom: 4 }}>{row.organization} · {row.__roles.length} {row.__roles.length === 1 ? "role" : "roles"}, {row.__total} interns</div>
                                {row.__roles.map((d: string) => (
                                  <div key={d} style={{ display: "flex", justifyContent: "space-between", gap: 12, color: "#374151", lineHeight: 1.6 }}>
                                    <span>{d}</span><span style={{ fontWeight: 700, color: BRAND_DK }}>{row[d]}</span>
                                  </div>
                                ))}
                              </div>
                            );
                          }}
                        />
                        {departmentData.departments.map(dept => (
                          <Bar key={dept} dataKey={dept} stackId="roles" isAnimationActive={false}>
                            {roleRows.map((row, i) => (
                              <Cell
                                key={String(row.organization)}
                                fill={orgColor(row.organization, i)}
                                // alternate shades so each role reads as its own block
                                fillOpacity={row.__roles.indexOf(dept) % 2 === 0 ? 1 : 0.65}
                                stroke="white"
                                strokeWidth={1}
                              />
                            ))}
                          </Bar>
                        ))}
                        <Bar dataKey="__end" stackId="roles" fill="transparent" isAnimationActive={false}>
                          <LabelList dataKey="__total" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer></ChartWithPlaceholder>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                      {roleRows.map((row, i) => (
                        <div key={String(row.organization)} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{ width: 12, height: 12, backgroundColor: orgColor(row.organization, i), borderRadius: 2 }} />
                          <span style={{ fontSize: 10, color: "#6B7280" }}>{row.organization} · {row.__roles.length} {row.__roles.length === 1 ? "role" : "roles"}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <ChartWithPlaceholder data={departmentCountBars.length ? departmentCountBars : null} height={300}><ResponsiveContainer width="100%" height={300}>
                      <BarChart data={departmentCountBars} layout="vertical" margin={{ top: 6, right: 50, bottom: 0, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={LIGHT_BORDER} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 500 }} axisLine={false} tickLine={false} width={170} />
                        <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                        <Bar dataKey="Departments" fill={BRAND_DK} radius={[0, 4, 4, 0]}>
                          {departmentCountBars.map((d, i) => <Cell key={String(d.name)} fill={orgColor(d.name, i)} />)}
                          <LabelList dataKey="Departments" position="right" fontSize={10} fill={BRAND_DK} fontWeight={700} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer></ChartWithPlaceholder>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", paddingTop: 4 }}>
                      {departmentCountBars.map((d, i) => (
                        <div key={String(d.name)} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{ width: 12, height: 12, backgroundColor: orgColor(d.name, i), borderRadius: 2 }} />
                          <span style={{ fontSize: 10, color: "#6B7280" }}>{d.name}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Panel>
              </div>
            </div>
          </section>
        )}

{show("Employer Feedback") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Employer Feedback
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>Programme quality and employer assessment</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 32 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel title="Overall Employer Rating" subtitle="Employer rating of interns, by organization" info="Average overall rating employers gave their interns" {...overallRating.panel}>
                <ValueBars data={overallRating.bars} max={5} color={ratingColor} legend="Average rating (1–5)" />
              </Panel>
              <Panel title="Employer Recommendation & Hiring" subtitle="Likelihood to recommend ALU and hire graduates" info="Employer likelihood to recommend ALU students and to hire graduates" {...recommendPeriod.panel}>
                <ChartWithPlaceholder data={recommendBars.length ? recommendBars : null} height={280}><ResponsiveContainer width="100%" height={280}>
                  <BarChart data={recommendBars} layout="vertical" margin={{ top: 10, right: 20, bottom: 10, left: 0 }} barCategoryGap="12%" barGap={2}>
                    <CartesianGrid horizontal={false} stroke={LIGHT_BORDER} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }} axisLine={false} tickLine={false} width={130} />
                    <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(16, 44, 94, 0.04)" }} />
                    <Legend wrapperStyle={{ fontSize: 9, paddingTop: 12 }} />
                    <Bar dataKey="Recommend ALU" fill="#D45F2C" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer></ChartWithPlaceholder>
              </Panel>
            </div>
          </section>
        )}

        {show("Student Feedback") && (
          <section style={{ marginBottom: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: BRAND, flexShrink: 0 }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: BRAND_DK, lineHeight: 1.2, margin: 0 }}>
                    Student Feedback
                  </p>
                  <p style={{ fontSize: 11, color: "#6B7280", marginTop: 3, margin: 0 }}>How interns rated their internship, host and own growth</p>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 32 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <Panel center title="Intern Outcomes" subtitle="Share of interns, in %" info="Placement Rate: interns placed in a job. Intern Satisfaction: interns rating the internship positively. More Job Ready: interns who say they are more job ready." {...outcomesPeriod.panel}>
                <RadialRings data={outcomeBars.length ? outcomeBars : null} />
              </Panel>
              <Panel center title="Satisfaction Scores" subtitle="Average score and the share giving each score" info="Average satisfaction score (centre), and the share of interns who rated their internship 1 (lowest) to 5 (highest)" {...satisfaction.panel}>
                <ScoreDonut data={satisfactionBars} />
              </Panel>
              <Panel center title="Internship Quality & Relevance" subtitle="Student perception of internship experience" info="Average student ratings for relevance, quality, clarity of role, support and usefulness (1–5 scale)" {...qualityRelevance.panel}>
                <RatingColumns data={qualityRelevance.bars} color={() => "#479BD6"} />
              </Panel>
              <Panel center title="Self-Rated Competencies" subtitle="Interns' rating of their own skills · strongest highlighted" info="Average rating interns gave themselves on each competency (1–5 scale). The highest-rated competency is highlighted." {...competencies.panel}>
                <Lollipop data={competencies.bars} color={() => BRAND} emphasis labelWidth={180} />
              </Panel>
              <Panel title="Student Rating by Organization" subtitle="Interns' overall rating of their host" info="Average overall rating interns gave each host organization (1–5 scale)" {...studentRatingByOrg.panel}>
                <ValueBars data={studentRatingByOrg.bars} max={5} color={ratingColor} legend="Average rating (1–5)" />
              </Panel>
              <Panel title="Objective Achievement" subtitle="How well internship objectives were met, by organization" info="Average rating of how far each internship's objectives were achieved, by host organization (1–5 scale)" {...objectiveAchievement.panel}>
                <RatingColumns data={objectiveAchievement.bars} color={ratingColor} />
              </Panel>
              <Panel center title="Supervisor Relationship" subtitle="Interns' rating of their supervisor, on the 1–5 scale" info="Average rating interns gave their relationship with their supervisor, by host organization (1–5 scale)" {...supervisorRelationship.panel}>
                <DotTrack data={supervisorRelationship.bars} color={ratingColor} />
              </Panel>
              <Panel center title="Department Support" subtitle="Interns' rating of support from their department" info="Average rating interns gave the support from their host department, by organization (1–5 scale)." {...departmentSupport.panel}>
                <StemColumns data={departmentSupport.bars} color={ratingColor} />
              </Panel>
              <Panel title="Workplace Skills" subtitle="Interns' workplace skills, by host organization" info="Average rating of interns' workplace skills at each host organization (1 = Never, 5 = Consistently). Cumulative Total uses the sheet's Cumulative Total; where that is empty, the average of the organization's periods." {...workplaceSkills.panel}>
                <Lollipop data={workplaceSkills.bars} color={ratingColor} />
              </Panel>
              <Panel title="Health Sector Readiness" subtitle="Understanding and application of health context" info="Average rating of interns' health-systems understanding and its practical application at each host organization (1 = Not at all, 5 = Extremely). Cumulative Total uses the sheet's Cumulative Total; where that is empty, the average of the organization's periods." {...healthReadiness.panel}>
                <ValueBars data={healthReadiness.bars} max={5} color={ratingColor} legend="Average rating (1–5)" />
              </Panel>
            </div>
          </section>
        )}

      </div>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-10">
        <FeaturedImpactStory footer dataSynced={syncedAt} dataSource={dataSource} period={periodText(filterYear)} />
      </div>

    </div>
  );
}

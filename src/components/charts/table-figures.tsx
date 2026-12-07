"use client";
// A workbook headline table (e.g. "AHC Outcomes Survey - Work Status") as a grid of small figures,
// one per row, each formatted by its own unit. The rows come from Supabase, so a row added to the
// workbook appears here without a code change. No rows: "In coming data".
import type { ExecRow } from "@/lib/exec-rows";

const fmt = (v: number, unit: string | null) => {
  if (unit === "percent") return `${Math.round(v <= 1 ? v * 100 : v)}%`;
  if (unit === "score") return (Math.round(v * 10) / 10).toLocaleString("en-US");
  return Math.round(v).toLocaleString("en-US"); // count, currency_usd (no currency sign), months
};

export default function TableFigures({ rows, accent = "#102C5E" }: { rows: ExecRow[]; accent?: string }) {
  if (!rows.length) {
    return <p style={{ textAlign: "center", color: "#9CA3AF", fontSize: 13, padding: "48px 0" }}>In coming data</p>;
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
      {rows.map(r => (
        <div key={`${r.metric}|${r.item ?? ""}`} style={{ border: "1px solid rgba(16,44,94,0.12)", borderLeft: `4px solid ${accent}`, borderRadius: 8, padding: "10px 12px", backgroundColor: "var(--bg-surface, #fff)" }}>
          <p style={{ fontSize: 20, fontWeight: 800, color: accent, lineHeight: 1.1, margin: 0 }}>{fmt(Number(r.value), r.unit)}</p>
          <p style={{ fontSize: 11, color: "#4B5563", lineHeight: 1.35, margin: "4px 0 0" }}>{r.item ?? r.metric}</p>
        </div>
      ))}
    </div>
  );
}

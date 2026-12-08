import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { rowInPeriod } from "@/lib/filter-years";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const intervention = new URL(request.url).searchParams.get("intervention") ?? "";
    // ?year=2026 or 2026-H1 picks that period's headline and breakdown rows; without it, the cumulative rows.
    const period = new URL(request.url).searchParams.get("year");
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("*")
      .eq("dashboard", "HEMP")
      .eq("section", "Intervention")
      .eq("intervention", intervention)
      ;

    if (error) {
      console.error("[API] Supabase error for HEMP intervention:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Yearly rows: any segment with a year, plus non-'all' segments (e.g. refugee_idp, pwd, female).
    const yearly = (data ?? []).filter((row: any) => row.value_type === "actual" && (row.segment !== "all" || row.year !== null));
    const actual = (data ?? []).filter((row: any) => row.value_type === "actual" && rowInPeriod(period, row));
    const headlines = actual
      .filter((row: any) => row.segment === "all" && !row.label)
      .map((row: any) => ({ metric: row.metric, value: row.value }));

    const breakdowns: Record<string, { name: string; count: number | null }[]> = {};
    actual
      .filter((row: any) => row.segment === "all" && row.label)
      .forEach((row: any) => {
        (breakdowns[row.metric] ??= []).push({ name: row.label, count: row.value });
      });
    // Segments keep every year (trend charts and per-chart filters pick their own period).
    // breakdown carries a time window's name (e.g. "Aug–Nov 2026") for trend tables headed by windows.
    const segments = yearly.map((row: any) => ({ metric: row.metric, segment: row.segment, year: row.year, period: row.period ?? null, breakdown: row.breakdown ?? null, value: row.value }));
    // Every 'all' row in every period (headlines and breakdowns), so a chart can offer only the periods it has data for.
    const rows = (data ?? [])
      .filter((row: any) => row.value_type === "actual" && row.segment === "all" && row.value !== null)
      .map((row: any) => ({ metric_group: row.metric_group ?? null, unit: row.unit ?? null, metric: row.metric, label: row.label ?? null, organization: row.organization ?? null, breakdown: row.breakdown ?? null, year: row.year ?? null, period: row.period ?? null, value: Number(row.value) }));
    return NextResponse.json({ headlines, breakdowns, segments, rows });
  } catch (error: any) {
    console.error("[API] Error fetching HEMP intervention:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

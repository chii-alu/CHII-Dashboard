import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { periodFromRequest } from "@/lib/period-query";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const dashboard = params.get("dashboard") ?? "";
    const intervention = params.get("intervention") ?? "";
    if (!["HEMP", "HECO"].includes(dashboard)) {
      return NextResponse.json({ error: "dashboard must be HEMP or HECO" }, { status: 400 });
    }
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("*")
      .eq("dashboard", dashboard)
      .eq("section", "Intervention")
      .eq("intervention", intervention)
      ;

    if (error) {
      console.error("[API] Supabase error for programme intervention:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Yearly rows: any segment with a year, plus non-'all' segments (e.g. refugee_idp, pwd, female).
    const yearly = (data ?? []).filter((row: any) => row.value_type === "actual" && (row.segment !== "all" || row.year !== null));
    // ?year=2026 or 2026-H1: headlines and breakdowns for that period; none gives the cumulative totals.
    const { year, half } = periodFromRequest(request);
    const inChosen = (row: any) => year === null ? row.year === null : row.year === year && (half ? row.period === half : !row.period);
    const actual = (data ?? []).filter((row: any) => row.value_type === "actual" && inChosen(row));
    const headlines = actual
      .filter((row: any) => row.segment === "all" && !row.label)
      .map((row: any) => ({ metric: row.metric, value: row.value }));

    const breakdowns: Record<string, { name: string; count: number | null }[]> = {};
    actual
      .filter((row: any) => row.segment === "all" && row.label)
      .forEach((row: any) => {
        (breakdowns[row.metric] ??= []).push({ name: row.label, count: row.value });
      });
    const segments = yearly.map((row: any) => ({ metric: row.metric, segment: row.segment, year: row.year, label: row.label ?? null, value: row.value }));
    return NextResponse.json({ headlines, breakdowns, segments });
  } catch (error: any) {
    console.error("[API] Error fetching HEMP intervention:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

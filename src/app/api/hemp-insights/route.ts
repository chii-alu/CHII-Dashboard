import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { computeHempInsights, type HempRow } from "@/lib/hemp-insights";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// HEMP At a Glance insights, calculated from the synced data (not typed in the workbook).
// ?year=2026 or 2026-H1 picks the period; without it, cumulative.
export async function GET(request: Request) {
  try {
    const period = new URL(request.url).searchParams.get("year");
    // Every period is loaded (not just the selected one) so cards can compare with the previous period.
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("section, metric, metric_group, value_type, year, period, segment, intervention, label, breakdown, country, value")
      .eq("dashboard", "HEMP")
      .in("section", ["At a Glance", "Map", "Intervention"])
      .limit(10000);
    if (error) {
      console.error("[API] Supabase error for HEMP insights:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const insights = computeHempInsights((data ?? []) as HempRow[], period);
    return NextResponse.json({ insights }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    console.error("[API] Error computing HEMP insights:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

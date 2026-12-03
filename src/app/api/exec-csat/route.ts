import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { computeCsat, RATING_METRICS, type RatingRow } from "@/lib/csat";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Executive At a Glance CSAT Score, calculated from the interventions' ratings out of 5.
// ?year=2026 or 2026-H1 picks the period; without it, cumulative.
export async function GET(request: Request) {
  try {
    const period = new URL(request.url).searchParams.get("year");
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("dashboard, intervention, metric, year, period, value, label, breakdown, country")
      .in("dashboard", ["HEMP", "HENT", "HECO"])
      .eq("section", "Intervention")
      .eq("value_type", "actual")
      .eq("segment", "all")
      .in("metric", RATING_METRICS)
      .limit(5000);
    if (error) {
      console.error("[API] Supabase error for CSAT:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    // Only the programme's own rating, not ratings broken down by organisation or item.
    const rows = (data ?? []).filter((r: any) => !r.label && !r.breakdown && !r.country) as RatingRow[];
    return NextResponse.json(computeCsat(rows, period), { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    console.error("[API] Error computing CSAT:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

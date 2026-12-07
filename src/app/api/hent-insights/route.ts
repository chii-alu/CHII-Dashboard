import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { computeHentInsights, computeHecoInsights, type HentRow } from "@/lib/hent-insights";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// HENT Key Insights, calculated from the synced data (not typed in the workbook). ?year=2026 or 2026-H1 picks the period.
export async function GET(request: Request) {
  try {
    const period = new URL(request.url).searchParams.get("year");
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("section, intervention, metric, value_type, year, period, segment, label, value")
      .eq("dashboard", "HENT")
      .limit(5000);
    if (error) {
      console.error("[API] Supabase error for HENT insights:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const rows = (data ?? []) as HentRow[];
    void period;
    return NextResponse.json({ insights: computeHentInsights(rows, period) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    console.error("[API] Error computing HENT insights:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

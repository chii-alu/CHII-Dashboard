import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { computeHentInsights, computeHecoInsights, type HentRow } from "@/lib/hent-insights";
import { parsePeriod } from "@/lib/filter-years";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// HECO Key Insights, calculated from the synced data (not typed in the workbook). ?year=2026 or 2026-H1 picks the period.
export async function GET(request: Request) {
  try {
    const period = new URL(request.url).searchParams.get("year");
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("section, intervention, metric, value_type, year, period, segment, label, value")
      .eq("dashboard", "HECO")
      .limit(5000);
    if (error) {
      console.error("[API] Supabase error for HECO insights:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    // A chosen period: keep that period's rows and read them as the totals (the insights use year-less rows).
    const { year, half } = parsePeriod(period);
    const all = (data ?? []) as HentRow[];
    const rows = year === null ? all : all
      .filter(r => r.year === year && (half ? r.period === half : !r.period))
      .map(r => ({ ...r, year: null, period: null }));
    return NextResponse.json({ insights: computeHecoInsights(rows) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    console.error("[API] Error computing HECO insights:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

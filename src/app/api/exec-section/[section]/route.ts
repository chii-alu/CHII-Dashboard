import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { periodFromRequest, withPeriod } from "@/lib/period-query";

// Always fetch fresh data; never serve a saved copy.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: Request,
  { params }: { params: { section: string } }
) {
  try {
    const section = decodeURIComponent(params.section);
    // Optional: only rows of one metric_group, e.g. ?metricGroup=Entrepreneurship%20Metrics
    const metricGroup = new URL(request.url).searchParams.get("metricGroup");
    // A period ("2026", "2026-H1") selects that period's values; without one, the cumulative rows are used.
    const period = periodFromRequest(request);
    // ?years=1: every full-year row (year set, no half), for the trend charts.
    const allYears = new URL(request.url).searchParams.get("years") === "1";
    const supabase = getSupabaseServer();

    const [values, sync] = await Promise.all([
      (() => {
        let query = supabase
          .from("v_metric_values")
          .select("*")
          .eq("dashboard", "EXEC")
          .eq("section", section)
          .eq("value_type", "actual");
        if (metricGroup) query = query.eq("metric_group", metricGroup);
        return (allYears ? (query as any).not("year", "is", null).is("period", null) : withPeriod(query, period)).order("metric");
      })(),
      supabase
        .from("v_last_sync")
        .select("last_synced, workbook")
        .eq("dashboard", "EXEC")
        .maybeSingle(),
    ]);

    if (values.error) {
      console.error(`[API] Supabase error for ${section}:`, values.error);
      return NextResponse.json({ error: values.error.message }, { status: 500 });
    }

    const data = values.data ?? [];
    console.log(`[API] ${section} data rows:`, data.length);

    const headlines = data
      .filter((row: any) => row.segment === "all")
      .map((row: any) => ({ metric: row.metric, value: row.value }));

    const segments = data
      .filter((row: any) => row.segment !== "all")
      .map((row: any) => ({ metric: row.metric, segment: row.segment, value: row.value }));

    // Every row as stored, so breakdown charts can read their items, pillars and years.
    const rows = data.map((row: any) => ({
      metric_group: row.metric_group, metric: row.metric, segment: row.segment, item: row.item ?? row.label ?? null, breakdown: row.breakdown ?? null,
      pillar: row.pillar, program: row.program, intervention: row.intervention, country: row.country,
      year: row.year, period: row.period, unit: row.unit, value: row.value,
    }));

    return NextResponse.json({
      rows,
      headlines,
      segments,
      lastSynced: sync.data?.last_synced ?? null,
      workbook: sync.data?.workbook ?? null,
      rawRowCount: data.length,
    });
  } catch (error: any) {
    console.error(`[API] Error fetching section data:`, error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

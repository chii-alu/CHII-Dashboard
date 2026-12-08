// GET /api/progress?dashboard=HEMP&intervention=Internships
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { periodFromRequest, withPeriod } from "@/lib/period-query";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dashboard = searchParams.get("dashboard") ?? "HEMP";
    const intervention = searchParams.get("intervention");
    const section = searchParams.get("section");
    const metricGroup = searchParams.get("metricGroup");
    // Overall targets apply to the cumulative total only; a chosen year or half gets its own rows and no target until one is set.
    const period = periodFromRequest(request);

    let query = getSupabaseServer()
      .from("v_progress")
      .select("metric, item, unit, actual, target, progress_pct, intervention, section, metric_group")
      .eq("dashboard", dashboard)
      .eq("segment", "all");
    query = withPeriod(query, period);

    query = intervention ? query.eq("intervention", intervention) : query.is("intervention", null);
    if (section) query = query.eq("section", section);
    if (metricGroup) query = query.eq("metric_group", metricGroup);

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ progress: data ?? [] });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: Request,
  { params }: { params: { section: string } }
) {
  try {
    const section = decodeURIComponent(params.section);
    const supabase = getSupabaseServer();

    // ?intervention=Masterclasses&rows=1: every actual row of that programme, in every year and half,
    // for charts drawn over time (see src/lib/hent-rows.ts).
    const search = new URL(request.url).searchParams;
    if (search.get("rows") === "1") {
      let q = supabase.from("v_metric_values").select("*")
        .eq("dashboard", "HENT").eq("section", section).eq("value_type", "actual").not("value", "is", null);
      const intervention = search.get("intervention");
      if (intervention) q = q.eq("intervention", intervention);
      const { data, error } = await q;
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      const rows = (data ?? []).map((r: any) => ({
        metric_group: r.metric_group ?? null, metric: r.metric, label: r.label ?? null, breakdown: r.breakdown ?? null,
        segment: r.segment ?? "all", year: r.year ?? null, period: r.period ?? null, value: Number(r.value),
      }));
      return NextResponse.json({ rows });
    }

    const { data, error } = await supabase
      .from("v_metric_values")
      .select("*")
      .eq("dashboard", "HENT")
      .eq("section", section)
      .is("year", null)
      .eq("value_type", "actual")
      .order("metric");

    if (error) {
      console.error(`[API] Supabase error for HENT ${section}:`, error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = data ?? [];
    const headlines = rows
      .filter((row: any) => row.segment === "all")
      .map((row: any) => ({ metric: row.metric, value: row.value, intervention: row.intervention ?? null, unit: row.unit ?? null }));
    const segments = rows
      .filter((row: any) => row.segment !== "all")
      .map((row: any) => ({ metric: row.metric, segment: row.segment, value: row.value }));

    return NextResponse.json({ headlines, segments, rawRowCount: rows.length });
  } catch (error: any) {
    console.error("[API] Error fetching HENT section:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

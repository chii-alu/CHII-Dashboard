import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { periodFromRequest, withPeriod } from "@/lib/period-query";
import { isMetric } from "@/lib/progressLabels";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
    // A period ("2026", "2026-H1") selects that period's values; without one, the cumulative rows are used.
    const period = periodFromRequest(request);
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const key = supabaseServiceKey || supabaseAnonKey;
    const supabase = getSupabaseServer();

    // Fetch all Outreach breakdown data (by intervention, demographics, etc.)
    const { data, error } = await withPeriod(supabase
      .from("v_metric_values")
      .select("*")
      .eq("dashboard", "EXEC")
      .eq("section", "Outreach")
      .eq("value_type", "actual"), period)
      .order("metric");

    if (error) {
      console.error("[API] Supabase error:", error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // Transform data for different chart types
    const byIntervention: any = {};
    const byPillar: any = {};
    const demographics: any = {};
    const byStatus: any = {};
    const inclusionByPillar: any = {};

    const PILLARS = ["HEMP", "HENT", "HECO"];

    // Initialize structures
    PILLARS.forEach(p => {
      byPillar[p] = 0;
      byStatus[p] = { Registered: 0, Completed: 0 };
      inclusionByPillar[p] = { Female: 0, Male: 0, "Refugee / IDP": 0, PwD: 0 };
    });

    data?.forEach((row: any) => {
      if (row.segment === "all") {
        // Group by intervention
        if (row.metric === "Participation By Intervention" && row.intervention) {
          const intervention = row.intervention;
          byIntervention[intervention] = (byIntervention[intervention] || 0) + row.value;
        }

        // Track demographics
        if (row.metric === "Refugee / IDP" && !row.intervention) {
          demographics.refugee = row.value;
        }
        if (row.metric === "Youth with Disability" && !row.intervention) {
          demographics.pwd = row.value;
        }
        if (row.metric === "Female Share (%)" && !row.intervention) {
          demographics.femalePct = row.value;
        }
      }
    });

    // Format data for charts
    const interventionChart = Object.entries(byIntervention)
      .map(([name, value]) => ({ name, value, intervention: name }))
      .sort((a, b) => (b.value as number) - (a.value as number));

    // Build program data (using pillar from intervention data)
    PILLARS.forEach(pillar => {
      const interventions = interventionChart.filter(i => {
        const foundRow = data?.find((r: any) => r.intervention === i.intervention && r.pillar === pillar);
        return !!foundRow;
      });

      byPillar[pillar] = interventions.reduce((sum: number, i: any) => sum + i.value, 0);

    });

    // Inclusion by program, from the workbook's "Inclusion By Program" rows (one row per pillar and
    // segment: all / female / male / refugee / pwd). Each share is that segment ÷ the pillar's total.
    // Pillars come from the rows, so a new pillar appears without a code change. A segment with no row
    // stays null ("In coming data"), never 0.
    const inclusionRows = (data ?? []).filter((r: any) => r.metric_group === "Inclusion By Program" && r.pillar && r.value !== null);
    const inclusionPillars = Array.from(new Set(inclusionRows.map((r: any) => r.pillar as string)));
    const segValue = (pillar: string, seg: string): number | null => {
      const row = inclusionRows.find((r: any) => r.pillar === pillar && String(r.segment).toLowerCase() === seg);
      return row ? Number(row.value) : null;
    };
    const share = (pillar: string, ...segs: string[]): number | null => {
      const total = segValue(pillar, "all");
      const v = segs.map(seg => segValue(pillar, seg)).find(x => x !== null) ?? null;
      return v === null || !total ? null : Math.round((v / total) * 1000) / 10;
    };
    // Gender is shown in Participants by Program, so this chart covers the priority groups only.
    // Until the workbook has refugee / PwD rows per pillar, it stays empty ("In coming data").
    const inclusionPoints = inclusionPillars.map(p => ({
      program: p,
      "Refugee / IDP": share(p, "refugee", "refugee_idp", "idp"),
      PwD: share(p, "pwd", "disability"),
    }));
    const inclusionByProgramChart = inclusionPoints.some(r => r["Refugee / IDP"] !== null || r.PwD !== null) ? inclusionPoints : null;

    // Participants by program: each pillar's total, female and male counts, from the same rows.
    const programChart = inclusionPillars.length ? inclusionPillars.map(p => ({
      program: p,
      Female: segValue(p, "female"),
      Male: segValue(p, "male"),
      Total: segValue(p, "all"),
    })) : null;

    // Build status data - ONLY if actual completion data exists in Supabase
    // Currently no completion status data in EXEC Outreach, so return null
    const statusChart = null;

    // Build completion by program - ONLY if actual data exists
    // Currently no completion breakdown in EXEC Outreach, so return null
    const completionByProgramChart = null;

    // Institution data - ONLY if actual data exists
    const institutionRows = data?.filter((r: any) => r.institution && r.segment === "all") || [];
    const institutionMap: any = {};
    institutionRows.forEach((row: any) => {
      if (!institutionMap[row.intervention]) {
        institutionMap[row.intervention] = { name: row.intervention, total: 0 };
      }
      institutionMap[row.intervention][row.institution] = (institutionMap[row.intervention][row.institution] || 0) + row.value;
      institutionMap[row.intervention].total += row.value;
    });
    const institutionChart = Object.keys(institutionMap).length > 0 ? Object.values(institutionMap) : null;

    const gradMap: Record<string, any> = {};
    data?.forEach((row: any) => {
      if (!isMetric(row.metric, "Health Mission Students Graduation Status") || row.segment !== "all" || !row.label) return;
      if (!gradMap[row.label]) gradMap[row.label] = { name: row.label, Graduated: null, "Not graduated": null };
      if (row.breakdown === "Graduated") gradMap[row.label].Graduated = row.value;
      if (row.breakdown === "Not Graduated") gradMap[row.label]["Not graduated"] = row.value;
    });
    const graduationStatus = Object.values(gradMap);

    const genderMap: Record<string, any> = {};
    const SEGMENT_KEYS: Record<string, string> = { female: "Female", male: "Male", non_binary: "Non-binary" };
    data?.forEach((row: any) => {
      if (!isMetric(row.metric, "Gender Split By Academic Program") || !row.label || !SEGMENT_KEYS[row.segment]) return;
      if (!genderMap[row.label]) genderMap[row.label] = { name: row.label, Female: null, Male: null, "Non-binary": null };
      genderMap[row.label][SEGMENT_KEYS[row.segment]] = row.value;
    });
    const genderSplit = Object.values(genderMap);

    // Participant geographic distribution: one row per area type (Rural, Urban, Peri-urban, not reported), in workbook order.
    const geoMap = new Map<string, number>();
    data?.forEach((row: any) => {
      if (row.metric !== "Participant Geographic Distribution" || row.segment !== "all") return;
      const name = row.label || row.breakdown || row.item;
      if (name && row.value != null) geoMap.set(name, row.value);
    });
    const geographicDistribution = Array.from(geoMap, ([name, value]) => ({ name, value }));

    return NextResponse.json({
      byIntervention: interventionChart,
      byProgram: programChart,
      inclusionByProgram: inclusionByProgramChart,
      byStatus: statusChart,
      completionByProgram: completionByProgramChart,
      byInstitution: institutionChart && institutionChart.length > 0 ? institutionChart : null,
      graduationStatus: graduationStatus.length > 0 ? graduationStatus : null,
      genderSplit: genderSplit.length > 0 ? genderSplit : null,
      geographicDistribution: geographicDistribution.length > 0 ? geographicDistribution : null,
      demographics,
      rawData: data || [],
    });
  } catch (error: any) {
    console.error("[API] Error fetching breakdown data:", error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

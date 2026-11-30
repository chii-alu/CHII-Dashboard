import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export type HempMapCountry = {
  country: string;
  // Mission students who are participants, from that country; null when the workbook has none.
  missionStudents: number | null;
  // Programme name -> participants from that country.
  interventions: Record<string, number>;
  // Programme name -> participants as a % of the country's mission students.
  // null when either number is missing or the country has 0 mission students.
  shares: Record<string, number | null>;
};

export type HempMapData = {
  countries: HempMapCountry[];
  // Programme name -> total across all countries, including Unreported.
  totals: Record<string, number>;
  // Programme name -> participants without a country (the workbook's Unreported row).
  unreported: Record<string, number>;
};

const MISSION = "mission students";

// "Career Workshops Participants" -> "Career Workshops"; "Mission Students Participants" -> "Mission Students".
const programmeOf = (row: { breakdown?: string | null; intervention?: string | null }): string | null => {
  const name = (row.breakdown ?? row.intervention ?? "").replace(/\s+participants?\s*$/i, "").trim();
  return name || null;
};

// HEMP map: participants per country and programme, read from the Map section of v_metric_values.
// Each programme's % is its participants from the country against that country's mission students.
export async function GET() {
  try {
    const { data, error } = await getSupabaseServer()
      .from("v_metric_values")
      .select("intervention, item, label, country, breakdown, value")
      .eq("dashboard", "HEMP")
      .eq("section", "Map")
      .eq("segment", "all")
      .eq("value_type", "actual");
    if (error) {
      console.error("[API] Supabase error for HEMP map:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const byCountry = new Map<string, HempMapCountry>();
    const totals: Record<string, number> = {};
    const unreported: Record<string, number> = {};

    for (const row of data ?? []) {
      if (row.value === null || row.value === undefined) continue;
      const value = Number(row.value);
      const programme = programmeOf(row);
      if (!programme) continue;
      const isMission = programme.toLowerCase() === MISSION;

      if (!isMission) totals[programme] = (totals[programme] ?? 0) + value;

      if (!row.country) {
        const where = String(row.item ?? row.label ?? "");
        if (!isMission && where.toLowerCase() === "unreported") unreported[programme] = value;
        continue;
      }

      if (!byCountry.has(row.country)) {
        byCountry.set(row.country, { country: row.country, missionStudents: null, interventions: {}, shares: {} });
      }
      const entry = byCountry.get(row.country)!;
      if (isMission) entry.missionStudents = value;
      else entry.interventions[programme] = value;
    }

    for (const c of Array.from(byCountry.values())) {
      for (const [programme, value] of Object.entries(c.interventions)) {
        c.shares[programme] = c.missionStudents ? (value / c.missionStudents) * 100 : null;
      }
    }

    const body: HempMapData = { countries: Array.from(byCountry.values()), totals, unreported };
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    console.error("[API] Error fetching HEMP map:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

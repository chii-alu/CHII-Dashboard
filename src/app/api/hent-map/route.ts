// HENT map: one row per country with its own figures, kept apart (ventures, venture funding in USD,
// jobs created and the share of female-led ventures). The workbook's "Participants by Country" table
// holds them as the Ventures / Venture Funding interventions and the Jobs created / Female-Led breakdowns.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export type HentMapCountry = {
  country: string;
  iso2: string | null;
  iso3: string | null;
  ventures: number | null;
  funding: number | null;
  jobs: number | null;
  /** Female-led ventures as a % of the country's ventures (stored as a % in the workbook). */
  femaleLedPct: number | null;
};

const FIELD = (row: any): keyof Pick<HentMapCountry, "ventures" | "funding" | "jobs" | "femaleLedPct"> | null => {
  const key = String(row.intervention ?? row.breakdown ?? "").trim().toLowerCase();
  if (key === "ventures") return "ventures";
  if (key === "venture funding") return "funding";
  if (key === "jobs created") return "jobs";
  if (key === "female-led") return "femaleLedPct";
  return null;
};

export async function GET() {
  try {
    const { data, error } = await getSupabaseServer()
      .from("v_map_values")
      .select("country, iso2, iso3, intervention, breakdown, segment, year, value")
      .eq("dashboard", "HENT")
      .eq("value_type", "actual")
      .eq("segment", "all")
      .is("year", null);
    if (error) {
      console.error("[API] Supabase error for HENT map:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const byCountry = new Map<string, HentMapCountry>();
    for (const row of data ?? []) {
      const field = FIELD(row);
      if (!field || !row.country) continue;
      if (!byCountry.has(row.country)) {
        byCountry.set(row.country, { country: row.country, iso2: row.iso2 ?? null, iso3: row.iso3 ?? null, ventures: null, funding: null, jobs: null, femaleLedPct: null });
      }
      const c = byCountry.get(row.country)!;
      c[field] = (c[field] ?? 0) + Number(row.value);
    }
    const countries = Array.from(byCountry.values()).sort((a, b) => (b.ventures ?? 0) - (a.ventures ?? 0));
    return NextResponse.json({ countries });
  } catch (error: any) {
    console.error("[API] Error fetching HENT map:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

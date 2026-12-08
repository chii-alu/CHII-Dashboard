// The time of the latest Excel sync (any dashboard). Pages ask this once a minute (useRefreshTick) and
// reload their data only when it changes: one tiny query instead of reloading everything all the time.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await getSupabaseServer()
      .from("data_sources").select("loaded_at").order("loaded_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ version: data?.loaded_at ?? null });
  } catch (err) {
    console.error("[data-version]", err);
    return NextResponse.json({ version: null }, { status: 500 });
  }
}

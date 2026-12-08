// Called once by /auth/confirm right after an emailed link signs someone in: adds the location
// (from Vercel's headers) to that sign-in in the log. Needs the new session's cookies.
import { NextResponse } from "next/server";
import { createSupabaseSessionClient } from "@/lib/supabase-session-server";
import { tagSignInLocation } from "@/lib/geo";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { data: { session } } = await createSupabaseSessionClient().auth.getSession();
  if (session) await tagSignInLocation(session.access_token, request.headers);
  return NextResponse.json({ ok: true });
}

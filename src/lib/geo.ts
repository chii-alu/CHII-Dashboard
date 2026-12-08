// Server-only: where a request came from, for the Control Panel. Vercel adds these headers on every
// request (worked out from the visitor's IP); locally there are none, so the location stays empty.
import { getSupabaseServer } from "@/lib/supabaseServer";

export interface Geo { city: string | null; region: string | null; country: string | null }

export function geoFrom(headers: Headers): Geo {
  const read = (name: string) => {
    const v = headers.get(name);
    if (!v) return null;
    try { return decodeURIComponent(v); } catch { return v; }
  };
  return { city: read("x-vercel-ip-city"), region: read("x-vercel-ip-country-region"), country: read("x-vercel-ip-country") };
}

const hasGeo = (g: Geo) => !!(g.city || g.region || g.country);

/** The session id inside a Supabase access token (a JWT). */
function sessionIdOf(accessToken: string | undefined | null): string | null {
  if (!accessToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.session_id === "string" ? payload.session_id : null;
  } catch {
    return null;
  }
}

/** Adds the location to this session's row in the sign-in log (written by the database at sign-in). */
export async function tagSignInLocation(accessToken: string | undefined | null, headers: Headers): Promise<void> {
  const geo = geoFrom(headers);
  const sessionId = sessionIdOf(accessToken);
  if (!sessionId || !hasGeo(geo)) return;
  try {
    await getSupabaseServer().from("sign_in_events").update(geo).eq("session_id", sessionId);
  } catch (err) {
    console.error("[geo] could not save the sign-in location", err);
  }
}

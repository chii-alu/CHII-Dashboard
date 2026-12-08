// Server-only: completes each sign-in's row in the sign-in log and checks it for anything unusual.
// The row itself is written by the database at sign-in, but for sessions the server starts (ALU email,
// Google) its IP and browser are the server's. tagSignInLocation replaces them with the visitor's,
// adds the location (Vercel's headers; none locally) and then reviews the sign-in:
//  - new country for this account (alert, emailed)
//  - two different countries within 3 hours (alert, emailed)
//  - new device for this account (warning)
//  - between midnight and 5 a.m. Kigali time (warning)
import { getSupabaseServer } from "@/lib/supabaseServer";
import { clientIp, deviceOf, geoFrom, userAgent, type Geo } from "@/lib/request-info";
import { logSecurity } from "@/lib/security-log";

export { geoFrom, type Geo };

const TRAVEL_HOURS = 3;
const COUNTRY = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (c: string) => COUNTRY?.of(c) ?? c;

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

/** Adds the visitor's location, IP and browser to this session's sign-in row, then reviews it. */
export async function tagSignInLocation(accessToken: string | undefined | null, headers: Headers): Promise<void> {
  const sessionId = sessionIdOf(accessToken);
  if (!sessionId) return;
  const geo = geoFrom(headers);
  const ip = clientIp(headers);
  const ua = userAgent(headers);
  const update: Record<string, string> = {};
  if (geo.city) update.city = geo.city;
  if (geo.region) update.region = geo.region;
  if (geo.country) update.country = geo.country;
  if (ip) update.ip = ip;
  if (ua) update.user_agent = ua;
  try {
    const admin = getSupabaseServer();
    if (Object.keys(update).length) await admin.from("sign_in_events").update(update).eq("session_id", sessionId);
    await reviewSignIn(sessionId, headers);
  } catch (err) {
    console.error("[geo] could not complete the sign-in record", err);
  }
}

async function reviewSignIn(sessionId: string, headers: Headers) {
  const admin = getSupabaseServer();
  const { data: row } = await admin.from("sign_in_events")
    .select("id, user_id, email, method, created_at, city, country, user_agent")
    .eq("session_id", sessionId).maybeSingle();
  if (!row?.user_id) return;
  const { data: prev } = await admin.from("sign_in_events")
    .select("created_at, city, country, user_agent")
    .eq("user_id", row.user_id).neq("id", row.id).lt("created_at", row.created_at)
    .order("created_at", { ascending: false }).limit(300);
  const history = prev ?? [];
  const base = { category: "unusual" as const, actorId: row.user_id, actorEmail: row.email, headers };
  const where = [row.city, row.country ? countryName(row.country) : null].filter(Boolean).join(", ");

  // Location: only once the account has a known country to compare with.
  if (row.country) {
    const known = history.filter(h => h.country);
    const last = known[0];
    const hoursSince = last ? (new Date(row.created_at).getTime() - new Date(last.created_at).getTime()) / 3_600_000 : Infinity;
    if (last && last.country !== row.country && hoursSince < TRAVEL_HOURS) {
      await logSecurity({
        ...base, kind: "impossible_travel", severity: "alert",
        summary: `${row.email} signed in from ${countryName(row.country)} ${Math.max(1, Math.round(hoursSince * 60))} min after a sign-in from ${countryName(last.country)}`,
        detail: { from: last.country, to: row.country, minutes: Math.round(hoursSince * 60) },
      });
    } else if (known.length && !known.some(h => h.country === row.country)) {
      await logSecurity({
        ...base, kind: "new_country", severity: "alert",
        summary: `${row.email} signed in from a new country: ${where}`,
        detail: { country: row.country, seenBefore: Array.from(new Set(known.map(h => h.country))) },
      });
    }
  }

  // Device: only once the account has a recognisable device to compare with.
  const device = deviceOf(row.user_agent);
  const knownDevices = new Set(history.map(h => deviceOf(h.user_agent)).filter(Boolean));
  if (device && knownDevices.size && !knownDevices.has(device)) {
    await logSecurity({
      ...base, kind: "new_device", severity: "warning",
      summary: `${row.email} signed in on a new device: ${device}${where ? ` (${where})` : ""}`,
      detail: { device, seenBefore: Array.from(knownDevices) },
    });
  }

  // Night-time sign-ins (Kigali time).
  const hour = Number(new Date(row.created_at).toLocaleString("en-GB", { timeZone: "Africa/Kigali", hour: "2-digit", hour12: false }));
  if (hour >= 0 && hour < 5) {
    const time = new Date(row.created_at).toLocaleTimeString("en-GB", { timeZone: "Africa/Kigali", hour: "2-digit", minute: "2-digit" });
    await logSecurity({
      ...base, kind: "night_sign_in", severity: "warning",
      summary: `${row.email} signed in at ${time} CAT${where ? ` from ${where}` : ""}`,
    });
  }
}

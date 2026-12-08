// Server-only helpers for people without an ALU email (see supabase/migrations/…_access_requests.sql).
//  - recordRequest: a sign-in attempt with no dashboard role becomes (or refreshes) a pending request;
//    a new request emails the Control Panel accounts (lib/notify).
//  - isApproved: an approver has let this email in from the Control Panel.
//  - sendSignInLink: Supabase emails a one-time sign-in link. Clicking it proves the address is theirs.
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { notifyAccessRequest } from "@/lib/notify";
import { geoFrom } from "@/lib/request-info";
import { logSecurity } from "@/lib/security-log";

export type RequestStatus = "pending" | "approved" | "rejected";

/** `origin` is the dashboard's address, for the link in the notification email (sent for new requests only).
 *  `headers` (the visitor's request) give the location; every attempt also goes in the security log. */
export async function recordRequest(email: string, method: "email" | "google", userId?: string | null, origin?: string, headers?: Headers): Promise<RequestStatus> {
  // Location of the latest attempt (only when known, so a local test never wipes a real one).
  const geo = headers ? geoFrom(headers) : null;
  const where = geo && (geo.city || geo.region || geo.country) ? geo : {};
  const via = method === "google" ? "Google" : "email";
  const admin = getSupabaseServer();
  const em = email.trim().toLowerCase();
  const { data: existing, error } = await admin.from("access_requests").select("id, status, attempts, user_id").ilike("email", em).maybeSingle();
  if (error) throw error;
  if (existing) {
    const { error: upErr } = await admin.from("access_requests").update({
      last_seen_at: new Date().toISOString(),
      attempts: (existing.attempts ?? 0) + 1,
      user_id: existing.user_id ?? userId ?? null,
      ...where,
    }).eq("id", existing.id);
    if (upErr) throw upErr;
    const status = existing.status as RequestStatus;
    if (status === "rejected") {
      await logSecurity({ category: "blocked", kind: "rejected_retry", severity: "warning", actorEmail: em, headers,
        summary: `${em} tried to sign in again (${via}) after being rejected`, detail: { attempts: (existing.attempts ?? 0) + 1 } });
    } else if (status === "pending") {
      await logSecurity({ category: "blocked", kind: "access_request_repeat", severity: "info", actorEmail: em, headers,
        summary: `${em} tried to sign in again (${via}) while their request is pending`, detail: { attempts: (existing.attempts ?? 0) + 1 } });
    }
    return status;
  }
  const { error: insErr } = await admin.from("access_requests").insert({ email: em, method, user_id: userId ?? null, ...where });
  if (insErr) throw insErr;
  await logSecurity({ category: "blocked", kind: "access_requested", severity: "info", actorEmail: em, headers,
    summary: `${em} asked for access (${via}); no ALU email, so it waits for approval` });
  if (origin) await notifyAccessRequest(em, method, origin);
  return "pending";
}

export async function isApproved(email: string): Promise<boolean> {
  const { data } = await getSupabaseServer().from("access_requests").select("status").ilike("email", email.trim().toLowerCase()).maybeSingle();
  return data?.status === "approved";
}

/** Emails a one-time sign-in link. The link opens /auth/confirm, which starts the session in that
 *  browser (it works on any device, because nothing is stored in the browser that asked for it). */
export async function sendSignInLink(email: string, origin: string): Promise<void> {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await client.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: false, emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error) throw error;
}

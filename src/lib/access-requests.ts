// Server-only helpers for people without an ALU email (see supabase/migrations/…_access_requests.sql).
//  - recordRequest: a sign-in attempt with no dashboard role becomes (or refreshes) a pending request;
//    a new request emails the Control Panel accounts (lib/notify).
//  - isApproved: an approver has let this email in from the Control Panel.
//  - sendSignInLink: Supabase emails a one-time sign-in link. Clicking it proves the address is theirs.
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { notifyAccessRequest } from "@/lib/notify";
import type { Geo } from "@/lib/geo";

export type RequestStatus = "pending" | "approved" | "rejected";

/** `origin` is the dashboard's address, for the link in the notification email (sent for new requests only). */
export async function recordRequest(email: string, method: "email" | "google", userId?: string | null, origin?: string, geo?: Geo): Promise<RequestStatus> {
  // Location of the latest attempt (only when known, so a local test never wipes a real one).
  const where = geo && (geo.city || geo.region || geo.country) ? geo : {};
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
    return existing.status as RequestStatus;
  }
  const { error: insErr } = await admin.from("access_requests").insert({ email: em, method, user_id: userId ?? null, ...where });
  if (insErr) throw insErr;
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

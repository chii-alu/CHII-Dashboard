// Server-only: the security log (public.security_events), shown in the Control Panel → Logs → Security.
// logSecurity never throws: logging must never block a sign-in, a page or a Control Panel action.
// Alerts are also emailed to the Control Panel accounts, at most once an hour per alert type and account.
import { getSupabaseServer } from "@/lib/supabaseServer";
import { notifySecurityAlert } from "@/lib/notify";
import { clientIp, deviceOf, geoFrom, originOf, userAgent } from "@/lib/request-info";

export type Severity = "info" | "warning" | "alert";
export type Category = "admin" | "blocked" | "unusual";

export interface SecurityEvent {
  category: Category;
  kind: string;
  severity: Severity;
  summary: string;
  actorId?: string | null;
  actorEmail?: string | null;
  targetEmail?: string | null;
  path?: string | null;
  detail?: Record<string, unknown>;
  headers?: Headers;
  /** Skip if the same kind for the same actor (and path) was logged this many minutes ago. */
  dedupeMinutes?: number;
  /** Identify a repeat by IP instead of actor (for visitors who are not signed in). */
  dedupeByIp?: boolean;
  /** Count the same kind on any path as a repeat (default: only the same path). */
  dedupeAnyPath?: boolean;
}

export async function logSecurity(e: SecurityEvent): Promise<void> {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
    const admin = getSupabaseServer();
    const ip = e.headers ? clientIp(e.headers) : null;
    const ua = e.headers ? userAgent(e.headers) : null;
    const geo = e.headers ? geoFrom(e.headers) : { city: null, region: null, country: null };

    const recent = async (minutes: number, extra?: (q: any) => any) => {
      let q = admin.from("security_events").select("id", { count: "exact", head: true })
        .eq("kind", e.kind).gte("created_at", new Date(Date.now() - minutes * 60_000).toISOString());
      if (e.dedupeByIp) q = ip ? q.eq("ip", ip) : q.is("ip", null);
      else q = e.actorEmail ? q.eq("actor_email", e.actorEmail) : q.is("actor_email", null);
      if (extra) q = extra(q);
      const { count } = await q;
      return (count ?? 0) > 0;
    };

    if (e.dedupeMinutes && (await recent(e.dedupeMinutes, q => (e.path && !e.dedupeAnyPath ? q.eq("path", e.path) : q)))) return;

    // Email alerts, but not the same alert for the same account more than once an hour.
    let emailed = false;
    if (e.severity === "alert" && !(await recent(60, q => q.eq("emailed", true)))) {
      emailed = await notifySecurityAlert(e.summary, [
        ["Account", e.actorEmail],
        ["Affecting", e.targetEmail],
        ["Page", e.path],
        ["Where", [geo.city, geo.country].filter(Boolean).join(", ") || null],
        ["Device", deviceOf(ua)],
        ["IP address", ip],
        ["When", new Date().toLocaleString("en-GB", { timeZone: "Africa/Kigali", dateStyle: "medium", timeStyle: "short" }) + " CAT"],
      ], e.headers ? originOf(e.headers) : "");
    }

    const { error } = await admin.from("security_events").insert({
      category: e.category, kind: e.kind, severity: e.severity, summary: e.summary.slice(0, 300),
      actor_id: e.actorId ?? null, actor_email: e.actorEmail?.toLowerCase() ?? null, target_email: e.targetEmail?.toLowerCase() ?? null,
      path: e.path?.slice(0, 300) ?? null, detail: e.detail ?? null, ip, user_agent: ua, ...geo, emailed,
    });
    if (error) throw error;
  } catch (err) {
    console.error("[security-log]", e.kind, err);
  }
}

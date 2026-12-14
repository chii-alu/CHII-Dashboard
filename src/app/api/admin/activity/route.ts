// Logs page data (Control Panel accounts only): the last 90 days of page views and downloads
// (public.activity_events, written by /api/activity), sign-ins (public.sign_in_events), the security log
// (public.security_events),
// plus each account's role.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { currentAdmin } from "@/lib/admin-guard";
import { isRole } from "@/lib/access";
import { logSecurity } from "@/lib/security-log";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const me = await currentAdmin();
  if (!me) return NextResponse.json({ error: "No access" }, { status: 403 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "The Control Panel needs SUPABASE_SERVICE_ROLE_KEY on the server." }, { status: 500 });
  }
  const admin = getSupabaseServer();
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  await logSecurity({ category: "admin", kind: "logs_opened", severity: "info", summary: `${me.email} opened the Logs`,
    actorId: me.id, actorEmail: me.email, headers: request.headers, dedupeMinutes: 30 });

  try {
    // Page views, newest first, in pages of 1000 (Supabase's row cap per request), up to 20 000.
    const activity: any[] = [];
    for (let from = 0; from < 20_000; from += 1000) {
      const { data, error } = await admin.from("activity_events")
        .select("id, user_id, email, ip, kind, path, detail, download_type, started_at, last_seen_at, seconds")
        .gte("started_at", since).order("started_at", { ascending: false }).range(from, from + 999);
      if (error) throw error;
      // Visitors without an account are known by their IP address: they show as "IP 1.2.3.4".
      activity.push(...(data ?? []).map((a: any) => a.user_id ? a : { ...a, user_id: `ip:${a.ip ?? "unknown"}`, email: a.ip ? `IP ${a.ip}` : "Unknown IP" }));
      if (!data || data.length < 1000) break;
    }

    const { data: signIns, error: sErr } = await admin.from("sign_in_events")
      .select("id, user_id, email, method, ip, user_agent, created_at, city, region, country")
      .gte("created_at", since).order("created_at", { ascending: false }).limit(5000);
    if (sErr) throw sErr;

    const { data: security, error: secErr } = await admin.from("security_events")
      .select("id, created_at, category, kind, severity, summary, actor_email, target_email, path, detail, ip, user_agent, city, region, country, emailed")
      .gte("created_at", since).order("created_at", { ascending: false }).limit(5000);
    if (secErr) throw secErr;

    const { data: profiles, error: pErr } = await admin.from("profiles").select("id, role");
    if (pErr) throw pErr;
    const roles: Record<string, string> = {};
    (profiles ?? []).forEach((p: any) => { if (isRole(p.role)) roles[p.id] = p.role; });

    return NextResponse.json({ activity, signIns: signIns ?? [], security: security ?? [], roles });
  } catch (err) {
    console.error("[admin/activity]", err);
    return NextResponse.json({ error: "Could not load the activity log." }, { status: 500 });
  }
}

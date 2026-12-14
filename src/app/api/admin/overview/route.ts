// Control Panel data: who is viewing the dashboards (public.activity_events: page views, logged by IP
// address since the dashboards need no sign-in), plus every account with its role. Control Panel accounts only.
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
  await logSecurity({ category: "admin", kind: "control_panel_opened", severity: "info", summary: `${me.email} opened the Control Panel`,
    actorId: me.id, actorEmail: me.email, headers: request.headers, dedupeMinutes: 30 });

  try {
    // All accounts (paged, 1000 per page).
    const users: any[] = [];
    for (let page = 1; page < 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }

    const { data: profiles, error: pErr } = await admin.from("profiles").select("id, role, dashboards, alu_chii");
    if (pErr) throw pErr;
    const roleOf = new Map((profiles ?? []).map((p: any) => [p.id, isRole(p.role) ? p.role : null]));
    const customOf = new Map((profiles ?? []).map((p: any) => [p.id, Array.isArray(p.dashboards) ? p.dashboards : null]));
    const aluChiiOf = new Map((profiles ?? []).map((p: any) => [p.id, typeof p.alu_chii === "boolean" ? p.alu_chii : null]));

    // Sign-ins per account (last 90 days), for the Accounts table.
    const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
    const { data: events, error: eErr } = await admin
      .from("sign_in_events").select("user_id").gte("created_at", since).limit(5000);
    if (eErr) throw eErr;

    // Page views, last 90 days, newest first, in pages of 1000 (Supabase's row cap per request), up to 20 000.
    // Visitors without an account are known by their IP address.
    const views: any[] = [];
    for (let from = 0; from < 20_000; from += 1000) {
      const { data, error } = await admin.from("activity_events")
        .select("id, user_id, email, ip, path, started_at, last_seen_at, seconds")
        .eq("kind", "view").gte("started_at", since)
        .order("started_at", { ascending: false }).range(from, from + 999);
      if (error) throw error;
      views.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }

    const countByUser = new Map<string, number>();
    (events ?? []).forEach((e: any) => e.user_id && countByUser.set(e.user_id, (countByUser.get(e.user_id) ?? 0) + 1));

    return NextResponse.json({
      me: me.id,
      users: users.map(u => ({
        id: u.id,
        email: u.email ?? null,
        role: roleOf.get(u.id) ?? null,
        dashboards: customOf.get(u.id) ?? null,
        aluChii: aluChiiOf.get(u.id) ?? null,
        providers: (u.app_metadata?.providers as string[] | undefined) ?? (u.app_metadata?.provider ? [u.app_metadata.provider] : []),
        createdAt: u.created_at ?? null,
        lastSignInAt: u.last_sign_in_at ?? null,
        signIns90d: countByUser.get(u.id) ?? 0,
      })),
      views: views.map(v => ({
        id: v.id, path: v.path, startedAt: v.started_at, lastSeenAt: v.last_seen_at, seconds: v.seconds ?? 0,
        ip: v.ip ?? null, email: v.email ?? null,
        visitor: v.email ?? (v.ip ? `IP ${v.ip}` : "Unknown IP"),
      })),
    });
  } catch (err) {
    console.error("[admin/overview]", err);
    return NextResponse.json({ error: "Could not load the Control Panel data." }, { status: 500 });
  }
}

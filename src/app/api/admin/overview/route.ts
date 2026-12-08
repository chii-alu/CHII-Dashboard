// Control Panel data: every account with its role and sign-in details, plus the sign-in log
// (public.sign_in_events, filled by a database trigger on every sign-in) and access requests from
// emails without ALU access (public.access_requests). Control Panel accounts only.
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

    // Sign-in log: the last 90 days (enough for the chart and the recent list).
    const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
    const { data: events, error: eErr } = await admin
      .from("sign_in_events")
      .select("id, user_id, email, method, ip, user_agent, created_at, city, region, country")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (eErr) throw eErr;

    const { data: requests, error: rErr } = await admin
      .from("access_requests")
      .select("id, email, method, status, role, requested_at, last_seen_at, attempts, decided_at, decided_by, city, region, country")
      .order("last_seen_at", { ascending: false })
      .limit(500);
    if (rErr) throw rErr;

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
      events: events ?? [],
      requests: requests ?? [],
    });
  } catch (err) {
    console.error("[admin/overview]", err);
    return NextResponse.json({ error: "Could not load the Control Panel data." }, { status: 500 });
  }
}

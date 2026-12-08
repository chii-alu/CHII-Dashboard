// Control Panel: choose which dashboards one account may open, separately from its role.
// POST { userId, dashboards: ["EXEC","HEMP",...] }  the account opens exactly these dashboards
// POST { userId, dashboards: null }                 back to its role's dashboards
// The account needs a role first ("No access" removes everything). You can't change your own.
// Control Panel accounts only; every change goes in the security log.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { currentAdmin } from "@/lib/admin-guard";
import { cleanDashboards, dashboardsFor, isRole } from "@/lib/access";
import { DASHBOARD_NAME } from "@/lib/landing";
import { logSecurity } from "@/lib/security-log";

export const dynamic = "force-dynamic";

const names = (list: string[]) => list.map(d => DASHBOARD_NAME[d as keyof typeof DASHBOARD_NAME] ?? d).join(", ");

export async function POST(request: Request) {
  const me = await currentAdmin();
  if (!me) return NextResponse.json({ error: "No access" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  if (!userId) return NextResponse.json({ error: "Missing account." }, { status: 400 });
  if (userId === me.id) return NextResponse.json({ error: "You can't change your own dashboards." }, { status: 400 });
  const dashboards = body?.dashboards === null ? null : cleanDashboards(body?.dashboards);
  if (body?.dashboards !== null && !dashboards) {
    return NextResponse.json({ error: "Pick at least one dashboard. To remove all access, set the role to No access." }, { status: 400 });
  }

  const admin = getSupabaseServer();
  const { data: profile } = await admin.from("profiles").select("role, dashboards").eq("id", userId).maybeSingle();
  if (!isRole(profile?.role)) return NextResponse.json({ error: "Give the account a role first." }, { status: 400 });

  const { error } = await admin.from("profiles").update({ dashboards }).eq("id", userId);
  if (error) {
    console.error("[admin/dashboards]", error);
    return NextResponse.json({ error: "Could not save the dashboards." }, { status: 500 });
  }

  const before = dashboardsFor(profile.role, profile.dashboards);
  const after = dashboardsFor(profile.role, dashboards);
  const { data: { user: target } } = await admin.auth.admin.getUserById(userId);
  await logSecurity({
    category: "admin", kind: "dashboards_changed", severity: "info",
    summary: `${me.email} changed what ${target?.email ?? "an account"} can open: ${names(before)} → ${names(after)}${dashboards === null ? " (role default)" : ""}`,
    actorId: me.id, actorEmail: me.email, targetEmail: target?.email ?? null,
    detail: { from: before, to: after, custom: dashboards }, headers: request.headers,
  });
  return NextResponse.json({ ok: true, dashboards: after, custom: dashboards !== null });
}

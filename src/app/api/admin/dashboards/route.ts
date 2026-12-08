// Control Panel: choose which dashboards one account may open, separately from its role.
// POST { userId, dashboards: ["EXEC","HEMP",...] }  the account opens exactly these dashboards
// POST { userId, dashboards: null }                 back to its role's dashboards
// POST { userId, aluChii: true | false | null }      ALU-CHII on / off / back to the default email list
// POST { userId, reset: true }                       both back to their defaults
// The account needs a role first ("No access" removes everything). You can't change your own.
// Control Panel accounts only; every change goes in the security log.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { currentAdmin } from "@/lib/admin-guard";
import { cleanDashboards, dashboardsFor, isRole } from "@/lib/access";
import { DASHBOARD_NAME } from "@/lib/landing";
import { canOpenAluChii } from "@/lib/alu-chii-access";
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
  const reset = body?.reset === true;
  const setsDashboards = reset || (body && "dashboards" in body);
  const setsAluChii = reset || (body && "aluChii" in body);
  const dashboards = reset || body?.dashboards === null ? null : cleanDashboards(body?.dashboards);
  if (setsDashboards && !reset && body?.dashboards !== null && !dashboards) {
    return NextResponse.json({ error: "Pick at least one dashboard. To remove all access, set the role to No access." }, { status: 400 });
  }
  const aluChii = reset ? null : body?.aluChii === true ? true : body?.aluChii === false ? false : null;
  if (!setsDashboards && !setsAluChii) return NextResponse.json({ error: "Nothing to change." }, { status: 400 });

  const admin = getSupabaseServer();
  const { data: profile } = await admin.from("profiles").select("role, dashboards, alu_chii").eq("id", userId).maybeSingle();
  if (!isRole(profile?.role)) return NextResponse.json({ error: "Give the account a role first." }, { status: 400 });

  const update: Record<string, unknown> = {};
  if (setsDashboards) update.dashboards = dashboards;
  if (setsAluChii) update.alu_chii = aluChii;
  const { error } = await admin.from("profiles").update(update).eq("id", userId);
  if (error) {
    console.error("[admin/dashboards]", error);
    return NextResponse.json({ error: "Could not save the dashboards." }, { status: 500 });
  }

  const { data: { user: target } } = await admin.auth.admin.getUserById(userId);
  const email = target?.email ?? null;
  const newDashboards = setsDashboards ? dashboards : profile.dashboards;
  const newAluChii = setsAluChii ? aluChii : profile.alu_chii;
  const listOf = (custom: unknown, alu: boolean | null) =>
    [...dashboardsFor(profile.role, custom), ...(canOpenAluChii(email, alu) ? ["ALU-CHII"] : [])];
  const before = listOf(profile.dashboards, profile.alu_chii);
  const after = listOf(newDashboards, newAluChii);
  await logSecurity({
    category: "admin", kind: "dashboards_changed", severity: "info",
    summary: `${me.email} changed what ${email ?? "an account"} can open: ${names(before)} → ${names(after)}${reset ? " (back to defaults)" : ""}`,
    actorId: me.id, actorEmail: me.email, targetEmail: target?.email ?? null,
    detail: { from: before, to: after, dashboards: newDashboards, aluChii: newAluChii }, headers: request.headers,
  });
  return NextResponse.json({ ok: true, dashboards: after, custom: newDashboards !== null || newAluChii !== null });
}

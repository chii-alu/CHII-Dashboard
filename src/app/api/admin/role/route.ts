// Control Panel: change one account's role (or remove it, which removes dashboard access).
// Admin role only. An admin cannot change their own role, so the panel can't lock everyone out.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { currentAdmin } from "@/lib/admin-guard";
import { isRole } from "@/lib/access";
import { logSecurity } from "@/lib/security-log";

export const dynamic = "force-dynamic";

const ROLE_NAME: Record<string, string> = { admin: "Admin", EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };
const roleName = (r: string | null | undefined) => (r ? ROLE_NAME[r] ?? r : "No access");


export async function POST(request: Request) {
  const me = await currentAdmin();
  if (!me) return NextResponse.json({ error: "No access" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  const role = body?.role === null ? null : body?.role;
  if (!userId) return NextResponse.json({ error: "Missing user." }, { status: 400 });
  if (role !== null && !isRole(role)) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
  if (userId === me.id) return NextResponse.json({ error: "You can't change your own role." }, { status: 400 });

  const admin = getSupabaseServer();
  const { data: before } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  const { error } = role === null
    ? await admin.from("profiles").delete().eq("id", userId)
    : await admin.from("profiles").upsert({ id: userId, role });
  if (error) {
    console.error("[admin/role]", error);
    return NextResponse.json({ error: "Could not save the role." }, { status: 500 });
  }

  const { data: { user: target } } = await admin.auth.admin.getUserById(userId);
  await logSecurity({
    // Log only (no email): making someone Admin is a Warning, so it stands out in Logs → Security.
    category: "admin", kind: "role_changed", severity: role === "admin" || role === null ? "warning" : "info",
    summary: `${me.email} changed ${target?.email ?? "an account"} from ${roleName(before?.role)} to ${roleName(role)}`,
    actorId: me.id, actorEmail: me.email, targetEmail: target?.email ?? null,
    detail: { from: before?.role ?? null, to: role }, headers: request.headers,
  });

  // If this account has an access request (an email without ALU access), keep it in step:
  // a role approves it, "No access" marks it rejected. Nothing is emailed: once approved they sign in with their email.
  const email = target?.email?.toLowerCase();
  let approved = false;
  if (email) {
    const { data: req } = await admin.from("access_requests").select("id, status").ilike("email", email).maybeSingle();
    if (req) {
      const decided = { decided_at: new Date().toISOString(), decided_by: me.email };
      await admin.from("access_requests").update(role === null ? { status: "rejected", ...decided } : { status: "approved", role, user_id: userId, ...decided }).eq("id", req.id);
      approved = role !== null && req.status !== "approved";
    }
  }
  return NextResponse.json({ ok: true, role, approved });
}

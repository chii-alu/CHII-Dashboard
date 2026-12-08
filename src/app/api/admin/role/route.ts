// Control Panel: change one account's role (or remove it, which removes dashboard access).
// Admin role only. An admin cannot change their own role, so the panel can't lock everyone out.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { currentAdmin } from "@/lib/admin-guard";
import { isRole } from "@/lib/access";
import { sendSignInLink } from "@/lib/access-requests";

export const dynamic = "force-dynamic";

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
  const { error } = role === null
    ? await admin.from("profiles").delete().eq("id", userId)
    : await admin.from("profiles").upsert({ id: userId, role });
  if (error) {
    console.error("[admin/role]", error);
    return NextResponse.json({ error: "Could not save the role." }, { status: 500 });
  }

  // If this account has an access request (an email without ALU access), keep it in step:
  // a role approves it and emails a sign-in link; "No access" marks it rejected.
  const { data: { user } } = await admin.auth.admin.getUserById(userId);
  const email = user?.email?.toLowerCase();
  let emailSent: boolean | undefined;
  let emailError: string | null = null;
  if (email) {
    const { data: req } = await admin.from("access_requests").select("id, status").ilike("email", email).maybeSingle();
    if (req) {
      const decided = { decided_at: new Date().toISOString(), decided_by: me.email };
      await admin.from("access_requests").update(role === null ? { status: "rejected", ...decided } : { status: "approved", role, user_id: userId, ...decided }).eq("id", req.id);
      if (role !== null && req.status !== "approved") {
        try {
          await sendSignInLink(email, new URL(request.url).origin);
          emailSent = true;
        } catch (err: any) {
          emailSent = false;
          emailError = err?.message ?? "The email could not be sent.";
          console.error("[admin/role] sign-in link", err);
        }
      }
    }
  }
  return NextResponse.json({ ok: true, role, emailSent, emailError });
}

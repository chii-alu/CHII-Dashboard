// Control Panel: decide an access request from an email without ALU access.
// POST { id, action, role? }
//  - approve: creates the account if needed, gives it `role` (default EXEC) and emails a sign-in link.
//             From then on they sign in with their email: each time, a new link is emailed.
//  - resend:  emails a new sign-in link to an approved email.
//  - reject:  they stay out; further attempts show "not approved".
//  - revoke:  an approved email loses its role (no dashboards) and is marked rejected.
// Control Panel accounts only.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { currentAdmin } from "@/lib/admin-guard";
import { isRole, NEW_ALU_EMAIL_ROLE, type Role } from "@/lib/access";
import { ensureAccount, findAccount } from "@/lib/email-session";
import { sendSignInLink } from "@/lib/access-requests";
import { logSecurity } from "@/lib/security-log";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const me = await currentAdmin();
  if (!me) return NextResponse.json({ error: "No access" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  const action = body?.action as string;
  if (!Number.isFinite(id) || !["approve", "resend", "reject", "revoke"].includes(action)) {
    return NextResponse.json({ error: "Unknown request or action." }, { status: 400 });
  }
  const role: Role = isRole(body?.role) ? body.role : NEW_ALU_EMAIL_ROLE;

  const admin = getSupabaseServer();
  const { data: req, error } = await admin.from("access_requests").select("id, email, status").eq("id", id).maybeSingle();
  if (error || !req) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  const origin = new URL(request.url).origin;
  const decided = { decided_at: new Date().toISOString(), decided_by: me.email };
  const audit = (kind: string, severity: "info" | "warning" | "alert", summary: string, detail?: Record<string, unknown>) =>
    logSecurity({ category: "admin", kind, severity, summary, actorId: me.id, actorEmail: me.email, targetEmail: req.email, detail, headers: request.headers });

  try {
    if (action === "approve" || action === "resend") {
      if (action === "resend" && req.status !== "approved") return NextResponse.json({ error: "Approve the request first." }, { status: 400 });
      let userId: string | undefined;
      if (action === "approve") {
        const account = await ensureAccount(req.email, await findAccount(req.email), role);
        userId = account.id;
        const { error: upErr } = await admin.from("access_requests").update({ status: "approved", role, user_id: userId, ...decided }).eq("id", id);
        if (upErr) throw upErr;
      }
      // The email may fail (e.g. Supabase's hourly email limit) even though access was given.
      let emailSent = true;
      let emailError: string | null = null;
      try {
        await sendSignInLink(req.email, origin);
      } catch (err: any) {
        emailSent = false;
        emailError = err?.message ?? "The email could not be sent.";
        console.error("[admin/requests] sign-in link", err);
      }
      if (action === "approve") {
        await audit("request_approved", role === "admin" ? "alert" : "info", `${me.email} approved ${req.email} as ${role === "EXEC" ? "Executive" : role === "admin" ? "Admin" : role}`, { role, emailSent });
      } else {
        await audit("link_resent", "info", `${me.email} emailed ${req.email} a new sign-in link`, { emailSent });
      }
      return NextResponse.json({ ok: true, status: "approved", role: action === "approve" ? role : undefined, emailSent, emailError });
    }

    if (action === "revoke") {
      const account = await findAccount(req.email);
      if (account) {
        if (account.id === me.id) return NextResponse.json({ error: "You can't revoke your own access." }, { status: 400 });
        const { error: delErr } = await admin.from("profiles").delete().eq("id", account.id);
        if (delErr) throw delErr;
      }
    }
    const { error: upErr } = await admin.from("access_requests").update({ status: "rejected", ...decided }).eq("id", id);
    if (upErr) throw upErr;
    await audit(action === "revoke" ? "access_revoked" : "request_rejected", action === "revoke" ? "warning" : "info",
      action === "revoke" ? `${me.email} removed ${req.email}'s access` : `${me.email} rejected ${req.email}'s request`);
    return NextResponse.json({ ok: true, status: "rejected" });
  } catch (err) {
    console.error("[admin/requests]", err);
    return NextResponse.json({ error: "Could not save the decision." }, { status: 500 });
  }
}

// Email-only sign-in on the main sign-in page (password left blank). Depends on the email and account:
//  ALU email (alueducation.com / si.alueducation.com):
//   - Executive (admin or EXEC role): signed in -> { ok, role }.
//   - No account, or an account with no role: gets the EXEC role (Executive, HEMP, HENT and HECO),
//     then is signed in -> { ok, role: "EXEC" }.
//   - Any other role (HEMP, HENT, HECO, HM): -> { needsPassword: true }.
//  Any other email:
//   - Already given access (approved in the Control Panel, so it has a role): signed in straight away
//     -> { ok, role, landing }. No new request and no emailed link.
//   - Not approved yet: recorded as an access request for the Control Panel -> { requested: true }.
//   - Rejected: -> { rejected: true }.
// ALU-CHII has no separate sign-in: accounts given it in the Control Panel open it from the Portals menu.
import { NextResponse } from "next/server";
import { isAluEmail, validateAnyEmail } from "@/lib/auth-rules";
import { EMAIL_ONLY_ROLES, NEW_ALU_EMAIL_ROLE } from "@/lib/access";
import { ensureAccount, findAccount, startSession } from "@/lib/email-session";
import { recordRequest } from "@/lib/access-requests";
import { tagSignInLocation } from "@/lib/geo";
import { landingFor, portalNameFor } from "@/lib/landing";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const problem = validateAnyEmail(email);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Email sign-in is not set up on this server." }, { status: 500 });
  }

  try {
    let account = await findAccount(email);

    if (!isAluEmail(email)) {
      // Already given access (approved in the Control Panel, so the account has a role): straight in,
      // no new permission and no emailed link each time.
      if (account?.role) {
        const role = account.role;
        const token = await startSession(email);
        await tagSignInLocation(token, request.headers);
        return NextResponse.json({ ok: true, role, landing: landingFor(role, account.dashboards), portal: portalNameFor(role, account.dashboards) });
      }
      const status = await recordRequest(email, "email", account?.id ?? null, new URL(request.url).origin, request.headers);
      if (status === "rejected") return NextResponse.json({ rejected: true });
      return NextResponse.json({ requested: true });
    }

    // New ALU email (or no role yet): the EXEC role (Executive, HEMP, HENT and HECO).
    if (!account?.role) account = await ensureAccount(email, account, NEW_ALU_EMAIL_ROLE);
    const role = account.role!;
    // Dashboard roles other than Executive sign in with their password.
    if (!EMAIL_ONLY_ROLES.includes(role)) return NextResponse.json({ needsPassword: true });
    const token = await startSession(email);
    await tagSignInLocation(token, request.headers);
    return NextResponse.json({ ok: true, role, landing: landingFor(role, account.dashboards), portal: portalNameFor(role, account.dashboards) });
  } catch (err: any) {
    console.error("[email-sign-in]", err);
    // Supabase limits how many sign-in emails go out per hour.
    if (err?.status === 429 || /rate limit/i.test(err?.message ?? "")) {
      return NextResponse.json({ error: "Too many sign-in emails were sent just now. Wait a few minutes and try again." }, { status: 429 });
    }
    return NextResponse.json({ error: "Sign-in is unavailable. Try again shortly." }, { status: 500 });
  }
}

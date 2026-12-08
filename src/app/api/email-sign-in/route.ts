// Email-only sign-in on the main sign-in page (password left blank). Depends on the account:
//  - Executive (admin or EXEC role): signed in -> { ok, role }.
//  - ALU email with no account, or an account with no role: gets an account with the
//    EXEC role (Executive, HEMP, HENT and HECO), then is signed in -> { ok, role: "EXEC" }.
//  - Any other role (HEMP, HENT, HECO, HM): -> { needsPassword: true }.
// ALU-CHII is not opened from here; it has its own sign-in page (/alu-chii/sign-in).
import { NextResponse } from "next/server";
import { validateEmail } from "@/lib/auth-rules";
import { EMAIL_ONLY_ROLES, NEW_ALU_EMAIL_ROLE } from "@/lib/access";
import { ensureAccount, findAccount, startSession } from "@/lib/email-session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const problem = validateEmail(email); // also requires an ALU email
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Email sign-in is not set up on this server." }, { status: 500 });
  }

  try {
    let account = await findAccount(email);
    // New ALU email (or no role yet): the EXEC role (Executive, HEMP, HENT and HECO).
    if (!account?.role) account = await ensureAccount(email, account, NEW_ALU_EMAIL_ROLE);
    const role = account.role!;
    // Dashboard roles other than Executive sign in with their password.
    if (!EMAIL_ONLY_ROLES.includes(role)) return NextResponse.json({ needsPassword: true });
    await startSession(email);
    return NextResponse.json({ ok: true, role });
  } catch (err) {
    console.error("[email-sign-in]", err);
    return NextResponse.json({ error: "Sign-in is unavailable. Try again shortly." }, { status: 500 });
  }
}

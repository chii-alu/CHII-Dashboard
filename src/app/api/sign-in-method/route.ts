// Tells the sign-in page whether an email needs a password, so it can hide the password box.
// POST { email } -> { password: boolean }. No password for:
//  - Executive accounts (admin, EXEC);
//  - ALU emails with no account or role yet (they get the EXEC role on sign-in);
//  - other emails with no role (they become access requests) or approved in the Control Panel
//    (they sign in with an emailed link).
// HEMP, HENT, HECO and HM accounts need one. On any doubt the answer is "password: true" (box stays shown).
import { NextResponse } from "next/server";
import { isAluEmail, validateAnyEmail } from "@/lib/auth-rules";
import { isApproved } from "@/lib/access-requests";
import { EMAIL_ONLY_ROLES } from "@/lib/access";
import { findAccount } from "@/lib/email-session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (validateAnyEmail(email) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ password: true });
  try {
    const account = await findAccount(email);
    // Other emails approved in the Control Panel sign in with an emailed link, whatever their role.
    const linkSignIn = !isAluEmail(email) && !!account?.role && (await isApproved(email));
    const password = !!account?.role && !EMAIL_ONLY_ROLES.includes(account.role) && !linkSignIn;
    return NextResponse.json({ password }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ password: true });
  }
}

// Tells the sign-in page whether an email needs a password, so it can hide the password box.
// POST { email } -> { password: boolean }. No password for Executive accounts, or for ALU emails
// with no account or role yet (they get the EXEC role on sign-in: Executive, HEMP, HENT and HECO). HEMP, HENT, HECO
// and HM accounts need one. On any doubt the answer is "password: true" (box stays shown).
import { NextResponse } from "next/server";
import { validateEmail } from "@/lib/auth-rules";
import { EMAIL_ONLY_ROLES } from "@/lib/access";
import { findAccount } from "@/lib/email-session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (validateEmail(email) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ password: true });
  try {
    const account = await findAccount(email);
    const password = !!account?.role && !EMAIL_ONLY_ROLES.includes(account.role);
    return NextResponse.json({ password }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ password: true });
  }
}

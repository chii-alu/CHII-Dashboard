// ALU-CHII email sign-in, used only by /alu-chii/sign-in (the "Only need ALU-CHII?" link).
// POST { email }: an email in ALU_CHII_USERS is signed in (no password) -> { ok }.
// Any other ALU email -> 403. DELETE clears the old ALU-CHII email cookie (sign out).
import { NextResponse } from "next/server";
import { validateEmail } from "@/lib/auth-rules";
import { ALU_CHII_COOKIE, canOpenAluChii } from "@/lib/alu-chii-access";
import { findAccount, startSession } from "@/lib/email-session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const problem = validateEmail(email);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  if (!canOpenAluChii(email)) {
    return NextResponse.json({ error: "This email does not have ALU-CHII access yet. Ask an administrator." }, { status: 403 });
  }

  try {
    if (!(await findAccount(email))) {
      return NextResponse.json({ error: "This email does not have ALU-CHII access yet. Ask an administrator." }, { status: 403 });
    }
    await startSession(email);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[alu-chii-access]", err);
    return NextResponse.json({ error: "ALU-CHII could not be opened. Try again shortly." }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ALU_CHII_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}

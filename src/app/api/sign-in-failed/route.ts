// Called by /auth/confirm when an emailed sign-in link doesn't work (expired or already used), for the
// security log. No account is needed (the person isn't signed in), so it only accepts a fixed reason
// and keeps at most one entry per IP address every 10 minutes.
import { NextResponse } from "next/server";
import { logSecurity } from "@/lib/security-log";

export const dynamic = "force-dynamic";

const REASONS: Record<string, string> = {
  otp_expired: "An emailed sign-in link failed: it had expired or was already used",
  invalid_link: "An emailed sign-in link failed: it was incomplete or invalid",
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const reason = typeof body?.reason === "string" && REASONS[body.reason] ? body.reason : "invalid_link";
  await logSecurity({ category: "blocked", kind: "sign_in_failed", severity: "warning", headers: request.headers,
    dedupeMinutes: 10, dedupeByIp: true, summary: REASONS[reason], detail: { reason } });
  return new NextResponse(null, { status: 204 });
}

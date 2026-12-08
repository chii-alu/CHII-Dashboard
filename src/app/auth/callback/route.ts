// Auth callback: finishes sign-in and sends each user to the right place.
//  - ?code=...        an emailed link (e.g. password reset) is exchanged for a session
//  - ?next=/path      after the link, the user goes to that path (e.g. /reset-password)
//  - no next          a normal sign-in: the user's role decides the landing dashboard
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseSessionClient } from "@/lib/supabase-session-server";
import { isRole, NEW_ALU_EMAIL_ROLE } from "@/lib/access";
import { isAluEmail } from "@/lib/auth-rules";
import { ensureAccount } from "@/lib/email-session";
import { recordRequest } from "@/lib/access-requests";
import { tagSignInLocation } from "@/lib/geo";
import { logSecurity } from "@/lib/security-log";
import { landingFor } from "@/lib/landing";

export const dynamic = "force-dynamic";

function toSignIn(origin: string, error: string) {
  return NextResponse.redirect(new URL(`/sign-in?error=${error}`, origin));
}

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const supabase = createSupabaseSessionClient();

  const code = searchParams.get("code");
  if (code) {
    const { data: exchanged, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) await tagSignInLocation(exchanged.session?.access_token, request.headers);
    if (error) {
      // Log the real reason (e.g. the browser that started sign-in no longer has its one-time key).
      console.error("[auth/callback] code exchange failed:", error.message);
      const viaLink = !!searchParams.get("next");
      await logSecurity({ category: "blocked", kind: "sign_in_failed", severity: "warning", headers: request.headers, dedupeMinutes: 10, dedupeByIp: true,
        summary: viaLink ? "An emailed sign-in link failed (expired or already used)" : "A Google sign-in didn't finish",
        detail: { reason: error.message } });
      // An emailed link (it has ?next) vs. a Google sign-in that didn't finish.
      return toSignIn(origin, searchParams.get("next") ? "link-expired" : "signin-incomplete");
    }
  }

  const next = searchParams.get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return NextResponse.redirect(new URL(next, origin));
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return toSignIn(origin, "session");

  const { data: profile } = await supabase.from("profiles").select("role, dashboards").eq("id", user.id).maybeSingle();
  let role = profile?.role;
  if (!isRole(role)) {
    // Brand-new ALU user (e.g. first Google sign-in): give them the EXEC role, as email sign-in does.
    // Anyone else with no role gets no dashboard; other emails become an access request. (ALU-CHII opens only from its own sign-in page.)
    if (user.email && isAluEmail(user.email) && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        role = (await ensureAccount(user.email.toLowerCase(), { id: user.id, role: null }, NEW_ALU_EMAIL_ROLE)).role;
      } catch (err) {
        console.error("[auth/callback] could not give the new user a role", err);
      }
    }
    if (!isRole(role)) {
      // Not an ALU email: record an access request for the Control Panel, then sign out.
      let code = "no-access";
      if (user.email && !isAluEmail(user.email) && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          const status = await recordRequest(user.email, "google", user.id, origin, request.headers);
          code = status === "rejected" ? "access-rejected" : "access-requested";
        } catch (err) {
          console.error("[auth/callback] could not record the access request", err);
        }
      }
      await supabase.auth.signOut();
      return toSignIn(origin, code);
    }
  }
  return NextResponse.redirect(new URL(landingFor(role, profile?.dashboards), origin));
}

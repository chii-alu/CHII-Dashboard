import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isRole, canOpen, canOpenControlPanel, dashboardForPage, dashboardForApi, PUBLIC_HOME } from "@/lib/access";
import { landingFor } from "@/lib/landing";
import { canOpenAluChii } from "@/lib/alu-chii-access";
import { logSecurity } from "@/lib/security-log";

// Checks every dashboard page and data request. The Executive, HEMP, HENT and HECO dashboards are
// public (no sign-in). HM and ALU-CHII are hidden for now, and the Control Panel needs a signed-in
// account in CONTROL_PANEL_USERS.
export async function middleware(request: NextRequest, event: NextFetchEvent) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: any }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const pathname = request.nextUrl.pathname;
  const isApi = pathname.startsWith("/api/");
  const isAluChii = pathname.startsWith("/alu-chii");

  // The sign-in routes need no account.
  if (pathname === "/api/email-sign-in" || pathname === "/api/sign-in-method" || pathname === "/api/sign-in-failed") return response;

  const { data: { user } } = await supabase.auth.getUser();
  const isControlPanel = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");

  // Public dashboards (Executive, HEMP, HENT, HECO): no sign-in needed. Visits are logged by IP
  // address (see /api/activity). HM and ALU-CHII stay hidden: only signed-in accounts allowed to
  // open them get in. The Control Panel keeps its sign-in.
  if (!isControlPanel) {
    const dashboard = isApi
      ? dashboardForApi(pathname, request.nextUrl.searchParams.get("dashboard"))
      : isAluChii ? "ALU" : dashboardForPage(pathname);
    const isHidden = dashboard === "HM" || dashboard === "ALU" || (isApi && pathname.startsWith("/api/hm"));
    if (!isHidden) return response;
    if (user) {
      const { data: p } = await supabase.from("profiles").select("role, dashboards, alu_chii").eq("id", user.id).maybeSingle();
      const ok = dashboard === "ALU" ? canOpenAluChii(user.email, p?.alu_chii) : isRole(p?.role) && canOpen(p.role, "HM", p?.dashboards);
      if (ok) return response;
    }
    if (isApi) return NextResponse.json({ error: "Not available" }, { status: 403 });
    const url = request.nextUrl.clone();
    url.pathname = PUBLIC_HOME;
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!user) {
    if (isApi) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    return NextResponse.redirect(url);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, dashboards")
    .eq("id", user.id)
    .maybeSingle();
  const role = profile?.role;
  const custom = profile?.dashboards;

  if (!isRole(role)) {
    if (isApi) return NextResponse.json({ error: "No access" }, { status: 403 });
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("error", "no-access");
    return NextResponse.redirect(url);
  }

  // Security log: someone signed in tried to open the Control Panel without being allowed. Next.js's
  // background prefetches of links are left out (nobody clicked them). Logged after the response is sent.
  const isPrefetch = !!(request.headers.get("next-router-prefetch") || request.headers.get("x-middleware-prefetch") || request.headers.get("purpose") === "prefetch");

  // Control Panel (/admin and /api/admin/*): only the accounts in CONTROL_PANEL_USERS (with the admin role).
  if (canOpenControlPanel(role, user.email)) return response;
  if (!isPrefetch) {
    event.waitUntil(logSecurity({
      category: "blocked", kind: "blocked_control_panel", severity: "alert",
      summary: `${user.email} (${role}) tried to open the Control Panel`,
      actorId: user.id, actorEmail: user.email, path: pathname, detail: { role },
      headers: request.headers, dedupeMinutes: 10,
    }));
  }
  if (isApi) return NextResponse.json({ error: "No access" }, { status: 403 });
  const url = request.nextUrl.clone();
  url.pathname = landingFor(role, custom);
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/hent/:path*", "/hemp/:path*", "/hm/:path*", "/heco/:path*", "/executive/:path*", "/alu-chii/:path*", "/admin/:path*", "/api/:path*"],
};

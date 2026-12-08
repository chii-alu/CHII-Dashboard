import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isRole, canOpen, canOpenControlPanel, dashboardForPage, dashboardForApi } from "@/lib/access";
import { landingFor } from "@/lib/landing";
import { ALU_CHII_SIGN_IN, canOpenAluChii } from "@/lib/alu-chii-access";
import { logSecurity } from "@/lib/security-log";

// Checks every dashboard page and data request: the visitor must be signed in,
// have a role in `profiles`, and that role must allow the dashboard.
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

  // The ALU-CHII email sign-in page and its email route need no account.
  // So does the email-only sign-in route (Executive and ALU-CHII).
  if (pathname === ALU_CHII_SIGN_IN || pathname === "/api/alu-chii-access" || pathname === "/api/email-sign-in" || pathname === "/api/sign-in-method" || pathname === "/api/sign-in-failed") return response;

  const { data: { user } } = await supabase.auth.getUser();

  // ALU-CHII: for now only the signed-in accounts in ALU_CHII_USERS. The ALU email cookie
  // no longer opens it (that email is never verified). Everyone else goes back to their own dashboard.
  if (isAluChii) {
    if (user && canOpenAluChii(user.email)) return response;
    const url = request.nextUrl.clone();
    url.search = "";
    url.pathname = "/sign-in";
    if (user) {
      const { data: p } = await supabase.from("profiles").select("role, dashboards").eq("id", user.id).maybeSingle();
      if (isRole(p?.role)) url.pathname = landingFor(p.role, p.dashboards);
    }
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
    if (isApi) return NextResponse.json({ error: "No dashboard access" }, { status: 403 });
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("error", "no-access");
    return NextResponse.redirect(url);
  }

  // Security log: someone signed in tried to open something their role doesn't allow. Next.js's
  // background prefetches of links are left out (nobody clicked them). Logged after the response is sent.
  const isPrefetch = !!(request.headers.get("next-router-prefetch") || request.headers.get("x-middleware-prefetch") || request.headers.get("purpose") === "prefetch");
  const logBlocked = (what: "control-panel" | "dashboard", detail: Record<string, unknown>) => {
    if (isPrefetch) return;
    event.waitUntil(logSecurity({
      category: "blocked", kind: what === "control-panel" ? "blocked_control_panel" : isApi ? "blocked_data" : "blocked_page",
      // Blocked data requests are often an open tab refreshing after access was removed: one note per half hour.
      severity: what === "control-panel" ? "alert" : isApi ? "info" : "warning",
      summary: what === "control-panel"
        ? `${user.email} (${role}) tried to open the Control Panel`
        : isApi ? `${user.email} (${role}) requested ${detail.dashboard ?? "dashboard"} data without access (e.g. an open tab refreshing)`
        : `${user.email} (${role}) tried to open ${detail.dashboard ?? "a page"} without access`,
      actorId: user.id, actorEmail: user.email, path: pathname, detail: { role, ...detail },
      headers: request.headers, dedupeMinutes: isApi && what === "dashboard" ? 30 : 10, dedupeAnyPath: isApi && what === "dashboard",
    }));
  };

  // Control Panel (/admin and /api/admin/*): only the accounts in CONTROL_PANEL_USERS (with the admin role).
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (canOpenControlPanel(role, user.email)) return response;
    logBlocked("control-panel", {});
    if (isApi) return NextResponse.json({ error: "No access" }, { status: 403 });
    const url = request.nextUrl.clone();
    url.pathname = landingFor(role, custom);
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (isApi) {
    const dashboard = dashboardForApi(pathname, request.nextUrl.searchParams.get("dashboard"));
    if (dashboard === "ANY") return response;
    if (dashboard === null || !canOpen(role, dashboard, custom)) {
      logBlocked("dashboard", { dashboard });
      return NextResponse.json({ error: "No dashboard access" }, { status: 403 });
    }
    return response;
  }

  const dashboard = dashboardForPage(pathname);
  if (dashboard && !canOpen(role, dashboard, custom)) {
    logBlocked("dashboard", { dashboard });
    // HM accounts only ever see the HM dashboard.
    if (role === "HM") return toHm(request);
    // Any other role goes back to its own dashboard (e.g. Executive opening an HM link).
    const url = request.nextUrl.clone();
    url.pathname = landingFor(role, custom);
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

function toHm(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/hm";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/hent/:path*", "/hemp/:path*", "/hm/:path*", "/heco/:path*", "/executive/:path*", "/alu-chii/:path*", "/admin/:path*", "/api/:path*"],
};

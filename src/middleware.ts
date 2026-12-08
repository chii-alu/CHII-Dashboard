import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isRole, canOpen, canOpenControlPanel, dashboardForPage, dashboardForApi } from "@/lib/access";
import { LANDING } from "@/lib/landing";
import { ALU_CHII_SIGN_IN, canOpenAluChii } from "@/lib/alu-chii-access";

// Checks every dashboard page and data request: the visitor must be signed in,
// have a role in `profiles`, and that role must allow the dashboard.
export async function middleware(request: NextRequest) {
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
  if (pathname === ALU_CHII_SIGN_IN || pathname === "/api/alu-chii-access" || pathname === "/api/email-sign-in" || pathname === "/api/sign-in-method") return response;

  const { data: { user } } = await supabase.auth.getUser();

  // ALU-CHII: for now only the signed-in accounts in ALU_CHII_USERS. The ALU email cookie
  // no longer opens it (that email is never verified). Everyone else goes back to their own dashboard.
  if (isAluChii) {
    if (user && canOpenAluChii(user.email)) return response;
    const url = request.nextUrl.clone();
    url.search = "";
    url.pathname = "/sign-in";
    if (user) {
      const { data: p } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (isRole(p?.role)) url.pathname = LANDING[p.role];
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
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const role = profile?.role;

  if (!isRole(role)) {
    if (isApi) return NextResponse.json({ error: "No dashboard access" }, { status: 403 });
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("error", "no-access");
    return NextResponse.redirect(url);
  }

  // Control Panel (/admin and /api/admin/*): only the accounts in CONTROL_PANEL_USERS (with the admin role).
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (canOpenControlPanel(role, user.email)) return response;
    if (isApi) return NextResponse.json({ error: "No access" }, { status: 403 });
    const url = request.nextUrl.clone();
    url.pathname = LANDING[role];
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (isApi) {
    const dashboard = dashboardForApi(pathname, request.nextUrl.searchParams.get("dashboard"));
    if (dashboard === "ANY") return response;
    if (dashboard === null || !canOpen(role, dashboard)) {
      return NextResponse.json({ error: "No dashboard access" }, { status: 403 });
    }
    return response;
  }

  const dashboard = dashboardForPage(pathname);
  if (dashboard && !canOpen(role, dashboard)) {
    // HM accounts only ever see the HM dashboard.
    if (role === "HM") return toHm(request);
    // Any other role goes back to its own dashboard (e.g. Executive opening an HM link).
    const url = request.nextUrl.clone();
    url.pathname = LANDING[role];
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

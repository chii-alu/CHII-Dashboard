// Who may open which dashboard. Shared by the server middleware and the sign-in page.
//
// Roles are stored in the `profiles` table in Supabase:
//   admin  -> EXECUTIVE, HEMP, HENT and HECO
//   EXEC   -> EXECUTIVE, HEMP, HENT and HECO (given automatically to every brand-new
//             ALU user, whether they sign in by email or with Google)
//   HEMP   -> HEMP only
//   HENT   -> HENT only
//   HECO   -> HECO only
//   HM     -> HM (Health Missions) only
// A signed-in user with no profile, or a role not listed here, has no access.
// An account can also be given its own list of dashboards in the Control Panel (profiles.dashboards):
// that list replaces the role's dashboards. NULL means "the role's dashboards".
// Everyone signs in with their email (or Google); there are no passwords.

export const ROLES = ["admin", "EXEC", "HEMP", "HENT", "HECO", "HM"] as const;
export type Role = (typeof ROLES)[number];

export type DashboardCode = "HEMP" | "HM" | "HENT" | "HECO" | "EXEC";
export const DASHBOARDS: DashboardCode[] = ["EXEC", "HEMP", "HENT", "HECO", "HM"];

/** Dashboards anyone can open without signing in. HM and ALU-CHII are hidden for now. */
export const PUBLIC_DASHBOARDS: DashboardCode[] = ["EXEC", "HEMP", "HENT", "HECO"];
/** Where visitors land (the site root, after logging out, and when a hidden dashboard is opened). */
export const PUBLIC_HOME = "/executive";

export function isDashboard(value: unknown): value is DashboardCode {
  return typeof value === "string" && (DASHBOARDS as string[]).includes(value);
}

/** A dashboards list from the database or a request: known codes only, in the usual order. Null if none. */
export function cleanDashboards(value: unknown): DashboardCode[] | null {
  if (!Array.isArray(value)) return null;
  const list = DASHBOARDS.filter(d => value.includes(d));
  return list.length ? list : null;
}

/** Roles that sign in with their email alone. The sign-in page has no password option, so every role does. */
export const EMAIL_ONLY_ROLES: Role[] = [...ROLES];

/** The role given to an ALU email that signs in with no account or no role yet. */
export const NEW_ALU_EMAIL_ROLE: Role = "EXEC";

// Dashboards each role may open.
const ROLE_DASHBOARDS: Record<Role, DashboardCode[]> = {
  admin: ["HEMP", "HENT", "HECO", "EXEC"],
  EXEC: ["EXEC", "HEMP", "HENT", "HECO"],
  HEMP: ["HEMP"],
  HENT: ["HENT"],
  HECO: ["HECO"],
  HM: ["HM"],
};

/** The only accounts that may open the Control Panel (/admin: accounts, roles, sign-ins).
 *  They must also have the admin role. */
// The first address is also the sender of the dashboard's emails (it is the sender verified in Brevo).
export const CONTROL_PANEL_USERS = ["patadja@si.alueducation.com", "gokoth@alueducation.com"];

/** Who gets the access-request and security-alert emails. Kept separate from CONTROL_PANEL_USERS on purpose. */
export const NOTIFY_USERS = ["patadja@si.alueducation.com"];

export function canOpenControlPanel(role: Role | null | undefined, email: string | null | undefined): boolean {
  return role === "admin" && !!email && CONTROL_PANEL_USERS.includes(email.trim().toLowerCase());
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** `custom`: the account's own dashboards from the Control Panel, if any (they replace the role's). */
export function canOpen(role: Role | null | undefined, dashboard: DashboardCode, custom?: unknown): boolean {
  return dashboardsFor(role, custom).includes(dashboard);
}

export function dashboardsFor(role: Role | null | undefined, custom?: unknown): DashboardCode[] {
  if (!role) return [];
  return cleanDashboards(custom) ?? ROLE_DASHBOARDS[role];
}

/** The role's own dashboards (what "Use role default" goes back to). */
export function roleDashboards(role: Role | null | undefined): DashboardCode[] {
  return role ? ROLE_DASHBOARDS[role] : [];
}

// Page paths -> dashboard
export function dashboardForPage(pathname: string): DashboardCode | null {
  if (pathname.startsWith("/hemp")) return "HEMP";
  if (pathname.startsWith("/hm")) return "HM";
  if (pathname.startsWith("/hent")) return "HENT";
  if (pathname.startsWith("/heco")) return "HECO";
  if (pathname.startsWith("/executive")) return "EXEC";
  return null;
}

// Data API routes -> dashboard. Routes not listed here (and without a `dashboard`
// query value) only need a signed-in user with a valid role.
const API_PREFIX_DASHBOARD: [string, DashboardCode][] = [
  ["/api/hent-", "HENT"],
  ["/api/hemp-", "HEMP"],
  ["/api/internships-", "HEMP"],
  ["/api/exec-", "EXEC"],
  ["/api/outreach-", "EXEC"],
  ["/api/youth-in-work-", "EXEC"],
  ["/api/debug-", "EXEC"],
];

export function dashboardForApi(pathname: string, dashboardParam: string | null): DashboardCode | null | "ANY" {
  for (const [prefix, dashboard] of API_PREFIX_DASHBOARD) {
    if (pathname.startsWith(prefix)) return dashboard;
  }
  if (dashboardParam === "HEMP" || dashboardParam === "HENT" || dashboardParam === "HECO" || dashboardParam === "EXEC") {
    return dashboardParam;
  }
  return "ANY";
}

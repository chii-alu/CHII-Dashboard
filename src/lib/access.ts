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
// Everyone signs in with their email (or Google); there are no passwords.

export const ROLES = ["admin", "EXEC", "HEMP", "HENT", "HECO", "HM"] as const;
export type Role = (typeof ROLES)[number];

export type DashboardCode = "HEMP" | "HM" | "HENT" | "HECO" | "EXEC";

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

export function canOpenControlPanel(role: Role | null | undefined, email: string | null | undefined): boolean {
  return role === "admin" && !!email && CONTROL_PANEL_USERS.includes(email.trim().toLowerCase());
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function canOpen(role: Role | null | undefined, dashboard: DashboardCode): boolean {
  if (!role) return false;
  return ROLE_DASHBOARDS[role].includes(dashboard);
}

export function dashboardsFor(role: Role | null | undefined): DashboardCode[] {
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

// Where each role lands after sign-in. Shared by the sign-in page and the auth callback.
import { dashboardsFor, type DashboardCode, type Role } from "@/lib/access";

export const LANDING: Record<Role, string> = {
  admin: "/executive/at-a-glance",
  EXEC: "/executive/at-a-glance",
  HEMP: "/hemp",
  HENT: "/hent/at-a-glance",
  HECO: "/heco",
  HM: "/hm",
};

/** Each dashboard's first page. */
export const DASHBOARD_LANDING: Record<DashboardCode, string> = {
  EXEC: "/executive/at-a-glance",
  HEMP: "/hemp",
  HENT: "/hent/at-a-glance",
  HECO: "/heco",
  HM: "/hm",
};
export const DASHBOARD_NAME: Record<DashboardCode, string> = { EXEC: "Executive", HEMP: "HEMP", HENT: "HENT", HECO: "HECO", HM: "HM" };

/** Where this account lands: its role's usual page, unless its own dashboards (Control Panel) leave that
 *  dashboard out, then the first dashboard it may open. */
export function landingFor(role: Role, custom?: unknown): string {
  const allowed = dashboardsFor(role, custom);
  const usual = LANDING[role];
  const usualDash = (Object.keys(DASHBOARD_LANDING) as DashboardCode[]).find(d => DASHBOARD_LANDING[d] === usual);
  if (!usualDash || allowed.includes(usualDash) || !allowed.length) return usual;
  return DASHBOARD_LANDING[allowed[0]];
}

export function portalNameFor(role: Role, custom?: unknown): string {
  const allowed = dashboardsFor(role, custom);
  const usual = (Object.keys(DASHBOARD_LANDING) as DashboardCode[]).find(d => DASHBOARD_LANDING[d] === LANDING[role]);
  if (!usual || allowed.includes(usual) || !allowed.length) return PORTAL_NAME[role];
  return DASHBOARD_NAME[allowed[0]];
}

export const PORTAL_NAME: Record<Role, string> = {
  admin: "Executive",
  EXEC: "Executive",
  HEMP: "HEMP",
  HENT: "HENT",
  HECO: "HECO",
  HM: "HM",
};

/** ALU-CHII opens only from its own sign-in page (/alu-chii/sign-in), for the accounts in ALU_CHII_USERS. */
export const ALU_CHII_LANDING = "/alu-chii/at-a-glance";

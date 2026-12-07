// Where each role lands after sign-in. Shared by the sign-in page and the auth callback.
import type { Role } from "@/lib/access";

export const LANDING: Record<Role, string> = {
  admin: "/executive/at-a-glance",
  EXEC: "/executive/at-a-glance",
  HEMP: "/hemp",
  HENT: "/hent/at-a-glance",
  HECO: "/heco",
  HM: "/hm",
};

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

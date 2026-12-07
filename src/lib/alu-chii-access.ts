// ALU-CHII access. For now it opens only for the signed-in accounts in ALU_CHII_USERS, who sign
// in on /alu-chii/sign-in with their email alone (the "Only need ALU-CHII?" link).
// The ALU email cookie helpers below are no longer used to open it; they are kept so open
// access can be switched back on later (sign-out still clears the cookie).
import { isAluEmail } from "@/lib/auth-rules";

export const ALU_CHII_COOKIE = "alu_chii_email";
export const ALU_CHII_SIGN_IN = "/alu-chii/sign-in";
export const ALU_CHII_COOKIE_DAYS = 30;

/** For now ALU-CHII is open only to these signed-in accounts (Caling, Geofrey, Patadja).
 *  Other Executive accounts and the ALU email cookie no longer open it. Add an email here to give access. */
export const ALU_CHII_USERS: readonly string[] = [
  "caling@alueducation.com",
  "gokoth@alueducation.com",
  "patadja@si.alueducation.com",
];

/** True when this email may open ALU-CHII. */
export function canOpenAluChii(email: string | null | undefined): boolean {
  return !!email && ALU_CHII_USERS.includes(email.trim().toLowerCase());
}

/** The cookie's email, if it is an ALU email; otherwise null. */
export function aluChiiEmail(cookieValue: string | undefined): string | null {
  if (!cookieValue) return null;
  const email = decodeURIComponent(cookieValue).trim().toLowerCase();
  return isAluEmail(email) ? email : null;
}

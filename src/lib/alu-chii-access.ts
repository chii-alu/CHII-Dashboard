// ALU-CHII access. Everyone signs in on the main sign-in page; ALU-CHII then opens for the accounts given it
// in the Control Panel (Accounts → Can open → ALU-CHII, stored in profiles.alu_chii). Accounts with no
// Control Panel setting fall back to ALU_CHII_USERS.

/** ALU-CHII is open to these accounts by default (Caling, Geofrey, Patadja). Anyone else can be given it,
 *  and these can lose it, in the Control Panel (Accounts → Can open → ALU-CHII). */
export const ALU_CHII_USERS: readonly string[] = [
  "caling@alueducation.com",
  "gokoth@alueducation.com",
  "patadja@si.alueducation.com",
];

/** True when this account may open ALU-CHII. `override` is the Control Panel setting (profiles.alu_chii):
 *  true or false decides; null/undefined falls back to the ALU_CHII_USERS list. */
export function canOpenAluChii(email: string | null | undefined, override?: boolean | null): boolean {
  if (override === true || override === false) return override;
  return !!email && ALU_CHII_USERS.includes(email.trim().toLowerCase());
}

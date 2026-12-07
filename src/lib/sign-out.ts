import { createClient } from "@/lib/supabase-client";
import { ALU_CHII_SIGN_IN } from "@/lib/alu-chii-access";

// Ends the Supabase session and forgets the ALU-CHII email, then returns to the sign-in page
// (the ALU-CHII one when signing out from ALU-CHII).
export async function signOutToSignIn(): Promise<void> {
  const fromAluChii = window.location.pathname.startsWith("/alu-chii");
  await Promise.all([
    createClient().auth.signOut(),
    fetch("/api/alu-chii-access", { method: "DELETE" }).catch(() => undefined),
  ]);
  window.location.href = fromAluChii ? ALU_CHII_SIGN_IN : "/sign-in";
}

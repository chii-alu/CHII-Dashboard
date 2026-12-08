import { createClient } from "@/lib/supabase-client";

// Ends the Supabase session and returns to the sign-in page (one sign-in page for every dashboard, ALU-CHII included).
export async function signOutToSignIn(): Promise<void> {
  await createClient().auth.signOut();
  window.location.href = "/sign-in";
}

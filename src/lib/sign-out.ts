import { createClient } from "@/lib/supabase-client";
import { PUBLIC_HOME } from "@/lib/access";

// Ends the Supabase session (only Control Panel accounts sign in now) and goes back to the public dashboards.
export async function signOutToSignIn(): Promise<void> {
  await createClient().auth.signOut();
  window.location.href = PUBLIC_HOME;
}

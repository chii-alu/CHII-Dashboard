// Server-only helpers for email-only sign-in (no password): find an account and its role,
// create an account, and start a normal Supabase session for it. Uses the service role key.
import { getSupabaseServer } from "@/lib/supabaseServer";
import { createSupabaseSessionClient } from "@/lib/supabase-session-server";
import { isRole, type Role } from "@/lib/access";

/** `dashboards`: the account's own dashboards from the Control Panel (null = its role's). */
export interface Account { id: string; role: Role | null; dashboards?: string[] | null; aluChii?: boolean | null }

/** The account for this email and its role, or null when there is no account. */
export async function findAccount(email: string): Promise<Account | null> {
  const admin = getSupabaseServer();
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const user = data.users.find(u => u.email?.toLowerCase() === email);
  if (!user) return null;
  const { data: profile } = await admin.from("profiles").select("role, dashboards, alu_chii").eq("id", user.id).maybeSingle();
  return { id: user.id, role: isRole(profile?.role) ? profile.role : null, dashboards: profile?.dashboards ?? null, aluChii: profile?.alu_chii ?? null };
}

/** Creates the account if needed (confirmed, no password) and gives it this role. */
export async function ensureAccount(email: string, existing: Account | null, role: Role): Promise<Account> {
  const admin = getSupabaseServer();
  let id = existing?.id;
  if (!id) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("Account not created");
    id = data.user.id;
  }
  const { error } = await admin.from("profiles").upsert({ id, role });
  if (error) throw error;
  return { id, role, dashboards: existing?.dashboards ?? null, aluChii: existing?.aluChii ?? null };
}

/** Signs this email in: a one-time token, used at once on the server (no email is sent).
 *  The session cookies are set on the response. */
/** Returns the new session's access token (used to tag the sign-in with its location). */
export async function startSession(email: string): Promise<string | null> {
  const admin = getSupabaseServer();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token) throw error ?? new Error("No sign-in token");
  const { data: verified, error: verifyError } = await createSupabaseSessionClient().auth.verifyOtp({
    type: "magiclink",
    token_hash: data.properties.hashed_token,
  });
  if (verifyError) throw verifyError;
  return verified.session?.access_token ?? null;
}

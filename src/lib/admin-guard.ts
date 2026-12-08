// Server-only check for the Control Panel routes: the caller must be one of CONTROL_PANEL_USERS, with the admin role.
// The middleware already checks this; the routes check again because they use the service role key.
import { createSupabaseSessionClient } from "@/lib/supabase-session-server";
import { canOpenControlPanel, isRole } from "@/lib/access";

export async function currentAdmin(): Promise<{ id: string; email: string | null } | null> {
  const supabase = createSupabaseSessionClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const role = isRole(profile?.role) ? profile.role : null;
  return canOpenControlPanel(role, user.email) ? { id: user.id, email: user.email ?? null } : null;
}

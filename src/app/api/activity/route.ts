// Records what signed-in people do on the dashboards, for the Control Panel's Logs page
// (public.activity_events). Sent by <ActivityTracker /> on every page:
//   { action: "view", id, path }            a page was opened
//   { action: "time", id, seconds }         time on that page so far (every 30 s, and when it is left)
//   { action: "download", id, path, detail, type } a chart, the whole page or an image was downloaded
// The row always belongs to the signed-in caller; a caller can only update their own rows.
import { NextResponse } from "next/server";
import { createSupabaseSessionClient } from "@/lib/supabase-session-server";
import { getSupabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cleanPath = (p: unknown) => (typeof p === "string" && p.startsWith("/") ? p.slice(0, 300) : null);

export async function POST(request: Request) {
  // sendBeacon posts text/plain, so read the body as text.
  const body = await request.text().then(t => { try { return JSON.parse(t); } catch { return null; } });
  const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
  if (!id || !process.env.SUPABASE_SERVICE_ROLE_KEY) return new NextResponse(null, { status: 204 });

  const { data: { user } } = await createSupabaseSessionClient().auth.getUser();
  if (!user) return new NextResponse(null, { status: 204 });
  const admin = getSupabaseServer();
  const now = new Date().toISOString();

  try {
    if (body.action === "view" || body.action === "download") {
      const path = cleanPath(body.path);
      if (!path) return new NextResponse(null, { status: 204 });
      await admin.from("activity_events").upsert({
        id, user_id: user.id, email: user.email ?? null, kind: body.action, path,
        detail: typeof body.detail === "string" ? body.detail.slice(0, 200) : null,
        download_type: body.action === "download" && ["chart", "page", "image"].includes(body.type) ? body.type : body.action === "download" ? "chart" : null,
        started_at: now, last_seen_at: now,
      }, { onConflict: "id", ignoreDuplicates: true });
    } else if (body.action === "time") {
      const seconds = Math.max(0, Math.min(86_400, Math.round(Number(body.seconds) || 0)));
      const { data: updated } = await admin.from("activity_events").update({ seconds, last_seen_at: now })
        .eq("id", id).eq("user_id", user.id).select("id");
      // The time arrived before the page view (a very quick page change): record both at once.
      const path = cleanPath(body.path);
      if (!updated?.length && path) {
        await admin.from("activity_events").upsert(
          { id, user_id: user.id, email: user.email ?? null, kind: "view", path, seconds, last_seen_at: now },
          { onConflict: "id", ignoreDuplicates: true });
      }
    }
  } catch (err) {
    console.error("[activity]", err);
  }
  return new NextResponse(null, { status: 204 });
}

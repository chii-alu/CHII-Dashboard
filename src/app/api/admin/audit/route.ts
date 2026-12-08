// Control Panel: records actions that happen in the browser, for the security log.
// POST { kind: "csv_exported", file, rows }  someone downloaded a CSV from the Logs page (it holds emails and locations).
// Control Panel accounts only (the middleware checks too).
import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/admin-guard";
import { logSecurity } from "@/lib/security-log";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const me = await currentAdmin();
  if (!me) return NextResponse.json({ error: "No access" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (body?.kind !== "csv_exported") return NextResponse.json({ error: "Unknown event." }, { status: 400 });
  const file = typeof body.file === "string" ? body.file.slice(0, 80) : "a CSV";
  const rows = Number.isFinite(Number(body.rows)) ? Number(body.rows) : null;
  await logSecurity({ category: "admin", kind: "csv_exported", severity: "info",
    summary: `${me.email} exported ${file}${rows !== null ? ` (${rows} rows)` : ""}`,
    actorId: me.id, actorEmail: me.email, detail: { file, rows }, headers: request.headers });
  return NextResponse.json({ ok: true });
}

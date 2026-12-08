// Server-only: emails sent by the dashboard itself, through Brevo's transactional email API.
// Needs BREVO_API_KEY (Brevo → SMTP & API → API Keys). BREVO_SENDER_EMAIL must be a sender verified in
// Brevo; it defaults to the Control Panel account's address. Without a key nothing is sent (and nothing fails).
import { CONTROL_PANEL_USERS } from "@/lib/access";

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sendEmail(to: string[], subject: string, html: string): Promise<boolean> {
  const key = process.env.BREVO_API_KEY;
  if (!key || to.length === 0) return false;
  const sender = process.env.BREVO_SENDER_EMAIL || CONTROL_PANEL_USERS[0];
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "CHII Dashboard", email: sender }, to: to.map(email => ({ email })), subject, htmlContent: html }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return true;
}

/** Tells the Control Panel accounts that someone without an ALU email asked for access. */
export async function notifyAccessRequest(email: string, method: "email" | "google", origin: string): Promise<void> {
  try {
    const when = new Date().toLocaleString("en-GB", { timeZone: "Africa/Kigali", dateStyle: "medium", timeStyle: "short" }) + " CAT";
    const panel = `${origin}/admin`;
    await sendEmail(
      CONTROL_PANEL_USERS,
      `CHII Dashboard: access request from ${email}`,
      `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111827;line-height:1.5">
        <h2 style="color:#102C5E;margin:0 0 12px">New access request</h2>
        <p><strong>${esc(email)}</strong> asked to open the CHII Dashboard.</p>
        <p style="margin:0">Signed in with: ${method === "google" ? "Google" : "Email"}<br>When: ${esc(when)}</p>
        <p style="margin:20px 0"><a href="${esc(panel)}" style="background:#102C5E;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">Review in the Control Panel</a></p>
        <p style="color:#6B7280;font-size:12px">Approve gives them a role; they then sign in with their email (nothing is emailed to them, so let them know). You get this email once per new request.</p>
      </div>`
    );
  } catch (err) {
    // A failed notification must never block the person's request.
    console.error("[notify] access request email failed", err);
  }
}

/** Emails the Control Panel accounts about a security alert (see lib/security-log). Returns whether it was sent. */
export async function notifySecurityAlert(summary: string, lines: [string, string | null | undefined][], origin: string): Promise<boolean> {
  try {
    const rows = lines.filter(([, v]) => v).map(([k, v]) => `${esc(k)}: ${esc(String(v))}`).join("<br>");
    return await sendEmail(
      CONTROL_PANEL_USERS,
      `CHII Dashboard security alert: ${summary}`,
      `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111827;line-height:1.5">
        <h2 style="color:#B91C1C;margin:0 0 12px">Security alert</h2>
        <p><strong>${esc(summary)}</strong></p>
        <p style="margin:0">${rows}</p>
        <p style="margin:20px 0"><a href="${esc(origin)}/admin/logs" style="background:#102C5E;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">Open the Logs</a></p>
        <p style="color:#6B7280;font-size:12px">If this wasn't expected, change or remove the account's role in the Control Panel. You get at most one email an hour for the same alert and account.</p>
      </div>`
    );
  } catch (err) {
    console.error("[notify] security alert email failed", err);
    return false;
  }
}

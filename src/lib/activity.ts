// Client-side helpers for the activity log (see /api/activity and the Control Panel's Logs page).

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (+c ^ (Math.random() * 16) >> (+c / 4)).toString(16));

/** Pages that are not part of a dashboard (no one is signed in there yet). */
export const UNTRACKED = /^\/(sign-in|auth|reset-password|alu-chii\/sign-in)(\/|$)|^\/$/;

/** Posts to /api/activity. `beacon` survives the page closing. */
export function sendActivity(payload: Record<string, unknown>, beacon = false) {
  const body = JSON.stringify(payload);
  try {
    if (beacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon("/api/activity", body);
      return;
    }
    fetch("/api/activity", { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
  } catch {
    // Logging never gets in the way of the dashboard.
  }
}

export function newActivityId() {
  return newId();
}

export type DownloadType = "chart" | "page" | "image";
export const DOWNLOAD_LABEL: Record<DownloadType, string> = { chart: "Chart", page: "Whole page", image: "Image" };

/** Something was downloaded: a chart (PNG), the whole page (PNG) or an image (ALU-CHII). */
export function trackDownload(title: string, type: DownloadType = "chart") {
  if (typeof window === "undefined" || UNTRACKED.test(window.location.pathname)) return;
  sendActivity({ action: "download", id: newId(), path: window.location.pathname, detail: title, type });
}

/* ── labels for the Logs page ── */
const DASHBOARDS: [RegExp, string][] = [
  [/^\/executive/, "Executive"],
  [/^\/hemp/, "HEMP"],
  [/^\/hent/, "HENT"],
  [/^\/heco/, "HECO"],
  [/^\/hm/, "HM"],
  [/^\/alu-chii/, "ALU-CHII"],
  [/^\/admin/, "Control Panel"],
];
export function dashboardOf(path: string): string {
  return DASHBOARDS.find(([re]) => re.test(path))?.[1] ?? "Other";
}
const SMALL = new Set(["and", "of", "in", "by", "a", "the", "to"]);
const UPPER = new Set(["sie", "hemp", "hent", "heco", "hm", "csat", "ahc", "alu", "chii", "kpi", "kpis"]);
/** "/executive/youth-in-work" -> "Youth in Work"; a dashboard's home page -> "Overview". */
export function pageOf(path: string): string {
  const parts = path.split("?")[0].split("/").filter(Boolean);
  if (parts.length <= 1) return "Overview";
  return parts.slice(1).join("-").split("-").filter(Boolean)
    .map((w, i) => UPPER.has(w.toLowerCase()) ? w.toUpperCase() : (i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ").replace(/ {2,}/g, " ");
}

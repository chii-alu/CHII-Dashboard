import type { MouseEvent } from "react";
import { trackDownload } from "@/lib/activity";

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches;

// Saves a panel's body as a PNG, including the legend rows under the chart.
// Phones get the share sheet when it can take an image (Save Image / Files / WhatsApp…),
// otherwise a normal download.
export async function downloadChart(container: HTMLElement, name: string) {
  const html2canvas = (await import("html2canvas")).default;
  const canvas = await html2canvas(container, {
    backgroundColor: "#ffffff",
    scale: 2,
    ignoreElements: el => el.classList?.contains("chii-chart-save"),
  });
  const fileName = `${name.replace(/[^\w]+/g, "-").toLowerCase()}.png`;
  trackDownload(name, "chart");
  const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, "image/png"));
  if (!blob) return;

  if (isPhone()) {
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (e: any) {
        if (e?.name === "AbortError") return; // the person closed the share sheet
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = fileName;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Click on a chart body: downloads on desktop. On phones a tap is for tooltips,
 *  so it does nothing there; the Save button (ChartSaveButton) downloads instead. */
export function chartClick(title: string) {
  return (e: MouseEvent<HTMLElement>) => {
    if (isPhone()) return;
    downloadChart(e.currentTarget, title);
  };
}

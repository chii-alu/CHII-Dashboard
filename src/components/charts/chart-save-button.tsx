"use client";
// Phones only (hidden above 640px by .chii-chart-save in globals.css): a small "Save" button at the
// top of a chart body. Desktop keeps click-anywhere-to-download. The button is left out of the image.
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadChart } from "@/lib/download-chart";

export default function ChartSaveButton({ title }: { title: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="chii-chart-save">
      <button
        type="button"
        aria-label={`Download ${title} as an image`}
        disabled={busy}
        onClick={async e => {
          e.stopPropagation();
          const body = e.currentTarget.closest("[data-chart-body]") as HTMLElement | null;
          if (!body) return;
          setBusy(true);
          try { await downloadChart(body, title); } finally { setBusy(false); }
        }}
      >
        {busy ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
        {busy ? "Saving…" : "Save"}
      </button>
    </div>
  );
}

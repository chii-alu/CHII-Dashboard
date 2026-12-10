// Keeps the big number on a stat card short, while it counts up and once it stops.

/** Shortens every percentage in a card's text to at most one decimal place:
 *  "8.333333%" -> "8.3%", "60.0%" stays as written, "47%" is unchanged. */
export function tidyPercentText(text: string): string {
  return text.replace(/(\d+\.\d{2,})(\s*%)/g, (_, num: string, pct: string) => {
    const n = Math.round(Number(num) * 10) / 10;
    return `${Number.isInteger(n) ? n : n.toFixed(1)}${pct}`;
  });
}

/** The value to show while a card counts up to `target`: whole numbers when the target is whole,
 *  otherwise one decimal place, so the running number never shows a long tail of digits. */
export function countUpStep(running: number, target: number): number {
  if (Number.isInteger(target)) return Math.round(running);
  return Math.round(running * 10) / 10;
}

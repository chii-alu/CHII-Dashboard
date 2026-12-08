"use client";
// Tells data hooks when to reload. The numbers only change when the Excel sync runs, so instead of
// reloading everything on a timer, the page asks /api/data-version once a minute whether a sync has
// happened, and the tick goes up only when it has. One check per page (shared by every hook), only
// while the tab is visible, and again when the person comes back to the tab.
import { useEffect, useState } from "react";

const CHECK_EVERY_MS = 60_000;
let version: string | null | undefined;  // undefined = not checked yet
let tick = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let checking = false;
const listeners = new Set<(n: number) => void>();

async function check() {
  if (checking || document.visibilityState !== "visible") return;
  checking = true;
  try {
    const res = await fetch("/api/data-version", { cache: "no-store" });
    if (!res.ok) return;
    const { version: latest } = await res.json();
    if (version !== undefined && latest !== version) {
      tick += 1;
      listeners.forEach(l => l(tick));
    }
    version = latest ?? null;
  } catch {
    // Offline or signed out: try again next time.
  } finally {
    checking = false;
  }
}
const onVisible = () => { if (document.visibilityState === "visible") check(); };

function start() {
  if (timer) return;
  check();
  timer = setInterval(check, CHECK_EVERY_MS);
  document.addEventListener("visibilitychange", onVisible);
}
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", onVisible);
}

/** A number that goes up after each Excel sync; put it in an effect's dependencies to reload then. */
export function useRefreshTick(_legacyIntervalMs?: number): number {
  const [value, setValue] = useState(tick);
  useEffect(() => {
    listeners.add(setValue);
    start();
    return () => {
      listeners.delete(setValue);
      if (listeners.size === 0) stop();
    };
  }, []);
  return value;
}

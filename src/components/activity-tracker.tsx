"use client";

// Records page views and time on page for the Control Panel's Logs page (see /api/activity).
// Time only counts while the tab is visible and the person is active: it stops after 5 minutes
// without a click, key press, scroll or touch, and starts again on the next one.
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { UNTRACKED, newActivityId, sendActivity } from "@/lib/activity";

const IDLE_MS = 5 * 60_000;
const SAVE_EVERY_MS = 30_000;

export default function ActivityTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || UNTRACKED.test(pathname)) return;
    const id = newActivityId();
    let counted = 0;              // ms of active time so far
    let since: number | null = null; // when the current active stretch began
    let lastInput = Date.now();
    let lastSent = -1;

    const isActive = () => document.visibilityState === "visible" && Date.now() - lastInput < IDLE_MS;
    const total = () => counted + (since === null ? 0 : Date.now() - since);
    const pause = () => { if (since !== null) { counted += Date.now() - since; since = null; } };
    const resume = () => { if (since === null && isActive()) since = Date.now(); };
    const save = (beacon = false) => {
      if (!started) return;
      const seconds = Math.round(total() / 1000);
      if (seconds === lastSent) return;
      lastSent = seconds;
      sendActivity({ action: "time", id, seconds, path: pathname }, beacon);
    };

    // Wait a second before recording, so pages passed straight through (and React's double
    // start in development) don't count as views.
    let started = false;
    const startTimer = window.setTimeout(() => { started = true; sendActivity({ action: "view", id, path: pathname }); }, 1000);
    resume();

    const onInput = () => { lastInput = Date.now(); resume(); };
    const onVisibility = () => {
      if (document.visibilityState === "visible") { lastInput = Date.now(); resume(); }
      else { pause(); save(true); }
    };
    const onLeave = () => { pause(); save(true); };
    const timer = window.setInterval(() => {
      // Idle: stop the clock at the moment of the last input.
      if (since !== null && !isActive()) { counted += Math.max(0, lastInput + IDLE_MS - since); since = null; }
      save();
    }, SAVE_EVERY_MS);

    const inputs = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"] as const;
    inputs.forEach(e => window.addEventListener(e, onInput, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onLeave);

    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(timer);
      inputs.forEach(e => window.removeEventListener(e, onInput));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onLeave);
      pause();
      save(true); // moved to another page
    };
  }, [pathname]);

  return null;
}

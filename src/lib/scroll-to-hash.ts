"use client";
import { useEffect } from "react";

/**
 * A link from an At a Glance card can name a chart (/hemp/sie#sie-funnel). Charts render after
 * their data loads, so wait for the element, then scroll to it, stopping short of the sticky nav.
 */
export function useScrollToHash(offset = 110) {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(id);
      if (el || ++tries > 40) {
        clearInterval(timer);
        if (el) setTimeout(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" }), 250);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [offset]);
}

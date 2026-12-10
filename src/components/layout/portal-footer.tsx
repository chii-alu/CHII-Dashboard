"use client";
// One footer for every portal. Replaces HentFooter / HempFooter / HecoFooter,
// which were identical apart from a colour and a source label.

import { getPortalTheme, type Portal } from "@/theme/portals";
import { DATA_SOURCE } from "@/config/data-sources";

export default function PortalFooter({
  portal,
  source,
  synced = "04 Jun 2026, EAT",
  period,
}: {
  portal: Portal;
  /** Defaults to the portal's consolidated database. Only pass this to name a
   *  narrower source — every page should normally use the default. */
  source?: string;
  synced?: string;
  /** The period the page's main filter shows (e.g. "2025–2030", "H1 2026"); left out when not given. */
  period?: string;
}) {
  const theme = getPortalTheme(portal);
  const sourceLabel = source ?? DATA_SOURCE[portal];
  const heroRgb = portal === "hent" ? "14,70,51" : "16,44,94";

  return (
    <div data-tour="footer" style={{ position: "relative", borderRadius: 12, overflow: "hidden", backgroundColor: theme.hero, minHeight: 116, display: "flex", alignItems: "center" }}>
      {/* Faint triangle pattern */}
      <div className="chii-header-pattern" style={{ position: "absolute", inset: 0, zIndex: 3, pointerEvents: "none", backgroundImage: "url('/images/Pat.png')", backgroundSize: "auto 100%", backgroundRepeat: "repeat", backgroundPosition: "center", opacity: 0.05 }} />

      {/* Edge artwork */}
      <img className="chii-header-art chii-header-art-left" src="/images/design1.png" alt="" aria-hidden="true"
        style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", height: "100%", width: "auto", zIndex: 1, pointerEvents: "none", userSelect: "none" }} />
      <img className="chii-header-art chii-header-art-right" src="/images/design2.png" alt="" aria-hidden="true"
        style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%) scaleX(-1)", height: "100%", width: "auto", zIndex: 1, pointerEvents: "none", userSelect: "none" }} />

      {/* Centre overlay keeps the text area solid */}
      <div className="chii-header-fade" style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none", background: `linear-gradient(90deg, rgba(${heroRgb},0) 0%, ${theme.hero} 34%, ${theme.hero} 66%, rgba(${heroRgb},0) 100%)` }} />

      <div className="chii-footer-text" style={{ position: "relative", zIndex: 10, width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 8, padding: "18px 24px" }}>
        <span className="text-[13px] sm:text-sm" style={{ fontWeight: 700, fontStyle: "italic", color: "white" }}>
          Nurturing the next generation of health leaders committed to transforming healthcare in Africa.
        </span>
        <div className="chii-footer-meta" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="text-[12px] sm:text-[13px]" style={{ color: theme.heroText }}>
            <span style={{ color: theme.heroAccent, fontWeight: 600 }}>Data Last Synced:</span> {synced}
          </span>
          <span className="chii-meta-sep text-[12px] sm:text-[13px]" style={{ color: theme.heroText, opacity: 0.6 }}>|</span>
          <span className="text-[12px] sm:text-[13px]" style={{ color: theme.heroText }}>
            <span style={{ color: theme.heroAccent, fontWeight: 600 }}>Source:</span> {sourceLabel}
          </span>
          {period && (
            <>
              <span className="chii-meta-sep text-[12px] sm:text-[13px]" style={{ color: theme.heroText, opacity: 0.6 }}>|</span>
              <span className="text-[12px] sm:text-[13px]" style={{ color: theme.heroText }}>
                <span style={{ color: theme.heroAccent, fontWeight: 600 }}>Period:</span> {period}
              </span>
            </>
          )}
          <span className="chii-meta-sep text-[12px] sm:text-[13px]" style={{ color: theme.heroText, opacity: 0.6 }}>|</span>
          <a href="mailto:patadja@si.alueducation.com" className="text-[12px] sm:text-[13px]"
            style={{ fontWeight: 600, color: "white", border: `1px solid ${theme.heroAccent}66`, borderRadius: 6, padding: "4px 11px", textDecoration: "none", whiteSpace: "nowrap" }}>
            Contact Analyst
          </a>
        </div>
      </div>
    </div>
  );
}

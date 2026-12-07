// Frame shared by the sign-in screens (sign-in, "Signing you in", ALU-CHII sign-in, password reset).
// Same layout as the Program Manager's AuthLayout:
//  - Desktop (lg and up): a centred two-panel card, form on the left, navy brand panel on the right.
//  - Phones and tablets: one full-screen white column, no card. A small bar at the top carries the
//    CHII logo, the form is centred in the space below, and the safe areas (notch, home bar) are padded.
//    It fits the screen with no sideways scroll; short phones tighten (see .chii-signin in globals.css).
import type { ReactNode } from "react";

const BORDER = "#E3E0DA";

/** `aside`: the desktop brand panel. Omit for the default one; pass false when `children` already include it. */
export function AuthShell({ children, aside }: { children: ReactNode; aside?: ReactNode | false }) {
  return (
    <div className="chii-screen flex items-stretch justify-center bg-white lg:items-center lg:bg-[var(--bg-page,#F4F6FA)] lg:p-4">
      <div
        className="chii-card flex w-full flex-col overflow-hidden bg-white lg:max-h-[700px] lg:flex-row lg:rounded-[14px] lg:border lg:shadow-[0_8px_32px_rgba(20,48,107,0.10),0_1px_2px_rgba(0,0,0,0.02)]"
        style={{ maxWidth: "55rem", borderColor: BORDER }}
      >
        {children}
        {aside === false ? null : (aside ?? <BrandAside />)}
      </div>
    </div>
  );
}

/** The left (form) panel: logo bar on phones, then the content centred in the remaining height. */
export function AuthPanel({ children, maxWidth = "19rem" }: { children: ReactNode; maxWidth?: string }) {
  return (
    <section
      className="chii-signin relative flex w-full flex-1 flex-col px-5 sm:px-11 lg:w-1/2 lg:flex-none lg:py-8"
      style={{
        paddingTop: "max(env(safe-area-inset-top), 16px)",
        paddingBottom: "max(env(safe-area-inset-bottom), 16px)",
      }}
    >
      <MobileBrandBar />
      <div className="my-auto w-full py-4 lg:py-0" style={{ maxWidth, marginLeft: "auto", marginRight: "auto" }}>
        {children}
      </div>
    </section>
  );
}

/** Phones only: the CHII logo at the top of the screen (the brand panel is hidden there). */
export function MobileBrandBar() {
  return (
    <div className="flex shrink-0 items-center lg:hidden" style={{ height: 36 }}>
      <img
        src="/logos/CHII Logo (CLR).png"
        alt="ALU Centre for Health Innovation and Impact"
        style={{ height: 22, width: "auto", maxWidth: "100%", objectFit: "contain", display: "block" }}
      />
    </div>
  );
}

/** Desktop only: the navy panel with the white logo. */
export function BrandAside({ children }: { children?: ReactNode }) {
  return (
    <aside className="relative hidden w-1/2 flex-col items-center justify-between overflow-hidden px-12 py-10 lg:flex" style={{ background: "#102C5E" }}>
      {children ?? (
        <img
          src="/logos/CHII-Logo.png"
          alt="Centre for Health Innovation and Impact"
          style={{ height: 48, width: "auto", objectFit: "contain", display: "block", margin: "auto 0" }}
        />
      )}
      <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", margin: 0 }}>© 2026 CHII · African Leadership University</p>
    </aside>
  );
}

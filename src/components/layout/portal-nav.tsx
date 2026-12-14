"use client";
// One nav for every portal. Replaces HENTNav / HEMPNav / HECONav, which were
// identical apart from their colour, wordmark and nav items.

import { downloadDashboard } from "@/lib/download-dashboard";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Download, LayoutGrid, LogOut, BookOpen } from "lucide-react";
import { DashboardGuide } from "@/components/auth/dashboard-guide";
import { DashboardTour } from "@/components/layout/dashboard-tour";
import { getPortalTheme, type Portal } from "@/theme/portals";
import { PORTAL_NAVS } from "@/config/navigation";
import { signOutToSignIn } from "@/lib/sign-out";
import { createClient } from "@/lib/supabase-client";
import { canOpenControlPanel, dashboardsFor, isRole, PUBLIC_DASHBOARDS, type DashboardCode, type Role } from "@/lib/access";
import { canOpenAluChii } from "@/lib/alu-chii-access";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";

// Every portal the Portals switcher can open. Each user sees only the ones their role allows.
const SWITCH_TO: { portal: Portal; code: DashboardCode; label: string; desc: string }[] = [
  { portal: "executive", code: "EXEC", label: "Executive", desc: "Executive Dashboard" },
  { portal: "hemp", code: "HEMP", label: "HEMP", desc: "Employment Pillar" },
  { portal: "hent", code: "HENT", label: "HENT", desc: "Entrepreneurship Pillar" },
  { portal: "heco", code: "HECO", label: "HECO", desc: "Ecosystems Pillar" },
  { portal: "hm", code: "HM", label: "HM", desc: "Health Missions" },
  // ALU-CHII is shown only to the accounts in ALU_CHII_USERS (checked below).
  { portal: "alu", code: "EXEC", label: "ALU-CHII", desc: "Leadership Overview" },
];

export default function PortalNav({ portal }: { portal: Portal }) {
  const [guideOpen, setGuideOpen] = useState(false);
  const pathname = usePathname();
  const [role, setRole] = useState<Role | null>(null);
  const [custom, setCustom] = useState<string[] | null>(null);
  const [aluChii, setAluChii] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [switchOpen, setSwitchOpen] = useState(false);
  const switchRef = useRef<HTMLDivElement>(null);

  const theme = getPortalTheme(portal);
  const config = PORTAL_NAVS[portal];
  const accent = portal === "hent" ? theme.deep : theme.brand;
  // HEMP's tab labels match the executive dashboard's navy exactly.
  const tabAccent = portal === "hemp" ? "#042C53" : accent;
  const activeHref = resolveActiveHref(pathname, config.items.map(i => i.href), config.rootHref);

  // Route changes close the portal switcher.
  useEffect(() => {
    setSwitchOpen(false);
  }, [pathname]);

  // Read the signed-in user's role, to decide which portals the switcher offers.
  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      if (active) setEmail(user.email ?? null);
      const { data } = await supabase.from("profiles").select("role, dashboards, alu_chii").eq("id", user.id).maybeSingle();
      if (active) setAluChii(canOpenAluChii(user.email, data?.alu_chii));
      if (active && isRole(data?.role)) { setRole(data.role); setCustom(data.dashboards ?? null); }
    })();
    return () => { active = false; };
  }, []);

  const activeLabel = config.items.find(i => i.href === activeHref)?.label ?? config.items[0].label;
  // Everyone gets the public dashboards; HM and ALU-CHII only for signed-in accounts allowed to open them.
  const openable = new Set<DashboardCode>([...PUBLIC_DASHBOARDS, ...dashboardsFor(role, custom)]);
  const switchChoices = SWITCH_TO.filter(c => c.portal !== portal && openable.has(c.code)
    && (c.portal !== "alu" || aluChii));
  const signedIn = !!email;
  // Accounts, roles and sign-ins: only the accounts in CONTROL_PANEL_USERS.
  const controlPanel = canOpenControlPanel(role, email) ? [{ label: "Control Panel", desc: "Accounts & sign-ins", href: "/admin" }] : [];

  return (
    <div data-export-ignore className="border-b border-gray-200 sticky top-0 z-50" style={{ backgroundColor: "var(--bg-surface)", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center h-14 xl:h-16 gap-2 sm:gap-3">

        {/* Wordmark */}
        <Link href={config.rootHref} className="flex items-center gap-2.5 flex-shrink-0 group min-h-[40px]">
          {portal === "hemp" ? (
            <span className="flex flex-col gap-0.5" style={{ color: accent }}>
              <span className="flex items-center gap-1">
                <span className="text-[22px] font-semibold tracking-tight leading-none">HEMP</span>
                <span className="flex flex-col" style={{ lineHeight: 1.05, opacity: 0.7 }}>
                  <span className="text-[7px] font-medium tracking-tight whitespace-nowrap">HEALTH</span>
                  <span className="text-[7px] font-medium tracking-tight whitespace-nowrap">EMPLOYMENT</span>
                </span>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5" style={{ color: accent }}>
              <span className="text-[30px] font-semibold tracking-tight leading-none">{config.wordmark}</span>
              <span className="flex flex-col" style={{ lineHeight: 1.05, opacity: 0.7 }}>
                {config.wordmarkLines.map(line => (
                  <span key={line} className="text-[9px] font-medium tracking-tight whitespace-nowrap">{line}</span>
                ))}
              </span>
            </span>
          )}
        </Link>

        <div className="h-6 w-px bg-gray-200 flex-shrink-0" />

        {/* Phones: the page you are on (the tabs live in the bottom bar) */}
        <p className="xl:hidden min-w-0 flex-1 truncate text-[13px] font-extrabold" style={{ color: tabAccent }}>{activeLabel}</p>

        {/* Tabs — full row once there's room for the longest portal's items, collapses to a hamburger menu below */}
        <nav data-tour="tabs" className="hidden xl:flex items-stretch justify-center flex-1 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {config.items.map(({ label, href }) => {
            const isActive = href === activeHref;
            return (
              <Link
                key={href}
                href={href}
                className="relative flex flex-col items-center justify-center px-2 h-16 transition-colors group flex-shrink-0"
                style={{ color: isActive ? tabAccent : `${tabAccent}80` }}
              >
                {!isActive && (
                  <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ backgroundColor: "var(--bg-surface-raised)" }} />
                )}
                <span className="relative text-[11px] font-bold leading-tight whitespace-nowrap">{label}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-[2.5px] rounded-t-full" style={{ backgroundColor: tabAccent }} />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-1.5 flex-shrink-0 ml-auto">

          <button
            title="Download this dashboard as PNG"
            onClick={() => downloadDashboard(document.title || "dashboard")}
            className="hidden xl:flex items-center justify-center w-7 h-7 rounded-md border transition-colors flex-shrink-0"
            style={{ borderColor: "var(--border-default)", color: "var(--text-muted)", backgroundColor: "var(--bg-surface)" }}
          >
            <Download size={12} />
          </button>

          {/* Guide to the dashboards (same pop-up as the sign-in page) */}
          <button
            data-tour="guide"
            title="Guide to the dashboards"
            onClick={() => setGuideOpen(true)}
            className="hidden xl:flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border font-medium transition-colors flex-shrink-0"
            style={{ borderColor: "var(--border-default)", color: "var(--text-muted)", backgroundColor: "var(--bg-surface)" }}
          >
            <BookOpen size={10} />
            Guide
          </button>

          {/* Portals menu: other dashboards, plus the Control Panel and Logout for signed-in admins. */}
          {(
            <div className="relative flex-shrink-0" ref={switchRef}>
              <button
                onClick={() => setSwitchOpen(v => !v)}
                className="hidden xl:flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border font-medium transition-colors"
                style={{ borderColor: "var(--border-default)", color: "var(--text-muted)", backgroundColor: "var(--bg-surface)" }}
              >
                <LayoutGrid size={10} />
                Portals
                <ChevronDown size={9} style={{ transform: switchOpen ? "rotate(180deg)" : "none" }} />
              </button>
              {switchOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl border border-gray-100 shadow-lg overflow-hidden z-50">
                  {switchChoices.length > 0 && <div className="px-3 py-2 border-b border-gray-50">
                    <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-gray-400">Switch Portal</p>
                  </div>}
                  {switchChoices.map(c => (
                    <Link key={c.label} href={PORTAL_NAVS[c.portal].rootHref} onClick={() => setSwitchOpen(false)}
                      className="flex items-center px-3 py-2.5 hover:bg-gray-50 transition-colors">
                      <div>
                        <p className="text-[12px] font-bold text-gray-900 leading-none">{c.label}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{c.desc}</p>
                      </div>
                    </Link>
                  ))}
                  {controlPanel.map(c => (
                    <Link key={c.label} href={c.href} onClick={() => setSwitchOpen(false)}
                      className="flex items-center px-3 py-2.5 hover:bg-gray-50 transition-colors border-t border-gray-100">
                      <div>
                        <p className="text-[12px] font-bold text-gray-900 leading-none">{c.label}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{c.desc}</p>
                      </div>
                    </Link>
                  ))}
                  {/* Logout: only for signed-in (Control Panel) accounts */}
                  {signedIn && <Link href="/sign-in" onClick={e => { e.preventDefault(); setSwitchOpen(false); signOutToSignIn(); }}
                    className={`flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 transition-colors${switchChoices.length + controlPanel.length > 0 ? " border-t border-gray-100" : ""}`}>
                    <LogOut size={12} className="text-gray-500 flex-shrink-0" />
                    <p className="text-[12px] font-bold text-gray-900 leading-none">Logout</p>
                  </Link>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Phones: Program Manager style bottom tab bar with a "More" sheet */}
      <MobileTabBar
        tabs={config.items}
        activeLabel={activeLabel}
        portals={[
          ...switchChoices.map(c => ({ label: c.label, desc: c.desc, href: PORTAL_NAVS[c.portal].rootHref, color: getPortalTheme(c.portal).brand })),
          ...controlPanel.map(c => ({ ...c, color: "#102C5E" })),
        ]}
        onDownload={() => downloadDashboard(document.title || "dashboard")}
        onSignOut={signedIn ? () => signOutToSignIn() : undefined}
        onGuide={() => setGuideOpen(true)}
      />
      <DashboardGuide open={guideOpen} onOpenChange={setGuideOpen} />
      <DashboardTour />
    </div>
  );
}

/** Longest matching href wins, so nested routes don't light up the root tab. */
function resolveActiveHref(pathname: string, hrefs: string[], rootHref: string): string {
  const matches = hrefs
    .filter(href => href !== rootHref && pathname.startsWith(href))
    .sort((a, b) => b.length - a.length);
  return matches[0] ?? rootHref;
}

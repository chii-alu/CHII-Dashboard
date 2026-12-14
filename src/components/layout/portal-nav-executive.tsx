"use client";
import { downloadDashboard } from "@/lib/download-dashboard";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutGrid, ChevronDown, Download, LogOut, Sun, Moon, BookOpen } from "lucide-react";
import { DashboardGuide } from "@/components/auth/dashboard-guide";
import { DashboardTour } from "@/components/layout/dashboard-tour";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { signOutToSignIn } from "@/lib/sign-out";
import { createClient } from "@/lib/supabase-client";
import { canOpenAluChii } from "@/lib/alu-chii-access";
import { canOpenControlPanel, dashboardsFor, isRole, PUBLIC_DASHBOARDS, type DashboardCode } from "@/lib/access";

const NAVY = "#042C53";

export const IMPACT_TABS = [
  { label: "At a Glance",                 href: "/executive/at-a-glance",      color: "#0891B2", bg: "#ECFEFF" },
  { label: "Outreach",                    href: "/executive/outreach",         color: "#0D9488", bg: "#F0FDFA" },
  { label: "Youth in Work",               href: "/executive/youth-in-work",    color: "#0EA5E9", bg: "#F0F9FF" },
  { label: "Wage Employment",             href: "/executive/wage-employment",  color: "#F59E0B", bg: "#FFFBEB" },
  { label: "Entrepreneurship",            href: "/executive/entrepreneurship", color: "#7C3AED", bg: "#F5F3FF" },
  { label: "Further Education",           href: "/executive/further-education", color: "#10B981", bg: "#ECFDF5" },
  { label: "Impact Reports",              href: "/executive/reports",          color: "#2563EB", bg: "#EFF6FF" },
  { label: "Impact Stories",              href: "/executive/stories",          color: "#EA580C", bg: "#FFF7ED" },
] as const;

// HM is left out of the Executive view for now. `code` is the dashboard the signed-in role must
// be allowed to open; ALU-CHII has its own list of accounts (ALU_CHII_USERS).
const PORTAL_LINKS = [
  { label: "Executive", desc: "Executive Dashboard",    href: "/executive",     color: "#0891B2", bg: "#ECFEFF", code: "EXEC" },
  { label: "HEMP", desc: "Employment Pillar",       href: "/hemp",          color: "#0D9488", bg: "#F0FDFA", code: "HEMP" },
  { label: "HENT", desc: "Entrepreneurship Pillar", href: "/hent/at-a-glance", color: "#7C3AED", bg: "#F5F3FF", code: "HENT" },
  { label: "HECO", desc: "Ecosystems Pillar",       href: "/heco",          color: "#2563EB", bg: "#EFF6FF", code: "HECO" },
  { label: "ALU-CHII", desc: "Leadership Overview", href: "/alu-chii/at-a-glance", color: "#1E3A8A", bg: "#EEF2FF", code: null },
  // Accounts, roles and sign-ins: only the accounts in CONTROL_PANEL_USERS.
  { label: "Control Panel", desc: "Accounts & sign-ins", href: "/admin", color: "#102C5E", bg: "#EEF2FF", code: "ADMIN" },
] as const;

export type ImpactTabLabel = typeof IMPACT_TABS[number]["label"];

function getActiveTab(pathname: string): ImpactTabLabel {
  if (pathname.startsWith("/executive/at-a-glance"))      return "At a Glance";
  if (pathname.startsWith("/executive/outreach"))         return "Outreach";
  if (pathname.startsWith("/executive/youth-in-work"))    return "Youth in Work";
  if (pathname.startsWith("/executive/wage-employment"))  return "Wage Employment";
  if (pathname.startsWith("/executive/entrepreneurship")) return "Entrepreneurship";
  if (pathname.startsWith("/executive/further-education")) return "Further Education";
  if (pathname.startsWith("/executive/reports"))          return "Impact Reports";
  if (pathname.startsWith("/executive/stories"))          return "Impact Stories";
  return "At a Glance";
}

type NavTab = { label: string; href: string };

/** Executive navigation. Pass `tabs` and `logoHref` to use the same bar for another dashboard (ALU-CHII). `showPortals` hides the Portals switcher; `guide={false}` hides the dashboard guide. */
/** `wordmark` (e.g. the Control Panel) shows a HEMP-style wordmark on phones in place of the logo and portal label. */
export default function ImpactNav({ tabs = IMPACT_TABS, logoHref = "/executive", showPortals = true, wordmark, guide = true }: { tabs?: readonly NavTab[]; logoHref?: string; showPortals?: boolean; wordmark?: { name: string; lines: readonly string[] }; guide?: boolean } = {}) {
  const [guideOpen, setGuideOpen] = useState(false);
  const pathname    = usePathname();
  // Portals are listed only when the account may open them: by role, and ALU-CHII only for
  // the accounts in ALU_CHII_USERS.
  const [aluChii, setAluChii] = useState(false);
  // Everyone gets the public dashboards; signed-in accounts add their role's (HM is not in this list).
  const [allowed, setAllowed] = useState<DashboardCode[]>(PUBLIC_DASHBOARDS);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("role, dashboards, alu_chii").eq("id", user.id).maybeSingle();
      if (!active) return;
      setSignedIn(true);
      setAluChii(canOpenAluChii(user.email, data?.alu_chii));
      setAllowed(Array.from(new Set([...PUBLIC_DASHBOARDS, ...dashboardsFor(isRole(data?.role) ? data.role : null, data?.dashboards)])));
      setIsAdmin(canOpenControlPanel(isRole(data?.role) ? data.role : null, user.email));
    })();
    return () => { active = false; };
  }, []);
  // The Portals list leaves out the portal you are already in.
  const otherPortals = PORTAL_LINKS.filter(p => !pathname.startsWith("/" + p.href.split("/")[1])
    && (p.code === null ? aluChii : p.code === "ADMIN" ? isAdmin : allowed.includes(p.code)));
  const activeLabel = tabs === IMPACT_TABS
    ? getActiveTab(pathname)
    : ([...tabs].filter(t => pathname.startsWith(t.href)).sort((a, b) => b.href.length - a.href.length)[0]?.label ?? tabs[0].label);
  const portalName = logoHref.startsWith("/alu-chii") ? "ALU-CHII" : "Executive";
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const toggleTheme = () => {
    setDark(!dark);
    if (!dark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.setAttribute("data-theme", "light");
    }
  };

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  return (
    <div data-export-ignore className="bg-white border-b border-gray-200 sticky top-0 z-50" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center h-14 xl:h-16 gap-2 sm:gap-3">

        {/* Logo */}
        <Link href={logoHref} className="flex items-center gap-2.5 flex-shrink-0 group min-h-[40px]">
          {wordmark && (
            // Phones: the same wordmark layout as the HEMP nav (name + two small lines).
            <span className="xl:hidden flex items-center gap-1" style={{ color: NAVY }}>
              <span className="text-[22px] font-semibold tracking-tight leading-none">{wordmark.name}</span>
              <span className="flex flex-col" style={{ lineHeight: 1.05, opacity: 0.7 }}>
                {wordmark.lines.map(line => (
                  <span key={line} className="text-[7px] font-medium tracking-tight whitespace-nowrap">{line}</span>
                ))}
              </span>
            </span>
          )}
          <img src="/logos/CHII Logo (CLR).png" alt="CHII" width={24} height={24}
            className={wordmark ? "hidden xl:block" : undefined}
            style={{ height: 24, width: "auto", objectFit: "contain" }} />
        </Link>

        {/* Divider */}
        <div className="h-6 w-px bg-gray-200 flex-shrink-0" />

        {/* Phones: the portal and page you are on (the tabs live in the bottom bar) */}
        {wordmark ? (
          <p className="xl:hidden min-w-0 flex-1 truncate text-[13px] font-extrabold" style={{ color: NAVY }}>{activeLabel}</p>
        ) : (
          <div className="xl:hidden min-w-0 flex-1 leading-tight">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400 truncate">{portalName}</p>
            <p className="text-[13px] font-extrabold truncate" style={{ color: NAVY }}>{activeLabel}</p>
          </div>
        )}

        {/* Tab navigation — full row once there's room for all tabs, collapses to a hamburger menu below */}
        <nav data-tour="tabs" className="hidden xl:flex items-stretch justify-center flex-1 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {tabs.map((tab) => {
            const isActive = tab.label === activeLabel;
            return (
              <Link
                key={tab.label}
                href={tab.href}
                className="relative flex flex-col items-center justify-center px-2.5 sm:px-3 h-16 transition-colors group flex-shrink-0"
                style={{ color: isActive ? NAVY : "rgba(4,44,83,0.45)" }}
              >
                {!isActive && (
                  <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ backgroundColor: "#F1F5F9" }} />
                )}
                <span className="relative text-[12px] font-bold leading-tight whitespace-nowrap">{tab.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-[2.5px] rounded-t-full"
                    style={{ backgroundColor: NAVY }} />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right-aligned control group */}
        <div className="flex items-center gap-1.5 flex-shrink-0 ml-auto">

        {/* Hamburger — mobile/tablet only */}

        {/* Export */}
        <button
          title="Download this dashboard as PNG"
            onClick={() => downloadDashboard(document.title || "dashboard")}
          className="hidden xl:flex items-center justify-center w-7 h-7 rounded-md border transition-colors flex-shrink-0"
          style={{ borderColor: "#E5E7EB", color: "#6B7280", backgroundColor: "white" }}
        >
          <Download size={12} />
        </button>

        {guide && (<>{/* Guide to the dashboards (same pop-up as the sign-in page) */}
        <button
          data-tour="guide"
            title="Guide to the dashboards"
          onClick={() => setGuideOpen(true)}
          className="hidden xl:flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border font-medium transition-colors flex-shrink-0"
          style={{ borderColor: "#E5E7EB", color: "#6B7280", backgroundColor: "white" }}
        >
          <BookOpen size={10} />
          Guide
        </button></>)}

        {/* Portals dropdown */}
        {/* Portals menu: other dashboards, plus Logout for signed-in (Control Panel) accounts. */}
        {(() => { const switching = showPortals && otherPortals.length > 0; if (!switching && !signedIn) return null; return (
        <div className="relative flex-shrink-0" ref={ref}>
          <button
            onClick={() => setOpen((v) => !v)}
            className="hidden xl:flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border font-medium transition-colors"
            style={{
              borderColor: open ? "#9CA3AF" : "#E5E7EB",
              color: open ? "#111827" : "#6B7280",
              backgroundColor: open ? "#F9FAFB" : "white",
            }}
          >
            <LayoutGrid size={10} />
            Portals
            <ChevronDown size={9} className="transition-transform" style={{ transform: open ? "rotate(180deg)" : "none" }} />
          </button>

          {open && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl border border-gray-100 shadow-lg overflow-hidden z-50">
              {switching && <div className="px-3 py-2 border-b border-gray-50">
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-gray-400">Switch Portal</p>
              </div>}
              {switching && otherPortals.map((p) => (
                <Link
                  key={p.label}
                  href={p.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center px-3 py-2.5 hover:bg-gray-50 transition-colors"
                >
                  <div>
                    <p className="text-[12px] font-bold text-gray-900 leading-none">{p.label}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{p.desc}</p>
                  </div>
                </Link>
              ))}

              {/* Logout: only for signed-in (Control Panel) accounts */}
              {signedIn && <Link
                href="/sign-in"
                onClick={e => { e.preventDefault(); setOpen(false); signOutToSignIn(); }}
                className={`flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 transition-colors${switching ? " border-t border-gray-50" : ""}`}
              >
                <LogOut size={12} className="text-gray-500 flex-shrink-0" />
                <p className="text-[12px] font-bold text-gray-900 leading-none">Logout</p>
              </Link>}
            </div>
          )}
        </div>
        ); })()}

        </div>
      </div>

      {/* Phones: Program Manager style bottom tab bar with a "More" sheet */}
      <MobileTabBar
        tabs={tabs}
        activeLabel={activeLabel}
        portals={showPortals ? otherPortals : []}
        onDownload={() => downloadDashboard(document.title || "dashboard")}
        onSignOut={signedIn ? () => signOutToSignIn() : undefined}
        onGuide={guide ? () => setGuideOpen(true) : undefined}
      />
      {guide && <DashboardGuide open={guideOpen} onOpenChange={setGuideOpen} />}
      {guide && <DashboardTour />}
    </div>
  );
}

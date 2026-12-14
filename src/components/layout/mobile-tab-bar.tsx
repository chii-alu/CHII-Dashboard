"use client";
// Phones only (below md): the Program Manager's mobile navigation.
//  - A fixed bottom tab bar with the first four tabs and "More".
//  - "More" opens a bottom sheet with every tab, the portal switcher, the dashboard guide, download, theme and sign out.
// The page gets bottom padding while the bar is shown (body.chii-has-tabbar in globals.css).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Megaphone, Briefcase, Wallet, Rocket, GraduationCap, FileText, BookOpen,
  MoreHorizontal, ChevronRight, Download, LogOut, Sun, Moon, X, Circle, Users, Globe2, BarChart3,
  Presentation, CalendarDays, Lightbulb, Image as ImageIcon, Map as MapIcon, Building2,
  Zap, Handshake, Landmark, Stethoscope, FlaskConical, UserPlus, LifeBuoy, ClipboardCheck, ShieldCheck, ScrollText,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "@/hooks/use-theme";

const NAVY = "#042C53";

type Tab = { label: string; href: string };
type Portal = { label: string; desc: string; href: string; color?: string };

/** An icon for a tab, picked from its name so new tabs still get a sensible one. */
function iconFor(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (l.includes("glance")) return LayoutDashboard;
  if (l.includes("control panel")) return ShieldCheck;
  if (l === "logs" || l.includes("log")) return ScrollText;
  if (l.includes("onboarding")) return UserPlus;
  if (l.includes("mission support")) return LifeBuoy;
  if (l.includes("training")) return GraduationCap;
  if (l.includes("experiential")) return Lightbulb;
  if (l.includes("progress")) return ClipboardCheck;
  if (l.includes("fellowship")) return Landmark;
  if (l.includes("expert") || l.includes("residence")) return Stethoscope;
  if (l.includes("research")) return FlaskConical;
  if (l.includes("overview")) return BarChart3;
  if (l.includes("funding") || l.includes("capital")) return Wallet;
  if (l.includes("incubator")) return Lightbulb;
  if (l.includes("masterclass")) return GraduationCap;
  if (l.includes("hackathon")) return Zap;
  if (l.includes("mentor")) return Users;
  if (l.includes("network")) return Handshake;
  if (l.includes("workshop")) return Presentation;
  if (l.includes("event")) return CalendarDays;
  if (l.includes("internship")) return Building2;
  if (l === "sie" || l.includes("innovation")) return Lightbulb;
  if (l.includes("course")) return GraduationCap;
  if (l.includes("gallery")) return ImageIcon;
  if (l === "map") return MapIcon;
  if (l.includes("outreach")) return Megaphone;
  if (l.includes("youth") || l.includes("work")) return Briefcase;
  if (l.includes("wage") || l.includes("employ")) return Wallet;
  if (l.includes("entrepreneur") || l.includes("venture")) return Rocket;
  if (l.includes("education") || l.includes("learn")) return GraduationCap;
  if (l.includes("report")) return FileText;
  if (l.includes("stor")) return BookOpen;
  if (l.includes("people") || l.includes("staff") || l.includes("team")) return Users;
  if (l.includes("country") || l.includes("reach") || l.includes("map")) return Globe2;
  if (l.includes("finance") || l.includes("budget") || l.includes("metric")) return BarChart3;
  return Circle;
}

/** Short tab-bar label: the first word for long names ("Youth in Work" stays, "Entrepreneurship" → "Ventures"). */
function shortLabel(label: string) {
  if (label === "Entrepreneurship") return "Ventures";
  if (label === "Further Education") return "Education";
  if (label === "Youth in Work") return "Youth";
  if (label === "Venture Funding") return "Funding";
  if (label === "Public Sector Fellowship") return "Fellowship";
  if (label === "Onboarding & Orientation") return "Onboarding";
  if (label === "Mission Support") return "Support";
  if (label === "Training & Capacity") return "Training";
  if (label === "Mentorship & Guidance") return "Mentorship";
  if (label === "Experiential Learning") return "Learning";
  if (label === "Research & Innovation") return "Research";
  if (label === "Progress Monitoring") return "Progress";
  if (label === "Health Expert in Residence Programme") return "Experts";
  if (label === "Research Activities") return "Research";
  if (label === "Executive Courses") return "Courses";
  return label.length > 13 ? label.split(" ")[0] : label;
}

export function MobileTabBar({
  tabs,
  activeLabel,
  portals,
  onDownload,
  onSignOut,
  onGuide,
}: {
  tabs: readonly Tab[];
  activeLabel: string;
  portals: readonly Portal[];
  onDownload: () => void;
  /** Left out when no one is signed in (the dashboards are public). */
  onSignOut?: () => void;
  /** Opens the dashboard guide (left out where the guide isn't offered). */
  onGuide?: () => void;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [dark, toggleTheme] = useTheme();
  const primary = tabs.slice(0, 4);
  const activeInMore = !primary.some(t => t.label === activeLabel);

  // Room for the bar at the foot of every page while it is mounted.
  useEffect(() => {
    document.body.classList.add("chii-has-tabbar");
    return () => document.body.classList.remove("chii-has-tabbar");
  }, []);
  useEffect(() => setMoreOpen(false), [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [moreOpen]);

  return (
    <>
      {/* Bottom bar: the desktop tab style turned on its side. Navy active tab with the same
          2.5px bar (on top here), muted navy for the rest. */}
      <nav
        aria-label="Dashboard sections"
        data-tour="tabs-mobile"
        className="xl:hidden fixed inset-x-0 bottom-0 z-40 border-t"
        style={{ backgroundColor: "var(--bg-surface, #fff)", borderColor: "var(--border-default, #E5E7EB)", boxShadow: "0 -1px 3px rgba(0,0,0,0.06)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5">
          {primary.map(t => (
            <BottomLink key={t.label} href={t.href} label={shortLabel(t.label)} Icon={iconFor(t.label)} active={t.label === activeLabel} />
          ))}
          <TabButton data-tour="more" onClick={() => setMoreOpen(true)} label={activeInMore ? shortLabel(activeLabel) : "More"} Icon={MoreHorizontal}
            active={activeInMore || moreOpen} aria-haspopup="dialog" aria-expanded={moreOpen} />
        </div>
      </nav>

      {/* "More" sheet, built from the dashboard's own pieces: section header, card tiles, the Portals list */}
      <div className="xl:hidden fixed inset-0 z-[60]" style={{ pointerEvents: moreOpen ? "auto" : "none" }} aria-hidden={!moreOpen}>
        <div onClick={() => setMoreOpen(false)} className="absolute inset-0 transition-opacity duration-200"
          style={{ backgroundColor: "rgba(4,20,45,0.45)", opacity: moreOpen ? 1 : 0 }} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More"
          className="absolute inset-x-0 bottom-0 flex max-h-[88%] flex-col transition-transform duration-300"
          style={{
            backgroundColor: "var(--bg-page, #F8FAFC)",
            borderRadius: "14px 14px 0 0",
            boxShadow: "0 -8px 32px rgba(4,20,45,0.18)",
            transform: moreOpen ? "translateY(0)" : "translateY(105%)",
            transitionTimingFunction: "cubic-bezier(0.32,0.72,0,1)",
            paddingBottom: "max(env(safe-area-inset-bottom), 14px)",
          }}
        >
          <span className="mx-auto mt-2 block h-1 w-9 rounded-full" style={{ backgroundColor: "#D1D5DB" }} />
          <div className="flex items-center justify-between px-4 pt-3 pb-3">
            <SectionTitle>All sections</SectionTitle>
            <button onClick={() => setMoreOpen(false)} aria-label="Close" className="flex h-7 w-7 items-center justify-center rounded-md border"
              style={{ borderColor: "var(--border-default, #E5E7EB)", color: NAVY, backgroundColor: "var(--bg-surface, #fff)" }}>
              <X size={14} />
            </button>
          </div>

          <div className="overflow-y-auto px-4 pb-1">
            {/* Section tiles: the KPI card look (white, navy left edge, uppercase label) */}
            <div className="grid grid-cols-2 gap-2">
              {tabs.map(t => {
                const Icon = iconFor(t.label);
                const active = t.label === activeLabel;
                return (
                  <Link key={t.label} href={t.href} onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 px-3"
                    style={{
                      height: 46, borderRadius: 10, backgroundColor: active ? "#EFF6FF" : "var(--bg-surface, #fff)",
                      border: "1px solid var(--border-subtle, #E5E7EB)", borderLeft: `4px solid ${active ? NAVY : "rgba(4,44,83,0.18)"}`,
                      boxShadow: "0 1px 3px rgba(0,0,0,0.06)", color: NAVY,
                    }}>
                    <Icon size={15} strokeWidth={2.2} />
                    <span className="truncate" style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em" }}>{t.label}</span>
                  </Link>
                );
              })}
            </div>

            {portals.length > 0 && (
              <div className="mt-4">
                <Eyebrow>Switch portal</Eyebrow>
                <List>
                  {portals.map(p => (
                    <Link key={p.label} href={p.href} onClick={() => setMoreOpen(false)} className="flex items-center justify-between px-3 py-2.5">
                      <span>
                        <span className="block text-[12px] font-bold leading-none" style={{ color: "var(--text-primary, #111827)" }}>{p.label}</span>
                        <span className="block text-[10px] mt-1" style={{ color: "var(--text-muted, #9CA3AF)" }}>{p.desc}</span>
                      </span>
                      <ChevronRight size={14} color="#9CA3AF" />
                    </Link>
                  ))}
                </List>
              </div>
            )}

            <div className="mt-4">
              <Eyebrow>Account</Eyebrow>
              <List>
                {onGuide && <ActionRow onClick={() => { setMoreOpen(false); onGuide(); }} Icon={BookOpen} label="Guide to the dashboards" />}
                <ActionRow onClick={() => { setMoreOpen(false); onDownload(); }} Icon={Download} label="Download this page" />
                <ActionRow onClick={toggleTheme} Icon={dark ? Sun : Moon} label={dark ? "Light mode" : "Dark mode"} />
                {onSignOut && <ActionRow onClick={() => { setMoreOpen(false); onSignOut(); }} Icon={LogOut} label="Logout" />}
              </List>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/** Section header used across the dashboard: navy accent bar + uppercase title. */
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span style={{ width: 3, height: 16, borderRadius: 999, backgroundColor: NAVY }} />
      <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: NAVY, lineHeight: 1.2 }}>{children}</p>
    </div>
  );
}

/** Small grey heading, as in the desktop Portals dropdown ("SWITCH PORTAL"). */
function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: "#9CA3AF" }}>{children}</p>;
}

function List({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden divide-y" style={{ borderRadius: 10, border: "1px solid var(--border-subtle, #E5E7EB)", backgroundColor: "var(--bg-surface, #fff)", boxShadow: "0 1px 3px rgba(0,0,0,0.06)", borderColor: "var(--border-subtle, #E5E7EB)" }}>
      {children}
    </div>
  );
}

function ActionRow({ onClick, Icon, label }: { onClick: () => void; Icon: LucideIcon; label: string }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left" style={{ borderColor: "var(--border-subtle, #F3F4F6)" }}>
      <Icon size={13} color="#6B7280" />
      <span className="text-[12px] font-bold" style={{ color: "var(--text-primary, #111827)" }}>{label}</span>
    </button>
  );
}

const INACTIVE = "rgba(4,44,83,0.45)";

function TabInner({ label, Icon, active }: { label: string; Icon: LucideIcon; active: boolean }) {
  return (
    <>
      {active && <span className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b-full" style={{ backgroundColor: NAVY }} />}
      <Icon size={19} strokeWidth={active ? 2.3 : 2} />
      <span className="max-w-full truncate px-1" style={{ fontSize: 10.5, fontWeight: 700, lineHeight: 1 }}>{label}</span>
    </>
  );
}

function BottomLink({ href, label, Icon, active }: { href: string; label: string; Icon: LucideIcon; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className="relative flex h-14 flex-col items-center justify-center gap-1" style={{ color: active ? NAVY : INACTIVE }}>
      <TabInner label={label} Icon={Icon} active={active} />
    </Link>
  );
}

function TabButton({ onClick, label, Icon, active, ...aria }: { onClick: () => void; label: string; Icon: LucideIcon; active: boolean } & React.AriaAttributes) {
  return (
    <button onClick={onClick} {...aria}
      className="relative flex h-14 flex-col items-center justify-center gap-1" style={{ color: active ? NAVY : INACTIVE }}>
      <TabInner label={label} Icon={Icon} active={active} />
    </button>
  );
}

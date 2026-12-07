"use client";
// Phones only (below md): the Program Manager's mobile navigation.
//  - A fixed bottom tab bar with the first four tabs and "More".
//  - "More" opens a bottom sheet with every tab, the portal switcher, download, theme and sign out.
// The page gets bottom padding while the bar is shown (body.chii-has-tabbar in globals.css).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Megaphone, Briefcase, Wallet, Rocket, GraduationCap, FileText, BookOpen,
  MoreHorizontal, LayoutGrid, Download, LogOut, Sun, Moon, X, Circle, Users, Globe2, BarChart3,
  Presentation, CalendarDays, Lightbulb, Image as ImageIcon, Map as MapIcon, Building2,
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
  return label.length > 13 ? label.split(" ")[0] : label;
}

export function MobileTabBar({
  tabs,
  activeLabel,
  portals,
  onDownload,
  onSignOut,
}: {
  tabs: readonly Tab[];
  activeLabel: string;
  portals: readonly Portal[];
  onDownload: () => void;
  onSignOut: () => void;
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
      <nav
        aria-label="Dashboard sections"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 backdrop-blur"
        style={{ backgroundColor: "rgba(255,255,255,0.95)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5">
          {primary.map(t => (
            <BottomLink key={t.label} href={t.href} label={shortLabel(t.label)} Icon={iconFor(t.label)} active={t.label === activeLabel} />
          ))}
          <button
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className="flex h-16 flex-col items-center justify-center gap-1"
            style={{ color: activeInMore || moreOpen ? NAVY : "#6B7280" }}
          >
            <Pill active={activeInMore || moreOpen}><MoreHorizontal size={20} strokeWidth={2.2} /></Pill>
            <span className="text-[11px] font-semibold leading-none">{activeInMore ? shortLabel(activeLabel) : "More"}</span>
          </button>
        </div>
      </nav>

      {/* "More" bottom sheet */}
      <div
        className="md:hidden fixed inset-0 z-[60]"
        style={{ pointerEvents: moreOpen ? "auto" : "none" }}
        aria-hidden={!moreOpen}
      >
        <div
          onClick={() => setMoreOpen(false)}
          className="absolute inset-0 transition-opacity duration-200"
          style={{ backgroundColor: "rgba(4,20,45,0.45)", opacity: moreOpen ? 1 : 0 }}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More"
          className="absolute inset-x-0 bottom-0 flex max-h-[88%] flex-col rounded-t-2xl bg-white shadow-2xl transition-transform duration-300"
          style={{
            transform: moreOpen ? "translateY(0)" : "translateY(105%)",
            transitionTimingFunction: "cubic-bezier(0.32,0.72,0,1)",
            paddingBottom: "max(env(safe-area-inset-bottom), 16px)",
          }}
        >
          <button onClick={() => setMoreOpen(false)} aria-label="Close" className="mx-auto mt-2.5 block h-1.5 w-10 rounded-full bg-gray-300" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <p className="text-[15px] font-extrabold" style={{ color: NAVY }}>All sections</p>
            <button onClick={() => setMoreOpen(false)} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600">
              <X size={16} />
            </button>
          </div>

          <div className="overflow-y-auto px-4 pb-2">
            <div className="grid grid-cols-3 gap-2">
              {tabs.map(t => {
                const Icon = iconFor(t.label);
                const active = t.label === activeLabel;
                return (
                  <Link
                    key={t.label}
                    href={t.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center"
                    style={{ borderColor: active ? NAVY : "#E5E7EB", backgroundColor: active ? "#EFF6FF" : "white", color: active ? NAVY : "#374151" }}
                  >
                    <Icon size={20} strokeWidth={2} />
                    <span className="text-[11.5px] font-bold leading-tight">{t.label}</span>
                  </Link>
                );
              })}
            </div>

            {portals.length > 0 && (
              <div className="mt-4">
                <p className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">Switch portal</p>
                <div className="overflow-hidden rounded-xl border border-gray-200">
                  {portals.map((p, i) => (
                    <Link
                      key={p.label}
                      href={p.href}
                      onClick={() => setMoreOpen(false)}
                      className="flex items-center gap-3 px-3 py-3"
                      style={{ borderTop: i ? "1px solid #F3F4F6" : "none" }}
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: p.color ?? NAVY, color: "white" }}>
                        <LayoutGrid size={15} />
                      </span>
                      <span>
                        <span className="block text-[13px] font-bold text-gray-900 leading-none">{p.label}</span>
                        <span className="block text-[11px] text-gray-500 mt-1">{p.desc}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2">
              <SheetAction onClick={() => { setMoreOpen(false); onDownload(); }} Icon={Download} label="Download" />
              <SheetAction onClick={toggleTheme} Icon={dark ? Sun : Moon} label={dark ? "Light mode" : "Dark mode"} />
              <SheetAction onClick={() => { setMoreOpen(false); onSignOut(); }} Icon={LogOut} label="Sign out" danger />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Pill({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className="flex h-7 w-12 items-center justify-center rounded-full transition-colors"
      style={{ backgroundColor: active ? "#DBEAFE" : "transparent" }}
    >
      {children}
    </span>
  );
}

function BottomLink({ href, label, Icon, active }: { href: string; label: string; Icon: LucideIcon; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="flex h-16 flex-col items-center justify-center gap-1"
      style={{ color: active ? NAVY : "#6B7280" }}
    >
      <Pill active={active}><Icon size={20} strokeWidth={active ? 2.4 : 2} /></Pill>
      <span className={`text-[11px] leading-none ${active ? "font-extrabold" : "font-semibold"}`}>{label}</span>
    </Link>
  );
}

function SheetAction({ onClick, Icon, label, danger }: { onClick: () => void; Icon: LucideIcon; label: string; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-gray-50 px-2 py-3"
      style={{ color: danger ? "#B42318" : "#374151" }}
    >
      <Icon size={18} />
      <span className="text-[11.5px] font-bold">{label}</span>
    </button>
  );
}

"use client";
// "Guide to the dashboards": on the sign-in page a link opens it; on the dashboards the top bar (and the phone
// "More" sheet) opens it on the dashboard you are in. A pop-up describing each dashboard
// (Executive, HEMP, HENT, HECO, HM, ALU-CHII), its pages, and how to read the pages.
// Admin pages are left out on purpose. Styled like the Executive dashboard: navy header banner with the
// brand art, navy panel bands with the pink tick, and white cards with a navy left edge.
import { useEffect, useRef, useState, type ReactNode } from "react";
import HeaderDesign from "@/components/layout/header-design";
import { START_TOUR_EVENT } from "@/components/layout/dashboard-tour";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { PORTAL_NAVS } from "@/config/navigation";
import { BookOpen, X, LayoutDashboard, Briefcase, Rocket, Landmark, Compass, Building2, Check, ArrowRight,
  LayoutGrid, SlidersHorizontal, MoreHorizontal, BarChart3, CalendarRange, Hourglass, Info, type LucideIcon } from "lucide-react";

const PRIMARY = "#14306B";
const TEXT = "#172B4D";
const SECONDARY = "#5E6C84";
const BORDER = "#E3E0DA";

type Guide = {
  code: string;
  name: string;
  color: string;
  icon: LucideIcon;
  about: string;
  pages: string[];
  points: string[];
};

/** A dashboard's pages, read from its menu so the guide always matches the tabs. */
const tabsOf = (portal: keyof typeof PORTAL_NAVS) => PORTAL_NAVS[portal].items.map(item => item.label);

const GUIDES: Guide[] = [
  {
    code: "Executive",
    name: "Executive Dashboard",
    color: PRIMARY,
    icon: LayoutDashboard,
    about: "The CHII-wide view: reach and outcomes across HEMP, HENT and HECO in one place.",
    pages: ["At a Glance", "Outreach", "Youth in Work", "Wage Employment", "Entrepreneurship", "Further Education", "Impact Reports", "Impact Stories"],
    points: [
      "At a Glance shows a map of where CHII reaches, with the headline numbers for outreach and programme outcomes beside it.",
      "Outreach covers who is reached, including women, refugees and displaced people, and persons with disability.",
      "Youth in Work, Wage Employment, Entrepreneurship and Further Education follow what participants go on to do.",
      "Impact Reports and Impact Stories hold the published reports and participants' stories.",
    ],
  },
  {
    code: "HEMP",
    name: "Health Employment Pillar",
    color: PRIMARY,
    icon: Briefcase,
    about: "Preparing young people for work in health, and connecting them to jobs and internships.",
    pages: tabsOf("hemp"),
    points: [
      "Each page is one programme activity, with its participants, completion and satisfaction.",
      "Internships shows interns, placements, host organisations and employer feedback.",
      "The map shows where participants come from.",
    ],
  },
  {
    code: "HENT",
    name: "Health Entrepreneurship Pillar",
    color: PRIMARY,
    icon: Rocket,
    about: "Supporting health founders and their ventures, from first idea to funding and jobs created.",
    pages: tabsOf("hent"),
    points: [
      "Ventures and Venture Funding follow the portfolio: stage, sector, funding raised and jobs created.",
      "Masterclasses, Hackathons, Mentorship and Exposure & Networking cover the support founders receive.",
      "The map counts ventures by founder nationality (where founders are from), not where the ventures operate.",
    ],
  },
  {
    code: "HECO",
    name: "Health Ecosystems Pillar",
    color: PRIMARY,
    icon: Landmark,
    about: "Strengthening health systems through public-sector leaders, experts, research and executive education.",
    pages: tabsOf("heco"),
    points: [
      "Public Sector Fellowship follows fellows from application to graduation, and their capstone projects.",
      "Health Expert in Residence, Research Activities and Executive Courses show sessions, papers, grants and course participation.",
      "The Innovation Hackathon works on problems brought by public-sector fellows.",
    ],
  },
  {
    code: "HM",
    name: "Health Missions",
    color: PRIMARY,
    icon: Compass,
    about: "Following Health Mission students from onboarding through their missions, training and next steps.",
    pages: tabsOf("hm"),
    points: [
      "Onboarding covers new students each term and the termly census.",
      "Mission Support and Progress Monitoring follow support sessions, mission pathways and mission status.",
      "Training, Mentorship, Research and Experiential Learning show the learning around each mission.",
    ],
  },
  {
    code: "ALU-CHII",
    name: "ALU-CHII Executive Dashboard",
    color: PRIMARY,
    icon: Building2,
    about: "How CHII itself is doing as an organisation: its research, partners, people, funding and reputation.",
    pages: tabsOf("alu"),
    points: [
      "Health Systems: what is changing in health systems, and for whom.",
      "Research and Partnerships: what research is produced and funded, and whether partners move from identified to active.",
      "Talent, Operations and Recognition: capability built, funding secured against the gap, delivery and risks, and how visible CHII is.",
    ],
  },
];

const READING: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: LayoutGrid, title: "Stat cards", body: "The headline numbers at the top of each page. Where a target exists, a bar shows progress, e.g. \"39% of target · 1,473 more to reach 2,400\"." },
  { icon: SlidersHorizontal, title: "Main filter", body: "The Filters button on each page. It changes every chart and card, and the period shown in the header." },
  { icon: BarChart3, title: "Chart filter", body: "The period button at the top right of a chart. It changes only that chart." },
  { icon: CalendarRange, title: "Periods", body: "Cumulative Total is everything to date. You can also pick a year, or a half year (H1 = Jan–Jun, H2 = Jul–Dec)." },
  { icon: Hourglass, title: "In coming data", body: "The number has not been added yet. It is not an error." },
  { icon: Info, title: "ⓘ icons and downloads", body: "Hover an ⓘ icon for what a card or chart counts. You can download any chart, or the whole page." },
];

const HOW_TO = -1; // the "How to read a page" tab
const HEADER_NAVY = "#102C5E"; // Executive page header
const TICK = "#D17A86";        // Executive panel/section marker
const SUB_BLUE = "#9CC3EA";    // Executive header subtitle
const BAR_INACTIVE = "rgba(4,44,83,0.45)"; // Executive phone tab bar, inactive tabs

/** Executive section header: pink bar, navy title, grey blurb. */
function SectionTitle({ title, blurb }: { title: string; blurb?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 12 }}>
      <span style={{ width: 4, height: 18, borderRadius: 999, backgroundColor: TICK, flexShrink: 0, alignSelf: "center" }} />
      <div>
        <h3 style={{ fontSize: 17, fontWeight: 800, color: PRIMARY, margin: 0, letterSpacing: "0.01em" }}>{title}</h3>
        {blurb && <p style={{ fontSize: 13, color: "#6B7280", margin: "2px 0 0", lineHeight: 1.45 }}>{blurb}</p>}
      </div>
    </div>
  );
}

/** Executive chart panel: navy band with the pink tick and an uppercase title, white body. */
function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div style={{ background: "white", borderRadius: 10, border: "1px solid rgba(0,33,71,0.08)", overflow: "hidden" }}>
      <div style={{ background: PRIMARY, padding: "10px 16px", display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 3, height: 15, borderRadius: 999, backgroundColor: TICK, flexShrink: 0 }} />
        <div>
          <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "white", margin: 0, lineHeight: 1.2 }}>{title}</p>
          {subtitle && <p style={{ fontSize: 10.5, color: "rgba(255,255,255,0.75)", margin: "2px 0 0" }}>{subtitle}</p>}
        </div>
      </div>
      <div style={{ padding: "14px 16px" }}>{children}</div>
    </div>
  );
}

/** Executive stat-card look: white, light border, navy left edge. */
const CARD: React.CSSProperties = {
  background: "white", border: "1px solid rgba(0,33,71,0.10)", borderLeft: `4px solid ${PRIMARY}`, borderRadius: 10,
  boxShadow: "0 1px 2px rgba(0,33,71,0.04)",
};

/** The guide tab for the dashboard a path belongs to (Executive when none matches). */
function guideIndexFor(path: string | null): number {
  const seg = (path ?? "").split("/")[1] ?? "";
  const code = ({ executive: "Executive", hemp: "HEMP", hent: "HENT", heco: "HECO", hm: "HM", "alu-chii": "ALU-CHII" } as Record<string, string>)[seg];
  const i = GUIDES.findIndex(g => g.code === code);
  return i < 0 ? 0 : i;
}

/** The guide. With no props it shows its own "Guide to the dashboards" link (sign-in page).
 *  Pass `open` and `onOpenChange` to open it from elsewhere (the dashboards' top bar); it then starts
 *  on the dashboard of the current page. */
export function DashboardGuide({ open: openProp, onOpenChange }: { open?: boolean; onOpenChange?: (open: boolean) => void } = {}) {
  const pathname = usePathname();
  const controlled = openProp !== undefined;
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlled ? openProp : ownOpen;
  const setOpen = (v: boolean) => { if (controlled) onOpenChange?.(v); else setOwnOpen(v); };
  const [active, setActive] = useState(0);
  // Opened from a dashboard: start on that dashboard.
  useEffect(() => { if (controlled && openProp) { setActive(guideIndexFor(pathname)); setMoreOpen(false); } }, [controlled, openProp, pathname]);
  const [moreOpen, setMoreOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef(false);
  moreRef.current = moreOpen;
  const setOpenRef = useRef(setOpen);
  setOpenRef.current = setOpen;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape closes the "More" sheet first, then the guide.
      if (moreRef.current) setMoreOpen(false); else setOpenRef.current(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  // Each tab starts at the top.
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [active]);

  const tabs: { key: number; code: string; name: string; icon: LucideIcon }[] = [
    ...GUIDES.map((g, i) => ({ key: i, code: g.code, name: g.name, icon: g.icon })),
    { key: HOW_TO, code: "How to read a page", name: "Cards, filters and periods", icon: BookOpen },
  ];
  const choose = (key: number) => { setActive(key); setMoreOpen(false); };
  // On a dashboard: close the guide and start the interactive tour of the page.
  const takeTour = () => { setMoreOpen(false); setOpen(false); window.dispatchEvent(new Event(START_TOUR_EVENT)); };
  const tourButton = controlled && (
    <button type="button" onClick={takeTour} className="dg-pill dg-tour-btn" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
      <Compass size={14} /> Take the tour of this page
    </button>
  );
  const g = active === HOW_TO ? null : GUIDES[active];
  const next = active === HOW_TO ? null : active + 1 < GUIDES.length ? GUIDES[active + 1] : null;
  // Phones: the first four dashboards in the bottom bar, the rest under "More" (as on the Executive dashboard).
  const barTabs = tabs.slice(0, 4);
  const moreTabs = tabs.slice(4);
  const activeInMore = !barTabs.some(t => t.key === active);
  const current = tabs.find(t => t.key === active)!;

  return (
    <>
      {!controlled && <button
        type="button"
        onClick={() => { setActive(0); setMoreOpen(false); setOpen(true); }}
        className="w-full flex items-center justify-center gap-2 hover:underline"
        style={{ marginTop: 12, background: "none", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, color: PRIMARY }}
      >
        <BookOpen size={15} strokeWidth={2} /> Guide to the dashboards
      </button>}

      {open && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-guide-title"
          onClick={() => setOpen(false)}
          className="dg-overlay"
        >
          <div className="dg-modal" onClick={e => e.stopPropagation()}>
            {/* Desktop: Executive-style header banner */}
            <div className="dg-desk" style={{ position: "relative", overflow: "hidden", background: HEADER_NAVY, padding: "20px 64px", textAlign: "center", flexShrink: 0 }}>
              <HeaderDesign />
              <div style={{ position: "relative", zIndex: 4 }}>
                <h2 id="dashboard-guide-title" style={{ fontSize: 20, fontWeight: 800, color: "white", margin: 0 }}>Guide to the dashboards</h2>
                <p style={{ fontSize: 13, color: SUB_BLUE, margin: "4px 0 0" }}>What each dashboard covers, and how to read its pages</p>
              </div>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Close the guide"
                style={{ position: "absolute", zIndex: 5, top: "50%", right: 16, transform: "translateY(-50%)", background: HEADER_NAVY, border: "1.5px solid rgba(255,255,255,0.85)", borderRadius: 8, width: 34, height: 34, boxShadow: "0 2px 8px rgba(0,0,0,0.3)", display: "grid", placeItems: "center", cursor: "pointer" }}>
                <X size={16} color="white" />
              </button>
            </div>

            {/* Phones: the Executive top bar (logo, where you are, close) */}
            <div className="dg-mob dg-mob-top">
              <img src="/logos/CHII Logo (CLR).png" alt="CHII" style={{ height: 24, width: "auto", objectFit: "contain", flexShrink: 0 }} />
              <span style={{ width: 1, height: 24, background: "#E5E7EB", flexShrink: 0 }} />
              <div style={{ minWidth: 0, flex: 1, lineHeight: 1.2 }}>
                <p style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em", color: "#9CA3AF", margin: 0 }}>Dashboard guide</p>
                <p style={{ fontSize: 13, fontWeight: 800, color: PRIMARY, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{current.code}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close the guide"
                style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid #E5E7EB", background: "white", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
                <X size={15} color={PRIMARY} />
              </button>
            </div>

            <div className="dg-main">
              {/* Desktop sidebar */}
              <nav role="tablist" aria-label="Dashboards" className="dg-nav dg-desk">
                <p style={{ fontSize: 11, fontWeight: 800, color: PRIMARY, textTransform: "uppercase", letterSpacing: "0.04em", margin: "4px 6px 8px" }}>Dashboards</p>
                {tabs.map(t => {
                  const on = t.key === active;
                  const Icon = t.icon;
                  return (
                    <button key={t.key} role="tab" type="button" aria-selected={on} onClick={() => choose(t.key)}
                      className={`dg-tab${t.key === HOW_TO ? " dg-tab-howto" : ""}`}
                      style={{ ...CARD, borderLeftColor: on ? PRIMARY : "transparent", background: on ? "white" : "transparent", boxShadow: on ? CARD.boxShadow : "none", borderColor: on ? "rgba(0,33,71,0.10)" : "transparent" }}>
                      <span style={{ width: 30, height: 30, borderRadius: 8, background: on ? PRIMARY : "white", border: `1px solid ${on ? PRIMARY : "rgba(0,33,71,0.12)"}`, display: "grid", placeItems: "center", flexShrink: 0 }}>
                        <Icon size={15} color={on ? "white" : PRIMARY} />
                      </span>
                      <span style={{ minWidth: 0, textAlign: "left" }}>
                        <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: PRIMARY, textTransform: "uppercase", letterSpacing: "0.03em", whiteSpace: "nowrap" }}>{t.code}</span>
                        <span style={{ display: "block", fontSize: 11.5, color: SECONDARY, lineHeight: 1.3 }}>{t.name}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* The chosen dashboard */}
              <div ref={bodyRef} role="tabpanel" className="dg-body">
                {/* Phones: the Executive page-header card */}
                <div className="dg-mob dg-mob-hero">
                  <HeaderDesign />
                  <div style={{ position: "relative", zIndex: 4 }}>
                    <p style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: SUB_BLUE, margin: 0 }}>{g ? g.code : "Guide"}</p>
                    <h3 style={{ fontSize: 19, fontWeight: 800, color: "white", margin: "3px 0 6px", lineHeight: 1.2 }}>{g ? g.name : "How to read a page"}</h3>
                    <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.85)", margin: 0, lineHeight: 1.5 }}>
                      {g ? g.about : "Every dashboard is laid out the same way, so this works on all of them."}
                    </p>
                  </div>
                </div>

                {g ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div className="dg-desk"><SectionTitle title={`${g.code} · ${g.name}`} blurb={g.about} /></div>

                    <Panel title="What you'll find" subtitle={`What the ${g.code} pages cover`}>
                      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                        {g.points.map(pt => (
                          <li key={pt} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                            <span style={{ width: 20, height: 20, borderRadius: 999, background: "#EAF1FB", display: "grid", placeItems: "center", flexShrink: 0, marginTop: 1 }}>
                              <Check size={12} color={PRIMARY} strokeWidth={3} />
                            </span>
                            <span style={{ fontSize: 13.5, color: TEXT, lineHeight: 1.5 }}>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </Panel>

                    <Panel title={`Pages · ${g.pages.length}`} subtitle="In the order they appear in the menu">
                      <div className="dg-pages">
                        {g.pages.map((pg, i) => (
                          <div key={pg} style={{ ...CARD, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ fontSize: 15, fontWeight: 800, color: PRIMARY, minWidth: 16 }}>{i + 1}</span>
                            <span style={{ fontSize: 12.5, fontWeight: 700, color: TEXT, lineHeight: 1.3 }}>{pg}</span>
                          </div>
                        ))}
                      </div>
                    </Panel>

                    <div className="dg-actions">
                      {tourButton}
                      <button type="button" onClick={() => choose(HOW_TO)} className="dg-pill">How to read a page</button>
                      {next && (
                        <button type="button" onClick={() => choose(active + 1)} className="dg-pill dg-pill-on" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                          Next: {next.code} <ArrowRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <div className="dg-desk"><SectionTitle title="How to read a page" blurb="Every dashboard is laid out the same way, so this works on all of them." /></div>
                    <div className="dg-howto">
                      {READING.map(({ icon: Icon, title, body }) => (
                        <div key={title} style={{ ...CARD, padding: "14px 14px", display: "flex", gap: 12, alignItems: "flex-start" }}>
                          <span style={{ width: 32, height: 32, borderRadius: 8, background: "#EAF1FB", display: "grid", placeItems: "center", flexShrink: 0 }}>
                            <Icon size={16} color={PRIMARY} />
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontSize: 11.5, fontWeight: 800, color: PRIMARY, margin: 0, textTransform: "uppercase", letterSpacing: "0.03em" }}>{title}</p>
                            <p style={{ fontSize: 13, color: SECONDARY, margin: "4px 0 0", lineHeight: 1.5 }}>{body}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {tourButton && <div className="dg-actions" style={{ marginTop: 14 }}>{tourButton}</div>}
                  </div>
                )}
              </div>
            </div>

            {/* Phones: the Executive bottom tab bar */}
            <nav aria-label="Dashboards" className="dg-mob dg-mob-bar">
              {barTabs.map(t => (
                <button key={t.key} type="button" onClick={() => choose(t.key)} aria-current={t.key === active ? "true" : undefined}
                  className="dg-bar-btn" style={{ color: t.key === active && !moreOpen ? PRIMARY : BAR_INACTIVE }}>
                  {t.key === active && !moreOpen && <span className="dg-bar-line" />}
                  <t.icon size={19} strokeWidth={t.key === active ? 2.3 : 2} />
                  <span>{t.code}</span>
                </button>
              ))}
              <button type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen}
                className="dg-bar-btn" style={{ color: activeInMore || moreOpen ? PRIMARY : BAR_INACTIVE }}>
                {(activeInMore || moreOpen) && <span className="dg-bar-line" />}
                <MoreHorizontal size={19} />
                <span>{activeInMore && !moreOpen ? (active === HOW_TO ? "How to" : current.code) : "More"}</span>
              </button>
            </nav>

            {/* Phones: "More" sheet with the other dashboards and the reading tips */}
            <div className="dg-mob dg-sheet-wrap" style={{ pointerEvents: moreOpen ? "auto" : "none" }} aria-hidden={!moreOpen}>
              <div onClick={() => setMoreOpen(false)} style={{ position: "absolute", inset: 0, background: "rgba(4,20,45,0.45)", opacity: moreOpen ? 1 : 0, transition: "opacity 200ms" }} />
              <div role="dialog" aria-modal="true" aria-label="More dashboards" className="dg-sheet" style={{ transform: moreOpen ? "translateY(0)" : "translateY(105%)" }}>
                <span style={{ display: "block", margin: "8px auto 0", width: 36, height: 4, borderRadius: 999, background: "#D1D5DB" }} />
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 3, height: 16, borderRadius: 999, background: PRIMARY }} />
                    <p style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: PRIMARY, margin: 0 }}>More</p>
                  </div>
                  <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close"
                    style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid #E5E7EB", background: "white", display: "grid", placeItems: "center", cursor: "pointer" }}>
                    <X size={14} color={PRIMARY} />
                  </button>
                </div>
                <div style={{ padding: "0 16px 4px", display: "flex", flexDirection: "column", gap: 8 }}>
                  {[...moreTabs, ...barTabs].map(t => {
                    const on = t.key === active;
                    return (
                      <button key={t.key} type="button" onClick={() => choose(t.key)}
                        style={{ ...CARD, borderLeftColor: on ? PRIMARY : "rgba(4,44,83,0.18)", background: on ? "#EFF6FF" : "white", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", textAlign: "left", cursor: "pointer" }}>
                        <t.icon size={16} color={PRIMARY} />
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: "block", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", color: PRIMARY }}>{t.code}</span>
                          <span style={{ display: "block", fontSize: 11.5, color: SECONDARY }}>{t.name}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <style>{`
            .dg-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(15,23,42,0.6); display: flex; align-items: center; justify-content: center; padding: 16px; }
            .dg-modal { position: relative; background: #F5F7FA; border-radius: 16px; width: min(1000px, 100%); height: min(680px, calc(100vh - 32px));
              display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.28); }
            .dg-main { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr); }
            .dg-nav { background: #EEF1F6; border-right: 1px solid rgba(0,33,71,0.08); padding: 12px; flex-direction: column; gap: 4px; overflow-y: auto; }
            .dg-nav.dg-desk { display: flex; }
            .dg-tab { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; cursor: pointer; }
            .dg-tab:hover { background: rgba(255,255,255,0.75) !important; }
            .dg-tab-howto { margin-top: auto; }
            .dg-body { overflow-y: auto; padding: 20px 24px 24px; }
            .dg-pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
            .dg-howto { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }
            .dg-actions { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
            .dg-pill { font-size: 12px; font-weight: 700; padding: 8px 14px; border-radius: 999px; cursor: pointer;
              border: 1px solid rgba(0,33,71,0.15); background: white; color: ${PRIMARY}; }
            .dg-pill-on { background: ${PRIMARY}; border-color: ${PRIMARY}; color: white; }
            .dg-mob { display: none !important; }

            @media (max-width: 720px) {
              .dg-overlay { padding: 0; }
              .dg-modal { width: 100%; height: 100%; max-height: none; border-radius: 0; background: #F8FAFC; box-shadow: none; }
              .dg-desk { display: none !important; }
              .dg-mob { display: flex !important; }
              .dg-main { grid-template-columns: 1fr; }
              .dg-body { padding: 14px 16px 20px; }
              .dg-mob-top { align-items: center; gap: 10px; height: 56px; padding: 0 16px; background: white; border-bottom: 1px solid #E5E7EB;
                box-shadow: 0 1px 3px rgba(0,0,0,0.06); flex-shrink: 0; }
              .dg-mob-hero { position: relative; overflow: hidden; flex-direction: column; background: ${HEADER_NAVY}; border-radius: 14px;
                padding: 18px 20px; text-align: center; margin-bottom: 16px; }
              .dg-pages { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
              .dg-howto { grid-template-columns: 1fr; gap: 10px; }
              .dg-actions { display: grid; grid-template-columns: 1fr 1fr; }
              .dg-actions .dg-pill { padding: 10px 12px; }
              .dg-tour-btn { grid-column: 1 / -1; }
              .dg-mob-bar { display: grid !important; grid-template-columns: repeat(5, minmax(0, 1fr)); background: white; border-top: 1px solid #E5E7EB;
                box-shadow: 0 -1px 3px rgba(0,0,0,0.06); padding-bottom: env(safe-area-inset-bottom); flex-shrink: 0; }
              .dg-bar-btn { position: relative; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
                background: none; border: none; cursor: pointer; font-size: 10.5px; font-weight: 700; line-height: 1; }
              .dg-bar-btn span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 4px; }
              .dg-bar-line { position: absolute; top: 0; left: 12px; right: 12px; height: 2.5px; border-radius: 0 0 999px 999px; background: ${PRIMARY}; }
              .dg-sheet-wrap { position: absolute; inset: 0; z-index: 20; display: block !important; }
              .dg-sheet { position: absolute; left: 0; right: 0; bottom: 0; max-height: 85%; overflow-y: auto; background: #F8FAFC; border-radius: 14px 14px 0 0;
                box-shadow: 0 -8px 32px rgba(4,20,45,0.18); padding-bottom: max(env(safe-area-inset-bottom), 14px);
                transition: transform 300ms cubic-bezier(0.32,0.72,0,1); }
            }
          `}</style>
        </div>
      , document.body)}
    </>
  );
}

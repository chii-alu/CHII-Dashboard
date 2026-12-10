"use client";
// "Guide to the dashboards" on the sign-in page: a link that opens a pop-up describing each dashboard
// (Executive, HEMP, HENT, HECO, HM, ALU-CHII), its pages, and how to read the pages.
// Admin pages are left out on purpose. Styled like the Executive dashboard: navy header banner with the
// brand art, navy panel bands with the pink tick, and white cards with a navy left edge.
import { useEffect, useRef, useState, type ReactNode } from "react";
import HeaderDesign from "@/components/layout/header-design";
import { BookOpen, X, LayoutDashboard, Briefcase, Rocket, Landmark, Compass, Building2, Check, ArrowRight,
  LayoutGrid, SlidersHorizontal, BarChart3, CalendarRange, Hourglass, Info, type LucideIcon } from "lucide-react";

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
    pages: ["Overview", "Internships", "Career Workshops", "Course", "Exposure Events", "SIE", "HealthX", "Map", "Gallery"],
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
    pages: ["At a Glance", "Overview", "Ventures", "Venture Funding", "Incubator Program", "Masterclasses", "Hackathons", "Mentorship", "Exposure & Networking", "Map", "Gallery"],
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
    pages: ["At a Glance", "Public Sector Fellowship", "Health Expert in Residence", "Research Activities", "Executive Courses", "Innovation Hackathon", "Map", "Impact Stories", "Gallery"],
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
    pages: ["At a Glance", "Onboarding", "Training", "Mission Support", "Progress Monitoring", "Mentorship", "Research", "Experiential Learning", "Career Workshops", "Gallery"],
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
    pages: ["At a Glance", "Health Systems", "Research", "Partnerships", "Talent", "Operations", "Recognition", "Gallery"],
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

export function DashboardGuide() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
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
  const g = active === HOW_TO ? null : GUIDES[active];
  const next = active === HOW_TO ? null : active + 1 < GUIDES.length ? GUIDES[active + 1] : null;

  return (
    <>
      <button
        type="button"
        onClick={() => { setActive(0); setOpen(true); }}
        className="w-full flex items-center justify-center gap-2 hover:underline"
        style={{ marginTop: 12, background: "none", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, color: PRIMARY }}
      >
        <BookOpen size={15} strokeWidth={2} /> Guide to the dashboards
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-guide-title"
          onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,23,42,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div className="dg-modal" onClick={e => e.stopPropagation()}>
            {/* Executive-style header banner */}
            <div style={{ position: "relative", overflow: "hidden", background: HEADER_NAVY, padding: "20px 64px", textAlign: "center", flexShrink: 0 }}>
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

            <div className="dg-main">
              {/* Dashboards: a sidebar on wide screens, a scrolling row on phones */}
              <nav role="tablist" aria-label="Dashboards" className="dg-nav">
                <p className="dg-nav-label" style={{ fontSize: 11, fontWeight: 800, color: PRIMARY, textTransform: "uppercase", letterSpacing: "0.04em", margin: "4px 6px 8px" }}>Dashboards</p>
                {tabs.map(t => {
                  const on = t.key === active;
                  const Icon = t.icon;
                  return (
                    <button key={t.key} role="tab" type="button" aria-selected={on} onClick={() => setActive(t.key)}
                      className={`dg-tab${t.key === HOW_TO ? " dg-tab-howto" : ""}`}
                      style={{ ...CARD, borderLeftColor: on ? PRIMARY : "transparent", background: on ? "white" : "transparent", boxShadow: on ? CARD.boxShadow : "none", borderColor: on ? "rgba(0,33,71,0.10)" : "transparent" }}>
                      <span style={{ width: 30, height: 30, borderRadius: 8, background: on ? PRIMARY : "white", border: `1px solid ${on ? PRIMARY : "rgba(0,33,71,0.12)"}`, display: "grid", placeItems: "center", flexShrink: 0 }}>
                        <Icon size={15} color={on ? "white" : PRIMARY} />
                      </span>
                      <span style={{ minWidth: 0, textAlign: "left" }}>
                        <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: PRIMARY, textTransform: "uppercase", letterSpacing: "0.03em", whiteSpace: "nowrap" }}>{t.code}</span>
                        <span className="dg-tab-sub" style={{ display: "block", fontSize: 11.5, color: SECONDARY, lineHeight: 1.3 }}>{t.name}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* The chosen dashboard */}
              <div ref={bodyRef} role="tabpanel" className="dg-body">
                {g ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <SectionTitle title={`${g.code} · ${g.name}`} blurb={g.about} />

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
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
                        {g.pages.map((pg, i) => (
                          <div key={pg} style={{ ...CARD, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ fontSize: 15, fontWeight: 800, color: PRIMARY, minWidth: 16 }}>{i + 1}</span>
                            <span style={{ fontSize: 12.5, fontWeight: 700, color: TEXT, lineHeight: 1.3 }}>{pg}</span>
                          </div>
                        ))}
                      </div>
                    </Panel>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                      <button type="button" onClick={() => setActive(HOW_TO)} className="dg-pill">How to read a page</button>
                      {next && (
                        <button type="button" onClick={() => setActive(active + 1)} className="dg-pill dg-pill-on" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          Next: {next.code} <ArrowRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <SectionTitle title="How to read a page" blurb="Every dashboard is laid out the same way, so this works on all of them." />
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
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
                  </div>
                )}
              </div>
            </div>
          </div>

          <style>{`
            .dg-modal { background: #F5F7FA; border-radius: 16px; width: min(1000px, 100%); height: min(680px, calc(100vh - 32px));
              display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.28); }
            .dg-main { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr); }
            .dg-nav { background: #EEF1F6; border-right: 1px solid rgba(0,33,71,0.08); padding: 12px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; }
            .dg-tab { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; cursor: pointer; }
            .dg-tab:hover { background: rgba(255,255,255,0.75) !important; }
            .dg-tab-howto { margin-top: auto; }
            .dg-body { overflow-y: auto; padding: 20px 24px 24px; }
            .dg-pill { font-size: 12px; font-weight: 700; padding: 8px 14px; border-radius: 999px; cursor: pointer;
              border: 1px solid rgba(0,33,71,0.15); background: white; color: ${PRIMARY}; }
            .dg-pill-on { background: ${PRIMARY}; border-color: ${PRIMARY}; color: white; }
            @media (max-width: 720px) {
              .dg-modal { height: calc(100vh - 32px); }
              .dg-main { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
              .dg-nav { flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: none; border-bottom: 1px solid rgba(0,33,71,0.08); padding: 8px; }
              .dg-nav-label { display: none; }
              .dg-tab { width: auto; flex-shrink: 0; padding: 6px 10px 6px 6px; }
              .dg-tab-sub { display: none !important; }
              .dg-tab-howto { margin-top: 0; }
              .dg-body { padding: 16px; }
            }
          `}</style>
        </div>
      )}
    </>
  );
}

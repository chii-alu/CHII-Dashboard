"use client";
// "Guide to the dashboards" on the sign-in page: a link that opens a pop-up describing each dashboard
// (Executive, HEMP, HENT, HECO, HM, ALU-CHII), its pages, and how to read the pages.
// Admin pages are left out on purpose.
import { useEffect, useRef, useState } from "react";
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
const LABEL: React.CSSProperties = { fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B7280", margin: "0 0 10px" };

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

  const tabs: { key: number; code: string; name: string; color: string; icon: LucideIcon }[] = [
    ...GUIDES.map((g, i) => ({ key: i, code: g.code, name: g.name, color: g.color, icon: g.icon })),
    { key: HOW_TO, code: "How to read a page", name: "Cards, filters and periods", color: PRIMARY, icon: BookOpen },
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
            {/* Title */}
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 36, height: 36, borderRadius: 10, background: "#EEF2FA", display: "grid", placeItems: "center", flexShrink: 0 }}>
                <BookOpen size={18} color={PRIMARY} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 id="dashboard-guide-title" style={{ fontSize: 17, fontWeight: 700, color: TEXT, margin: 0 }}>Guide to the dashboards</h2>
                <p style={{ fontSize: 12.5, color: SECONDARY, margin: "2px 0 0" }}>Pick a dashboard to see what it covers. You can open the dashboards your account has access to.</p>
              </div>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Close the guide"
                style={{ background: "white", border: `1px solid ${BORDER}`, borderRadius: 8, width: 34, height: 34, display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
                <X size={16} color={TEXT} />
              </button>
            </div>

            <div className="dg-main">
              {/* Dashboards: a sidebar on wide screens, a scrolling row on phones */}
              <nav role="tablist" aria-label="Dashboards" className="dg-nav">
                {tabs.map(t => {
                  const on = t.key === active;
                  const Icon = t.icon;
                  return (
                    <button key={t.key} role="tab" type="button" aria-selected={on} onClick={() => setActive(t.key)}
                      className={`dg-tab${t.key === HOW_TO ? " dg-tab-howto" : ""}`}
                      style={{ background: on ? "white" : "transparent", borderColor: on ? t.color : "transparent", boxShadow: on ? "0 1px 3px rgba(15,23,42,0.08)" : "none" }}>
                      <span style={{ width: 30, height: 30, borderRadius: 8, background: on ? t.color : "white", border: `1px solid ${on ? t.color : BORDER}`, display: "grid", placeItems: "center", flexShrink: 0 }}>
                        <Icon size={15} color={on ? "white" : t.color} />
                      </span>
                      <span style={{ minWidth: 0, textAlign: "left" }}>
                        <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: TEXT, whiteSpace: "nowrap" }}>{t.code}</span>
                        <span className="dg-tab-sub" style={{ display: "block", fontSize: 11.5, color: SECONDARY, lineHeight: 1.3 }}>{t.name}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* The chosen dashboard */}
              <div ref={bodyRef} role="tabpanel" className="dg-body">
                {g ? (
                  <>
                    <div style={{ borderRadius: 12, padding: "18px 20px", background: `linear-gradient(135deg, ${g.color} 0%, ${g.color}E6 100%)`, color: "white", display: "flex", gap: 14, alignItems: "flex-start" }}>
                      <span style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(255,255,255,0.16)", display: "grid", placeItems: "center", flexShrink: 0 }}>
                        <g.icon size={22} color="white" />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.8, margin: 0 }}>{g.code}</p>
                        <h3 style={{ fontSize: 20, fontWeight: 700, margin: "2px 0 6px", lineHeight: 1.2 }}>{g.name}</h3>
                        <p style={{ fontSize: 14, lineHeight: 1.5, margin: 0, opacity: 0.92 }}>{g.about}</p>
                      </div>
                    </div>

                    <section style={{ marginTop: 22 }}>
                      <p style={LABEL}>What you&apos;ll find</p>
                      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                        {g.points.map(pt => (
                          <li key={pt} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                            <span style={{ width: 20, height: 20, borderRadius: 999, background: `${g.color}1A`, display: "grid", placeItems: "center", flexShrink: 0, marginTop: 1 }}>
                              <Check size={12} color={g.color} strokeWidth={3} />
                            </span>
                            <span style={{ fontSize: 14, color: TEXT, lineHeight: 1.5 }}>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </section>

                    <section style={{ marginTop: 22 }}>
                      <p style={LABEL}>Pages <span style={{ color: "#9CA3AF" }}>· {g.pages.length}</span></p>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                        {g.pages.map((pg, i) => (
                          <span key={pg} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: TEXT, background: "#F7F8FA", border: `1px solid ${BORDER}`, borderRadius: 8, padding: "8px 10px" }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: g.color, minWidth: 14 }}>{i + 1}</span>{pg}
                          </span>
                        ))}
                      </div>
                    </section>

                    <div style={{ marginTop: 24, display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                      <button type="button" onClick={() => setActive(HOW_TO)} style={{ fontSize: 13, fontWeight: 600, color: SECONDARY, background: "white", border: `1px solid ${BORDER}`, borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>
                        How to read a page
                      </button>
                      {next && (
                        <button type="button" onClick={() => setActive(active + 1)} style={{ fontSize: 13, fontWeight: 700, color: "white", background: PRIMARY, border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                          Next: {next.code} <ArrowRight size={14} />
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <h3 style={{ fontSize: 20, fontWeight: 700, color: TEXT, margin: 0 }}>How to read a page</h3>
                    <p style={{ fontSize: 14, color: SECONDARY, margin: "6px 0 18px", lineHeight: 1.5 }}>Every dashboard is laid out the same way, so this works on all of them.</p>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
                      {READING.map(({ icon: Icon, title, body }) => (
                        <div key={title} style={{ border: `1px solid ${BORDER}`, borderRadius: 10, padding: "14px 14px", display: "flex", gap: 12, alignItems: "flex-start", background: "white" }}>
                          <span style={{ width: 32, height: 32, borderRadius: 8, background: "#EEF2FA", display: "grid", placeItems: "center", flexShrink: 0 }}>
                            <Icon size={16} color={PRIMARY} />
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontSize: 13.5, fontWeight: 700, color: TEXT, margin: 0 }}>{title}</p>
                            <p style={{ fontSize: 13, color: SECONDARY, margin: "3px 0 0", lineHeight: 1.5 }}>{body}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <style>{`
            .dg-modal { background: #fff; border-radius: 16px; width: min(980px, 100%); height: min(660px, calc(100vh - 32px));
              display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.28); }
            .dg-main { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr); }
            .dg-nav { background: #F5F6F8; border-right: 1px solid ${BORDER}; padding: 12px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; }
            .dg-tab { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; border-radius: 10px; border: 1px solid transparent; cursor: pointer; }
            .dg-tab:hover { background: rgba(255,255,255,0.7) !important; }
            .dg-tab-howto { margin-top: auto; }
            .dg-body { overflow-y: auto; padding: 20px 24px 24px; }
            @media (max-width: 720px) {
              .dg-modal { height: calc(100vh - 32px); }
              .dg-main { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
              .dg-nav { flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: none; border-bottom: 1px solid ${BORDER}; padding: 8px; }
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

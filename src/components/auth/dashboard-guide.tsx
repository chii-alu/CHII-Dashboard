"use client";
// "Guide to the dashboards" on the sign-in page: a link that opens a pop-up describing each dashboard
// (Executive, HEMP, HENT, HECO, HM, ALU-CHII), its pages, and how to read the pages.
// Admin pages are left out on purpose.
import { useEffect, useRef, useState } from "react";
import { BookOpen, X } from "lucide-react";

const PRIMARY = "#14306B";
const TEXT = "#172B4D";
const SECONDARY = "#5E6C84";
const BORDER = "#E3E0DA";

type Guide = {
  code: string;
  name: string;
  color: string;
  about: string;
  pages: string[];
  points: string[];
};

const GUIDES: Guide[] = [
  {
    code: "Executive",
    name: "Executive Dashboard",
    color: "#14306B",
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
    color: "#14306B",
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
    color: "#2D6A4F",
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
    color: "#14306B",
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
    color: "#14306B",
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
    name: "ALU-CHII",
    color: "#1E3A8A",
    about: "How CHII itself is doing as an organisation: its research, partners, people, funding and reputation.",
    pages: ["At a Glance", "Health Systems", "Research", "Partnerships", "Talent", "Operations", "Recognition", "Gallery"],
    points: [
      "Health Systems: what is changing in health systems, and for whom.",
      "Research and Partnerships: what research is produced and funded, and whether partners move from identified to active.",
      "Talent, Operations and Recognition: capability built, funding secured against the gap, delivery and risks, and how visible CHII is.",
    ],
  },
];

const READING = [
  ["Stat cards", "The headline numbers. Where a target exists, a bar shows progress, e.g. \"39% of target · 1,473 more to reach 2,400\"."],
  ["Main filter", "The Filters button on each page. It changes every chart and card, and the period shown in the header."],
  ["Chart filter", "The period button on a chart. It changes only that chart."],
  ["Periods", "Cumulative Total (everything to date), a year, or a half year (H1 = Jan–Jun, H2 = Jul–Dec)."],
  ["In coming data", "The number has not been added yet. It is not an error."],
  ["ⓘ icons", "Hover for what a card or chart counts. You can download any chart, or the whole page."],
] as const;

export function DashboardGuide() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  const g = GUIDES[active];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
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
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,23,42,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: "white", borderRadius: 14, width: "min(880px, 100%)", maxHeight: "min(720px, calc(100vh - 32px))", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,0.25)" }}
          >
            {/* Title */}
            <div style={{ background: PRIMARY, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div>
                <h2 id="dashboard-guide-title" style={{ fontSize: 17, fontWeight: 700, color: "white", margin: 0 }}>Guide to the dashboards</h2>
                <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.75)", margin: "3px 0 0" }}>What each dashboard covers and how to read it. You see the dashboards your account can open.</p>
              </div>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Close the guide"
                style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 8, width: 32, height: 32, display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
                <X size={16} color="white" />
              </button>
            </div>

            {/* Dashboard tabs */}
            <div role="tablist" aria-label="Dashboards" style={{ display: "flex", gap: 6, padding: "12px 20px", borderBottom: `1px solid ${BORDER}`, overflowX: "auto", flexShrink: 0 }}>
              {GUIDES.map((d, i) => (
                <button key={d.code} role="tab" type="button" aria-selected={i === active} onClick={() => setActive(i)}
                  style={{
                    fontSize: 12.5, fontWeight: 700, padding: "7px 13px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap",
                    border: `1px solid ${i === active ? d.color : BORDER}`, background: i === active ? d.color : "white", color: i === active ? "white" : TEXT,
                  }}>
                  {d.code}
                </button>
              ))}
            </div>

            {/* Body */}
            <div style={{ overflowY: "auto", padding: "18px 20px 22px" }}>
              <div role="tabpanel" aria-label={g.name}>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: TEXT, margin: 0 }}>{g.name}</h3>
                <p style={{ fontSize: 14, color: SECONDARY, margin: "6px 0 14px", lineHeight: 1.5 }}>{g.about}</p>

                <p style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B7280", margin: "0 0 8px" }}>Pages</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
                  {g.pages.map(p => (
                    <span key={p} style={{ fontSize: 12, fontWeight: 600, color: g.color, background: "#F3F5F9", border: `1px solid ${BORDER}`, borderRadius: 6, padding: "4px 9px" }}>{p}</span>
                  ))}
                </div>

                <p style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B7280", margin: "0 0 8px" }}>What you'll find</p>
                <ul style={{ margin: "0 0 20px", paddingLeft: 18, listStyle: "disc", display: "flex", flexDirection: "column", gap: 6 }}>
                  {g.points.map(p => <li key={p} style={{ fontSize: 13.5, color: TEXT, lineHeight: 1.5 }}>{p}</li>)}
                </ul>
              </div>

              <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 16 }}>
                <p style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B7280", margin: "0 0 10px" }}>Reading any page</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
                  {READING.map(([t, d]) => (
                    <div key={t} style={{ border: `1px solid ${BORDER}`, borderLeft: `4px solid ${PRIMARY}`, borderRadius: 8, padding: "9px 12px" }}>
                      <p style={{ fontSize: 13, fontWeight: 700, color: TEXT, margin: 0 }}>{t}</p>
                      <p style={{ fontSize: 12.5, color: SECONDARY, margin: "3px 0 0", lineHeight: 1.45 }}>{d}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

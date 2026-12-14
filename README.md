# CHII Dashboard

**Live dashboards showing CHII's reach and impact across youth employment, entrepreneurship, health ecosystems and education programmes.**

**Status at a glance:**
- ✅ **Executive Dashboard**: live, Supabase data
- ✅ **HEMP Dashboard** (Health Employment): live, Supabase data
- ✅ **HENT Dashboard** (Health Entrepreneurship): live, Supabase data
- ✅ **HECO Dashboard** (Health Ecosystems): live, Supabase data
- ✅ **HM (Health Mission) pages** and **ALU-CHII pages**: live
- ✅ **Control Panel**: accounts, access requests, sign-ins and activity logs

---

## Start here: Find your section

| I... | Jump to |
|---|---|
| **Enter numbers in the workbooks** | [Part B: For the Data Team](#part-b-for-the-data-team) |
| **Look at the dashboards to make decisions** | [What the dashboards show](#what-the-dashboards-show) and [Filters](#filters) |
| **Manage who can sign in** | [Access and the Control Panel](#access-and-the-control-panel) |
| **Maintain the code, database or sync** | [Part C: For the Technical Team](#part-c-for-the-technical-team) |
| **Something isn't working or looks wrong** | [When something goes wrong](#when-something-goes-wrong) |
| **I need a definition** | [Glossary](#glossary) |

---

# Part A: For Everyone

## What the dashboards show

| Dashboard | Pages |
|---|---|
| **Executive** | At a Glance (map + 14 headline cards), Outreach, Youth in Work, Wage Employment, Entrepreneurship, Further Education, Impact Reports, Impact Stories |
| **HEMP** | Overview, Internships, Career Workshops, Course, Exposure Events, SIE, HealthX, Map, Gallery |
| **HENT** | At a Glance, Overview, Ventures, Venture Funding, Incubator Program, Masterclasses, Hackathons, Mentorship, Exposure & Networking, Map, Gallery |
| **HECO** | At a Glance, Public Sector Fellowship, Health Expert in Residence, Research Activities, Executive Courses, Innovation Hackathon, Map, Impact Stories, Gallery |
| **HM** | Health Mission programme pages (onboarding, training, mission support, progress monitoring, and more) |

On every page you see:
- **Stat cards**: headline numbers. Where a target exists, a bar and caption show progress, e.g. "39% of target · 1,473 more to reach 2,400".
- **Charts**: outcomes by programme, gender, country, period and more. Hover the ⓘ icon for what a chart counts.
- **Header and footer**: the data source, the period shown and when the data was last updated.
- **"In coming data"**: the number isn't in Supabase yet. This is not an error. A real **0** shows as 0.

**Good to know**
- **HENT map**: the numbers are by **founder nationality** (where the founders are from), not where the ventures operate.
- **Targets**: 2025 and 2026 have no targets, so cards show "No target set" for those years.
- **Percentages**: when the workbook stores a %, the dashboard shows it as is. It only calculates a % when only the counts are stored.

## Filters

Each page has a **main filter** (the **Filters** button) and most charts have their **own period filter** (top right of the chart).

| Filter | What it changes |
|---|---|
| **Main filter** | Every chart and stat card on the page, plus the period in the header and footer. Changing it puts every chart back on the main period. |
| **Chart filter** | Only that chart. The rest of the page stays as it is. |

Periods: **Cumulative Total** (everything to date), a year (2025–2030), or a half year (H1 = Jan–Jun, H2 = Jul–Dec).

## Guide and tour

- **Guide** (top bar; on phones under **More**): what each dashboard covers, its pages, and how to read a page. It is also on the sign-in page. The page lists come from the menu, so they always match the tabs.
- **Tour**: the first time someone opens a dashboard, a short tour points out the tabs, header, stat cards, map, main filter, charts, the chart filter and the Guide. Every other page gets its own short tour the first time it is opened. To see it again: **Guide → Take the tour of this page**.
- The browser remembers which tours were seen. Clearing site data, or a new browser, shows them again.

## How it works in one picture

```
┌────────────────────────────┐
│  Google Sheets workbooks   │  One per dashboard: Executive, HEMP, HENT, HECO
│  (data entry)              │
└─────────────┬──────────────┘
              │  sync script (run on request, or --watch to check every 30 s)
              ↓
┌────────────────────────────┐
│  Supabase (PostgreSQL)     │  ← Single source of truth
└─────────────┬──────────────┘
              │  read on every page load
              ↓
┌────────────────────────────┐
│  CHII Dashboard            │  ← What you see
└────────────────────────────┘
```

**The golden rule:** numbers are typed into the workbooks. The sync copies them to Supabase, and the dashboards show only what is in Supabase. Reload the page to see the latest.

## Who looks after what

| What | Owner | Contact |
|---|---|---|
| **Dashboard code** | Engineering | [TBD] |
| **Supabase database & sync** | Data team | [TBD] |
| **Workbooks (data entry)** | Programme managers | [TBD] |
| **Accounts & access (Control Panel)** | Control Panel admins | [TBD] |
| **Deployment & hosting** | Engineering | [TBD] |

---

# Part B: For the Data Team

## Everyday routine

1. **Type the new numbers** into the dashboard's Google Sheets workbook.
2. **Run the sync** (or ask engineering to). Run a check first to see what would change: `python sync_to_supabase.py --check`.
3. **Open the dashboard** and reload. The "Last updated" time in the header should be recent.
4. **If something doesn't match**, tell engineering what you changed, what you expected, what you saw, and add a screenshot.

## Rules that keep the dashboard working

### Do ✅

| Rule | Why |
|---|---|
| Type numbers as numbers, not text | Text is not synced |
| Leave a cell empty when the number isn't known yet | The dashboard shows "In coming data" |
| Keep row names exactly as they are (spelling and capitals) | The dashboard and sync find numbers by row name |
| Keep country names consistent | Maps and charts group by country name |
| Run `--check` before a real sync | Shows what would be added, changed or removed |

### Don't ❌

| Rule | Why |
|---|---|
| Rename a headline row without telling engineering | The sync stops with "no metric '…'" until the name is added in Supabase |
| Type totals or percentages over formulas | Formulas are skipped; the database calculates them |
| Delete numbers you want to keep | A deleted cell removes that number from Supabase on the next sync |
| Add test numbers to the live workbooks | They appear on the live dashboards |

**About zeros:** the sync setting `SKIP_ZEROS` is currently `true`, so a typed **0 is not synced** and shows as "In coming data". Set `SKIP_ZEROS=false` in the sync's `.env` if zeros should show as 0.

## Common tasks

### Adding a new row to a chart section
Add the row inside the section in the workbook (e.g. a new category under "JOB CATEGORIES"), fill in the numbers, then sync. Chart sections accept new rows without any change in Supabase, and the chart shows the new row by itself.

### Adding a new headline number (stat card)
Add the row in the workbook, then ask engineering to add the metric in Supabase and the card on the page. Until the metric exists, the sync stops and names the row.

### Adding a new year
Years 2025–2030 are already supported. Add the year's columns in the workbook and sync.

### Fixing a wrong number
Correct it in the workbook and sync again. Don't edit Supabase directly; the next sync would overwrite it.

---

# Access and the Control Panel

- **No sign-in for the dashboards** (since 14 Dec 2026). Executive, HEMP, HENT and HECO open for anyone with the link (`PUBLIC_DASHBOARDS` in `src/lib/access.ts`); the site opens on `/executive`. Every visit is logged by **IP address** (`activity_events.ip`) and shows in the Logs as "IP 1.2.3.4".
- **HM and ALU-CHII are hidden for now.** Visitors are sent to `/executive`; only signed-in accounts allowed to open them get in.
- **Sign-in** (`/sign-in`) is kept only for the Control Panel. Each account has one role: `admin`, `EXEC`, `HEMP`, `HENT`, `HECO` or `HM`.
- **Control Panel** (`/admin`): only accounts in `CONTROL_PANEL_USERS` (`src/lib/access.ts`) that also have the `admin` role can open it. It shows:
  - accounts, roles and dashboard access
  - access requests
  - **Signed In Now**: who is signed in, and whether they are active, have a tab open, or are idle
  - **Logs** (`/admin/logs`): visits (each visit's path can be expanded), downloads, sign-ins and security events
- **Emails** for access requests and security alerts go to `NOTIFY_USERS` (`src/lib/access.ts`). This list is separate from who can open the Control Panel.
- **Nothing is blocked automatically.** Security warnings are only logged and emailed; access changes are always made by hand in the Control Panel.

---

# Part C: For the Technical Team

## Technical overview

**Stack:**
- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts, Mapbox GL
- **Backend:** Supabase (PostgreSQL, Auth, Row Level Security), Next.js API routes
- **Email:** Brevo (transactional API)
- **Hosting:** Vercel
- **Data sync:** Python script in `CHII_Data/supabase_sync/sync_to_supabase.py` (outside this repo)

**Never commit:** `.env.local`, `.env`, the sync's `google_key.json`, `node_modules/`.

**Repository structure:**
```
src/
├── app/
│   ├── api/            # Server routes: section data, maps, progress, admin APIs
│   ├── executive/      # Executive pages
│   ├── hemp/  hent/  heco/  hm/  alu-chii/
│   ├── admin/          # Control Panel (+ logs/)
│   ├── sign-in/  auth/  reset-password/
│   └── layout.tsx
├── components/
│   ├── filters/        # Period picker and per-chart period filters (chart-period.tsx)
│   ├── charts/  maps/  ui/  layout/
│   ├── executive/  hemp/  hent/  heco/  hm/  admin/
│   ├── ChartWithPlaceholder.tsx   # "In coming data" when there's no data
│   └── MetadataHeader.tsx
├── lib/
│   ├── access.ts       # Roles, dashboards per role, CONTROL_PANEL_USERS, NOTIFY_USERS
│   ├── filter-years.ts # FILTER_YEARS, NO_TARGET_YEARS, period helpers
│   ├── progressInsight.ts / progressLabels.ts  # Target captions on cards
│   ├── exec-rows.ts / hent-rows.ts            # Reading Supabase rows for charts
│   ├── notify.ts       # Brevo emails
│   └── ...
supabase/
└── migrations/         # SQL migrations (views, RLS, admin functions)
```

## Setup and running

### Prerequisites
- Node.js 18+ and npm
- A Supabase project
- A Mapbox token (for maps)

### Install and run locally

```bash
git clone <repo>
cd CHII-Dashboard
npm install
# create .env.local with the variables below
npm run dev        # http://localhost:3000
```

### Environment variables

| Variable | Purpose | Public or Secret |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Key for client-side reads | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side admin access | **Secret**, server only |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Maps | Public |
| `BREVO_API_KEY` | Sending access-request and security emails | **Secret**, server only |
| `BREVO_SENDER_EMAIL` | Verified Brevo sender address | Server only |

Without `BREVO_API_KEY` no emails are sent, and nothing fails.

### Sync settings (`CHII_Data/supabase_sync/.env`)

`DATABASE_URL` (secret), `WORKBOOK_EXECUTIVE`, `WORKBOOK_HEMP`, `WORKBOOK_HENT`, `WORKBOOK_HECO` (Google Drive links), `GOOGLE_KEY` (service-account key file), `SKIP_ZEROS`.

```bash
python sync_to_supabase.py              # sync all workbooks once
python sync_to_supabase.py --check      # show what would change, write nothing
python sync_to_supabase.py --only EXEC  # one dashboard (EXEC, HEMP, HENT, HECO)
python sync_to_supabase.py --watch      # keep syncing on changes
```

### Deployment (Vercel)

1. Add the environment variables in Vercel project settings.
2. Deploy from `main`.
3. To redeploy by hand: Vercel → Deployments → Redeploy.

## Data model and app code

### Supabase

- **`metrics`**: one row per metric (name, dashboard, section, unit). The sync only accepts headline rows whose metric exists here.
- **`metric_values`**: the numbers, written by the sync.
- **`v_metric_values`** (view): what the dashboards read. Main columns: `dashboard` (`EXEC`, `HEMP`, `HENT`, `HECO`), `section`, `metric_group`, `metric`, `item`, `segment`, `year`, `period` (`H1`/`H2`, or empty for a full year), `value`, `unit`, plus breakdowns such as `country`, `program`, `pillar`, `intervention`.
- **`v_progress`**: actuals against targets, used for card progress bars.
- **`v_map_values`**: numbers by country for the maps.
- **`profiles`**: each account's role and dashboard access.

**Data conventions:**
- `year` empty = cumulative total; `period` empty = full year.
- Percentages are stored as 0–100.
- Missing numbers are NULL (never 0); the dashboard shows "In coming data".
- Use only real Supabase data; never make up or hard-code numbers. Dashboards follow the rows in Supabase, so new rows and renamed metrics appear without code changes where possible.

### Per-chart period filters

`src/components/filters/chart-period.tsx`:
- A page wraps its charts in `<ChartPeriodProvider>` (the main period) and `<ChartCopy render={() => <Page />}>`.
- Panels call `useChartScope(title)`, then render `scope.row()` (the filter) and `scope.body(children)` (the chart).
- When a chart's own period differs from the main one, the panel renders a hidden copy of the page set to that period, and the copy's matching panel draws its chart into this panel.
- Page filters and tabs use `useLinkedState(name, initial)` so the hidden copy sees the same filters. The main period uses the name `"period"`.

### Key components

- **`DashboardTour`** (`src/components/layout/dashboard-tour.tsx`): finds page parts by `data-tour` tags (`tabs`, `cards`, `chart-filter`, `guide`, `more`) and `data-tour-card` on stat cards. Seen state is in localStorage: `chii-tour-dash:<dashboard>` and `chii-tour-page:<path>`.

- **`ChartWithPlaceholder`**: shows "In coming data" when the chart data is null or empty.
- **`MetadataHeader`**: page title, data source, period and last-updated time.

### Debugging

| Problem | Check |
|---|---|
| "In coming data" on every chart | Supabase has rows: `SELECT * FROM v_metric_values LIMIT 1;` |
| A card shows "In coming data" after a rename | The code and the metric name in Supabase must match |
| Sync stops with "no metric '…'" | Add or rename the metric in `metrics`, then sync again |
| Stale numbers | Hard refresh, and check the latest Vercel deployment |
| API returns nothing | Environment variables, the query, RLS policies |

---

# Part D: For Everyone Again

## When something goes wrong

### What you might notice

| You see | Likely cause | What to do |
|---|---|---|
| "In coming data" on a chart or card | The number isn't in Supabase yet (or was a 0 that wasn't synced) | Check the workbook and run the sync |
| Numbers don't match your change | Not synced yet, or browser cache | Run the sync, then hard refresh |
| A chart shows a different year to the others | Its own period filter is set | Change it back, or change the main filter to reset all charts |
| An error message | Dashboard or database issue | [See below](#error-messages) |

### Error messages

| Error | Cause | Fix |
|---|---|---|
| `Cannot read properties of null` | Code using missing data | Check the Supabase query and RLS policies |
| `NEXT_PUBLIC_SUPABASE_URL is undefined` | Missing environment variable | Add it to `.env.local` / Vercel |
| `403 Forbidden` from Supabase | RLS policy blocking the read | Check database permissions |
| `502 Bad Gateway` | Vercel or Supabase down | Wait, then check their status pages |

**Can't fix it?** Send engineering the page URL, a screenshot, what you were doing, and your browser.

## Glossary

| Term | Meaning |
|---|---|
| **Supabase** | The database and sign-in service the dashboards use |
| **Sync** | Copying numbers from the workbooks into Supabase |
| **Metric** | A measured outcome, e.g. "Participants", "Jobs Created" |
| **Segment** | A breakdown, e.g. female, refugee/IDP |
| **Cumulative Total** | Everything to date, across all years |
| **H1 / H2** | First half (Jan–Jun) / second half (Jul–Dec) of a year |
| **Main filter** | The page's Filters button; changes every chart |
| **Chart filter** | A chart's own period button; changes only that chart |
| **In coming data** | The number is missing (not an error) |
| **Control Panel** | Admin page for accounts, access and logs |
| **RLS (Row Level Security)** | Database rules that control who can read which rows |
| **Service role key** | Admin key for the database (secret, server only) |
| **Vercel** | The hosting service that runs the website |
| **Hard refresh** | Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows) |

---

## Questions?

Check the relevant section above, or contact your team lead. Found a bug or have an idea? Open an issue on GitHub.

**Last updated:** December 10, 2026

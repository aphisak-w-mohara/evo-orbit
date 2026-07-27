# ORBIT — Sentry Tracker (v1) · Design Spec

- **Date:** 2026-07-27
- **Status:** Draft — pending review
- **Repo:** `aphisak-w-mohara/evo-orbit`
- **Scope:** Bootstrap the ORBIT monorepo + ship the first tool (Sentry Tracker).

---

## 1. Context

ORBIT is an internal toolbelt for the EVO development team — technical and
non-technical — collecting the small internal tools already built (roadmap view,
usecsv replacement) into one place. The client does not prioritise an admin panel,
so these operational tools live outside the product.

The first tool is a **Sentry Tracker**: a web view of the manually-curated Sentry
triage spreadsheet
([sheet](https://docs.google.com/spreadsheets/d/1vgwTfb57_IxJax_w1CPmdlnv0fjAJ5pW2A82zdbCdGc/edit)).
The sheet is the source of truth — one row per Sentry issue, with human triage
annotations (cause, fix, resolution, ticket) that the Sentry API cannot provide.
Today it is read by scrolling a 21-column grid; the tracker turns it into a
scannable dashboard.

## 2. Goals / Non-goals

**Goals**
- Stand up the ORBIT monorepo (Turborepo + Bun workspaces) with shared packages.
- Ship a Sentry Tracker app: a cockpit for the dev team + a summary for stakeholders.
- Reuse the proven `evo-roadmap-revamped` stack: Svelte 5 + Vite, client-side Google
  OAuth → Sheets API, single-file build, Cloudflare Pages deploy.

**Non-goals (v1)**
- No Sentry API integration — the tracker reads the sheet, not Sentry directly.
- No write-back — read-only; triage edits still happen in the sheet.
- No migration of `evo-roadmap-revamped` / `evo-usecsv` into the monorepo yet
  (per-tool effort later; the ORBIT landing links out to their existing deploys).
- Does not replace `evo-sentry-checker` (see §11).

## 3. Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Data source | Read the Google Sheet | Sheet holds the human triage annotations; zero new secrets; mirrors the roadmap app. |
| Repo architecture | Turborepo + Bun workspaces | Chosen up front over a plain workspace; graft remote cache / path-filtered deploys on later. |
| Dashboard purpose | Cockpit + Summary (toggle) | Two audiences read this: the dev team (triage) and stakeholders (is it under control). |
| v1 scope | Scaffold + Sentry Tracker + minimal ORBIT landing | Smallest shippable slice that also establishes the shared packages. |

## 4. Architecture

Bun workspaces drive install/resolution; Turborepo drives task orchestration.
Each app is an independent Svelte 5 + Vite single-file SPA and deploys to its own
Cloudflare Pages project.

```
evo-orbit/
  package.json            # workspaces: ["apps/*","packages/*"]; packageManager: bun; devDep: turbo
  turbo.json              # pipeline: build (^build), lint, test, check, dev(persistent)
  bun.lock  .nvmrc(24)
  tsconfig.base.json      # shared strict TS config; apps/packages extend it
  .oxlintrc.json  .oxfmtrc.json   # shared lint/format config (root)
  .github/workflows/
    ci.yml                # PR: turbo run lint test build
    deploy.yml            # push main: turbo run build, then wrangler deploy each app
  packages/
    google/               # @orbit/google — sheet-agnostic Google client
      src/index.ts        #   signIn(clientId) : TokenResult
                          #   fetchValues({token, sheetId, tab, range}) : string[][]
    ui/                   # @orbit/ui — shared Svelte 5 bits + design tokens
      src/                #   SignInGate.svelte, Tile.svelte, Pill.svelte, tokens.css
  apps/
    orbit/                # landing shell — grid of tool cards, links out (port 4600)
    sentry-tracker/       # the dashboard (port 4610)
      src/core/sheet.ts        + sheet.test.ts    # grid -> Issue[] (header-name matched)
      src/core/triage.ts       + triage.test.ts   # summary counts, filters, sorts, groupings
      src/lib/data.ts          # @orbit/google glue: tab + range + parse
      src/state.svelte.ts      # reactive store (token, issues, filters, view, sort)
      src/App.svelte
      src/components/{Tiles,Charts,FilterBar,IssueTable,IssueDetail,Summary}.svelte
```

### Shared packages

- **`@orbit/google`** — lifted from `evo-roadmap-revamped`'s `src/lib/google.ts`,
  generalised. `signIn(clientId)` runs the Google Identity Services token flow
  (`spreadsheets.readonly` scope). `fetchValues({token, sheetId, tab, range})`
  returns the tab's `formattedValue` grid. Roadmap-specific bits (tab-prefix match,
  `rowMetadata.hiddenByUser`) are exposed as options, not baked in.
- **`@orbit/ui`** — starts with only what `orbit` and `sentry-tracker` both use
  today: `SignInGate`, `Tile`, `Pill`, and the design tokens (`tokens.css`). Not a
  speculative component library — grows only when a third consumer needs a piece.

## 5. Data source & auth

- Client-side only, no backend. The browser gets a short-lived Google access token
  (GIS token flow) and calls the Sheets REST API directly.
- The OAuth client id is **public** → a repo Variable, inlined at build (`VITE_*`),
  never a secret. Same posture as the roadmap app.
- Freshness: the sheet is read once on load (and on a manual refresh). No caching
  layer in v1; "synced" reflects fetch time.
- Access control is the sheet's own Google sharing — only users who can read the
  sheet can read it through the tracker.

## 6. Domain model

One row per Sentry issue. `Issue` fields (from the 21 columns):

```
status            Status          // enum, see below
severity          "Critical" | "High" | "Medium" | "Low"
environment       string[]        // sheet cell is comma-separated: "production, qa, uat"
project           string          // evo-cms-frontend | evo-living-app | evo-services-app | evo-laravel-server | ...
error             string          // issue title
firstSeen         string          // as-is from sheet
lastSeen          string
issueIds          string          // "Sentry Issue ID(s)"
culprit           string          // "Culprit (file:line)"
events            number          // "Events (lifetime)", commas stripped
users             number          // "Users impacted", commas stripped; 0 => shown as —
assignee          string          // surfaced; also feeds owned()/coverage (see note)
cause             string
fix               string          // "Fix / Action"
timeline          string          // "Expected fix timeline"
sentryLink        string          // URL
notes             string          // "Notes / Basis"
resolutionClient  string          // "Resolution / Reason (client)" — plain-English
resolvedDate      string          // "Resolved / Archived date"
actionTaken       string          // "Sentry — Action taken"
ticket            string
```

### Disposition + urgency (verified against the live 821-row sheet)

The Status column is effectively binary — `Ongoing` (open) vs `Archived`/`Resolved`.
The **real, populated triage signal is the "Sentry — Action taken" column** (the
team's disposition). Owner and Expected-fix-ETA columns are **near-empty** (Assignee
on ~3 of 821; ETA blank), so any owner/ETA-based metric is dead on arrival. Urgency
therefore keys off disposition + priority:

```
disposition(i) ∈ { To investigate | To fix | Archived | Fixed | Untriaged(blank) }  // col "Sentry — Action taken"
HANDLED(i)   = disposition ∈ {Archived, Fixed}  OR  status ∈ {Resolved, Archived}
OPEN(i)      = !HANDLED(i)
NEEDS_WORK(i)= OPEN ∧ disposition ∈ {To investigate, To fix}   // the real work queue
UNTRIAGED(i) = OPEN ∧ disposition = Untriaged                  // not yet looked at
priority(i)  = P1 prod Critical/High · P2 prod Medium or non-prod High · P3 rest  // ranks within
```

Live shape: To investigate ~225 · To fix ~88 · Archive-w/condition ~238 · Fixed ~19 ·
Untriaged the remainder. This is Yvonne's "what defines needs attention," answered in
the team's own taxonomy. `triage.ts` owns these; they feed tiles, charts, Trends, Summary.

**Assignee note:** surfaced (table column, filter, drawer) but **filled on ~3 issues**,
so the per-person "who's working on what over time" view is scaffolded and **held**
until the column is populated (`core/trends.ts` `accountability()` is ready). The EVO
no-individual-names rule is for client PRDs; this internal tool naming owners is fine.
The only actor trace today is free text in Notes ("… by {name}, {date}") — not parsed in v1.

## 7. Parsing rules (`core/sheet.ts`)

- Read the primary data tab (the `gid=0` grid). The workbook also has a KPI/summary
  block ("EVO Sentry — Error Summary", "By Project", …) — ignore any tab/section
  that is not the issue grid.
- Locate the header row by finding the row containing `Status` (the sheet has a
  blank row above the headers). Map columns by header **name**, not index →
  reorder-safe.
- Parse data rows below the header until the first fully-empty row.
- Coerce: `events`/`users` → number (strip commas; empty → 0); `environment` →
  split on comma + trim; unknown `status`/`severity` values are kept as-is and
  treated as open/lowest so a typo never hides a row.
- Pure functions, no DOM — unit-tested with `bun test`.

## 8. Views

Header (persists across views): ORBIT mark + "Sentry Tracker" + **Cockpit | Summary**
toggle + synced time + theme toggle. Light and dark both designed (token-level).

### Cockpit (dev team, default)
1. **KPI tiles** (scoped to open issues): Needs attention · In progress · Events (open)
   · Users (open) · Handled.
2. **Charts** (§9).
3. **Filter bar**: project / env / severity / status / **assignee** (incl. Unassigned)
   selects + **last-seen date range** + text search. Sticky.
4. **Issue table**: severity stripe (left) + Error/culprit · Project · Sev · Env
   (chips) · Status (pill) · **Assignee** · Events · Users · Last seen. Sortable by
   Events / Users / Last seen. Row click → detail drawer.
5. **Detail drawer**: project, culprit, events/users, first/last seen, environment,
   assignee, cause, fix, timeline, resolution (client), resolved date, notes, Sentry
   link, ticket.

### Trends (issue flow + accountability)
Scope control — presets (This/Last week, This/Last month, This quarter, Custom range)
+ **Compare to previous** toggle. Then:
- **Flow cards**: New (First seen in window), Resolved (Resolved date in window), Net
  change, Still open (current backlog). With compare on, each shows a ▲▼ delta vs the
  equal-length prior window, coloured by good-direction (fewer New good, more Resolved
  good, lower Net good).
- **Accountability table** per assignee: Open · Needs · In progress · New · Resolved,
  sorted worst-first with **Unassigned pinned** and its unowned Needs flagged.
- Explicit caveat: flow is issue *counts* by date, not event volume (the sheet has no
  per-day history). Logic in `core/trends.ts` (pure, `now` injected → unit-tested).

### Summary (stakeholder portfolio snapshot)
Stakeholder feedback: raw open counts (e.g. "709 open") + a vague "needs attention"
read as *everything's on fire*, and the stakeholder wants risk + how/when, not a data
dump. But every open issue is still considered tracked — so the snapshot **keeps all
of them, ranked and quantified**, rather than filtering to a few. Layout:
- **Portfolio header** — total Open framed by **coverage** (% owned *and* with a
  committed ETA) and **Handled**; plus a **gap** card: how many open issues lack an
  owner or a committed timeline (`noOwner` / `noPlan`). The gap is the real
  escalation, not the raw count.
- **By priority** — every open issue bucketed: **P1** production Critical/High · **P2**
  production Medium or non-prod High · **P3** the rest. Definition shown inline (so
  "needs attention" is no longer ambiguous). Nothing hidden — priority orders the queue.
- **Top risks** — highest-risk open issues first (priority → severity → user reach),
  each with plain-English risk, impact, **owner**, and **ETA**. Answers "what's the
  risk + how/when handled." Click → drawer. Full list stays in Cockpit.
- Logic in `core/portfolio.ts` (priority / coverage / gap / topRisks), pure + unit-tested.
- "Committed timeline" = Expected-fix-timeline set and not blank/dash/backlog/tbd
  (the sheet's timeline column is free-text, so no date-based overdue in v1).

Status → colour (reserved status palette, always shown with a label, never colour
alone): To investigate = critical/red, To fix = warning/orange, Ongoing =
accent/cyan (in progress), Resolved = good/green, Archived = neutral/muted. Severity
is encoded separately (left stripe + text) so status and severity never collide.

## 9. Charts

Two, both derived from the same `Issue[]`:
- **Issue pipeline** — a single 100%-stacked bar across the 5 statuses; legend
  carries the counts (no in-bar text → no contrast risk). Answers "how much is
  unowned vs handled".
- **Open issues by project** — horizontal bars, sorted by open count, each split
  **Needs attention** vs **In progress**. Answers "where is the pain, how much is
  unowned".

Rules: single axis, no dual-axis, no rainbow; status palette reserved + labelled;
2px gaps between fills; hover titles per segment. Hand-rolled with flex/SVG — no
chart library (bars don't need one).

**Deferred:** time-trend of new issues (the sheet has no per-day event history, only
first/last seen); a severity donut (severity already reads via the row stripe and
the project bars).

## 10. Testing / deploy

- **Test:** `bun test` over each app's `core/` (sheet parse + triage derivations),
  run per package via `turbo run test`. Mirrors the roadmap app. No UI test framework
  in v1.
- **CI** (`ci.yml`, on PR): `turbo run lint test build`.
- **Deploy** (`deploy.yml`, on push to `main`): `turbo run build`, then
  `wrangler pages deploy` each app's `dist` to its own CF Pages project
  (`evo-orbit`, `evo-orbit-sentry`). One workflow ships both.
- **Env / secrets:** `VITE_GOOGLE_CLIENT_ID`, `VITE_SENTRY_SHEET_ID` (default the
  sheet above) as repo Variables; `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
  as Secrets.

## 11. Related tools

- **`evo-sentry-checker`** (Python CLI): queries the Sentry API for a daily
  "Last 24 Hours" digest and AI-assisted Jira triage proposals for the support
  rotation. It *feeds* the triage process; humans curate the outcome into the Google
  Sheet; the ORBIT Sentry Tracker *visualises* that sheet. Complementary, not
  overlapping — the tracker takes no Sentry API dependency.
- **`evo-roadmap-revamped`**, **`evo-usecsv`**: existing standalone tools the ORBIT
  landing links out to; candidates to migrate into the monorepo later.

## 12. Ponytail cuts (named, upgrade when)

- **No Turbo remote cache** — local cache only; add when CI build time hurts.
- **No path-filtered per-app deploys** — one workflow builds+ships both apps; split
  when an unrelated app redeploying becomes annoying.
- **`@orbit/ui` minimal** — only shared-by-two components today; not a component lib.
- **No sheet caching / no auto-refresh** — read on load + manual refresh; add polling
  only if people leave it open all day.
- **roadmap / usecsv not migrated** — per-tool effort later.

## 13. Open questions

1. **CF Pages domains** — subdomains (`orbit.…`, `sentry.…`) vs paths? Doesn't block
   the build; set when the projects are created.
2. **Landing tool cards** — link out to the current roadmap/usecsv deploys for now;
   confirm those URLs when building `apps/orbit`.

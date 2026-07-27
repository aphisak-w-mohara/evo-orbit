# ORBIT

Internal toolbelt for the EVO development team — one place for the small
operational tools that live outside the product. Named for the solar-system theme
alongside MARS.

Turborepo + Bun workspaces. Each tool is an independent Svelte 5 + Vite app under
`apps/`, sharing packages under `packages/`.

```bash
bun install
bun run dev        # all apps (turbo)
bun run test       # unit tests (core/ per app)
bun run build      # all apps → apps/*/dist
```

## Apps

- **`apps/sentry-tracker`** — dashboard over the manual Sentry triage Google Sheet.
  Cockpit (dev team) + Summary (stakeholders). See
  [design spec](docs/2026-07-27-orbit-sentry-tracker-design.md).
- **`apps/orbit`** — landing shell linking out to each tool.

## Packages

- **`@orbit/google`** — client-side Google sign-in (Identity Services token flow) +
  Sheets read. No backend; the OAuth client id is public.

## Setup

Each app that reads a sheet needs a Google **Web** OAuth client id (Sheets API
enabled). Copy `.env.example` → `.env` in the app and set `VITE_GOOGLE_CLIENT_ID`.

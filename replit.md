# ISD Feed File Manager

A user-facing web application for data engineers to track, review, and manage ISD (Inventory Sheet Definition) feed files. Supports syncing from a centralized inventory sheet, file-level status tracking, expandable file lists with hyperlinks, and config workflow triggering.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/isd-manager run dev` — run the frontend (port 24455)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, TanStack Query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for all API shapes)
- `lib/db/src/schema/isds.ts` — ISDs table definition
- `lib/db/src/schema/feedFiles.ts` — Feed files table definition (status enum, FK to ISDs)
- `artifacts/api-server/src/routes/isds.ts` — All ISD + feed file routes
- `artifacts/isd-manager/src/` — React frontend (Home.tsx is the main view)
- `lib/api-client-react/src/generated/` — Generated React Query hooks (do not hand-edit)
- `lib/api-zod/src/generated/` — Generated Zod schemas for server validation (do not hand-edit)

## Architecture decisions

- Contract-first: all API shapes are defined in `openapi.yaml` first, then codegen produces both React hooks and Zod validators — server and client are always in sync.
- Sync endpoint (`POST /api/isds/sync`) is idempotent: it upserts ISDs and files by name, so running it multiple times is safe.
- Status is tracked at the **feed file** level (not the ISD level), allowing per-file granularity.
- Config workflow is intentionally a stub (`POST /api/isds/:id/start-config`) — it logs the trigger and returns a result; the actual workflow integration is plugged in server-side.
- SAMPLE_ISDS in the route file acts as the "centralized inventory sheet" data source — replace with a real cloud sheet fetch (Google Sheets API, SharePoint, etc.) in the sync handler.

## Product

- Summary bar showing total ISDs, total files, and counts by review status
- Main ISD table with expandable rows: each ISD expands to reveal individual feed files
- Feed files shown as clickable hyperlinks that open in a popup window
- Per-file status label: Unreviewed / Reviewed with Feedback / Reviewed & Confirmed
- Status dropdown per file to update status in-place
- "Start Config" button per ISD row to trigger the config workflow
- "Sync Sheet" button in the header to import/refresh data from the inventory sheet
- Empty state guiding users to sync when no data exists

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Re-run `pnpm --filter @workspace/api-spec run codegen` after any change to `openapi.yaml`
- Do not hand-edit files in `lib/api-client-react/src/generated/` or `lib/api-zod/src/generated/`
- The `SAMPLE_ISDS` array in `artifacts/api-server/src/routes/isds.ts` is the placeholder for the real cloud sheet — wire up the actual cloud source there
- Feed file status values are stored as raw strings in Postgres — `unreviewed`, `reviewed_with_feedback`, `reviewed_confirmed`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

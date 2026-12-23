# @liver-care/api — Liver Care Platform backend

NestJS 11 REST API for the Liver Care Platform. This is the real backend scaffold that will eventually replace the in-memory mock in `packages/core/src/api.ts`.

## Endpoints

Business routes live under `/v1`; only `/health` sits outside it (`src/app.setup.ts` → `configureApp`, shared by `main.ts` and tests).

- `GET /health` — liveness probe returning `{ status: 'ok', uptime }`.
- `GET /v1/patients` — in-memory seed list of patients (401 until staff auth lands).
- `GET /v1/patients/:id` — one patient, or a `404` when the id is missing.

## Config

Copy `.env.example` to `.env` (read by `main.ts` in local dev). `src/platform/env.ts` validates env with zod at boot:
a missing or invalid variable stops the app and logs the variable name, never its value.
`src/platform/` holds shared infra (not a module): env, Drizzle client (`DB`), Valkey client (`REDIS`), global zod validation pipe.

## Run

```bash
# from the repo root
pnpm --filter @liver-care/api start:dev   # watch mode, http://localhost:3200
pnpm --filter @liver-care/api build       # compile to dist/
pnpm --filter @liver-care/api start:prod  # run the compiled output
pnpm --filter @liver-care/api typecheck   # tsc --noEmit
pnpm --filter @liver-care/api test        # builds core/contracts + api, then Vitest (no DB/Valkey needed)
pnpm --filter @liver-care/api test:int    # test/int on a throwaway database per run (needs `pnpm infra:up`)
pnpm --filter @liver-care/api db:generate # drizzle-kit: schema change → new SQL in drizzle/ (commit it)
pnpm --filter @liver-care/api db:migrate  # apply drizzle/ as liver_care_owner (MIGRATION_DATABASE_URL in .env)
pnpm --filter @liver-care/api db:seed     # synthetic teams, staff (every role/status), patients; idempotent; refuses production
```

Host port busy? Use the same overrides for compose and tests, e.g. `POSTGRES_PORT=55432 pnpm infra:up` then
`POSTGRES_PORT=55432 pnpm --filter @liver-care/api test:int`. Tables live in `src/modules/<m>/schema.ts` (ADR-017 §7).

The server listens on `process.env.PORT ?? 3200`.

## Data

Patients are served from an in-memory seed array in `src/patients/patients.service.ts`. This is temporary: it will be replaced by a database-backed service that supersedes the mock in `packages/core/src/api.ts`.

# @liver-care/api — Liver Care Platform backend

NestJS 11 REST API for the Liver Care Platform. This is the real backend scaffold that will eventually replace the in-memory mock in `packages/core/src/api.ts`.

## Endpoints

Business routes live under `/v1`; only `/health` sits outside it (`src/app.setup.ts` → `configureApp`, shared by `main.ts` and tests).

- `GET /health` — liveness probe returning `{ status: 'ok', uptime }`.
- `POST /v1/auth/staff/login`, `POST /v1/auth/staff/mfa`, `POST /v1/auth/refresh` — staff sign-in (password →
  TOTP), token rotation (public routes, FR-1006).
- `GET /v1/patients` — in-scope patients from PostgreSQL (`access.scopeFilter`), `{data, pagination}`.
- `GET /v1/patients/:id` — one patient; out of scope and missing both answer `404 NOT_FOUND` (OQ-083 interim).

Every other route needs a staff access JWT (`Authorization: Bearer`) and an `@RequirePerm`; a route without one
answers 403 (fail-closed). Responses go through their contract schema (`@ZodSerializerDto`).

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

Tables live in `src/modules/<m>/schema.ts`; migrations in `drizzle/`; synthetic dev data via `db:seed`. The API supersedes the mock in `packages/core/src/api.ts` slice by slice.

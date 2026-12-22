# @liver-care/api — Liver Care Platform backend

NestJS 11 REST API for the Liver Care Platform. This is the real backend scaffold that will eventually replace the in-memory mock in `packages/core/src/api.ts`.

## Endpoints

- `GET /health` — liveness probe returning `{ status: 'ok', uptime }`.
- `GET /patients` — in-memory seed list of patients.
- `GET /patients/:id` — one patient, or a `404` when the id is missing.

## Run

```bash
# from the repo root
pnpm --filter @liver-care/api start:dev   # watch mode, http://localhost:3200
pnpm --filter @liver-care/api build       # compile to dist/
pnpm --filter @liver-care/api start:prod  # run the compiled output
pnpm --filter @liver-care/api typecheck   # tsc --noEmit
pnpm --filter @liver-care/api test        # no-op placeholder for now
```

The server listens on `process.env.PORT ?? 3200`.

## Data

Patients are served from an in-memory seed array in `src/patients/patients.service.ts`. This is temporary: it will be replaced by a database-backed service that supersedes the mock in `packages/core/src/api.ts`.

# @liver-care/contracts

API contract package — zod schemas + `z.infer` types are the **single source of truth** for the API, shared by
`apps/web`, `apps/mobile` and `apps/api`. Zero runtime logic; the only peer dependency is `zod`.

```bash
pnpm --filter @liver-care/contracts build      # tsup → dist/ (ESM + CJS + d.ts)
pnpm --filter @liver-care/contracts dev        # watch mode
pnpm --filter @liver-care/contracts typecheck
pnpm --filter @liver-care/contracts openapi    # regenerates openapi/openapi.json (committed for review)
```

- `src/index.ts` — public surface; apps import from `@liver-care/contracts` only.
- `src/common/` — shared building blocks (ids, datetime, error envelope, pagination).
- `src/<domain>/<entity>.schema.ts` — pure zod schemas.
- `src/<domain>/<entity>.route.ts` — OpenAPI registration, imported **only** by `openapi.ts`.
- Contract-first workflow & conventions: `packages/contracts/src/` + `docs/02-architecture/TECH-STACK.md` (historical rationale: `docs/archive/api-contracts.md`).

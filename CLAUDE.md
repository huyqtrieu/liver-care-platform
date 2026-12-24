# Project guide for coding agents

Liver-transplant outpatient follow-up platform (Bệnh viện Nhi Đồng 2). pnpm monorepo: `apps/web` (Next.js),
`apps/mobile` (Expo), `apps/api` (NestJS), `packages/core` (domain logic, prototype mock API), `packages/ui`
(the only component library), `packages/contracts` (zod contracts + OpenAPI). Setup and commands: `README.md`.

## Source of truth

- Requirements: `docs/01-requirements/SRS.md` is the V1 spec; traceability matrix SRS 5.1. BRD = business view.
- Current code is a **prototype**. Where it differs from the SRS, the SRS wins; record the difference in
  `docs/04-quality/PROTOTYPE-GAPS.md` (GAP-xx) instead of changing the spec to match code.
- Open decisions live only in `docs/decisions/OPEN-QUESTIONS.md` (OQ-xxx). Reference the ID; never decide a
  clinical, legal or budget question in code or docs — mark it "đề xuất, chờ <owner>".
- Architecture/ADRs: `docs/02-architecture/ARCHITECTURE.md`; infra: `DEPLOYMENT.md`; stack: `TECH-STACK.md`.
- Doc index and reading order: `docs/README.md`.

## Rules

- Repo has a GitHub remote `origin` set up by the owner; agents may push feature branches and `develop`, never `main` (the owner does) and never with force. GitHub Actions CI runs on PRs and on `main` and `develop` (OQ-060 still open), but
  still run checks locally before every commit:
  `pnpm typecheck && pnpm test && pnpm lint`.
- Commits and PRs carry only the human author: no AI `Co-Authored-By` trailer, no "Generated with …" line, no AI
  git author/committer. Work on a branch off `main`; never rewrite history that is already on `origin`.
- Triage thresholds, PELD/MELD formulas and permission grants (`packages/core/src/access.ts`) are clinical/security
  logic: change only with a matching SRS requirement and a test; triage changes also need the hazard log
  (`docs/04-quality/HAZARD-LOG.md`) and clinical sign-off.
- `apps/api` modules (`src/modules/<m>/`) own their tables and expose only `index.ts` (facade + domain events);
  cross-module commands go through domain events (outbox → BullMQ), never direct table access (ADR-017).
- New API shapes go in `packages/contracts` first (error envelope with `code`, `{data, pagination}` / `{data, nextCursor}`).
- No real patient data anywhere outside production; never read or commit `client-docs/`. `.claude/settings.json` denies reading it;
  `.dockerignore` keeps it out of images.
- No external data egress beyond the allowlist in DEPLOYMENT (no foreign AI APIs; OCR is the hospital's internal server).
- Vendor SDKs, names, error codes and timings live only in adapters (`apps/api/src/platform/`, `apps/ai-extractor`), never in modules, contracts or
  core (ADR-019). `pnpm lint` checks names against `scripts/vendor-baseline.json`; its numbers only go down.
- Docs are Vietnamese; when editing a versioned doc, bump its version and add a history row.
- Local only, never commit (all gitignored): `client-docs/`, `.env*`, `.mcp.json` (copy `.mcp.example.json`),
  `reports/` (design-review PDF/HTML), agent tooling (`.agents/`, `.claude/agents/`, `.claude/skills/`,
  `.claude/settings.local.json`, `.dsh/`, `skills-lock.json`), `.archify/`, `.venv/`. Superseded docs are deleted,
  not archived: git history keeps them (old research: `git show 7f3a3bd:docs/archive/<file>`; M2/M4 specs and the
  2026-12-24 audit: `git show c921e12:spec/<file>`). Delete a `spec/` file once implemented, after moving its open
  decisions to OPEN-QUESTIONS.
- CodeGraph index (`.codegraph/`, local, gitignored except its `.gitignore`; exclusions in `codegraph.json`): query it before grep/reading files.
  lefthook runs `codegraph sync` after pull, rebase, checkout and commit; uncommitted edits sync on the next of those
  (or run `codegraph sync`). New clone: `codegraph init -y`.
- `apps/web/AGENTS.md` and `apps/mobile/AGENTS.md` hold framework-specific rules — read them before touching those apps.

## Code style

Biome (`biome.json`) owns formatting, import order and lint; the lefthook pre-commit hook formats staged files and runs
`pnpm typecheck`. Don't hand-format or argue style — run `pnpm format`. Formatter output: no semicolons, single quotes
(double in JSX), trailing commas, 2 spaces, 120 columns. Rules Biome can't check:

- TypeScript strict. `tsc` is TypeScript 7; the `typescript` package is a TS 6 alias for tools (nest build, tsup, next,
  expo) — keep `"typescript": "catalog:"`, never bump it per package. No `any`: use `unknown` and narrow.
- `import type` for type-only imports, except in `apps/api`: Nest DI reads constructor types from decorator metadata,
  so injected classes must be value imports (Biome `useImportType` is off there).
- Names: types/classes/components `PascalCase`; functions/variables `camelCase`; constants and DI tokens `UPPER_SNAKE`;
  zod schemas end in `Schema` with types from `z.infer`. Files: api `<name>.<kind>.ts` (`patients.service.ts`),
  React components `PascalCase.tsx`, everything else `camelCase.ts`.
- Small pure helpers as `const` arrows; exported entry points as `function`. Early returns over nested `if`.
  No classes outside Nest providers/modules.
- Errors: throw Nest `HttpException`s carrying a contract `code`; never log or echo values that may hold PHI or secrets.
- Comments: only the why, one line. Keep existing comments.
- Tests: `apps/api/test/*.test.mjs` on Vitest against `dist/`; `packages/*` on `node --test`.
- Prototype code (web, mobile, core, ui) has lint debt downgraded to warnings in `biome.json`; don't add new warnings,
  and fix the ones in code you touch.

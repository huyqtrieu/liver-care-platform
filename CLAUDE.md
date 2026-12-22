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

- Repo has a GitHub remote `origin` set up by the owner; agents never push. CI is not running yet (OQ-060), so run checks
  locally before every commit:
  `pnpm typecheck && pnpm test && pnpm lint`.
- Triage thresholds, PELD/MELD formulas and permission grants (`packages/core/src/access.ts`) are clinical/security
  logic: change only with a matching SRS requirement and a test; triage changes also need the hazard log
  (`docs/04-quality/HAZARD-LOG.md`) and clinical sign-off.
- `apps/api` modules (`src/modules/<m>/`) own their tables and expose only `index.ts` (facade + domain events);
  cross-module commands go through domain events (outbox → BullMQ), never direct table access (ADR-017).
- New API shapes go in `packages/contracts` first (error envelope with `code`, `{data, pagination}` / `{data, nextCursor}`).
- No real patient data anywhere outside production; never read or commit `client-docs/`. `.claude/settings.json` denies reading it;
  `.dockerignore` keeps it out of images.
- No external data egress beyond the allowlist in DEPLOYMENT (no foreign AI APIs; OCR is the hospital's internal server).
- Docs are Vietnamese; when editing a versioned doc, bump its version and add a history row.
- `apps/web/AGENTS.md` and `apps/mobile/AGENTS.md` hold framework-specific rules — read them before touching those apps.

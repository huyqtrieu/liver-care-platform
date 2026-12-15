# Ghép Gan

Monorepo (pnpm workspaces). Design rules: see `DESIGN.md`.

```bash
pnpm install
pnpm web        # http://localhost:3100  doctor + admin dashboard
pnpm mobile     # Expo dev server: caregiver, doctor, nurse app
pnpm test       # PELD and triage unit tests
pnpm typecheck
```

Web routes: `/bac-si` (triage + transplant consult requests), `/bac-si/benh-nhan` (patients),
`/bac-si/benh-nhan/[id]?tab=…` (record: overview, history and exam, results with AI review, treatment and
prescriptions, transplant work-up, messages), `/bac-si/cho-duyet` (AI-read results awaiting review),
`/bac-si/lich-hen` and `/bac-si/lich-hen/[id]` (appointments, video consult room), `/bac-si/tin-nhan` (inbox),
`/quan-tri` (department overview and export), `/quan-tri/nhan-su` (staff). Feature map: `FEATURES.md`.

## AI document reading

`apps/web/app/api/ai/trich-xuat/route.ts` sends an uploaded image or PDF to Claude (`claude-opus-5-5`, structured
output, server-side refusal fallback) and returns lab values with confidence plus a findings summary. A doctor
approves every value before it enters the record. Set `ANTHROPIC_API_KEY` in `apps/web/.env.local` to enable it;
without it the route returns 503 and the UI falls back to a demo reader. Do not send real patient documents until
the hospital has a data-processing agreement and patient consent (Nghị định 13/2023/NĐ-CP).

Data is an in-memory mock with simulated network latency (`packages/core/src/api.ts`). It resets on reload.
In development, the "Giả lập mất mạng" button makes the next write fail, so the optimistic rollback can be seen.

# syntax=docker/dockerfile:1
# apps/ai-extractor image (ADR-015: separate container). Build from the repo root (needs the workspace + lockfile):
#   docker build -f apps/ai-extractor/Dockerfile -t liver-care/ai-extractor .
# Node runs the TypeScript sources directly (type stripping); only @liver-care/contracts is built.

FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo
# Every workspace manifest is copied so `--frozen-lockfile` sees the same importers as the lockfile.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/ai-extractor/package.json apps/ai-extractor/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/core/package.json packages/core/
COPY packages/contracts/package.json packages/contracts/
COPY packages/ui/package.json packages/ui/

# shamefully-hoist: contracts' peer zod must resolve from /app/node_modules (same reason as apps/api/Dockerfile).
FROM base AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts --config.shamefully-hoist=true --filter @liver-care/ai-extractor...

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter @liver-care/contracts...
COPY packages/contracts packages/contracts
RUN pnpm --filter @liver-care/contracts build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /repo/node_modules node_modules
COPY --from=prod-deps /repo/apps/ai-extractor/node_modules apps/ai-extractor/node_modules
COPY --from=build /repo/packages/contracts/package.json packages/contracts/
COPY --from=build /repo/packages/contracts/dist packages/contracts/dist
COPY apps/ai-extractor/package.json apps/ai-extractor/
COPY apps/ai-extractor/src apps/ai-extractor/src
WORKDIR /app/apps/ai-extractor
USER node
# Internal HTTP (D3): POST /extract, GET /health on PORT (default 3300); env in apps/ai-extractor/.env.example.
EXPOSE 3300
CMD ["node", "src/main.ts"]

# syntax=docker/dockerfile:1
# apps/api image. Build from the repo root (needs the workspace + lockfile):
#   docker build -f apps/api/Dockerfile -t liver-care/api .
# Runtime config comes only from env (src/platform/env.ts); the image holds no secrets and no .env.

FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo
# Every workspace manifest is copied so `--frozen-lockfile` sees the same importers as the lockfile.
# No .npmrc: its node-linker=hoisted (for Expo) installs the whole workspace; the default isolated linker honours --filter.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/ai-extractor/package.json apps/ai-extractor/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/core/package.json packages/core/
COPY packages/contracts/package.json packages/contracts/
COPY packages/ui/package.json packages/ui/

# Runtime dependencies only. --ignore-scripts: root `prepare` (lefthook) needs .git; api deps need no install scripts.
# shamefully-hoist: workspace packages get no node_modules of their own under --prod, so their peers (zod for
# contracts) must resolve from /app/node_modules — else a runtime import fails with "Cannot find module 'zod'".
FROM base AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts --config.shamefully-hoist=true --filter @liver-care/api...

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter @liver-care/api...
COPY packages/core packages/core
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @liver-care/core --filter @liver-care/contracts build && pnpm --filter @liver-care/api build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3200
WORKDIR /app
# Same layout as the repo so pnpm's relative symlinks (node_modules/.pnpm, @liver-care/* → packages/*) resolve.
# Files stay root-owned (read-only for the app); the process runs as the unprivileged `node` user.
COPY --from=prod-deps /repo/node_modules node_modules
COPY --from=prod-deps /repo/apps/api/node_modules apps/api/node_modules
COPY --from=build /repo/packages/core/package.json packages/core/
COPY --from=build /repo/packages/core/dist packages/core/dist
COPY --from=build /repo/packages/contracts/package.json packages/contracts/
COPY --from=build /repo/packages/contracts/dist packages/contracts/dist
COPY --from=build /repo/apps/api/package.json apps/api/
COPY --from=build /repo/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3200
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/main.js"]

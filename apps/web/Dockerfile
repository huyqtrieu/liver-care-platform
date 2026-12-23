# syntax=docker/dockerfile:1
# apps/web image (Next standalone server). Build from the repo root:
#   docker build -f apps/web/Dockerfile -t liver-care/web --build-arg API_BASE_URL=http://api:3200 .
# NEXT_PUBLIC_* are inlined at build time. API_BASE_URL is needed twice: as a build arg (selects real sign-in through
# the BFF, M2-L4) and at runtime (where the BFF calls). No OCR from the web tier: sheets are read by the api worker
# through ai-extractor (GAP-20). NEXT_PUBLIC_DEMO=1 fails the build (GAP-18).

FROM node:24-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo
# Same hoisted layout as local dev (.npmrc) — the web build is proven on it. Only the standalone output ships,
# so installing the whole workspace here costs build time, not image size.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/ai-extractor/package.json apps/ai-extractor/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/core/package.json packages/core/
COPY packages/contracts/package.json packages/contracts/
COPY packages/ui/package.json packages/ui/
# --ignore-scripts: root `prepare` (lefthook) needs .git.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts
# `pnpm --filter web build` builds @liver-care/contracts first, so its source must be here too.
COPY packages/contracts packages/contracts
COPY packages/core packages/core
COPY packages/ui packages/ui
COPY apps/web apps/web
ARG NEXT_PUBLIC_DEMO=
ARG API_BASE_URL=
ENV NEXT_PUBLIC_DEMO=$NEXT_PUBLIC_DEMO API_BASE_URL=$API_BASE_URL
RUN pnpm --filter web build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3100 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# Files stay root-owned; only Next's cache dir is writable by the unprivileged `node` user.
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build /repo/apps/web/public apps/web/public
RUN mkdir -p apps/web/.next/cache && chown node:node apps/web/.next/cache
USER node
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/login').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/web/server.js"]

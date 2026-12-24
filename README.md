# Ghép Gan

Outpatient follow-up support tool for liver transplant candidates and recipients — children (PELD, under 12) and
patients aged 12 and over (MELD 3.0) — for Khoa Gan mật tụy & Ghép gan, Bệnh viện Nhi Đồng 2. Monorepo (pnpm
workspaces). Design rules: `DESIGN.md`.

Positioning: công cụ hỗ trợ theo dõi ngoại trú, **không thay thế EMR/HIS**. Đơn thuốc chính thức nằm trên HIS; app chỉ
ghi nhận để nhắc và theo dõi. TT 13/2025/TT-BYT là tham chiếu khi tích hợp EMR (không tuyên bố tuân thủ từ đầu).
HIS/LIS/PACS nằm ngoài V1; roadmap V1.1 ưu tiên tích hợp LIS. Triage và điểm PELD/MELD là công cụ hỗ trợ — bác sĩ quyết
định cuối cùng; phân loại SaMD **chưa kết luận — cần pháp chế xác minh** (`docs/04-quality/HAZARD-LOG.md`).
Feature map: `FEATURES.md`. Tài liệu yêu cầu chuẩn hóa (BRD chuẩn BABOK v3 / SRS chuẩn IEEE 830): `docs/01-requirements/BRD.md`, `docs/01-requirements/SRS.md`.

## Layout

| Folder          | Role                                                                                                                                                                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web`      | Doctor + admin dashboard (Next.js 16 + Tamagui)                                                                                                                                                                                                                                                                          |
| `apps/mobile`   | Patient + staff app (Expo SDK 58 + Expo Router)                                                                                                                                                                                                                                                                          |
| `apps/api`      | REST backend (NestJS 11) — gradually replaces the in-memory mock                                                                                                                                                                                                                                                         |
| `packages/core` | Types, PELD/MELD, triage rules, formatting, mock API                                                                                                                                                                                                                                                                     |
| `packages/ui`   | Shared component library (Tamagui). The only component library.                                                                                                                                                                                                                                                          |
| `client-docs/`  | Client-supplied documents (.docx). Not committed (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP).                                                                                                                                                                                                  |
| `docs/`         | Tài liệu dự án — mục lục và thứ tự đọc tại `docs/README.md`: `01-requirements/` (BRD, SRS), `02-architecture/` (ARCHITECTURE, DEPLOYMENT, TECH-STACK, sơ đồ), `04-quality/` (TEST-STRATEGY, HAZARD-LOG, PROTOTYPE-GAPS), `decisions/` (OPEN-QUESTIONS). Markdown source (Word export on demand via `scripts/md2docx.py`) |
| `scripts/`      | Tooling, e.g. `md2docx.py` (Markdown → Word)                                                                                                                                                                                                                                                                             |

## Docs

- `docs/README.md` — mục lục tài liệu, thứ tự đọc theo vai trò, quy tắc cập nhật
- `docs/02-architecture/TECH-STACK.md` — decided technical stack
- `docs/01-requirements/BRD.md` / `docs/01-requirements/SRS.md` — tài liệu yêu cầu chuẩn hóa (BRD chuẩn BABOK v3 / SRS chuẩn IEEE 830)
- `docs/02-architecture/ARCHITECTURE.md` — kiến trúc mức cao **HLD phần mềm** (C4 L1/L2, luồng dữ liệu, ADR, rủi ro)
- `docs/02-architecture/DEPLOYMENT.md` — **kiến trúc triển khai** (Phương án A/B/C, capacity/TCO, bàn giao vận hành, bảo mật hạ tầng)
- `docs/04-quality/TEST-STRATEGY.md` — chiến lược kiểm thử (cấp kiểm thử, cổng CI, dữ liệu tổng hợp, UAT + ký duyệt lâm sàng)
- `docs/04-quality/HAZARD-LOG.md` — nhật ký mối nguy an toàn lâm sàng (ISO 14971 / DCB0129), Trưởng khoa ký duyệt
- `docs/decisions/OPEN-QUESTIONS.md` — sổ câu hỏi mở duy nhất (OQ-001…), mọi tài liệu khác chỉ trỏ tới mã OQ
- `docs/04-quality/PROTOTYPE-GAPS.md` — sai lệch prototype ↔ đặc tả V1 (GAP-xx)

## First-time setup

Requires Node `^24.23.0 || >=26.15.0` (`.nvmrc` = 24), pnpm 10, Docker.

```bash
nvm use                      # Node from .nvmrc
pnpm install
cp apps/api/.env.example apps/api/.env      # likewise apps/web, apps/mobile
pnpm infra:up                # Postgres 18, Valkey, MinIO (+bucket), ClamAV — docker-compose.yml
                             # host ports overridable, e.g. VALKEY_PORT=6380 pnpm infra:up
                             # LiveKit + TURN: see "Chạy video local" below
pnpm contracts:build && pnpm core:build && pnpm typecheck && pnpm test && pnpm lint
codegraph init -y            # optional: local code index for agents (brew/npm `codegraph`); git hooks keep it synced
```

The repo has a GitHub remote (`origin`); it is public (owner's decision, 2026-12-24), so never
commit secrets or patient data. The owner pushes `main`, agents push branches and `develop`; the long-term remote is open
(OQ-060).
CI (`.github/workflows/ci.yml`) runs on PRs and on pushes to `main` and `develop`; still run these checks locally before every commit.
Postgres roles (`liver_care_owner` for migrations, `liver_care_app` at runtime) are created by `infra/postgres/init` on an
empty volume only; after pulling a change there, reset dev data with `docker compose down -v && pnpm infra:up`. Valkey
requires a password (`VALKEY_PASSWORD`, dev default in `docker-compose.yml`). Never put real patient data in local, CI or
staging (`docs/04-quality/TEST-STRATEGY.md`); `client-docs/` is never used as test data.

Seeded columns are encrypted with the keys in `apps/api/.env` (`AES_KEY_CURRENT`, `PHONE_HMAC_KEY`). Changing either key
after seeding leaves those rows unreadable: patient detail answers 500 and the log shows `UNKNOWN_KEY` (no data leaks),
and the seed does not re-encrypt rows it already inserted. Keep the keys, or reset dev data with
`docker compose down -v && pnpm infra:up`, then `pnpm --filter @liver-care/api db:migrate && pnpm --filter @liver-care/api db:seed`.
A new `TOKEN_HASH_PEPPER` signs every session out. Key rotation with old-key decryption is still open (OQ-016, HZ-56).

## Run

```bash
pnpm web        # http://localhost:3100  doctor + admin dashboard
pnpm mobile     # Expo dev server: caregiver, doctor, nurse app
pnpm api        # http://localhost:3200  NestJS backend (start:dev)
pnpm contracts:build   # @liver-care/contracts → dist/ (run before api typecheck)
pnpm core:build        # @liver-care/core → dist/ (CJS for apps/api; web/mobile read src/)
pnpm contracts:openapi # regenerate openapi/openapi.json (committed for review)
pnpm test       # all packages: core unit tests (PELD, MELD 3.0, triage, access), apps/api tests on Vitest (no contract tests yet)
pnpm typecheck  # tsc --noEmit (TypeScript 7) for every package
pnpm lint       # Biome: lint + format + import order, whole repo
pnpm format     # Biome: apply format + safe fixes, whole repo
pnpm infra:down # stop local infrastructure
```

## Test stack (always on)

`docker-compose.stack.yml` runs PostgreSQL, Valkey, api, worker and web with real staff sign-in (BFF) as a separate
Compose project (`liver-care-stack`) with its own data and ports, so it stays up beside `pnpm infra:up` and the dev
servers, and restarts with Docker. Synthetic seed data and dev-only secrets only.

```bash
pnpm stack:up      # build + start; rerun after a code change (migrations + seed run again, data kept)
pnpm stack:totp    # current 6-digit code for every seeded staff account
pnpm stack:logs    # follow api/worker/web logs
pnpm stack:down    # stop, data kept;  pnpm stack:reset  stop and wipe the data
```

Web http://localhost:13100, API http://localhost:13200 (override with `STACK_WEB_PORT`, `STACK_API_PORT`). Sign in as
`bs.an`, `dd.binh` (team A), `bs.cuong` (team B), `tk.hoa` (head) or `qt.khoa` (admin) with password `Demo@2026` and
the code from `pnpm stack:totp`; `bs.lam` is locked. The session cookies are `Secure`: use Chrome or Firefox, which
accept them on `localhost`. The demo password is set only when `SEED_DEMO_PASSWORD` is given to the seed (this stack).

SMS (OTP codes, staff activation links) goes to a dev sink, not a phone, until the vendor is chosen (OQ-006): open
http://localhost:13300 (or `curl localhost:13300/messages`). Caregivers sign in with `0900000401`…`0900000408`
(`0900000405` is active). Outside the stack: `node infra/sms-sink.mjs` and `SMS_PROVIDER=http`,
`SMS_HTTP_URL=http://localhost:8080/` in `apps/api/.env`. The sink also takes Zalo ZNS messages
(`ZNS_PROVIDER=http`, see `apps/api/.env.example`).

## Docker images

`apps/api/Dockerfile` and `apps/web/Dockerfile` (Next standalone) build from the repo root, run as the non-root
`node` user and carry a `HEALTHCHECK`. The api takes all config from env and refuses to start if it is missing.

```bash
docker compose --profile app up -d --build   # postgres + valkey + api (:3200) + web (:3100), dev-only secrets
docker build -f apps/api/Dockerfile -t liver-care/api .
docker build -f apps/web/Dockerfile -t liver-care/web .
```

Busy host port? Override, e.g. `POSTGRES_PORT=55432 VALKEY_PORT=56379 API_PORT=13200 WEB_PORT=13100`.

## Backend API (`apps/api`)

NestJS 11, default port 3200 (override with `PORT`). Current endpoints:

| Method | Path                                 | Description                                                                                 |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------- |
| GET    | `/health`                            | Liveness probe → `{ status: 'ok', uptime }` (public)                                        |
| POST   | `/v1/auth/staff/login`               | Staff sign-in step 1: password → MFA challenge (public)                                     |
| POST   | `/v1/auth/staff/mfa`                 | Step 2: TOTP → access JWT + refresh token (public)                                          |
| POST   | `/v1/auth/refresh`                   | Refresh rotation with reuse detection (public)                                              |
| GET    | `/v1/patients`                       | In-scope patients from PostgreSQL, `{data, pagination}` (`record:read`)                     |
| GET    | `/v1/patients/:id`                   | One patient; out of scope and missing both answer 404 (`record:read`)                       |
| GET    | `/v1/audit-events`                   | Audit log, newest first, category/outcome/since filters (`audit:read`)                      |
| PATCH  | `/v1/patients/:id/team`              | Head moves a patient to another team, `version` checked (`patient:assign`)                  |
| GET    | `/v1/reports/team-coverage`          | Active nurses/doctors and patients per team, counts only (`report:view`)                    |
| GET    | `/v1/reports/uncovered-patients`     | Patients of teams with no active clinical staff (`patient:assign`)                          |
| POST   | `/v1/patients`                       | New record; code kept as given or server-made, duplicate rules from env (`patient:create`)  |
| POST   | `/v1/patients/import`                | CSV import, interim template; failed and duplicate rows listed (`patient:create`)           |
| GET    | `/v1/care-teams`                     | Team names for pickers (`patient:create`)                                                   |
| POST   | `/v1/access-grants`                  | Break-glass on one patient, reason ≥ 15 characters, 4 h (`access:breakGlass`)               |
| POST   | `/v1/access-grants/:id/revoke`       | The creator ends a grant early; the next request loses access (`access:breakGlass`)         |
| GET    | `/v1/access-grants`                  | Grants for review: reason, who, record code, overdue after 72 h (`audit:read`)              |
| POST   | `/v1/access-grants/:id/review`       | Head records the review once (`access:review`)                                              |
| GET    | `/v1/me/records`                     | Caregiver: records of `active` links with basis, level, dob (`record:read`)                 |
| POST   | `/v1/me/records/:patientId/consents` | Caregiver's first consent for one record (full link, not `authorised`; staff → 403)         |
| POST   | `/v1/auth/patient/otp`               | Caregiver asks for an SMS code; same answer for any number; 60 s / 5 per hour (public)      |
| POST   | `/v1/auth/patient/otp/verify`        | Code → caregiver session + every link status; 5 wrong answers void the code (public)        |
| POST   | `/v1/staff/invites`                  | Admin invites; clinical roles wait for the head, admin is sent at once (`user:manage`)      |
| GET    | `/v1/staff/approvals`                | Requests waiting for a head (`staff:approve`)                                               |
| POST   | `/v1/staff/approvals/:id/approve`    | Head approves (never their own request); `/reject` deactivates the invite (`staff:approve`) |
| GET    | `/v1/auth/activation/:token`         | Invite link: who, role, TOTP secret to enrol (public; dead link → 404)                      |
| POST   | `/v1/auth/activation/:token`         | Password ≥ 12 + first TOTP code + pledge version; single use (public)                       |
| GET    | `/v1/staff`                          | Staff accounts with role, status, 2FA, teams (`user:read`)                                  |
| POST   | `/v1/staff/:id/teams`                | Request a nurse's/doctor's new team set; applied after the head approves (`team:manage`)    |
| POST   | `/v1/staff/:id/mfa-reset`            | Request an MFA reset; after approval sessions end and a new link goes out (`user:manage`)   |
| PATCH  | `/v1/staff/:id/role`                 | Admin changes a role directly; never their own; the last admin stays (`user:manage`)        |
| POST   | `/v1/staff/:id/status`               | Lock, deactivate (sessions end at once) or reactivate, with a reason (`user:manage`)        |

Build with `pnpm api:build` (→ `dist/`). Contracts: `packages/contracts/openapi/openapi.json`. Web and mobile still
use the mock in `packages/core/src/api.ts` until they switch to the API. See `apps/api/README.md`.

## Web sign-in (BFF)

Set `API_BASE_URL` (e.g. `http://localhost:3200`) for `apps/web` and staff sign in against `apps/api` through the BFF
route handlers `app/api/auth/{login,mfa,logout}`, `app/api/me` and `app/api/v1/[...path]` (ADR-011). Tokens stay in
`httpOnly; SameSite=Strict` cookies; an expired access token is refreshed once for all waiting requests
(`packages/core/src/session-tokens.ts`). The flag is read at build time too, so rebuild after changing it. Screens
still show mock data under a mock account of the same role ("Dữ liệu mẫu", GAP-28). Without `API_BASE_URL` the web
keeps the demo sign-in. A production build with `NEXT_PUBLIC_DEMO=1` fails unless `VERCEL_ENV=preview` (GAP-18).

```bash
API_BASE_URL=http://localhost:3200 pnpm web   # real sign-in; apps/api and its seed must be running
```

## Mobile sign-in (real API)

`apps/mobile` runs on the mock unless the build sets `EXPO_PUBLIC_API_BASE_URL` (M2-L5). With it, staff sign in with
password + TOTP and caregivers with the SMS code, straight against the API with a Bearer token; the token pair lives in
`expo-secure-store` on a phone (memory only on Expo web, so a reload signs out). Screens still show the mock data of the
same role, with a "Dữ liệu mẫu" banner (GAP-28), except the caregiver's appointments (list, book, cancel, join button by
server time — M4-L9), which use the API. Against the test stack:

```bash
cd apps/mobile && EXPO_PUBLIC_API_BASE_URL=http://localhost:13200 npx expo start --web --port 8082
```

A production build (`expo export`, EAS) with `EXPO_PUBLIC_DEMO=1` stops in `app.config.ts` (GAP-18).

## Web routes

`/doctor` (triage + transplant consult requests), `/doctor/patients` (patients: text search + blood-group filter),
`/doctor/patients/[id]?tab=…` (record: overview, history and exam, results with AI review, treatment and
prescriptions, transplant work-up, messages), `/doctor/review` (AI-read results awaiting review),
`/doctor/appointments` and `/doctor/appointments/[id]` (appointments, video consult room), `/doctor/messages` (inbox),
`/admin` (department overview and export), `/admin/staff` (staff).

## AI document reading

The web tier never calls OCR (GAP-20, M3.12b). With the real API the intake uploads the file, the api worker reads it
after a clean virus scan when the patient consented (`aiReading`), and staff can ask for a (re-)read with
`POST /v1/documents/:id/extract` and see the values with `GET /v1/documents/:id/extraction`; 503 "dịch vụ đọc tài liệu
tạm ngừng", missing consent or the rate limit lead to manual entry. The mock/demo mode fills labelled sample values in
the browser, never from the file. No AI traffic leaves the country. Production `apps/ai-extractor` is a standalone app with an `OcrProvider` port (`BvOcrAdapter` for that server,
`MockOcrAdapter` for dev/CI — ADR-015) (API contract, accuracy, units and SLA: open
question for CNTT BV — `docs/decisions/OPEN-QUESTIONS.md` OQ-009, OQ-023).

Staff with `document:approve` (doctor, nurse) approve every value before it enters the record. Every value, OCR or
manual, goes through unit normalisation and plausibility checks (SRS FR-409); manual lab entry (FR-408) is the
fallback when OCR fails or is unsure. The `aiReading` consent gates only the AI step, not the upload. The staff
session in the prototype is a **demo cookie — not for production**. Do not send real patient documents until patient
consent and the DPIA are in place (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP).

## Video consult

V1 dùng **LiveKit self-host trong nước** (VM cloud VN ở phương án A, on-prem ở phương án B) kèm TURN tự host — không dùng
LiveKit Cloud. Sự cố video → khám trực tiếp hoặc gọi điện. Ghi hình là P2 (lưu MinIO/vStorage nội địa, cần đồng ý).

### Chạy video local

LiveKit chạy bằng file cấu hình `infra/livekit/livekit.yaml` (TURN tích hợp qua UDP 3478, không egress/ghi hình):

```bash
docker compose --profile video up -d livekit   # chỉ LiveKit; `pnpm infra:up` chạy phần còn lại
curl -i http://127.0.0.1:7880                  # 200 OK
docker compose --profile video stop livekit
```

- Khóa: compose đọc `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` từ shell hoặc `.env` ở gốc repo (mặc định chỉ cho dev:
  `devkey` / `dev-only-livekit-secret-not-for-prod`); đặt cùng giá trị trong `apps/api/.env` (secret ≥ 32 ký tự).
- `apps/api/.env`: `VIDEO_PROVIDER=livekit` bật video; khi đó cần `LIVEKIT_URL` (server gọi), `LIVEKIT_PUBLIC_URL`
  (trả cho thiết bị), hai biến khóa ở trên và `VIDEO_E2EE_ENABLED=false`. Không đặt `VIDEO_PROVIDER` = tắt video: API
  vẫn chạy (cả production), endpoint video trả 503 `SERVICE_UNAVAILABLE`. Host
  `*.livekit.cloud` bị từ chối (FR-1304); `VIDEO_E2EE_ENABLED=true` bị từ chối ở production tới khi OQ-029 đóng.
- Điện thoại thật trong LAN: `LIVEKIT_NODE_IP=<IP LAN> LIVEKIT_BIND_IP=0.0.0.0 docker compose --profile video up -d
  livekit`, rồi `LIVEKIT_PUBLIC_URL=ws://<IP LAN>:7880`. Cổng: 7880/tcp (signal), 7881/tcp (WebRTC TCP), 3478/udp
  (TURN), 50000–50100/udp (WebRTC), 30000–30050/udp (relay TURN). Kiểm từ máy khác: `curl http://<IP LAN>:7880`.
- Webhook về API: mặc định `http://host.docker.internal:3200/v1/video/webhook` (API chạy trên máy); với
  profile `app` đặt `LIVEKIT_WEBHOOK_URL=http://api:3200/v1/video/webhook`. Route webhook làm ở M4-L7b.
- Kiểm ép relay local (M4-L15): client đặt `iceTransportPolicy: 'relay'` (`rtcConfig` của `livekit-client`). Trên
  Docker Desktop SFU trả lời từ IP container chứ không từ `NODE_IP`, nên TURN loại gói và cuộc gọi ép relay không nối
  được với `NODE_IP=127.0.0.1`: đặt `NODE_IP` = IP cố định của container (mạng compose riêng) và cho trình duyệt gọi
  TURN qua `127.0.0.1:3478`. TURN/TLS (cần chứng chỉ) và kiểm lãnh thổ VN thuộc staging (OQ-028).
- App người chăm sóc (M4-L11): phòng gọi dùng `@livekit/react-native`, chỉ chạy trên dev build local (D-14, không EAS,
  không Expo Go): `cd apps/mobile && EXPO_PUBLIC_API_BASE_URL=http://<IP LAN>:13200 npx expo run:android` (hoặc
  `run:ios`); `ios/`, `android/` sinh bằng prebuild, không commit. Bundle id/package `dev.livercare.mobile` là id dev
  tạm; id chính thức theo tài khoản store của BV. Expo web hiện màn dự phòng (khám trực tiếp / gọi khoa).

Data is an in-memory mock with simulated network latency (`packages/core/src/api.ts`). It resets on reload.
In development, the "Giả lập mất mạng" button makes the next write fail, so the optimistic rollback can be seen.

## Export documents to Word

`docs/01-requirements/BRD.md` and `docs/01-requirements/SRS.md` are the source of truth. To export Word:

```bash
.venv/bin/python scripts/md2docx.py docs/01-requirements/BRD.md docs/01-requirements/BRD.docx
.venv/bin/python scripts/md2docx.py docs/01-requirements/SRS.md docs/01-requirements/SRS.docx
```

Requires the local `.venv` with `python-docx` (see `.gitignore`; `.venv/` is not committed).

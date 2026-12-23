# Kế hoạch triển khai: M1-L1b (T4a) — Drizzle + migration `identity`, `access` + hạ tầng `test:int`

Spec nguồn: [`docs/01-requirements/milestones/M1-BRD.md`](../docs/01-requirements/milestones/M1-BRD.md) §6 "L1b".
Cột: SRS 2.10 mục 4 (`StaffUser`, `CareTeam`, `AccessGrant`), FR-1001, FR-1002, FR-1007, FR-1009, NFR-013, NFR-014, NFR-016;
sở hữu bảng: ARCHITECTURE ADR-017 mục 7. File này không thay `tasks/plan.md`/`tasks/todo.md` (BRD §6: chỉ L16b đánh dấu tiến độ).
Trạng thái: đã duyệt 2026-12-23; Task 1–3 xong, chờ review checkpoint B.

## Tổng quan

Thêm drizzle-kit và migration đầu tiên cho module `identity` (`staff_users`, `staff_sessions`, `refresh_tokens`) và
`access` (`care_teams`, `team_members`, `access_grants`), đủ cột để L5–L8 không phải viết migration. Thêm `test:int`:
mỗi lần chạy tạo DB riêng, áp quyền role theo DB, chạy migration bằng role owner, kiểm tra bằng role `liver_care_app`.
Không có endpoint, service hay seed (seed ở L4).

## Quyết định thiết kế (đề xuất — người duyệt xác nhận khi duyệt plan)

- **Tên cột snake_case** qua `casing: 'snake_case'` ở cả `drizzle.config.ts` và `createDb` (`platform/db.ts`, 1 dòng):
  khai báo schema bằng camelCase, DB dùng snake_case, không phải viết tên cột hai lần.
- **Enum dạng `text` + `CHECK`**, không dùng `pgEnum`: thêm `onCall` (M5) chỉ cần đổi constraint, không phải
  `ALTER TYPE`. `role` ∈ `nurse|doctor|head|admin` (không có `caregiver`: người bệnh/người nhà ở `patient_users`, làm sau);
  `status` ∈ `invited|active|locked|deactivated`; `access_grants.kind` ∈ `breakGlass` (M1).
- **Id**: `uuid` mặc định `gen_random_uuid()`, khớp `z.uuid()` ở contracts (L1a).
- **`access_grants.patient_id`** là `uuid` chưa có FK: bảng `patients` có ở L4, khi đó L4 thêm FK.
- **Phát hiện refresh dùng lại** chỉ dùng `revoked_at`: token xoay vòng cũng được đánh `revoked_at`. Ai gửi lại một token
  đã có `revoked_at` thì bị coi là dùng lại và cả family bị thu hồi (L6). Không thêm cột `rotated_at`.
- **Migration trong test** gọi `migrate()` của `drizzle-orm/node-postgres/migrator` (đã cài), không gọi CLI.
  Script `db:migrate` cho dev vẫn dùng `drizzle-kit migrate`.
- **`drizzle.config.ts`** đọc `MIGRATION_DATABASE_URL`, nạp `.env` bằng `process.loadEnvFile()` (Node 24) nếu có file.
  Không thêm `dotenv`.

## Cột theo bảng

| Bảng             | Cột (camelCase trong TS)                                                                                                                                                                                                                                                                                          | Nguồn                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `staff_users`    | `id`, `username` unique, `passwordHash` null (tài khoản `invited` chưa có mật khẩu), `role`, `name`, `title` null, `status` mặc định `invited`, `mfa` bool, `totpSecretEnc` null, `phoneEnc` null, `phoneHmac` null + index, `lockedUntil`, `pledgeVersion`, `lastLoginAt`, `invitedAt`, `createdAt`, `updatedAt` | SRS 4 `StaffUser`; NFR-013, NFR-016; ciphertext định dạng L2 |
| `staff_sessions` | `id` (= `familyId`, = `jti` ở L6), `staffId` FK, `startedAt`, `lastActivityAt`, `revokedAt`                                                                                                                                                                                                                       | FR-1002, FR-1009                                             |
| `refresh_tokens` | `id`, `staffId` FK, `familyId` FK → `staff_sessions.id`, `tokenHash` unique, `expiresAt`, `revokedAt`, `createdAt`                                                                                                                                                                                                | FR-1002, NFR-013 (không lưu token rõ)                        |
| `care_teams`     | `id`, `name`, `createdAt`                                                                                                                                                                                                                                                                                         | SRS 4 `CareTeam`                                             |
| `team_members`   | PK (`teamId` FK, `staffId` FK)                                                                                                                                                                                                                                                                                    | SRS 4 `StaffUser.teamIds[]` / `CareTeam.memberIds[]`         |
| `access_grants`  | `id`, `staffId` FK, `patientId` (FK ở L4), `kind`, `reason` (`CHECK` ≥ 15 ký tự), `grantedAt`, `expiresAt`, `revokedAt`, `reviewedBy` FK null, `reviewedAt`, `reviewNote` + index (`staffId`, `patientId`)                                                                                                        | SRS 4 `AccessGrant`; FR-1007                                 |

`team_members` và `access_grants` (module `access`) có FK sang `staff_users` (module `identity`). Test kiến trúc cho phép
`schema.ts` import `schema.ts` của module khác.

## Danh sách task

### Task 1: Tách SQL role + khung `test:int`

**Mô tả:** Tách `infra/postgres/init/01-roles.sql` thành phần cluster (`CREATE ROLE`) và phần theo DB (`ALTER SCHEMA public OWNER`,
`GRANT USAGE`, `ALTER DEFAULT PRIVILEGES`, CONNECT/CREATE trên `current_database()` qua `DO … EXECUTE format()`, vì `GRANT … ON DATABASE`
không nhận biểu thức). `test:int` build, rồi dùng URL bootstrap (superuser, giá trị giả) tạo DB `liver_care_it_<ngẫu nhiên>`,
áp file theo DB, chạy test trong `test/int/**`, cuối cùng `DROP DATABASE … WITH (FORCE)`. `pnpm test` loại `test/int/**`.

**Tiêu chí chấp nhận:**

- [x] Docker init (volume rỗng) và `test:int` cùng dùng một file SQL theo DB; `pnpm test` không cần Postgres chạy
- [x] Test khói: role owner tạo được bảng trong DB test; `liver_care_app` không tạo được bảng nhưng INSERT/SELECT được bảng do owner tạo
- [x] DB test bị xóa kể cả khi test đỏ

**Kiểm tra:** `docker compose down -v && pnpm infra:up && pnpm --filter @liver-care/api test:int`; `pnpm test` khi Postgres tắt vẫn xanh
**Phụ thuộc:** Không
**File:** `infra/postgres/init/{01-cluster,02-database}.sql`, `apps/api/test/int/setup.mjs` (globalSetup), `apps/api/test/int/roles.test.mjs`, `apps/api/test/env.mjs` (URL bootstrap), `apps/api/package.json` (+ `vitest.int.config.mjs` nếu CLI không nhận globalSetup)
**Quy mô:** M

### Checkpoint A (sau Task 1)

- [x] `pnpm typecheck && pnpm test && pnpm lint` xanh; `test:int` xanh trên volume mới

### Task 2: drizzle-kit + schema `identity` + migration đầu

**Mô tả:** Thêm `drizzle-kit` (^0.31.11, đã có trong TECH-STACK) và `drizzle.config.ts`, glob `./src/{modules/*,platform}/schema.ts`,
`out: ./drizzle`, `casing: 'snake_case'`. Thêm script `db:generate` và `db:migrate`. Viết `modules/identity/schema.ts` theo bảng cột ở trên,
sinh migration. Trong `createDb` đặt `casing: 'snake_case'`. `setup.mjs` chạy `migrate()` bằng role owner.

**Tiêu chí chấp nhận:**

- [x] `drizzle-kit generate` chạy sạch khi chưa có `src/platform/schema.ts`; chạy lại thì không sinh migration mới
- [x] Test tích hợp: `migrate()` chạy 2 lần trên DB rỗng không lỗi; có 3 bảng; các `CHECK` của `role`/`status` từ chối giá trị lạ
- [x] `refresh_tokens` không có cột chứa token rõ; `liver_care_app` INSERT được `staff_users` với `phoneEnc` lấy từ `fieldCrypto().encrypt` (L2)

**Kiểm tra:** `pnpm --filter @liver-care/api db:generate && git status apps/api/drizzle` (không đổi khi chạy lại); `pnpm --filter @liver-care/api db:migrate` 2 lần trên compose; `test:int`
**Phụ thuộc:** Task 1
**File:** `apps/api/drizzle.config.ts`, `apps/api/src/modules/identity/schema.ts`, `apps/api/src/platform/db.ts`, `apps/api/drizzle/*` (sinh), `apps/api/test/int/identity-schema.test.mjs`, `apps/api/package.json`, `pnpm-lock.yaml`
**Quy mô:** M

### Task 3: Schema `access` + migration

**Mô tả:** `modules/access/schema.ts` (`care_teams`, `team_members`, `access_grants`) có FK sang `identity/schema.ts`; sinh migration thứ hai.

**Tiêu chí chấp nhận:**

- [x] Test tích hợp: `kind = 'onCall'` bị từ chối; `reason` dưới 15 ký tự bị từ chối; `team_members` trùng cặp bị từ chối
- [x] Xóa `staff_users` đang được tham chiếu thì bị FK chặn (không cascade xóa dấu vết grant)
- [x] Test kiến trúc vẫn xanh (import `access/schema.ts` → `identity/schema.ts`)

**Kiểm tra:** `pnpm typecheck && pnpm test && pnpm lint && pnpm --filter @liver-care/api test:int`
**Phụ thuộc:** Task 2
**File:** `apps/api/src/modules/access/schema.ts`, `apps/api/drizzle/*` (sinh), `apps/api/test/int/access-schema.test.mjs`
**Quy mô:** S

### Checkpoint B — xong L1b

- [x] Mọi tiêu chí L1b trong M1-BRD §6 đạt; `docker compose down -v && pnpm infra:up && db:migrate` ×2 sạch
- [ ] PR ghi: SRS mục 4 chưa có `StaffSession`, `RefreshToken`, `phoneHmac`, TOTP secret (BRD L16a xử lý, không tự sửa SRS)
- [ ] Người duyệt xem trước khi bắt đầu L3

## Rủi ro

| Rủi ro                                                                              | Mức                    | Giảm thiểu                                                                                                                 |
| ----------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `docker compose down -v` xóa dữ liệu dev local                                      | Thấp (chỉ dữ liệu giả) | Ghi trong PR và README; bắt buộc vì init chỉ chạy trên volume rỗng                                                         |
| Glob drizzle-kit báo lỗi khi `platform/schema.ts` chưa có                           | Thấp                   | Kiểm ở Task 2; nếu lỗi thì liệt kê đường dẫn module rõ ràng, thêm `platform` ở L11                                         |
| `pnpm format` (Biome) định dạng lại `drizzle/meta/*.json`, lần generate sau ra diff | Trung bình             | Thêm `!apps/api/drizzle` vào `biome.json` `files.includes` (thêm 1 file vào Task 2)                                        |
| L6 cần cột chưa có (vd lý do thu hồi phiên) → vi phạm "L5–L8 không migration"       | Trung bình             | Lý do (`refreshReused`, `sessionMax`, `idle`) chỉ trả trong response/audit, không lưu ở bảng; rà lại L5–L8 trước khi merge |
| Hội đồng đổi ORM (OQ-007)                                                           | Thấp                   | Đã ghi trong BRD §4; không làm thêm gì                                                                                     |

## Ghi chú triển khai

- Init Docker kiểm bằng container `postgres:18` tạm có mount `infra/postgres/init` (không `down -v` volume dev).
  Volume dev cũ thiếu `GRANT CREATE` cho owner; áp lại `02-database.sql` (idempotent) thay vì xóa volume.
- `test/env.mjs` đọc `POSTGRES_PORT`/`VALKEY_PORT` như `docker-compose.yml` (máy dev có cổng 5432/6379 bận).
- `vitest --exclude` tính glob từ `--dir`, nên `pnpm test` dùng `--exclude "int/**"`.
- `biome.json` bỏ qua `apps/api/drizzle` (file sinh bởi drizzle-kit).
- Thêm 2 CHECK ngoài plan: `phone_enc`/`phone_hmac` cùng có hoặc cùng null; `mfa = true` cần `totp_secret_enc`.
  Lý do break-glass đếm sau `btrim`.

## Câu hỏi mở

- Không có OQ chặn L1b. Các quyết định ở mục "Quyết định thiết kế" là đề xuất, Tech lead xác nhận trong PR.

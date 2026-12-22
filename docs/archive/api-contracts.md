> **Lưu trữ — không dùng để triển khai.** Chuẩn hiện hành: ARCHITECTURE (ADR), TECH-STACK, SRS.

# Hợp đồng API dùng chung (concept package) cho fe / be / mobile

> Tài liệu research & đề xuất — nền tảng quản lý người bệnh gan giai đoạn cuối + ghép gan, Khoa Gan mật tụy & Ghép gan, BV Nhi Đồng 2.
> Ngày kiểm chứng phiên bản: 2026-12-19 (npm registry + README chính chủ, URL ở mục 8).
>
> **Ghi chú audit đa vai trò vòng 1 (2026-12-22) — thay thế nội dung tương ứng bên dưới; chuẩn là [`docs/02-architecture/TECH-STACK.md`](../02-architecture/TECH-STACK.md) 1.2 + ADR-010 (ARCHITECTURE 1.7):** (1) Error envelope bổ sung **`code` máy đọc được**: `{ statusCode, code, message, error, details? }` (`AUTH_REQUIRED`, `MFA_REQUIRED`, `SCOPE_DENIED`, `CONSENT_REQUIRED`, `RATE_LIMITED`, `VALIDATION_FAILED`, `SERVICE_UNAVAILABLE`, …) — các snippet `errorEnvelopeSchema` ở mục 6/7.1 cần thêm trường này. (2) Contract báo cáo triệu chứng: chấp nhận báo cáo chỉ có thẻ màu phân / nước tiểu; từ chối `noSymptoms: true` kèm dấu hiệu khác; `noSymptoms` chỉ hiển thị cho nhóm không phải trẻ em (SRS 2.6); severity tính ở server kèm `rulesetVersion` (FR-209). Luật `superRefine` ở mục 6 chỉ là ví dụ — chuẩn theo SRS 2.6. (3) `photoCount` nên thay bằng danh sách id tài liệu ảnh đã upload (đề xuất `photoDocumentIds`, tái dùng luồng FR-1101) — chốt trong PR triển khai (contract-first).
>
> **Ghi chú audit đa vai trò vòng 2 (2026-12-22):** chuẩn hiện hành TECH-STACK 1.3 + SRS 2.7 (SRS 3.2.14 là danh mục mã lỗi chuẩn); bổ sung mã `code`: `ACCOUNT_LOCKED`, `VIDEO_WINDOW_CLOSED`, `DOCUMENT_NOT_CLEAN`, `OTP_EXPIRED`, `LINK_RECONFIRM_REQUIRED`. Câu hỏi mở chỉ theo [`docs/decisions/OPEN-QUESTIONS.md`](../decisions/OPEN-QUESTIONS.md) (OQ-xxx).

## 1. Tóm tắt khuyến nghị

Tạo **một package contract riêng `@liver-care/contracts`** (không mở rộng `@liver-care/core` — lý do ở mục 2.3), chứa **zod schema + TypeScript types (z.infer) cho mọi DTO**. Zod schema là **nguồn chân lý duy nhất**: BE validate bằng `nestjs-zod` (`ZodValidationPipe`), OpenAPI được **sinh ra từ chính các schema này** bằng `@asteasolutions/zod-to-openapi` (artifact `openapi.json` dùng để review và gen client), fe/mobile import trực tiếp types + schema để build song song với mock. Build package bằng **tsup** ra `dist/` ESM+CJS+d.ts với `exports` map, **zod là `peerDependency`** để cả 3 app dùng chung đúng 1 instance (zod 4.6.7 đã được hoist ở root). Error envelope giữ nguyên shape NestJS đang dùng `{ statusCode, message, error }`; pagination page-based mặc định; date ISO 8601; API prefix `/v1` ngay bây giờ. Các phiên bản cụ thể (đã kiểm chứng): zod `^4.6.7`, nestjs-zod `^5.6.0`, @asteasolutions/zod-to-openapi `^9.3.0`, @nestjs/swagger `^11.4.8` (dòng 11.x — **không dùng 12.x** vì yêu cầu NestJS 12), tsup `^9.0.0`.

## 2. Ràng buộc hiện trạng (đã đọc trực tiếp trong repo)

### 2.1. Ba kiểu tiêu thụ package khác nhau — đây là ràng buộc then chốt

| Phía | Công nghệ | Cách import package workspace hiện tại |
|---|---|---|
| `apps/web` | Next.js 16.5.1, React 19.3.0, TS ~6.0.3, `moduleResolution: bundler` | **TS thô** qua bundler: [next.config.ts](../../apps/web/next.config.ts) có `transpilePackages: ['@liver-care/core', '@liver-care/ui', …]` |
| `apps/mobile` | Expo SDK 58, Expo Router ~58.1.0, React Native 0.88.2, Metro 0.88.1 | **TS thô** qua Metro (Expo auto-detect monorepo, không có `metro.config.js`) |
| `apps/api` | NestJS 11, TS 5.7.3, `module: commonjs`, build bằng `nest build` (tsc) | **Chưa import `@liver-care/core`** — và **không thể** import TS thô xuyên package: tsc chỉ emit file trong `src/**`, node không chạy `.ts` |

Cụ thể hơn với `apps/api`:

- [tsconfig.json](../../apps/api/tsconfig.json): `module: commonjs`, `outDir: ./dist`, không set `moduleResolution` → TS 5.7 mặc định là **node10** (chỉ đọc `main`/`types`, **bỏ qua trường `exports`**). Đây là lý do package contract phải có **cả** `main` + `types` top-level **và** `exports` map.
- [package.json](../../apps/api/package.json) của `@liver-care/core`: `"main": "src/index.ts"`, `"types": "src/index.ts"`, `"type": "module"`, **không có build script** → `import '@liver-care/core'` từ api sẽ: (1) fail typecheck vì tsc không compile file ngoài project, (2) fail runtime vì node chạy `dist/main.js` không resolve được `.ts` theo kiểu commonjs.

### 2.2. Các ràng buộc khác

- **`node-linker=hoisted`** ([.npmrc](../../.npmrc)): một `node_modules` gốc duy nhất. zod 4.6.7 hiện chỉ được `apps/web` khai báo nhưng được hoist lên root — nghĩa là nếu contract package khai `peerDependencies: zod` thì cả 3 app cùng trỏ về **một instance** zod duy nhất (tránh lỗi kinh điển "dual zod instance" khi `z.instanceof`/codec check thất bại). `apps/mobile` và `apps/api` **chưa khai báo zod** → khi áp dụng phải thêm (xem mục 4.4).
- **pnpm 10.0.0**, workspace `apps/*` + `packages/*` ([pnpm-workspace.yaml](../../pnpm-workspace.yaml)); các app dùng `workspace:*` → contract package tự thấy qua symlink, **nhưng pnpm không tự build workspace package** (khác npm/yarn workspaces) → cần script build/watcher (mục 4.3).
- **Đã có sự trùng lặp schema thực tế**: [apps/api/src/patients/patient.interface.ts](../../apps/api/src/modules/patients/patient.interface.ts) tự định nghĩa lại `Patient` (11 field) trong khi [packages/core/src/types.ts](../../packages/core/src/types.ts) có `Patient` đầy đủ (40+ field). Đây chính là "schema drift" mà contract package phải chấm dứt.
- `apps/api` đang là skeleton: chỉ `GET /health`, `GET /patients`, `GET /patients/:id` với seed data cứng trong service; **chưa có ValidationPipe, chưa có DTO, chưa có swagger** → chi phí áp dụng zod/nestjs-zod gần như bằng 0.
- **NestJS 11 ↔ @nestjs/swagger**: latest swagger trên npm là `12.1.3` nhưng peerDependencies yêu cầu `@nestjs/core ^12` → repo đang Nest 11 **phải** dùng dòng `11.4.8` (dist-tag `legacy`). nestjs-zod 5.6.0 chấp nhận `@nestjs/swagger ^7.4.2 || ^8 || ^11` (không nhận 12).
- **Expo SDK 58 đang TẮT resolve `exports` của Metro 0.88**: SDK 58 cố ý set `unstable_resolveExportsFromPackageRoot: false` để giữ hành vi nhất quán, SDK 59 mới bật lại (xem mục 8, PR expo/expo#55195). Hệ quả: contract package **phải giữ trường `main`** trỏ vào file JS đã build (Metro SDK 58 đọc `main`, SDK 59 sẽ đọc `exports` — cả hai cùng trỏ `dist/`).
- Node hiện tại của repo: **v26.14.0** — đáp ứng engine của tsup 9 (`^22.18.0 || ^24.11.0 || >=26.0.0`).
- Chênh lệch TS giữa app: api dùng TS 5.7.3, web/mobile dùng TS ~6.0.3 → contract package nên build bằng TS 5.7.3 (d.ts sinh ra tương thích cả hai).

### 2.3. Vì sao tách `@liver-care/contracts` thay vì mở rộng `@liver-care/core`

- `@liver-care/core` hiện là package **client-runtime**: `src/api.ts` là mock backend in-memory (~1.100 dòng, `structuredClone` + `setTimeout` + session), kèm logic triage/MELD/PELD. `apps/api` không nên import mock của client; nếu nhét zod DTO vào core, api sẽ bị kéo theo toàn bộ mock và ngược lại.
- Contract package là package **zero-logic**: chỉ zod schema + types + (ở tầng build) OpenAPI. Phụ thuộc runtime duy nhất: `zod` (peer). Điều này giữ vòng lặp "sửa contract → rebuild" nhanh và không gây hiệu ứng phụ.
- `packages/core/src/types.ts` vẫn là nguồn của **logic mock phía client**. Lộ trình dài hạn: các entity đã có schema trong contracts thì `types.ts` chuyển dần sang `import type { … } from '@liver-care/contracts'` (hoặc re-export); giai đoạn đầu chấp nhận trùng lặp có kiểm soát giữa `types.ts` (mock) và contracts (wire format), với contract test đảm bảo hai bên khớp nhau.

## 3. Bảng so sánh phương án

### 3.1. Chiến lược DTO/schema cho API

| Tiêu chí | (a) zod + nestjs-zod + @asteasolutions/zod-to-openapi | (b) class-validator + @nestjs/swagger decorators | (c) contract-first: viết zod trước → sinh OpenAPI + types |
|---|---|---|---|
| Nguồn chân lý duy nhất | ✅ zod schema trong package contract | ❌ schema nằm trong decorator bên BE; FE phải chép tay hoặc gen 1 chiều | ✅ zod schema trong package contract |
| Validation runtime ở BE | ✅ `ZodValidationPipe` (nestjs-zod) validate body/query/params | ✅ `ValidationPipe` | ✅ như (a) — (c) là **phương pháp**, (a) là **hiện thực** |
| Dùng lại ở fe/mobile | ✅ import trực tiếp types + schema từ `@liver-care/contracts` | ❌ class-validator không chạy trên React Native/Next (decorator, metadata) | ✅ types sinh từ zod (`z.infer`) |
| Sinh OpenAPI | ✅ tự động từ schema (registry `registerPath`); artifact dùng cho cả review lẫn gen client | ✅ từ decorator + swagger plugin, nhưng chỉ có khi BE code xong | ✅ sinh từ chính zod (không cần BE xong) |
| Trạng thái thư viện (12/2026) | ✅ active: nestjs-zod 5.6.0 (peer zod ^3.25‖^4, Nest ^10‖^11); zod-to-openapi 9.3.0 (peer zod ^4, v9 mới publish) | ⚠️ class-validator 0.15.1 bảo trì "quiet" (commit upstream cuối 03/2026, đã có fork như @pristine-ts/class-validator); @nestjs/swagger phải dùng 11.4.8 cho Nest 11 | ✅ cùng stack với (a) |
| Chi phí di trú (trạng thái hiện tại của repo) | Thấp: api chưa có DTO/validation nào | Thấp-vừa: phải viết lại mọi DTO bằng decorator, chỉ dùng được ở BE | Thấp: viết schema trước, không đụng code cũ |
| Rủi ro drift fe↔be | Rất thấp: BE test contract parse response bằng đúng schema | Cao: FE tự chép types; hai nơi dễ lệch | Rất thấp (schema là hợp đồng đã review) |
| Đánh giá | ⭐ **Khuyến nghị** | Chính thống nhưng trùng lặp hai nơi và phụ thuộc lib trì trệ | ⭐ **Khuyến nghị — và (c) được hiện thực bằng bộ công cụ của (a)** |

Ghi chú đã kiểm chứng:

- `@anatine/zod-openapi` (đối thủ của @asteasolutions) bản 2.2.8 chỉ peer `zod ^3.20.0` → **không dùng được với zod 4** → loại.
- Phương án dự phòng cho OpenAPI generator: `zod-openapi` 6.0.3 (samchungy, peer zod ^4, Node ≥ 22.14) — API khác nhưng cùng triết lý. Mặc định chọn @asteasolutions vì có `registerPath` route-level + cộng đồng lớn nhất.
- zod 4.6.7 có sẵn `z.toJSONSchema` (chính nestjs-zod dùng nội bộ khi kết hợp với @nestjs/swagger), nhưng không đủ cho việc định nghĩa **route** (method/path/responses) → vẫn cần zod-to-openapi cho artifact "hợp đồng trước".

### 3.2. Build tooling cho shared package (để `apps/api` tsc/nest build import được)

| Tiêu chí | (a) tsup → dist ESM+CJS + d.ts + exports | (b) TS project references | (c) ts-node/swc transpile + path mapping |
|---|---|---|---|
| `apps/api` (tsc, commonjs, node10) import được | ✅ `require` → `dist/index.cjs`, types → `dist/index.d.ts` | ❌ refs chỉ fix **typecheck/editor**; tsc không emit gói ngoài project và `node dist/main.js` vẫn không chạy `.ts` | ⚠️ được ở dev nếu chạy qua ts-node, nhưng `nest build`/`nest start` chạy từ `dist` (tsc) → phải cấu hình thêm, dễ lệch dev/prod |
| web (bundler) / mobile (Metro) | ✅ import → `dist/index.js`; Metro SDK 58 đọc `main` | ✅ (đang dùng raw TS) | ✅ nhưng giữ nguyên điểm yếu: API không ăn được |
| Dual ESM/CJS + d.ts + sourcemap | ✅ tích hợp sẵn (esbuild + rollup-plugin-dts), `external: ['zod']` | ❌ không có | ❌ không có |
| DX khi sửa contract | ⚠️ cần build trước; có `tsup --watch` | ✅ nhanh (raw TS) | ⚠️ nhanh ở dev, chậm/vỡ ở prod build |
| Độ phức tạp / khả năng publish sau này | ✅ config ~10 dòng, sẵn sàng publish npm nếu tách repo | Trung bình (phải gộp thêm 1 bước build thì mới đủ) | Cao (ts-node + tsconfig-paths + ESM/CJS mâu thuẫn) |
| Đánh giá | ⭐ **Khuyến nghị** | Chỉ dùng kèm (a): refs cho editor/typecheck nếu muốn, không thay thế được build | ❌ loại |

Ghi chú: `unbuild` 3.6.1 là biến thể của (a) (cùng nền esbuild/rollup) nhưng bản cuối publish 08/2025, trong khi tsup 9.0.0 publish mới (2026) và là công cụ phổ biến hơn cho library package. Không cần `tsc-alias`/path mapping nào: `apps/api` import `@liver-care/contracts` qua symlink node_modules như một package bình thường.

## 4. Khuyến nghị cuối: stack + cấu trúc + build

### 4.1. Stack (phiên bản đã kiểm chứng trên npm registry, 2026-12-19)

| Thư viện | Phiên bản | Vai trò | Đặt ở đâu |
|---|---|---|---|
| `zod` | `^4.6.7` (latest) | Schema + infer types | `peerDependencies` của contracts; `dependencies` của web (đã có), api, mobile (thêm mới) |
| `nestjs-zod` | `^5.6.0` | `ZodValidationPipe`, `createZodDto`, `ZodResponse` — validate request/response bằng schema của contracts | `dependencies` của apps/api |
| `@asteasolutions/zod-to-openapi` | `^9.3.0` | `OpenAPIRegistry.registerPath` → sinh `openapi.json` từ schema | `devDependencies` của contracts (chỉ chạy lúc sinh doc) |
| `@nestjs/swagger` | `^11.4.8` (**dòng 11.x**, dist-tag `legacy`) | Swagger UI nếu muốn xem doc trên server (tùy chọn P1) | `dependencies` của apps/api (tùy chọn) |
| `tsup` | `^9.0.0` | Build contracts → `dist/` (ESM + CJS + d.ts) | `devDependencies` của contracts |
| `tsx` | `^4` | Chạy script sinh OpenAPI (`tsx src/openapi.ts`) | `devDependencies` của contracts |
| `typescript` | `^5.7.3` | Khớp apps/api (nơi biên dịch khó tính nhất) | `devDependencies` của contracts |

⚠️ Hai cái bẫy phiên bản: (1) `pnpm add @nestjs/swagger` sẽ lấy **12.1.3** → peer-conflict với Nest 11; phải pin `^11.4.8`. (2) `@anatine/zod-openapi@2.2.8` không hỗ trợ zod 4 → không dùng.

### 4.2. Cấu trúc thư mục package contract

```
packages/contracts/
├─ package.json              # main/module/types + exports, zod là peer
├─ tsconfig.json             # giống packages/core: strict, noEmit
├─ tsup.config.ts            # entry src/index.ts, format esm+cjs, dts
├─ openapi/
│  └─ openapi.json           # artifact sinh ra — COMMIT vào git để review diff
└─ src/
   ├─ index.ts               # PUBLIC SURFACE DUY NHẤT: re-export mọi schema + types
   ├─ common/                # linh kiện chuẩn dùng lại ở mọi domain
   │  ├─ error.ts            # errorEnvelopeSchema { statusCode, message, error, details? }
   │  ├─ pagination.ts       # pageQuerySchema/pageMetaSchema/paginatedSchema + cursor
   │  ├─ ids.ts              # idSchema, patientIdSchema…
   │  └─ datetime.ts         # isoDateTimeSchema (z.iso.datetime), isoDateSchema (z.iso.date)
   ├─ patients/
   │  ├─ symptom-report.schema.ts   # params/query/body/response của POST /patients/{id}/symptoms
   │  └─ symptom-report.route.ts    # khai báo endpoint cho OpenAPI registry
   ├─ registry.ts            # singleton OpenAPIRegistry (tách file để tránh import vòng)
   └─ openapi.ts             # script sinh openapi.json (không export từ index.ts)
```

**Convention tên file & tổ chức:**

- `<domain>/<entity>.schema.ts` — zod schema **thuần** (chỉ import `zod` + `common/`): params/query/body/response của một nhóm endpoint cùng entity; xuất `xSchema` (schema) và `type X = z.infer<…>` kèm theo. Tên schema theo pattern: `{tênEntity}ParamsSchema`, `{tênEntity}QuerySchema`, `create{tênEntity}BodySchema` / `update{tênEntity}BodySchema`, `{tênEntity}Schema` (response DTO).
- `<domain>/<entity>.route.ts` — chỉ khai báo `registry.registerPath({ method, path, request, responses })`; file này **chỉ được import bởi `openapi.ts`** (không export qua `index.ts`), để ứng dụng không bị kéo theo @asteasolutions/zod-to-openapi.
- `index.ts` là public surface duy nhất — mọi thứ app import đều qua đây; thêm schema mới = thêm 1 dòng re-export.
- `registry.ts` tách riêng để `*.route.ts` import `registry` mà không tạo import vòng với `openapi.ts` (ES module cycle sẽ throw "Cannot access 'registry' before initialization" nếu để chung file).

### 4.3. Cấu hình build mẫu

**`packages/contracts/package.json`**

```json
{
  "name": "@liver-care/contracts",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "sideEffects": false,
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./package.json": "./package.json"
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "typecheck": "tsc --noEmit",
    "openapi": "tsx src/openapi.ts"
  },
  "peerDependencies": {
    "zod": "^4.0.0"
  },
  "devDependencies": {
    "@asteasolutions/zod-to-openapi": "^9.3.0",
    "tsup": "^9.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.7.3"
  }
}
```

Giải thích các trường (đều bắt nguồn từ ràng buộc mục 2):

- `main: ./dist/index.cjs` — cho **apps/api** (tsc moduleResolution node10 chỉ đọc `main`/`types`, không đọc `exports`) và cho **Metro SDK 58** (đang tắt resolve `exports`). File `.cjs` trong package `type: module` vẫn được hiểu là CommonJS → `require('@liver-care/contracts')` hoạt động.
- `exports` với điều kiện `import`/`require`/`types` — cho **web** (bundler) và **Metro SDK 59** (khi `exports` được bật lại); `module` phục vụ các bundler cũ đọc field này.
- `zod` là **peer** → cả 3 app trỏ về đúng 1 instance zod hoisted ở root; không bao giờ có dual-instance.

**`packages/contracts/tsup.config.ts`**

```ts
import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],   // chỉ index.ts — route/openapi không vào bundle app
  format: ['esm', 'cjs'],    // api (CJS) + web/mobile (ESM)
  dts: true,                 // dist/index.d.ts — types cho cả 3 phía
  sourcemap: true,
  clean: true,
  target: 'es2022',          // khớp apps/api & apps/web
  external: ['zod'],         // peer dep: không bundle, không resolve lại
})
```

**`packages/contracts/tsconfig.json`** (giống tinh thần packages/core — dùng để typecheck, không emit)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

### 4.4. Khi áp dụng: dây nối workspace (thao tác thực hiện sau khi duyệt doc này)

1. `pnpm --filter web add @liver-care/contracts@workspace:*` (web đã có zod ^4.6.7).
2. `pnpm --filter mobile add @liver-care/contracts@workspace:* zod@^4.6.7` (mobile hiện chưa có zod).
3. `pnpm --filter @liver-care/api add @liver-care/contracts@workspace:* zod@^4.6.7 nestjs-zod@^5.6.0` (+ tùy chọn `@nestjs/swagger@^11.4.8`).
4. Thêm vào `package.json` gốc: `"contracts:build": "pnpm --filter @liver-care/contracts build"` và `"contracts:dev": "pnpm --filter @liver-care/contracts dev"`. CI chạy `contracts:build` **trước** `typecheck` của api (pnpm không tự build workspace package).
5. Trong `apps/web/next.config.ts` giữ `transpilePackages` cho `@liver-care/core`/`@liver-care/ui` (raw TS); `@liver-care/contracts` **không cần** thêm vào vì đã có dist.
6. `apps/api/src/main.ts`: `app.setGlobalPrefix('v1')` (xem mục 7.5) + đăng ký `ZodValidationPipe` qua `APP_PIPE` (snippet ở mục 6.5).

## 5. Quy trình contract-first cho một endpoint mới (3 team chạy song song)

> Nguyên tắc: **schema là hợp đồng**. Merge contract trước, sau đó mọi team chỉ "code theo hợp đồng", không cần họp lại.

**Bước 1 — Viết contract (BE owner, PR #1: `contract: POST /patients/{id}/symptoms`)**
Trong `packages/contracts`, viết đủ 4 thứ theo template mục 6: params/query/body/response schema + error envelope, file `*.schema.ts`, file `*.route.ts` đăng ký vào registry, re-export qua `index.ts`. Chạy `pnpm --filter @liver-care/contracts openapi` → commit `openapi/openapi.json` kèm PR.

**Bước 2 — Review contract (điểm hội tụ DUY NHẤT của 3 team)**
FE, BE, mobile cùng review **diff của `openapi.json`** (không phải code TypeScript) trên PR #1: đủ field cho UI? tên field khớp convention (mục 7)? lỗi có envelope? pagination đúng? Chỉnh xong → merge. Kể từ đây contract là bất biến trong ticket; đổi contract = PR contract mới + review lại diff OpenAPI.

**Bước 3 — Build song song (không phụ thuộc nhau)**
- **FE (web) / mobile**: import types + schema từ `@liver-care/contracts`; dựng mock theo đúng schema (MSW cho web, handler tương tự cho mobile — mock **parse bằng chính schema** nên mock không thể lệch contract); validate response bằng `xSchema.parse()` như mục 6.6. UI có thể hoàn thiện 100% trước khi BE xong.
- **BE**: tạo module NestJS; `createZodDto(schema)` + `ZodValidationPipe` (đăng ký global) đảm bảo request đi vào đã đúng schema; hiện thực service **đúng response schema** (dùng `ZodSerializerDto`/`ZodResponse` để serialize và chống lộ field nếu bật @nestjs/swagger).

**Bước 4 — Contract test (BE, trong cùng ticket)**
E2E test của BE (supertest hoặc tương đương) gọi endpoint thật rồi **parse response bằng `symptomReportSchema` từ contracts** — test này fail khi BE lệch hợp đồng. Kiểm thử thêm các nhánh lỗi 400/401/403/404 khớp envelope.

**Bước 5 — Kiểm chứng chéo & chống drift (CI)**
CI có 2 gate: (1) `pnpm --filter @liver-care/contracts openapi && git diff --exit-code -- openapi/openapi.json` — OpenAPI luôn khớp schema đã commit; (2) chạy contract test của BE với fixture data từ mock của FE. PR của bất kỳ team nào cũng chạy cả 2 gate.

**Bước 6 — Merge theo nhịp riêng & vòng lặp tiếp theo**
3 PR (web/mobile/api) merge độc lập, thứ tự tùy ý vì ai cũng code theo hợp đồng đã merge ở Bước 2. Thay đổi contract sau này chỉ theo nguyên tắc **additive** (thêm field optional, thêm endpoint mới); mọi thay đổi breaking bắt đầu lại từ Bước 1 với phiên bản API mới (mục 7.5).

## 6. Template hợp đồng mẫu: `POST /v1/patients/{id}/symptoms`

Endpoint mẫu: gia đình gửi báo cáo triệu chứng trong ngày; `noSymptoms=false` → vào hàng chờ phân loại của nhân viên y tế (khớp `SymptomReport` + `submitReport()` trong [packages/core/src/api.ts](../../packages/core/src/api.ts) và [packages/core/src/types.ts](../../packages/core/src/types.ts)).

### 6.1. `packages/contracts/src/common/ids.ts`

```ts
import { z } from 'zod'

/**
 * ID hiện tại của repo: chuỗi có prefix ('p1', 'doc…', 'r…').
 * Khi DB thật vào (UUID), chỉ cần đổi schema này một chỗ — mọi DTO dùng lại.
 */
export const idSchema = z.string().min(1).max(64)
export const patientIdSchema = idSchema
export type PatientId = z.infer<typeof patientIdSchema>
```

### 6.2. `packages/contracts/src/common/datetime.ts`

```ts
import { z } from 'zod'

/** Timestamp: ISO 8601 có offset — khớp `new Date().toISOString()` (kết thúc bằng 'Z'). */
export const isoDateTimeSchema = z.iso.datetime({ offset: true })
export type IsoDateTime = z.infer<typeof isoDateTimeSchema>

/** Ngày thuần YYYY-MM-DD (dob, ngày uống thuốc…). */
export const isoDateSchema = z.iso.date()
export type IsoDate = z.infer<typeof isoDateSchema>
```

### 6.3. `packages/contracts/src/common/error.ts`

```ts
import { z } from 'zod'

/**
 * Envelope lỗi chuẩn — khớp shape mặc định NestJS HttpException đang dùng:
 * { statusCode, message, error }.
 * `details` (tuỳ chọn) chứa các zod issue khi 400; KHÔNG bao giờ chứa dữ liệu
 * lâm sàng hay thông tin nội bộ.
 */
export const errorEnvelopeSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  message: z.union([z.string(), z.array(z.string())]),
  error: z.string(), // reason phrase: "Bad Request", "Not Found"…
  details: z
    .array(z.object({ path: z.string(), code: z.string(), message: z.string() }))
    .optional(),
})
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>
```

### 6.4. `packages/contracts/src/patients/symptom-report.schema.ts`

```ts
import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { patientIdSchema } from '../common/ids'

/** 17 triệu chứng theo dõi của khoa — khớp SymptomKey trong packages/core/src/types.ts. */
export const symptomKeySchema = z.enum([
  'sot', 'vangDa', 'ngua', 'nonOi', 'dauBung', 'chuongBung', 'phu', 'xuatHuyet', 'nuocTieuIt',
  'lomo', 'luLan', 'khoTho', 'chuongBungCang', 'phanBac', 'tieuChay', 'vetMo', 'quenThuoc',
])
export type SymptomKey = z.infer<typeof symptomKeySchema>

/** Thẻ màu phân trẻ nhũ nhi: 1–3 nhạt (bất thường), 4–7 có màu (bình thường). */
// zod 4 đã bỏ z.enum với mảng số — dùng union literal giữ nguyên wire type 1|…|7.
export const stoolColorSchema = z.union([
  z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7),
])
export type StoolColor = z.infer<typeof stoolColorSchema>

export const urineAmountSchema = z.enum(['binhThuong', 'it', 'ratIt'])
export const appetiteSchema = z.enum(['tot', 'giam', 'kem'])

/* ---------------- Request: params / query / body ---------------- */

export const symptomReportParamsSchema = z.object({ id: patientIdSchema }).strict()
export type SymptomReportParams = z.infer<typeof symptomReportParamsSchema>

/** Query hiện chỉ có `source` (telemetry); thêm field theo nguyên tắc additive. */
export const symptomReportQuerySchema = z
  .object({ source: z.enum(['app', 'web', 'staff']).default('app') })
  .strict()
export type SymptomReportQuery = z.input<typeof symptomReportQuerySchema>

export const createSymptomReportBodySchema = z
  .object({
    symptoms: z.array(symptomKeySchema),
    /** Điểm danh "hôm nay không có triệu chứng": vẫn lưu, nhưng không vào hàng chờ review. */
    noSymptoms: z.boolean().optional(),
    temperature: z.number().min(30).max(45).optional(),
    stoolColor: stoolColorSchema.optional(),
    urine: urineAmountSchema.optional(),
    appetite: appetiteSchema.optional(),
    note: z.string().trim().max(1000).optional(),
    photoCount: z.number().int().min(0).max(10),
  })
  .strict() // unknown key → 400: lỗi đánh máy field không bị "im lặng bỏ qua"
  .superRefine((v, ctx) => {
    if (v.noSymptoms && v.symptoms.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['symptoms'], message: 'Khi noSymptoms=true, symptoms phải rỗng.' })
    }
    if (!v.noSymptoms && v.symptoms.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['noSymptoms'], message: 'Chọn ít nhất một triệu chứng hoặc đánh dấu "không có triệu chứng".' })
    }
  })
export type CreateSymptomReportBody = z.input<typeof createSymptomReportBodySchema>

/* ---------------- Response ---------------- */

/**
 * DTO trả về. Cố ý KHÔNG .strict(): response strip các field thừa
 * (BE thêm field mới không phá vỡ client cũ — đổi mới theo hướng additive).
 */
export const symptomReportSchema = z.object({
  id: z.string().min(1).max(64),
  patientId: patientIdSchema,
  at: isoDateTimeSchema,
  symptoms: z.array(symptomKeySchema),
  noSymptoms: z.boolean().optional(),
  temperature: z.number().min(30).max(45).optional(),
  stoolColor: stoolColorSchema.optional(),
  urine: urineAmountSchema.optional(),
  appetite: appetiteSchema.optional(),
  note: z.string().max(1000).optional(),
  photoCount: z.number().int().min(0),
  status: z.enum(['new', 'reviewed']),
})
export type SymptomReport = z.infer<typeof symptomReportSchema>
```

### 6.5. `packages/contracts/src/registry.ts` + `*.route.ts` + `openapi.ts`

```ts
// src/registry.ts — singleton; tách file để *.route.ts không import vòng với openapi.ts
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi'

export const registry = new OpenAPIRegistry()
```

```ts
// src/patients/symptom-report.route.ts
import { errorEnvelopeSchema } from '../common/error'
import { registry } from '../registry'
import {
  createSymptomReportBodySchema,
  symptomReportParamsSchema,
  symptomReportQuerySchema,
  symptomReportSchema,
} from './symptom-report.schema'

registry.register('SymptomReport', symptomReportSchema)
registry.register('ErrorEnvelope', errorEnvelopeSchema)

registry.registerPath({
  method: 'post',
  path: '/patients/{id}/symptoms', // không có prefix; servers: [{ url: '/v1' }] ở openapi.ts
  summary: 'Gửi báo cáo triệu chứng hằng ngày',
  description: 'Gia đình gửi triệu chứng trong ngày; báo cáo có noSymptoms=false vào hàng chờ phân loại.',
  tags: ['Symptoms'],
  request: {
    params: symptomReportParamsSchema,
    query: symptomReportQuerySchema,
    body: { content: { 'application/json': { schema: createSymptomReportBodySchema } } },
  },
  responses: {
    201: { description: 'Đã lưu báo cáo.', content: { 'application/json': { schema: symptomReportSchema } } },
    400: { description: 'Dữ liệu không hợp lệ.', content: { 'application/json': { schema: errorEnvelopeSchema } } },
    401: { description: 'Chưa đăng nhập / phiên hết hạn.', content: { 'application/json': { schema: errorEnvelopeSchema } } },
    403: { description: 'Không có quyền trên hồ sơ này.', content: { 'application/json': { schema: errorEnvelopeSchema } } },
    404: { description: 'Không tìm thấy hồ sơ.', content: { 'application/json': { schema: errorEnvelopeSchema } } },
  },
})
```

```ts
// src/openapi.ts — script sinh tài liệu; KHÔNG export từ index.ts (chỉ chạy lúc build doc)
import { mkdirSync, writeFileSync } from 'node:fs'
import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi'
import { registry } from './registry'

import './patients/symptom-report.route' // side-effect: đăng ký endpoint (thêm route mới ở đây)

const doc = new OpenApiGeneratorV31(registry.definitions).generateDocument({
  openapi: '3.1.0',
  info: {
    title: 'Liver Care API',
    version: '1.0.0',
    description: 'API nền tảng quản lý người bệnh gan giai đoạn cuối & ghép gan — Khoa Gan mật tụy & Ghép gan, BV Nhi Đồng 2.',
  },
  servers: [{ url: '/v1' }],
})

mkdirSync('openapi', { recursive: true })
writeFileSync('openapi/openapi.json', JSON.stringify(doc, null, 2))
```

**Cách dùng ở BE (apps/api)** — validate request bằng chính schema của contracts:

```ts
// apps/api/src/app.module.ts (trích)
import { APP_PIPE } from '@nestjs/core'
import { ZodValidationPipe } from 'nestjs-zod'

@Module({
  providers: [{ provide: APP_PIPE, useClass: ZodValidationPipe }],
})
export class AppModule {}
```

```ts
// apps/api/src/symptoms/symptoms.controller.ts
import { Body, Controller, Param, Post, Query } from '@nestjs/common'
import { createZodDto } from 'nestjs-zod'
import {
  createSymptomReportBodySchema,
  symptomReportParamsSchema,
  symptomReportQuerySchema,
} from '@liver-care/contracts'

class CreateSymptomReportDto extends createZodDto(createSymptomReportBodySchema) {}
class SymptomReportParamsDto extends createZodDto(symptomReportParamsSchema) {}
class SymptomReportQueryDto extends createZodDto(symptomReportQuerySchema) {}

@Controller('patients/:id/symptoms') // prefix /v1 do app.setGlobalPrefix('v1')
export class SymptomsController {
  @Post()
  create(
    @Param() params: SymptomReportParamsDto,
    @Query() query: SymptomReportQueryDto,
    @Body() body: CreateSymptomReportDto,
  ) {
    // ZodValidationPipe đã parse + validate trước khi vào đây; body đã có kiểu chính xác.
    return this.service.create(params.id, body)
  }
}
```

Ghi chú: `ZodValidationException` mặc định của nestjs-zod trả `{ statusCode: 400, message: 'Validation failed', errors: [...] }` — để giữ **một** envelope duy nhất, thêm exception filter chuẩn hóa thành `{ statusCode: 400, message, error: 'Bad Request', details: zodIssues }` (xem mục 7.1). Khi bật @nestjs/swagger, gọi `SwaggerModule.setup('api', app, cleanupOpenApiDoc(openApiDoc))` (hàm của nestjs-zod) — nhưng OpenAPI **chính thức** vẫn là artifact sinh từ contracts, không phải doc trên server.

**Cách dùng ở FE/mobile** — parse response runtime + type an toàn:

```ts
// apps/web hoặc apps/mobile
import { errorEnvelopeSchema, symptomReportSchema, type CreateSymptomReportBody } from '@liver-care/contracts'

export async function submitSymptomReport(patientId: string, body: CreateSymptomReportBody) {
  const res = await fetch(`/v1/patients/${patientId}/symptoms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json: unknown = await res.json()
  if (!res.ok) return { ok: false as const, error: errorEnvelopeSchema.parse(json) }
  return { ok: true as const, report: symptomReportSchema.parse(json) }
}
```

**Mock cho giai đoạn BE chưa xong** — mock tự parse bằng schema nên không thể lệch hợp đồng:

```ts
// web: msw handler (mobile dùng fixture/đối tượng mock tương tự)
http.post('/v1/patients/:id/symptoms', async ({ request, params }) => {
  const body = createSymptomReportBodySchema.parse(await request.json())
  return HttpResponse.json(
    symptomReportSchema.parse({
      id: 'r-mock', patientId: params.id, at: new Date().toISOString(), status: 'new', ...body,
    }),
    { status: 201 },
  )
})
```

## 7. Convention chuẩn (áp dụng cho mọi endpoint mới)

### 7.1. Error envelope

- **Một shape duy nhất cho mọi lỗi HTTP**: `{ statusCode, message, error }` — đúng shape mặc định của NestJS `HttpException` mà repo đang dùng (ví dụ `NotFoundException` trong [patients.service.ts](../../apps/api/src/modules/patients/patients.service.ts)); thêm `details` **tùy chọn** cho 400 (mảng zod issue đã chuẩn hóa `{ path, code, message }`).
- 400 = dữ liệu không hợp lệ (zod), 401 = chưa đăng nhập/hết phiên, 403 = không có quyền (khớp triết lý `guard()`/`ForbiddenError` của mock), 404 = không tìm thấy, 409 = xung đột (trùng lặp, version mismatch), 500 = lỗi máy chủ — **không bao giờ lộ chi tiết nội bộ** trong 5xx.
- Chuẩn hóa bằng 1 exception filter toàn cục (snippet gợi ý): bắt `ZodValidationException` → 400 với envelope + `details` từ `exception.getZodError().issues`; `HttpException` khác → passthrough response mặc định (vốn đã đúng shape); còn lại → 500 với `{ statusCode: 500, message: 'Internal Server Error', error: 'Internal Server Error' }`.

### 7.2. Pagination

- **Mặc định: page-based** — `?page=1&pageSize=20` (query params qua `z.coerce.number()`), response `{ data: [...], pagination: { page, pageSize, totalItems, totalPages } }`. Phù hợp phần lớn domain này (danh sách bệnh nhân, nhân viên, tài liệu): cần tổng số trang, nhảy trang, export — đặc thù màn hình admin/khoa.
- **Cursor** chỉ cho feed append-only khối lượng lớn: `?limit=50&cursor=...` → `{ data: [...], nextCursor: string | null }` (tin nhắn, audit log, timeline báo cáo triệu chứng).
- **Không bao giờ trả mảng trần không giới hạn** cho list endpoint (mock hiện trả mảng trần — chấp nhận vì là mock; API thật phải có pagination ngay từ endpoint đầu tiên). `pageSize` chặn trần (ví dụ ≤ 100).

### 7.3. Đặt tên field

- **camelCase** cho mọi field, khớp repo hiện tại: `stoolColor`, `weightKg`, `insuranceNo`, `photoCount`… (kể cả field gốc tiếng Việt vẫn camelCase không dấu: `vangDa`, `noSymptoms`).
- **Enum value**: lowercase camelCase không dấu theo repo — `danger`/`caution`/`stable`, `binhThuong`, `dangDanhGia`, `choXacNhan`… Không UPPER_SNAKE trừ khi có lý do tương tác chuẩn ngoài.
- Boolean: tiền tố `is`/`has`/`no` (`noSymptoms`, `resolved`); id: `string`; không dùng kiểu `number` cho id.
- Endpoint: danh từ số nhiều, không verb — `POST /patients/{id}/symptoms`, `PATCH /patients/{id}`; sub-resource lồng theo sở hữu.
- Success response: **trả resource trần** (không bọc `{ data }`) cho non-list — khớp NestJS hiện tại; list trả `{ data, pagination }`.

### 7.4. Ngày giờ

- **ISO 8601**: timestamp (createdAt/`at`/`updatedAt`…) là UTC có offset, sinh bởi `new Date().toISOString()` (đuôi `Z`) → schema `z.iso.datetime({ offset: true })`; date-only (`dob`, ngày uống thuốc) là `YYYY-MM-DD` → `z.iso.date()`. Không nhận datetime thiếu offset, không nhận định dạng locale (`dd/mm/yyyy`).
- `DoseLog.date` trong repo là `yyyy-mm-dd` — khớp `z.iso.date()`.

### 7.5. Versioning API

- **Khuyến nghị: prefix `/v1` ngay bây giờ** qua `app.setGlobalPrefix('v1')` ở `main.ts` (chi phí hiện tại ≈ 0 vì chưa có client production nào, nhưng mobile app cài trên máy người dùng có chu kỳ phát hành ngoài tầm kiểm soát — không thể "đổi API rồi bắt user cập nhật").
- Vòng đời: v1 chỉ thay đổi **additive** (thêm field optional, thêm endpoint). Breaking change (đổi kiểu field, xóa field, đổi nghĩa status) → mở `/v2` và giữ v1 đến khi telemetry cho thấy không còn client dùng. Tên trong OpenAPI: `servers: [{ url: '/v1' }]`, route đăng ký không chứa prefix.
- (Thay thế tương đương: `app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })` — linh hoạt theo controller nhưng phức tạp hơn; không dùng đồng thời hai cách.)

### 7.6. Zod schema

- **Request schema**: luôn `.strict()` (unknown key → 400; với app lâm sàng, field đánh máy bị strip im lặng còn nguy hiểm hơn lỗi 400).
- **Response schema**: strip (mặc định của `z.object`) — phía BE thêm field mới không làm vỡ client cũ; fe/mobile parse bằng response schema để có type runtime.
- Query param: luôn `z.coerce.number()`/`z.coerce.boolean()` (query string trên dây là string); types cho client gửi dùng `z.input`, types nhận về dùng `z.infer` (output).
- Không đặt business rule (như `noSymptoms` ↔ `symptoms`) vào controller — đặt trong `superRefine` của schema để cả 3 phía + OpenAPI thấy cùng một luật.

## 8. Nguồn tham khảo (đã kiểm chứng 2026-12-19)

Phiên bản — npm registry (fetch trực tiếp):

- [nestjs-zod 5.6.0 — peerDependencies `zod ^3.25.0 || ^4.0.0`, `@nestjs/common ^10 || ^11`, `@nestjs/swagger ^7.4.2 || ^8 || ^11`](https://registry.npmjs.org/nestjs-zod/latest)
- [@asteasolutions/zod-to-openapi 9.3.0 — peerDependencies `zod ^4.0.0`](https://registry.npmjs.org/@asteasolutions/zod-to-openapi/latest)
- [@anatine/zod-openapi 2.2.8 — peerDependencies `zod ^3.20.0` (không tương thích zod 4)](https://registry.npmjs.org/@anatine/zod-openapi/latest)
- [@nestjs/swagger dist-tags — latest 12.1.3 (yêu cầu NestJS 12), dòng NestJS 11 = 11.4.8 (tag `legacy`)](https://registry.npmjs.org/-/package/@nestjs/swagger/dist-tags)
- [tsup 9.0.0 — engines Node `^22.18.0 || ^24.11.0 || >=26.0.0`](https://registry.npmjs.org/tsup/latest)
- [unbuild 3.6.1 (phương án thay thế, bản cuối 08/2025)](https://registry.npmjs.org/unbuild/latest)
- [zod 4.6.7 (latest)](https://registry.npmjs.org/zod/latest)
- [class-validator 0.15.1](https://registry.npmjs.org/class-validator/latest)
- [zod-openapi 6.0.3 (generator dự phòng, peer zod ^4)](https://registry.npmjs.org/zod-openapi/latest)

Cách dùng — README/trang chính chủ:

- [nestjs-zod README — ZodValidationPipe, createZodDto, ZodSerializerDto, ZodResponse, cleanupOpenApiDoc; zod 4 sinh OpenAPI bằng `z.toJSONSchema`](https://github.com/BenLorantfy/nestjs-zod)
- [@asteasolutions/zod-to-openapi README — OpenAPIRegistry.registerPath, OpenApiGeneratorV3/V31/V32; zod v3 phải dùng bản 7.3.4](https://github.com/asteasolutions/zod-to-openapi)
- [NestJS — Exception filters: response mặc định `{ statusCode, message, error }`](https://docs.nestjs.com/exception-filters)
- [NestJS — Global prefix](https://docs.nestjs.com/faq/global-prefix) và [NestJS — API versioning (VersioningType.URI)](https://docs.nestjs.com/techniques/versioning)
- [zod — JSON Schema (`z.toJSONSchema`)](https://zod.dev/json-schema)
- [tsup — tài liệu chính thức](https://tsup.egoist.dev/) (phiên bản kiểm chứng qua registry link ở trên)
- [TypeScript — Project references](https://www.typescriptlang.org/docs/handbook/project-references.html)

Môi trường Metro/Expo & trạng thái class-validator (web search 2026-12-19):

- [Metro — Package Exports Support: bật mặc định từ Metro 0.82/RN 0.79](https://metrobundler.dev/docs/package-exports/)
- [expo/expo#54404 — Expo SDK 58 dùng Metro 0.88.1 nhưng tắt `unstable_resolveExportsFromPackageRoot`](https://github.com/expo/expo/pull/54404)
- [expo/expo#55195 — SDK 59 bật lại package-resolution defaults của Metro 0.88](https://github.com/expo/expo/pull/55195)
- [DevUpdate — typestack/class-validator: bảo trì "quiet", commit upstream cuối 25/03/2026](https://devupdate.io/explore/typestack/class-validator)

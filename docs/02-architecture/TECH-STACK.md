# Đề xuất kiến trúc kỹ thuật — Liver Care Platform

> **Bản tổng hợp duy nhất để review** — gộp kết quả 5 tài liệu research (đã gỡ khỏi repo 2026-12-23, bản cũ xem `git show 7f3a3bd:docs/archive/<tệp>` — không dùng làm căn cứ; căn cứ quyết định là ADR tại [`ARCHITECTURE.md`](./ARCHITECTURE.md) mục 10/10.1) + các quyết định Q&A (Kotlin/Expo, ORM, moment/lodash).
> Ngày lập: 2026-12-19. Mọi phiên bản lib đã kiểm chứng trên npm registry cùng ngày; nguồn URL chi tiết ở từng doc con.
> Nền tảng: quản lý người bệnh gan giai đoạn cuối + ghép gan, Khoa Gan mật tụy & Ghép gan – BV Nhi Đồng 2.
>
> **Phiên bản 1.28 — 2026-12-24.** Lịch sử: 1.0 (2026-12-19) — bản tổng hợp đầu tiên; 1.1 (2026-12-22) — Áp dụng review tài liệu 2026-12-22: cập nhật hiện trạng `packages/contracts` + zod, phiên bản NestJS theo `apps/api/package.json`, sàn Node thống nhất với research, pagination theo ADR-010, Web Push do worker gửi, sửa lập luận Temporal (Hermes) và trạng thái EOL Twilio Video; 1.2 (2026-12-22) — Áp dụng audit đa vai trò vòng 1 (2026-12-22): LiveKit **self-host trong nước ngay từ V1** (bỏ LiveKit Cloud SG); ai-extractor = adapter gọi **server OCR nội bộ BV**; sửa câu "không phụ thuộc FCM" (Expo Push chuyển tiếp qua FCM/APNs); upload presigned POST policy; `packages/core` build bằng tsup; web dùng BFF giữ token trong cookie httpOnly; error envelope thêm `code`; CI GitHub Actions + staging; trạng thái quyết định "đã chốt kỹ thuật — chờ hội đồng xác nhận"; tham chiếu BRD/SRS 2.6, ARCHITECTURE 1.7, DEPLOYMENT 1.2; 1.3 (2026-12-22) — Áp dụng audit đa vai trò vòng 2 (2026-12-22): test runner (packages `node --test`; `apps/api` chốt ở Sprint 0 — đề xuất Vitest); `ai-extractor` = container riêng; Valkey AOF + `noeviction`, leo thang bền vững từ DB; runtime Docker Compose trên VM; quan sát Prometheus/Grafana/Loki + GlitchTip tự host; quản trị OTA (NFR-066) + khóa store/APNs/FCM thuộc tài khoản BV; mục môi trường dev (5.1) trỏ tới `docker-compose.yml`/`.env.example`/`.nvmrc`/`engines`/CI ở gốc repo; staging dựng khi chốt phương án hạ tầng; tham chiếu BRD/SRS 2.7, ARCHITECTURE 1.8, DEPLOYMENT 1.3; 1.4 (2026-12-22) — Audit sẵn sàng phát triển (2026-12-22): bỏ tham chiếu TRD (chi tiết kỹ thuật chốt trong PR triển khai contract-first, review bởi Tech lead; phiên bản lib chốt khi thêm dependency; E2EE → OQ-029), research → `docs/archive` (lịch sử; căn cứ là ADR), bỏ hằng số chép lại ở Auth/upload (nguồn duy nhất SRS 6.8), envelope lỗi `code` bắt buộc + 4 mã mới (`NOT_FOUND`, `VERSION_CONFLICT`, `INVALID_TRANSITION`, `INTERNAL_ERROR`); tham chiếu ARCHITECTURE 1.9, DEPLOYMENT 1.4; 1.5 (2026-12-22) — Quyết định người dùng 2026-12-22: test runner `apps/api` = **Vitest** (OQ-062 đóng; packages giữ `node --test`); `apps/ai-extractor` độc lập, TypeScript, port `OcrProvider` + `BvOcrAdapter`/`MockOcrAdapter` (OQ-064 đóng, ADR-015); CI: giai đoạn đầu repo local, kiểm tra chạy local trước commit, workflow giữ sẵn chưa chạy (OQ-060 quyết định tạm); tham chiếu ARCHITECTURE 1.10, DEPLOYMENT 1.5. 1.6 (2026-12-22) — M1 task T2: `@liver-care/core` build tsup CJS + d.ts cho `apps/api`; web/mobile tiếp tục đọc `src/` qua exports `default`. 1.7 (2026-12-22) — Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22): sửa lập luận chọn Drizzle (ADR-003) — `drizzle-zod` sinh zod **từ** bảng Drizzle, không sinh DB từ zod; contract và bảng liên kết bằng test/ánh xạ; hàng đợi: idempotency thật là `processed_events`, `jobId` `<consumer>__<eventId>` chỉ giảm trùng, `DangerAlert` tạo đồng bộ (ADR-017), Valkey AUTH (dev + prod) + TLS ở prod; CI/Git theo quyết định người dùng 2026-12-22 (remote GitHub `origin`, OQ-060 còn mở phần remote đích + bật CI); tham chiếu ARCHITECTURE 1.12, DEPLOYMENT 1.6. 1.8 (2026-12-22) — Quyết định người dùng 2026-12-22: TypeScript 7 (native) chạy `tsc` typecheck, TypeScript 6 qua alias `@typescript/typescript6` cho công cụ cần compiler API (nest build, tsup dts, next build, expo) — pnpm catalog; Biome 2 thay ESLint (lint + format + sắp import, cả repo); git hook pre-commit bằng lefthook. 1.9 (2026-12-22) — Code review M1: mã lỗi `BAD_REQUEST` (17 mã — SRS 2.10, ARCHITECTURE 1.13). 1.10 (2026-12-23) — M1-L6/L7: thêm `@nestjs/jwt` (ký access JWT) và `@nestjs/passport` (guard) vào dòng auth — người dùng duyệt 2026-12-23 theo đề xuất M1-BRD, Tech lead xác nhận. 1.11 (2026-12-23) — M1-L16a: mục 3 và mục 11 cập nhật trạng thái M1 (Drizzle + migration chạy ở `apps/api`, `/v1/patients` từ PostgreSQL, build tsup `@liver-care/core`, scaffold `apps/ai-extractor`, kết quả spike S2 — chờ OQ-010). 1.12 (2026-12-23) — CI: workflow GitHub Actions `CI` chạy khi push `main` và khi mở PR, từ PR #4 (hiện trạng ghi ở OQ-060; remote đích dài hạn và xác nhận CI trên GitHub vẫn mở). 1.13 (2026-12-23) — Gỡ `docs/archive/` (5 khảo sát cũ) khỏi repo 2026-12-23, không đổi yêu cầu; bản cũ xem `git show 7f3a3bd:docs/archive/<tệp>`. 1.14 (2026-12-23) — Thêm RxJS 7.8 (người dùng duyệt 2026-12-23): `apps/api` dùng cho vòng relay/purge của worker; `@liver-care/ui` (`usePoll`) và `apps/web` (`IdleGuard`) dùng cho polling/sự kiện. Không dùng RxJS làm bus sự kiện (SL-04, ADR-017). nestjs-pino 5 vào `apps/api` theo NFR-060: log JSON, `X-Request-ID` (giữ id hợp lệ của client hoặc sinh UUID, trả lại trong header), mỗi request một dòng (route dạng pattern, status, `responseTime` — không URL/query/header/body), redact token/mật khẩu/OTP, `LOG_LEVEL`; lỗi chỉ log qua `describeError` (tên + mã driver), lỗi cấp process (`uncaughtException`/`unhandledRejection`) log tên + mã rồi thoát. `pnpm typecheck` ở gốc build `@liver-care/contracts` + `@liver-care/core` trước. `@liver-care/ui` có test `node --test` cho `useQuery`/`usePoll` (`src/query.ts`, không import react-native) — devDependencies `@testing-library/react`, `global-jsdom`/`jsdom`, `react-dom`, `tsx`. 1.15 (2026-12-24) — Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. 1.16 (2026-12-23) — M3-BRD (D9): bảng upload và mục upload sửa chỗ kiểm magic bytes thành bước `complete` cho khớp ARCHITECTURE ADR-006 (trước ghi "job scan"); job scan chỉ chạy ClamAV. 1.17 (2026-12-24) — M3.3a: chốt phiên bản `@aws-sdk/*` ^3.1196.0 (`pnpm audit --prod --audit-level high` sạch); adapter storage `apps/api/src/platform/storage.ts`, biến `S3_*` + `S3_PUBLIC_ENDPOINT` (host trong presigned URL); CORS MinIO dev chỉ cho origin web; CI bật MinIO cho test tích hợp. 1.18 (2026-12-24) — M3.12b: mục 8 ghi route `apps/web/app/api/ai/trich-xuat/route.ts` đã gỡ (GAP-20); web không còn gọi OCR. 1.19 (2026-12-23) — M4-BRD 1.0 (C-19): dòng "Video call" ở bảng stack và mục 6.3 bỏ số TTL token và cửa sổ vào phòng đã chép, trỏ SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090). 1.20 (2026-12-24) — M4-L7a: thêm `livekit-server-sdk` ^2.21.0 vào `apps/api` (ký JWT vào phòng bằng `AccessToken` ngay trong API, không gọi dịch vụ ngoài) — chủ dự án duyệt thay tech lead 2026-12-24 (D-13). 1.21 (2026-12-24) — M4-L10: thêm `livekit-client` ^2.26.3 và `@livekit/components-react` ^2.9.26 vào `apps/web` (phòng video web nối LiveKit tự host; không dùng `@livekit/components-styles`, giao diện Tamagui) — chủ dự án duyệt thay tech lead 2026-12-24 (D-13). 1.22 (2026-12-24) — M4-L11: thêm `@livekit/react-native` 3.1.0, `@livekit/react-native-webrtc` ^150.2.0, `livekit-client` ^2.26.3 (peer), `@livekit/react-native-expo-plugin` 1.1.0 (bản 1.2.0 đòi `@livekit/react-native` ^3.2.0 nên ghim 1.1.0 để giữ 3.1.0), `@config-plugins/react-native-webrtc` ^15.0.2, `expo-dev-client` ~58.0.23 vào `apps/mobile` (phòng gọi app người chăm sóc; dev build local, không EAS — D-14); peerDependencies tương thích RN 0.88.2 / Expo 58 (kiểm metadata npm, prebuild và bundle Android thành công; chưa build native/chạy trên máy thật) — chủ dự án duyệt thay tech lead 2026-12-24 (D-13). 1.23 (2026-12-24) — M4-L13: kiểm worker E2EE `livekit-client/e2ee-worker` (`new Worker(new URL(...))`) build và chạy được với Next 16 (Turbopack) — hai trang web gọi nhau với E2EE; không thêm dependency; 1.24 (2026-12-24) — Bỏ theme `care` riêng của app người bệnh, web và mobile dùng chung một bảng màu; gỡ ý này khỏi danh sách khoảng trống UI; 1.25 (2026-12-24) — audit native app mobile: thêm `expo-file-system` (đã dự kiến), `expo-keep-awake`, `expo-screen-capture`; bỏ `@expo/ui`, `expo-symbols` chưa dùng; 1.26 (2026-12-24) — CI chạy thêm khi push `develop`; 1.27 (2026-12-24) — repo GitHub để public (quyết định chủ dự án); 1.28 (2026-12-24) — theo ADR-019: LiveKit đang dùng để phát triển, chưa chốt chính thức; Agora không còn là dự phòng vì mọi nền tảng video phải self-host trong nước (quyết định chủ dự án).

## 1. Tóm tắt điều hành

- **Giữ nguyên monorepo pnpm hiện tại** (apps/web + apps/mobile + apps/api, packages/core + ui + contracts) — không tách repo, không đổi ngôn ngữ. Toàn bộ nền tảng dùng **một ngôn ngữ TypeScript**.
- **Package `@liver-care/contracts` (đã tạo tại `packages/contracts`)**: zod schema + `z.infer` types là **nguồn chân lý duy nhất của hợp đồng API** cho cả fe / be / mobile → 3 team start ticket **song song**; BE sinh OpenAPI từ chính schema.
- **Backend thật** (`apps/api`, NestJS 11): PostgreSQL 18 nội địa + Drizzle ORM, JWT + argon2id + MFA TOTP, BullMQ/Redis cho push/AI/scan virus, presigned S3 cho file.
- **3 feature native**: notification = `expo-notifications` + Expo Push Service (mobile, chuyển tiếp qua FCM/APNs) và Web Push tự host (web); upload = **presigned S3 POST policy** (có `content-length-range`) cả 3 phía; video call = **LiveKit self-host trong nước ngay từ V1** (VM cloud VN hoặc on-prem, TURN tự host; không dùng LiveKit Cloud Singapore).
- **AI trích xuất**: `ai-extractor` là adapter gọi **server OCR nội bộ đã có của BV** (trong mạng BV/nội địa); FR-408 nhập xét nghiệm thủ công là đường dự phòng.
- **Mobile giữ Expo/React Native, KHÔNG đổi Kotlin** (mục 2). **ORM giữ Drizzle**, Prisma 7 là phương án B (mục 2).
- **Không thêm moment/lodash**: giữ `Intl` native trong `fmt`; dồn các util trùng lặp về `@liver-care/core`.
- ⚠️ **Pháp lý đã đổi từ 01/01/2026**: Luật Bảo vệ dữ liệu cá nhân (91/2025/QH15) + Nghị định 356/2025 thay thế Nghị định 13/2023 (đã hết hiệu lực từ 01/01/2026) — mọi vendor nước ngoài phải đánh giá chuyển dữ liệu xuyên biên giới (mục 8).

## 2. Các quyết định lớn (đã chốt kỹ thuật qua Q&A — chờ hội đồng xác nhận)

> Trạng thái: các quyết định dưới đây là **khuyến nghị đã chốt về mặt kỹ thuật**; trạng thái chính thức (Đề xuất / Đã duyệt — ai, ngày) ghi tại sổ ADR trong `docs/02-architecture/ARCHITECTURE.md` (bản 1.12) cho đến khi có biên bản hội đồng.

| Câu hỏi | Quyết định | Lý do chính |
|---|---|---|
| Mobile có nên dùng **Kotlin** không? | **Không — giữ Expo/React Native** | 1 codebase cho cả Android **và iOS**; dùng chung `@liver-care/ui` (Tamagui) + `@liver-care/contracts` với web; app hiện tại đã viết xong, viết lại = vứt công sức. Kotlin chỉ hợp lý khi: bỏ iOS, hoặc cần module native sâu (khi đó dùng **Expo Modules API** viết module Kotlin/Swift bên trong app Expo, không phải viết lại app) |
| ORM có option nào **tốt hơn Drizzle** không? | **Drizzle 0.45 vẫn là lựa chọn chính**; Prisma 7 là phương án B | Drizzle cho migration SQL sinh ra duyệt được trong PR và type-safety tốt; `drizzle-zod` sinh zod **từ** bảng Drizzle (dùng trong `apps/api` để validate insert) — **không** sinh schema DB từ zod. Contract (`packages/contracts`, zero-logic, chỉ zod) và bảng Drizzle **không liên kết tự động**: chống drift bằng contract test parse mọi response bằng schema contracts + ánh xạ tường minh trong PR. Prisma 7 mạnh về DX/migration/studio và **team VN rất quen** → chọn Prisma nếu đội nhận bàn giao gần như chỉ biết Prisma (đánh đổi: phải thêm generator zod của bên thứ ba, thường chậm cập nhật theo Prisma). Loại TypeORM (trì trệ, type-safety kém); Kysely thua Drizzle về DX/migration |
| Dùng **moment / dayjs / lodash** như đã nêu? | **Không moment** (maintenance + 3 lỗ hổng high); **chưa cần lodash**; giữ `Intl` native; thêm dayjs chỉ khi cần parse đa định dạng; khi cần utility → **es-toolkit** | `fmt` hiện dùng `Intl.NumberFormat('vi-VN')` chuẩn; copy tiếng Việt ("Vừa xong", "Hôm qua 14:20") là đặc thù sản phẩm, không lib nào sinh đúng nguyên văn. lodash trong lock chỉ là transitive (Babel/node-emoji), app không import |
| API contract giữa fe/be/mobile? | Package mới **`@liver-care/contracts`** (zod là peer ^4.0.0, dev pin ^4.6.7) — schema là hợp đồng, **diff `openapi.json` là điểm hội tụ review** | Một nguồn sự thật cho 3 app; BE validate bằng `nestjs-zod`, OpenAPI sinh từ chính schema bằng `@asteasolutions/zod-to-openapi` |
| Video call? | **Đang dùng để phát triển, chưa chốt chính thức (ADR-019, OQ-107, 2026-12-24).** **LiveKit self-host trong nước ngay từ V1** (VM cloud VN ở phương án A, on-prem ở phương án B) + **TURN tự host**; **không dùng LiveKit Cloud Singapore** (quyết định người dùng 2026-12-22) | Mã nguồn mở self-host được nên video không phải chuyển dữ liệu xuyên biên giới; E2EE built-in (thiết kế phân phối khóa chờ OQ-029 — chưa chứng minh "server chỉ thấy ciphertext"); fallback sự cố = khám trực tiếp / gọi điện; tránh Twilio Video (EOL công bố 12/2023, đã rút lại 10/2024 — vẫn là rủi ro lộ trình sản phẩm), Agora (đóng, không E2EE mặc định) |
| Notification? | Mobile: `expo-notifications` + **Expo Push Service**; Web: **Web Push tự host** (VAPID + service worker) | Không tích hợp trực tiếp SDK FCM/OneSignal, **nhưng Expo Push chuyển tiếp qua FCM (Android) / APNs (iOS) và Web Push được giao qua push service của trình duyệt (FCM/Apple/Mozilla)** → các bên này nằm trong danh sách đánh giá chuyển dữ liệu xuyên biên giới (NFR-073); payload chỉ chứa data, **không chứa dữ liệu sức khỏe**, màn hình khóa ẩn nội dung nhạy cảm (NFR-019); cần kênh dự phòng SMS/Zalo ZNS cho cảnh báo "Nguy hiểm" (iOS Safari chỉ nhận push khi PWA cài màn hình chính) |
| Upload file? | **Presigned POST policy thẳng lên S3** (thời hạn và giới hạn kích thước theo SRS Phụ lục 6.8; `content-length-range`, `Content-Type`, key do server cấp) cả 3 phía | Server không chịu tải file, chỉ giữ guard `can()` + MIME allowlist + tên UUID (OWASP); magic bytes kiểm tra ở bước `complete` (đọc byte đầu của object — khớp ARCHITECTURE ADR-006, M3-BRD D9); tài liệu chưa scan sạch không xem/tải được; tạo document **không** cần đồng ý `aiReading` (chỉ là cổng cho bước AI); VNG vStorage prod / MinIO dev (cần xác minh vStorage hỗ trợ POST policy — nếu không: PUT có ký `Content-Length` + `HeadObject`) |
| Web lưu token thế nào? | **BFF**: Next.js route handler giữ token phía server, trình duyệt chỉ có cookie `httpOnly; Secure; SameSite=Strict`; Next.js proxy tới API bằng Bearer. Mobile: Bearer trong `expo-secure-store` | API không dùng cookie → CORS `credentials: false` hợp lệ, không cần chống CSRF ở API; cookie demo của prototype **không dùng cho production** |

## 3. Ma trận stack đầy đủ

| Lớp | Lựa chọn | Phiên bản | Ghi chú |
|---|---|---|---|
| Web | Next.js (App Router) | 16.5.1 | Đã có. Next 16 khác training data — convention theo docs cục bộ `apps/web/node_modules/next/dist/docs/` |
| Web UI | Tamagui + react-native-web | 3.3.3 / ~0.21.4 | Đã có, dùng chung `@liver-care/ui` với mobile |
| Mobile | Expo + Expo Router | SDK 58 (RN 0.88.2) | New Architecture bắt buộc; 3 feature native cần **dev build** (`expo-dev-client`) |
| Backend | NestJS (Express) | ^11.0.0 (theo `apps/api/package.json`) | Lộ trình lên Nest 12 (Standard Schema native) sau khi zod contract vào |
| Luồng bất đồng bộ | RxJS | ^7.8.2 | `apps/api` (peer của Nest; timer worker `interval` + `exhaustMap`), `@liver-care/ui` (`usePoll`), `apps/web` (`IdleGuard`). **Không** làm bus sự kiện: sự kiện giữa module đi outbox → BullMQ (ADR-017, SL-04) |
| AI trích xuất (ai-extractor) | **Ứng dụng độc lập `apps/ai-extractor`** (TypeScript/Node, package + Dockerfile + container riêng; chỉ phụ thuộc `@liver-care/contracts`) — port `OcrProvider` với `BvOcrAdapter` gọi server OCR nội bộ của BV (hệ thống ngoài, đã có, trong mạng BV/nội địa) và `MockOcrAdapter` cho dev/CI (ADR-015, OQ-064) | — (model/phiên bản do BV quản lý) | Worker BullMQ gọi container `ai-extractor` (chỉ nhận kết nối từ worker); adapter gọi server OCR qua HTTP/gRPC nội bộ (giao thức chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead); hợp đồng đầu ra zod qua `@liver-care/contracts` (kèm đơn vị, chuẩn hóa theo FR-409); câu hỏi mở: hợp đồng API, độ chính xác, đơn vị trả về, SLA (CNTT BV — OQ-009, OQ-023); spike tích hợp ở M1; dự phòng nhập tay FR-408 |
| Database | PostgreSQL | 18 | VNG vDB / FPT Cloud / self-host — dữ liệu nội địa; tránh Supabase (region gần nhất Singapore) |
| ORM | Drizzle | 0.45 | **Đang dùng ở `apps/api` (M1):** schema theo module (`src/modules/<m>/schema.ts`), migration `apps/api/drizzle/` chạy bằng role owner, `test:int` trên DB tạm mỗi lần chạy. `drizzle-zod` (zod sinh từ bảng, chỉ trong `apps/api`); khớp contract bằng contract test, không tự động; dự phòng Prisma 7 (xem mục 2) |
| Cache / Queue | Redis (Valkey) + BullMQ | 8 / 6.9 | Fallback: PostgreSQL làm queue nếu hạ tầng BV không có Redis — **chuyển thủ công theo runbook** (FR-1205, ADR-008), spike M1 đã chạy (2026-12-23): backend PostgreSQL của BullMQ 6.9 dùng được, đề xuất giữ BullMQ với Valkey chính, PostgreSQL là đích chuyển thủ công — số đo ARCHITECTURE mục 10.2, chờ Nhóm dự án (OQ-010); sự kiện thông báo qua **transactional outbox** (NFR-035), consumer idempotent qua `processed_events`, `jobId` `<consumer>__<eventId>` chỉ giảm trùng (ADR-017); bản ghi `DangerAlert` tạo đồng bộ cùng transaction với báo cáo, không qua queue; Valkey bật **AOF + `maxmemory-policy noeviction`**, **AUTH** (cả dev), TLS ở prod; leo thang cảnh báo lấy `DangerAlert.escalateAt` trong DB + bộ quét định kỳ làm nguồn chuẩn, job BullMQ chỉ tăng tốc (ADR-012) |
| API contract | `@liver-care/contracts` (zod) | zod peer ^4.0.0 (dev pin ^4.6.7) | Schema là nguồn chân lý duy nhất; zod là peer dep (1 instance hoist cho 3 app) |
| Validation BE | nestjs-zod | ^5.6.0 | `ZodValidationPipe` + `createZodDto` |
| OpenAPI | @asteasolutions/zod-to-openapi | ^9.3.0 | Sinh `openapi.json` từ chính zod schema |
| Swagger | @nestjs/swagger | **^11.4.8** | ⚠️ Không dùng 12.x (yêu cầu Nest 12); `@anatine/zod-openapi` loại (chỉ peer zod ^3) |
| TypeScript | **7.1 (native) cho `tsc`** + 6.0 cho công cụ | 7.1.2 / `@typescript/typescript6` 6.0.2 | pnpm catalog (`pnpm-workspace.yaml`): `@typescript/native` = `typescript@7` cấp lệnh `tsc` (typecheck); package `typescript` = alias TS 6 vì TS 7 chưa có compiler API cũ (nest CLI, tsup dts, `next build`, typescript-eslint). Bỏ alias khi các công cụ hỗ trợ API TS 7 |
| Lint / format | Biome | 2.6.11 (pin chính xác) | Một cấu hình `biome.json` ở gốc: lint `recommended` + format (không chấm phẩy, nháy đơn, dòng 120) + sắp import; không phụ thuộc compiler API nên chạy được với TS 7. Code prototype (web, mobile, core, ui) hạ một số luật xuống cảnh báo — nợ kỹ thuật; `apps/api`, `packages/contracts` giữ mức lỗi |
| Git hook | lefthook | 2.3.3 | `lefthook.yml`: pre-commit chạy `biome check --write` trên file staged + `pnpm typecheck`; cài qua script `prepare` |
| Build package dùng chung | tsup | ^9.0.0 | `@liver-care/contracts` → dist ESM+CJS+d.ts; `@liver-care/core` → dist **CJS + d.ts cho `apps/api`** (điều kiện `require`), web/mobile đọc `src/` qua điều kiện `default` (HMR, không cần watch); exports map, **giữ `main`/`types` top-level** |
| Auth | passport-jwt + @node-rs/argon2 + otplib | — | Access JWT ngắn hạn + refresh rotation (`staffMaxHours` cho nhân viên, refresh người bệnh); **idle reauth thực thi ở server** qua bản ghi phiên/refresh-token family có `lastActivityAt`; argon2id; MFA TOTP; lockout (tái dùng `authPolicy`) — mọi giá trị theo SRS Phụ lục 6.8 |
| Web session | Next.js BFF (route handlers) | — | Token giữ phía server Next.js; cookie `httpOnly; Secure; SameSite=Strict`; proxy tới API bằng Bearer |
| CI | GitHub Actions (**chạy** khi push `main`, `develop` và khi mở PR, từ 2026-12-23; `develop` từ 2026-12-24) | — | **Giai đoạn đầu (OQ-060; người dùng quyết 2026-12-22):** repo có remote GitHub `origin` do chủ repo cấu hình (repo để public (quyết định chủ dự án 2026-12-24); chủ repo tự push `main`); chạy `pnpm typecheck && pnpm test && pnpm lint` trước mỗi commit; còn mở: remote đích dài hạn (GitHub vs Git nội địa) và xác nhận cho phép CI chạy trên GitHub. Workflow: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml); đích: typecheck, test, lint, diff OpenAPI, build image; môi trường dev / CI / **staging** (dựng khi chốt phương án hạ tầng — OQ-012) / prod (DEPLOYMENT 1.6 mục 9.5) |
| Test runner | `node --test` (packages) / **Vitest** (`apps/api` — chốt 2026-12-22, OQ-062) | Node built-in / Vitest (phiên bản theo `apps/api/package.json`) | `packages/*` dùng `node --test --experimental-strip-types` (hiện có); `apps/api` dùng Vitest — không dùng test giả `echo` làm cổng; cổng ca lâm sàng chạy dạng báo cáo (không chặn) cho tới khi bộ ca được khoa ký, sau đó chặn (TEST-STRATEGY 1.1) |
| Runtime triển khai | Docker Compose trên VM | — | V1 không Kubernetes, không auto-scale; deploy cuốn chiếu 2 node sau LB (DEPLOYMENT 1.3 DP-14) |
| Push mobile / web | expo-server-sdk / web-push | 8 / 4 | Gửi qua queue BullMQ |
| Video call | LiveKit server **self-host trong nước** + TURN tích hợp | `@livekit/react-native` 3.1.0 (mobile), LiveKit Components React (web) | VM cloud VN (A) / on-prem **DMZ** (B); cổng/năng lực tại DEPLOYMENT 1.3 mục 4.3, 10.1; E2EE built-in; TTL token và cửa sổ vào phòng theo SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090) |
| File storage | S3-compatible presigned POST policy / GET | — | VNG vStorage (prod) / MinIO (dev); `@aws-sdk/client-s3` + `s3-request-presigner` + `@aws-sdk/s3-presigned-post` |
| Observability | nestjs-pino + @nestjs/config + @nestjs/terminus | 5 / 4 / — | request-id, redact, **không log dữ liệu lâm sàng**; env validate bằng zod; hạ tầng giám sát **Prometheus + Grafana + Loki** và crash reporting **GlitchTip** (tương thích Sentry SDK) tự host — đề xuất, CNTT BV chốt (DEPLOYMENT 1.3 mục 9.6) |
| Node runtime | **Node 24 LTS ≥ 24.23 hoặc Node 26 LTS ≥ 26.15** (nestjs-pino 5 / expo-server-sdk cần ≥ 22.12) | Dev đang 26.14.0 → **phải nâng lên ≥ 26.15** hoặc dùng Node 24 | Prod khuyến nghị Node 24 LTS; root `package.json` đã khai báo `engines` (`^24.23.0 \|\| >=26.15.0`, pnpm 10) và [`.nvmrc`](../../.nvmrc) = 24 |

## 4. Shared packages & API contract

### 4.1 Ranh giới 3 package

- **`@liver-care/contracts` (`packages/contracts`, đã tạo)** — package zero-logic: chỉ zod schema + `z.infer` types; peer dep duy nhất `zod`.
  KHÔNG nhét vào `@liver-care/core` vì core là client-runtime (mock `api.ts` ~1.100 dòng mà `apps/api` không nên import).
- **`@liver-care/core`** — logic dùng chung (PELD/MELD/triage/labs/identity/access/fmt + mock client) + **nơi dồn mọi util trùng lặp** (`fold`, `fmt.daysSince`, `fmt.stamp`, `fmt.num`…). **Có bước build tsup → `dist/`** (như contracts) để `apps/api` import các hàm thuần (triage chạy ở server là chuẩn — FR-209; `can()`/`PERMS`/`authPolicy` cho guard); `apps/api` **không** import mock `api.ts`. Core **không** chứa schema API (schema nằm ở contracts). Về lâu dài `types.ts` re-export dần từ `@liver-care/contracts`.
- **`@liver-care/ui`** — tokens + components duy nhất cho fe + mobile (đúng hiện trạng). Hardening ở mục 7.3.

### 4.2 Ràng buộc then chốt & cách giải

- `apps/api` (tsc, CommonJS, resolution node10) **không import được TypeScript thô** xuyên package; Metro SDK 58 đang **tắt resolve `exports`** (bật lại ở SDK 59, PR expo/expo#55195).
- → Contract package **phải build bằng tsup** ra `dist/` ESM+CJS+d.ts + `exports` map, **đồng thời giữ `main`/`types` top-level** trỏ `dist/index.cjs` (api đọc `main`, Metro SDK 58 đọc `main`, SDK 59 đọc `exports`). Build bằng TS 5.7.3 (d.ts tương thích cả 5.7.3 lẫn 6.0.3).
- pnpm **không tự build workspace package** → cần script build + watch cho `@liver-care/contracts` **và `@liver-care/core`** (core hiện trỏ `main: "src/index.ts"`, `type: module`, chưa build — `apps/api` CommonJS chưa import được).
- zod khai là **peerDependency** để cả 3 app dùng chung đúng 1 instance hoist (tránh lỗi "dual zod instance"). Hiện cả 3 app (`apps/web`, `apps/mobile`, `apps/api`) đã khai báo `zod ^4.6.7`; `packages/contracts` khai peer `^4.0.0`.
- Đang có **schema drift thật**: `apps/api/src/patients/patient.interface.ts` tự định nghĩa lại `Patient` (8 field) trong khi `@liver-care/core` có đủ 40+ field — contract package chấm dứt tình trạng này.

### 4.3 Quy trình contract-first — ticket song song

1. Viết/đổi zod schema trong `@liver-care/contracts` (PR contract).
2. Sinh `openapi.json`; **diff của `openapi.json` là điểm hội tụ duy nhất** — fe/be/mobile review cùng một artifact.
3. Merge contract.
4. Song song: fe/mobile build theo types + mock (MSW/fixture); be hiện thực đúng schema (pipe + route registry).
5. Be chạy **contract test**: parse response bằng đúng schema (chống drift).
6. CI: job so sánh `openapi.json` với schema — fail nếu có diff chưa review.

**Convention chuẩn**: prefix `/v1` (`setGlobalPrefix`); **một** envelope lỗi duy nhất theo ADR-010 `{ statusCode, code, message, error, details? }` — **`code` máy đọc được, bắt buộc** (enum ổn định 17 mã, danh mục đầy đủ tại ADR-010: `AUTH_REQUIRED`, `MFA_REQUIRED`, `SCOPE_DENIED`, `CONSENT_REQUIRED`, `RATE_LIMITED`, `VALIDATION_FAILED`, `SERVICE_UNAVAILABLE`, `NOT_FOUND`, `VERSION_CONFLICT`, `INVALID_TRANSITION`, `INTERNAL_ERROR`, `BAD_REQUEST`, …) để client phân biệt 403 phạm vi với 403 đồng ý mà không phải đọc `message` tiếng Việt; pagination theo ADR-010 (ARCHITECTURE.md): page-based `?page=&pageSize=` (mặc định 20, tối đa 100) → `{ data, pagination }`; danh sách dạng feed dùng cursor `?cursor=&limit=` (mặc định 50) → `{ data, nextCursor }` — `packages/contracts/src/common/pagination.ts`; ngày giờ ISO 8601 (`z.iso.*`); field camelCase.
**Template mẫu**: contract thật tại `packages/contracts/src/patients/symptom-report.*`.

## 5. Tổ chức code từng app

### `apps/api` (NestJS)

- Feature modules: `patients`, `auth`, `labs`, `appointments`, `messages`, `transplant`, `admin`, `notifications`, `files`…
- Mỗi module: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts` (Drizzle); DTO lấy từ `@liver-care/contracts` (không tự định nghĩa lại).
- `shared/`: `PermissionsGuard` (tái dùng `can()`/`PERMS` từ bản build `@liver-care/core`), `ZodValidationPipe`, interceptors, filters (envelope lỗi có `code`).
- Guard xác định phạm vi người bệnh **từ tài nguyên** (document/appointment/message → `patientId` tra trong DB), không chỉ từ `req.params.id`; `can()` trả **false** cho quyền gắn với người bệnh khi thiếu `patient`.
- Scope `teamId` đẩy xuống SQL (không lọc trong memory); backend phải tái hiện đúng ngữ nghĩa 79 phương thức async của mock `api.ts` để web/mobile đổi mock → HTTP không phải viết lại UI.

### `apps/web` (Next.js 16)

- Giữ cấu trúc hiện có; bổ sung: `app/manifest.ts` (PWA), `lib/service-worker.js` (web push), `lib/server/` (chỉ server), `lib/validation/`, `components/{notifications,upload,call}/`.
- Convention Next 16 (đã xác minh qua docs cục bộ): App Router + Server Components mặc định; Route Handler cho API/webhook; Server Actions cho mutation; zod cho mọi đầu vào; `proxy.ts` thay `middleware.ts`.
- **Đẩy logic nhạy cảm (presign upload, gửi push, cấp token video) về `apps/api`** — nơi duy nhất kiểm tra `can()` + scope + audit; Next.js chỉ đóng vai thin route handler.
- **BFF cho token**: route handlers Next.js giữ access/refresh token phía server, trình duyệt chỉ giữ cookie phiên `httpOnly; Secure; SameSite=Strict`; Next.js gọi API bằng Bearer. `proxy.ts` + cookie demo hiện tại là cơ chế prototype — **không dùng cho production**.

### `apps/mobile` (Expo 58)

- `src/app` (routes thuần) + `src/features/{notifications,uploads,calls}` (isolate lib native — chỉ file trong feature này import `expo-*` native) + `src/components` + `src/lib`.
- Env: `EXPO_PUBLIC_*` + EAS secrets; `eas.json` 3 profile (development/preview/production); token auth bằng `expo-secure-store` (thay mock session).
- ⚠️ `app.json` đang thiếu: `android.package`, `ios.bundleIdentifier`, `extra.eas.projectId` (bắt buộc cho push token + EAS Build) — bundle ID chốt dưới tài khoản store đứng tên BV ở Sprint 0.
- **Quản trị OTA (NFR-066)**: EAS Update có ký mã (khóa do BV giữ), chính sách `runtimeVersion`, phát hành theo giai đoạn + rollback; thay đổi nội dung an toàn cần khoa ký; **logic triage không nằm trong OTA** (server là chuẩn — FR-209). Khóa ký store, chứng chỉ APNs, service account FCM thuộc **tài khoản đứng tên BV**, ghi sổ đăng ký bí mật (DEPLOYMENT 1.4 mục 9.7, 10.5).

### 5.1 Môi trường dev (nguồn chuẩn ở gốc repo)

- **Hạ tầng local**: [`docker-compose.yml`](../../docker-compose.yml) — postgres:18, valkey 8 (AOF + `noeviction` + AUTH), minio, clamav; chạy `pnpm infra:up` / `pnpm infra:down` (NFR-062, DP-06).
- **Biến môi trường**: `.env.example` của từng app (`apps/api`, `apps/web`, `apps/mobile`) — copy thành `.env`, không commit `.env`.
- **Phiên bản Node/pnpm**: [`.nvmrc`](../../.nvmrc) + `engines` trong `package.json` gốc.
- **CI**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) (chạy khi push `main`, `develop` và khi mở PR — OQ-060); lệnh gốc `pnpm typecheck`, `pnpm test`, `pnpm lint` (Biome) — chạy local trước mỗi commit; hook pre-commit lefthook tự format file staged + typecheck ([`lefthook.yml`](../../lefthook.yml)); `pnpm format` sửa format/import cả repo.
- Tài liệu này không lặp lại cấu hình — khi lệch, tệp ở gốc repo là chuẩn.

## 6. Feature native — quyết định

### 6.1 Notification

- **Mobile**: `expo-notifications` — local scheduled (nhắc thuốc, lịch hẹn, chạy cả offline) + push remote qua **Expo Push Service** (miễn phí, 600 msg/s, không SLA). Worker BullMQ (trong `apps/api`) gửi bằng `expo-server-sdk`, xử lý tickets/receipts + `DeviceNotRegistered`. Payload chỉ chứa **data, không PHI**. Expo Push Service chuyển tiếp qua **FCM (Android) / APNs (iOS)** → Expo, FCM, APNs đều thuộc danh sách đánh giá xuyên biên giới.
- **Web**: tự host **Web Push** (`web-push` + VAPID + service worker) theo guide chính thức Next 16 — **worker BullMQ gửi** (không gửi trực tiếp từ API hay Next.js, ARC-08); kênh in-app sẵn có (badge). Không tích hợp SDK FCM/OneSignal, nhưng thông báo Web Push vẫn được giao qua **push service của trình duyệt** (FCM cho Chrome, Apple, Mozilla) → cũng thuộc danh sách đánh giá xuyên biên giới.
- Thông báo màn hình khóa không hiện tên thuốc/chẩn đoán (NFR-019).
- Ràng buộc iOS Safari: push chỉ khi PWA được cài lên màn hình chính (iOS 26 đã nới rào cản) → **phải có kênh dự phòng SMS/Zalo ZNS** cho cảnh báo "Nguy hiểm".
- Gửi qua queue BullMQ/Redis.

### 6.2 Upload file

- Cả 3 phía: **presigned POST policy thẳng lên S3** (thời hạn và giới hạn kích thước theo SRS Phụ lục 6.8; `content-length-range`, `Content-Type`, key do server cấp) — server giữ guard `can()` (`document:upload`, không cần đồng ý `aiReading`) + MIME allowlist + đặt tên UUID (OWASP); `complete` bỏ qua `objectKey` client gửi và kiểm magic bytes (ADR-006); job scan chạy ClamAV (`scanStatus pending→clean|infected|failed`); chưa `clean` thì không xem/tải được; consent `aiReading` chỉ quyết định có tạo job AI hay không.
- Web: giữ UI `Intake` hiện có + `browser-image-compression`; không cần Uppy.
- Mobile: `expo-image-picker` (đã có) + `expo-document-picker` + `expo-image-manipulator`; upload bằng `file.upload()` của `expo-file-system` (API mới — `uploadAsync` đã deprecated); tái dùng `ScanFlow.tsx` cho luồng đa trang (song song 3–4 trang, retry + progress).

### 6.3 Video call

- **Đang dùng để phát triển, chưa chốt chính thức (ADR-019, OQ-107, 2026-12-24).** Điều kiện với mọi nền tảng video: self-host trong nước.
- **LiveKit self-host trong nước ngay từ V1** (VM cloud VN ở phương án A, on-prem ở phương án B) + TURN tự host; không dùng LiveKit Cloud Singapore. Thiết kế phân phối khóa E2EE chờ OQ-029 (chưa chứng minh "server chỉ thấy ciphertext"). Fallback sự cố: khám trực tiếp / gọi điện.
- Web: LiveKit Components React (lấy token từ `apps/api`, Next.js không tự cấp). Mobile: `@livekit/react-native` 3.1.0 (dev build) — thay phần demo trong `video-call/[id].tsx`, giữ nguyên UI Tamagui.
- NestJS cấp **room token theo appointment** (quyền `video:join` như mock hiện tại; `livekit-server-sdk`); TTL token và cửa sổ vào phòng theo SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090).
- Loại: Twilio Video (EOL công bố 12/2023, đã rút lại 10/2024 — loại vì rủi ro lộ trình), Agora (đóng, không E2EE mặc định; dịch vụ thuê ngoài nên không đạt điều kiện self-host của ADR-019), Jitsi RN SDK (xung đột RN 0.85.2 vs 0.88.2 của SDK 58).
- Lộ trình: **P0** demo hiện tại → **P1** 1:1 E2EE trên LiveKit self-host trong nước (V1) → **P2** hội chẩn/ghi hình (có đồng ý; lưu MinIO/vStorage nội địa). Mốc "P3 self-host" cũ không còn — đã self-host từ V1.

## 7. Tái sử dụng thư viện & UI token

### 7.1 Ngày giờ

Giữ `Intl` native trong `fmt` (0 KB, locale vi-VN cố định). **KHÔNG moment** (maintenance mode + 3 lỗ hổng high). Chỉ thêm `dayjs` khi cần parse đa định dạng; Temporal chưa dùng: mobile Expo/RN chạy engine **Hermes** (không phải Safari/JavaScriptCore) nên tiêu chí là Hermes của RN 0.88 có hỗ trợ `Temporal` built-in hay không — chưa xác nhận [cần xác minh theo release notes Hermes] → chưa dùng (polyfill thì nặng); phía web phụ thuộc Baseline trình duyệt.

### 7.2 Dedup — trùng lặp thật trong repo (đã audit từng dòng)

| # | Hiện tại | Đề xuất |
|---|---|---|
| 1 | Logic bỏ dấu tiếng Việt viết lặp **3 nơi**: `fold()` ở web `patients/page.tsx:10` và `staff/moi/page.tsx:17-21`, biến thể `normName()` (thêm tham số `sheetHasDiacritics`) ở `identity.ts:21-24` | Nâng thành `fold()`/`normName()` chuẩn trong `@liver-care/core` |
| 2 | "Sau ghép · ngày thứ N" copy **5 chỗ** trên 2 app | Thêm `fmt.daysSince(at)` |
| 3 | `pad`/`stamp` trong `admin/audit-log/page.tsx:24-27` là bản sao `fmt.date/time` | Thêm `fmt.stamp(iso)` |
| 4 | `Intl.NumberFormat` viết tay ở `labs.ts:188,197`; `triage.ts:25` format thập phân bằng `toFixed(1).replace(".", ",")` | Hợp nhất về `fmt.num` |
| 5 | Khóa "ngày dương lịch" viết 3 kiểu (`fmt.todayKey`, `toDateString()` ×2) | Hợp nhất về `fmt.todayKey` |
| 6 | `fmt.date/time` nối chuỗi tay | Viết lại bằng `Intl.DateTimeFormat('vi-VN')` (vẫn trong `fmt`) |

Utility: **chưa cần lodash** (app không import; bản 4.18.1 trong lock chỉ là transitive). Khi cần → `es-toolkit` (nhỏ hơn ~97%, nhanh 2–3×, TS-native). `clsx` (330 B) cho web khi cần.

### 7.3 UI token (dùng chung fe/mobile — đã xác minh cơ chế hoạt động)

- ✅ Cả 2 app dùng chung **một config Tamagui** từ `@liver-care/ui`.
- Khoảng trống cần vá (theo thứ tự ưu tiên): `dark: light` chưa có dark mode thật; radius hardcode số trong primitives/forms; phòng video web hardcode 9 màu hex; `globals.css` hardcode 1 màu.

## 8. Pháp lý dữ liệu — cập nhật 01/01/2026

**Nghị định 13/2023/NĐ-CP đã hết hiệu lực từ 01/01/2026.** Thay thế bằng:

- **Luật Bảo vệ dữ liệu cá nhân** — Luật số 91/2025/QH15, thông qua 26/6/2025, hiệu lực 01/01/2026.
- **Nghị định 356/2025/NĐ-CP** — quy định chi tiết, cùng hiệu lực, thay thế NĐ 13/2023/NĐ-CP (đã hết hiệu lực từ 01/01/2026).
- Song song: Luật Dữ liệu 60/2024/QH15.

Hệ quả cho stack: mọi vendor nước ngoài (Expo Push + FCM/APNs mà Expo chuyển tiếp, push service trình duyệt cho Web Push, EAS…; video LiveKit đã self-host trong nước nên không thuộc danh sách) cần **đánh giá chuyển dữ liệu xuyên biên giới**; ưu tiên hạ tầng nội địa (PostgreSQL VNG/FPT, vStorage, MinIO). Các trích dẫn pháp lý cũ trong `README.md`, `FEATURES.md`, `docs/01-requirements/BRD.md`, `docs/01-requirements/SRS.md`, `.gitignore`, `apps/web/app/api/ai/trich-xuat/route.ts` (route này đã gỡ 2026-12-24, M3.12b — GAP-20) (và trong `docs/archive/backend-architecture.md`, `docs/archive/web-native-features.md` — lịch sử) đã được cập nhật đồng bộ ngày 2026-12-20 (OQ-059). *Ghi chú: S3/AWS chỉ là phương án đổi provider dự phòng (NFR-064), không phải vendor hiện hành.*

## 9. Thư viện cần thêm (tổng hợp)

| Package | Phiên bản | Nơi dùng |
|---|---|---|
| zod (đã khai báo ở cả 3 app) | ^4.6.7 | cả 3 app + contracts |
| tsup | ^9.0.0 | devDeps `@liver-care/contracts` + `@liver-care/core` |
| nestjs-zod | ^5.6.0 | apps/api |
| @asteasolutions/zod-to-openapi | ^9.3.0 | apps/api |
| @nestjs/swagger (dòng legacy) | ^11.4.8 | apps/api |
| drizzle-orm / drizzle-kit / pg | ^0.45.4 / ^0.31.11 / ^8.23.1 | apps/api |
| passport + passport-jwt + @nestjs/passport + @nestjs/jwt + @node-rs/argon2 + otplib | mới nhất 12/2026 (`@nestjs/jwt` 12, otplib 13 — duyệt 2026-12-23, Tech lead xác nhận) | apps/api |
| bullmq / ioredis | ^6.9.0 / ^6.2.0 | apps/api |
| @nestjs/config + nestjs-pino + @nestjs/terminus | 4 / 5 / mới nhất | apps/api |
| @aws-sdk/client-s3 + @aws-sdk/s3-request-presigner + @aws-sdk/s3-presigned-post | ^3.1196.0 (M3.3a, 2026-12-24) | apps/api |
| livekit-server-sdk | ^2.21.0 (M4-L7a — chủ dự án duyệt thay tech lead 2026-12-24, D-13) | apps/api (cấp room token) |
| livekit-client + @livekit/components-react | ^2.26.3 / ^2.9.26 (M4-L10 — chủ dự án duyệt thay tech lead 2026-12-24, D-13) | apps/web (phòng video; E2EE sau cờ bằng `livekit-client/e2ee-worker`, build được với Next 16 — M4-L13) |
| web-push | 4 | apps/api (gửi web push) |
| expo-server-sdk | 8 | apps/api (gửi mobile push) |
| expo-notifications | ~58.1.x | apps/mobile |
| expo-document-picker / expo-image-manipulator / expo-file-system | ~58.0.x | apps/mobile |
| expo-keep-awake / expo-screen-capture | ~58.0.x (2026-12-24, chủ dự án duyệt) | apps/mobile (giữ màn hình sáng trong phòng khám video; che màn hình khi rời app; chặn chụp chỉ ở app nhân viên, theo NFR-019 — đề xuất) |
| expo-secure-store + expo-dev-client | SDK 58 (expo-dev-client ~58.0.23 thêm ở M4-L11 — chủ dự án duyệt thay tech lead 2026-12-24, D-13) | apps/mobile |
| @livekit/react-native (+ @livekit/react-native-webrtc, livekit-client, expo plugin, @config-plugins/react-native-webrtc) | 3.1.0 / ^150.2.0 / ^2.26.3 / 1.1.0 / ^15.0.2 (M4-L11 — chủ dự án duyệt thay tech lead 2026-12-24, D-13) | apps/mobile (phòng gọi, dev build local) |
| livekit-client + @livekit/components-react | mới nhất 12/2026 | apps/web |
| browser-image-compression | mới nhất | apps/web |
| clsx | mới nhất | apps/web (khi cần) |

## 10. Câu hỏi cần người review quyết định

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Các câu liên quan tài liệu này: OQ-006, OQ-007, OQ-009, OQ-010, OQ-016, OQ-023, OQ-031, OQ-059 (trước đây #1…#7).

## 11. Lộ trình thực hiện (gợi ý thứ tự ticket)

1. ✅ Đã có `packages/contracts` (`@liver-care/contracts`) + script `contracts:build` / `contracts:dev` / `contracts:openapi`; zod đã khai báo ở cả 3 app.
2. ✅ Contract đầu tiên đã có: `POST /v1/patients/{id}/symptoms` (`packages/contracts/src/patients/symptom-report.*`). ✅ M1: `GET /v1/patients`, `GET /v1/patients/:id` đọc PostgreSQL theo contract, phạm vi trong SQL, serialize bằng schema (M1-L10); auth nhân viên `login → mfa → refresh` (M1-L5…L8). Ghi chú cũ: thay `apps/api/src/patients/patient.interface.ts` (vẫn tự định nghĩa) bằng contract; fe/mobile mock theo schema.
3. Bổ sung `app.json` (android.package, ios.bundleIdentifier, extra.eas.projectId) + `expo-dev-client`.
4. Dồn util trùng lặp về `@liver-care/core` (fold/daysSince/stamp/num/todayKey) + hardening UI token (mục 7.3).
5. Presigned upload MVP (api + web + mobile) theo luồng mục 6.2.
6. Cập nhật trích dẫn pháp lý — **Đã xong (2026-12-20)** (mục 8).
7. Sprint 0/M1: ✅ đã có `docker-compose.yml`, `.env.example` từng app, `.nvmrc` + `engines`, workflow CI cơ bản (mục 5.1). ✅ build tsup cho `@liver-care/core` (M1 T2). Còn lại: hoàn thiện pipeline CI (build core → lint → test → diff `openapi.json` → build image) khi chọn remote (OQ-060 — hiện kiểm tra chạy local trước commit); ✅ test runner `apps/api` = Vitest (OQ-062); ✅ scaffold `apps/ai-extractor` (port `OcrProvider` + `MockOcrAdapter`, OQ-064 — M1-L14); envelope lỗi ADR-010 với `code` bắt buộc (17 mã); BFF web. Môi trường **staging** dựng khi chốt phương án hạ tầng (OQ-012).
8. Spike M1: ✅ backend PostgreSQL của BullMQ (FR-1205 — chuyển thủ công theo runbook; ARCHITECTURE mục 10.2, chờ OQ-010). Tích hợp server OCR nội bộ BV: chờ spec API (OQ-009/OQ-023); M1 chạy `MockOcrAdapter`, spike thật đề xuất dời M3.
9. Dựng LiveKit self-host + TURN trên môi trường staging (VM VN) và kiểm thử kết nối từ mạng di động/mạng BV.

> **Kiến trúc:** phương án triển khai A/B/C, sizing/TCO và bảo mật hạ tầng — xem [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md); kiến trúc phần mềm (HLD) — xem [`docs/02-architecture/ARCHITECTURE.md`](./ARCHITECTURE.md).


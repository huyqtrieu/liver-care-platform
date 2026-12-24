# Chiến lược kiểm thử — Nền tảng theo dõi ngoại trú Ghép Gan

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.7 |
| Trạng thái | Bản nháp — chờ PM, QA Lead đề xuất; Trưởng khoa + CNTT BV phê duyệt |
| Tham chiếu | BRD 2.7, SRS 2.7 (mục 3.2, 3.3, 3.5, 5.1, 5.2, Phụ lục 6.1–6.8), ARCHITECTURE 1.8, DEPLOYMENT 1.3, TECH-STACK 1.3, `docs/04-quality/HAZARD-LOG.md` 1.1, `docs/04-quality/PROTOTYPE-GAPS.md`; CI `.github/workflows/ci.yml`; hạ tầng local `docker-compose.yml` |
| Khung tham khảo | ISO/IEC/IEEE 29119-3 (cấu trúc tài liệu kiểm thử), OWASP ASVS / MASVS (bảo mật), WCAG 2.2 AA (truy cập) |

## Lịch sử thay đổi

| Phiên bản | Ngày | Nội dung |
|---|---|---|
| 1.0 | 2026-12-22 | Tạo mới. Áp dụng audit đa vai trò vòng 1 (2026-12-22): QA-01…QA-34, quyết định E17. |
| 1.1 | 2026-12-22 | Áp dụng audit đa vai trò vòng 2 (2026-12-22): công cụ khớp repo (`node --test` cho packages; runner `apps/api` chốt ở Sprint 0, đề xuất Vitest — F14); cổng CI ca lâm sàng không chặn cho tới khi khoa/CSO ký (F14, PM-17); tham chiếu `.github/workflows/ci.yml` và `docker-compose.yml`; chính sách dữ liệu kiểm thử chi tiết; mục 12 kiểm thử phát hành mobile & OTA (NFR-066, F7); ca bắt buộc mới (break-glass, `onCall`, leo thang bền vững, idle, SMS khi chưa ack, triage offline — F2/F3/F4/F11/F12); thí điểm M8 dùng dữ liệu thật (F1); prototype không phải oracle (`docs/04-quality/PROTOTYPE-GAPS.md`). |
| 1.4 | 2026-12-22 | Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22): ca leo thang tách tắt Valkey / tắt worker (HZ-43, HZ-52, dead-man switch OQ-081), ca tắt Valkey trước khi nộp báo cáo `danger` (HZ-01, FR-1207 tạo cảnh báo đồng bộ); NFR-035 kiểm bằng `processed_events` + replay outbox thay cho "đúng một lần theo `jobId`" (HZ-48, HZ-49). |
| 1.5 | 2026-12-22 | Công cụ: `pnpm typecheck` chạy TypeScript 7 (TS 6 giữ cho công cụ cần compiler API — TECH-STACK 1.8); `pnpm lint` = Biome cho cả repo (thay `expo lint`); hook pre-commit lefthook. |
| 1.3 | 2026-12-22 | Quyết định người dùng 2026-12-22: runner `apps/api` = **Vitest** (OQ-062 đóng); giai đoạn đầu repo local — các cổng mục 11 chạy local trước mỗi commit, workflow CI giữ sẵn chưa chạy (OQ-060 quyết định tạm); `apps/ai-extractor` test bằng `MockOcrAdapter` (OQ-064). |
| 1.2 | 2026-12-22 | Trỏ backlog M1 `tasks/plan.md` (mục 1 #6) là nơi theo dõi việc theo sprint. |
| 1.6 | 2026-12-24 | Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 1.7 | 2026-12-24 | CI chạy thêm khi push `develop` (mục 5, mục 11). Cổng không đổi. |

## 1. Mục tiêu và nguyên tắc

1. Chứng minh mọi yêu cầu Must trong SRS 2.7 có bằng chứng kiểm chứng trước UAT.
2. **Mã nguồn không phải oracle** cho logic lâm sàng. Kết quả mong đợi của triage, PELD/MELD, chuẩn hóa đơn vị và cảnh báo lấy từ **bộ ca kiểm thử lâm sàng độc lập do khoa ký** (mục 6). Khi code lệch bộ ca đã ký, code sai. Khớp SRS 5.2.
   **Prototype không phải oracle** cho bất kỳ yêu cầu nào: SRS là nguồn chuẩn; sai lệch đã biết giữa prototype và SRS ghi ở [`docs/04-quality/PROTOTYPE-GAPS.md`](./PROTOTYPE-GAPS.md). Ca kiểm thử viết theo SRS, không theo hành vi hiện tại của mã nguồn.
3. Không dùng dữ liệu người bệnh thật dưới môi trường production (mục 5).
4. Mọi ngưỡng còn "đề xuất cần duyệt" / "chờ khoa" được test với giá trị tạm, gắn nhãn, và phải test lại khi giá trị được chốt (sổ câu hỏi mở [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md)).
5. Các số trong tài liệu này ghi "đề xuất" là mục tiêu đề xuất, chờ QA Lead + Trưởng khoa + CNTT chốt.
6. Việc kiểm thử theo sprint (task, DoD từng hạng mục M1) theo dõi ở backlog `tasks/plan.md`; tài liệu này chỉ giữ chiến lược.

## 2. Cấp kiểm thử

| Cấp | Phạm vi | Công cụ (theo repo; mục chưa có ghi "đề xuất") | Người chịu trách nhiệm | Chạy ở |
|---|---|---|---|---|
| Unit | `packages/core` (triage, PELD, MELD 3.0, `can()`/`PERMS`, định dạng, chuẩn hóa đơn vị FR-409, ghép xét nghiệm theo ngày mẫu), service thuần ở `apps/api` | `packages/*`: `node --test --experimental-strip-types` (hiện có: `packages/core/src/*.test.ts`). `apps/api`: **Vitest** (chốt 2026-12-22, OQ-062). `apps/ai-extractor`: test với `MockOcrAdapter` (ADR-015). Không dùng test giả (`echo`) | Dev | Mỗi commit, CI |
| Contract | Schema zod trong `@liver-care/contracts` ↔ `openapi/openapi.json`; error envelope có `code` (ADR-010); ma trận chuyển trạng thái lịch hẹn, tài liệu | Test schema dương/âm bằng runner của package; `pnpm contracts:openapi` sinh `openapi/openapi.json`, CI so diff với bản đã commit (công cụ OpenAPI diff — đề xuất) | Dev backend | CI, mỗi PR |
| Tích hợp API | NestJS + PostgreSQL + Valkey thật trong container: guard phạm vi BN theo tài nguyên, consent, audit, outbox (NFR-035), idempotency (NFR-032), optimistic concurrency (409) | Testcontainers (postgres:18, valkey 8) hoặc service container trong CI; local dùng `docker-compose.yml` (`pnpm infra:up`); Supertest — đề xuất | Dev backend | CI (chưa có job — thêm ở M1) |
| E2E web | Luồng `/doctor`, `/admin`, BFF cookie `httpOnly` | Playwright | QA | CI (bộ smoke), staging (bộ đầy đủ) |
| E2E mobile | Luồng người chăm sóc và `/staff/*` trên thiết bị/giả lập | **Maestro — đề xuất** (chờ HĐ chốt) | QA | Staging, trước mỗi bản phát hành |
| Phi chức năng | Hiệu năng, bảo mật, truy cập, khôi phục | Mục 8 | QA + CNTT + bên pentest độc lập | Staging |
| UAT + xác nhận lâm sàng | Theo vai trò, theo bộ ca đã ký | Mục 10 | Khoa + PO | Staging (UAT) |

Ca bắt buộc có ở mức contract/tích hợp (từ audit R1):
- Báo cáo triệu chứng chỉ có thẻ phân 1–3 hoặc `urine = ratIt`, không tick khóa nào → **được chấp nhận** và vào hàng chờ với mức danger (QA-10, E17).
- `noSymptoms: true` kèm `stoolColor`/`urine`/`temperature`/khóa khác → **400 `VALIDATION_FAILED`**.
- `consent` loại `research` ở V1 → 400 (DEF-05).
- Chuyển trạng thái lịch hẹn không hợp lệ → 409; cửa sổ vào phòng video **10 phút trước / 60 phút sau** (FR-1302).
- Hai người duyệt cùng một tài liệu → người thứ hai nhận 409.
- Giá trị xét nghiệm ≤ 0, NaN, sai đơn vị → bị chặn hoặc quy đổi có audit (FR-409).
- PELD/MELD: thiếu chỉ số trong cửa sổ ghép mẫu → "thiếu dữ liệu"; tuổi tính tại ngày lấy mẫu (E6).
- Danger chưa ack quá T phút → leo thang đúng chuỗi, có audit (FR-1207; T chờ khoa). Đồng thời gửi kênh SMS/ZNS khi push không khả dụng **hoặc** chưa ack sau T phút — không dựa vào biên nhận push (FR-1206, F3).
- Leo thang bền vững (F4, HZ-43, HZ-52): hai ca tách riêng — (a) tắt Valkey khi cảnh báo đang mở → bộ quét theo `DangerAlert.escalateAt` vẫn leo thang đúng hạn, kênh giao chạy lại khi Valkey về, không gửi trùng; (b) tắt worker (bộ quét chạy trong worker) → dead-man switch ngoài tiến trình báo vận hành trong ngưỡng OQ-081, worker lên lại thì leo thang bù. Thêm: tắt Valkey trước khi nộp báo cáo `danger` → `DangerAlert` vẫn được tạo cùng transaction (HZ-01, FR-1207). Hành vi khi hết chuỗi: chờ khoa.
- Quyền tạm thời `onCall` (F4, HZ-44 — đề xuất, chờ khoa): bác sĩ trực khác nhóm mở được đúng BN bị cảnh báo; BN khác → 403; hết hiệu lực khi cảnh báo đóng; có audit.
- Phạm vi `can()` (F2, SRS 6.7): grant break-glass không có `consent:manage`/`link:manage`; grant đã thu hồi hoặc hết hạn → từ chối; quyền gắn BN không có patient → `false`; vai trò × quyền sinh tự động từ `grants` (33 quyền).
- Quyền mới: `alert:ack`, `patient:create`, `ruleset:approve`, `staff:approve`, `access:review` — chỉ vai trò được cấp mới qua (ca âm cho `admin`).
- Idle 15 phút (F11, FR-1009): request có `X-Activity: passive` (polling, refresh) không gia hạn phiên; app nhân viên mobile khóa như web.
- Triage offline (F12, HZ-45): kết quả tạm ghi phiên bản bộ luật cache + "chờ xác nhận"; không có bộ luật cache → hiện hướng dẫn an toàn tĩnh; server đè kết quả khi đồng bộ và báo lại khi nặng hơn.
- Mã lỗi F13 (`ACCOUNT_LOCKED`, `VIDEO_WINDOW_CLOSED`, `DOCUMENT_NOT_CLEAN`, `OTP_EXPIRED`, `LINK_RECONFIRM_REQUIRED`) trả đúng `code` trong error envelope.
- Mỗi dòng còn mở trong `docs/04-quality/PROTOTYPE-GAPS.md` có ít nhất một ca `TC-…` kiểm chứng hành vi đích khi GAP được xử lý.

## 3. Tiêu chí vào / ra

| Giai đoạn | Tiêu chí vào | Tiêu chí ra |
|---|---|---|
| Sprint (dev) | Story có tiêu chí chấp nhận kiểm chứng được; ID FR/NFR gắn trên story | Unit + contract + tích hợp liên quan pass; không còn lỗi S1/S2 mở của story; OpenAPI diff được review |
| Kiểm thử hệ thống (staging) | Bản build qua mọi cổng CI; dữ liệu tổng hợp đã seed; môi trường staging khớp cấu hình production về phiên bản thành phần | 100% ca Must đã chạy; 0 lỗi S1, 0 lỗi S2 mở; S3 có kế hoạch xử lý được PO chấp nhận |
| UAT (vào M7) | Kiểm thử hệ thống đạt; bộ ca lâm sàng **đã ký**; **không FR Must nào còn giá trị chưa ký** (QA-30); hazard log đã rà soát **và ký phiên bản** bởi khoa | Từng vai trò ký biên bản UAT; khoa ký xác nhận an toàn lâm sàng; mọi mối nguy mức cao có biện pháp kiểm soát đã kiểm chứng |
| Thí điểm M8 (**dữ liệu thật** — F1) | UAT đạt; mọi điều kiện dữ liệu thật đã xong: DPIA (NFR-076), kết luận SaMD, hazard log đã ký, pentest đóng lỗi Critical/High, hồ sơ ATTT, bộ luật triage đã ký, số trực thật (checklist DEPLOYMENT) | Tiêu chí thoát thí điểm do khoa + PO chốt |
| Go-live (M9) | Thí điểm đạt; checklist go-live DEPLOYMENT đủ | Quyết định go-live của BGĐ + Trưởng khoa |

## 4. Mục tiêu độ phủ (đề xuất)

| Phạm vi | Mục tiêu (đề xuất) |
|---|---|
| `packages/core` logic lâm sàng (triage, PELD, MELD, đơn vị, ghép mẫu) | Phủ nhánh 100%; mọi dòng bảng sự thật SRS 6.4 và mọi ca bộ lâm sàng đã ký có test |
| `packages/core` còn lại, `@liver-care/contracts` | Phủ dòng ≥ 90% |
| `apps/api` | Phủ dòng ≥ 80%; mọi endpoint có ít nhất 1 ca 401/403/404/400 |
| Ma trận quyền | 100% ô vai trò × hành động (SRS 6.7) được kiểm, sinh tự động từ `grants` |
| E2E | 100% luồng chính theo vai trò (5 vai trò) ở bộ smoke |

Độ phủ là cổng tối thiểu, không thay thế ca kiểm thử theo yêu cầu.

## 5. Môi trường và dữ liệu kiểm thử

| Môi trường | Mục đích | Dữ liệu | Ghi chú |
|---|---|---|---|
| Local | Dev chạy unit/tích hợp | Tổng hợp | `docker-compose.yml` ở gốc repo (NFR-062, DP-06): postgres:18, valkey 8 (AOF, `noeviction`), MinIO, ClamAV, LiveKit dev (profile `video`); `pnpm infra:up` / `pnpm infra:down`; chỉ bind 127.0.0.1; mật khẩu trong tệp chỉ dùng cho dev. ClamAV cần Internet lần đầu để tải chữ ký |
| CI (GitHub Actions, `.github/workflows/ci.yml`) | Cổng PR + push `main`, `develop` | Tổng hợp | Hiện chạy: cài đặt `--frozen-lockfile`, `pnpm contracts:build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm contracts:openapi`. Bổ sung ở M1: job tích hợp với service container Postgres/Valkey dùng một lần |
| Staging (UAT) | Kiểm thử hệ thống, phi chức năng, UAT | Tổng hợp | Hạ tầng nội địa giống production; server OCR **thử nghiệm** của BV hoặc stub; số trực/SMS dùng số thử |
| Production | Vận hành | Thật | Không chạy test phá hủy; chỉ smoke sau triển khai |

Chính sách dữ liệu:
1. **Chỉ dữ liệu tổng hợp** dưới production. Không có dữ liệu sức khỏe thật (PHI) ở local, CI, staging. Không sao chép dữ liệu production xuống môi trường thấp hơn (kể cả bản backup để thử khôi phục — diễn tập khôi phục chạy trong vùng production hoặc môi trường cách ly có cùng mức bảo vệ, do CNTT BV duyệt).
2. Thư mục `client-docs/` **không bao giờ** dùng làm dữ liệu kiểm thử hay đưa vào fixture, ảnh chụp màn hình, log.
3. Bộ sinh dữ liệu dựa trên `packages/core/src/mock.ts`, có persona biên đặt tên: 11 tháng / 12 tháng, 11 tuổi 11 tháng / 12 tuổi, sinh 29/02, sắp đủ 18 tuổi (liên kết `guardian` → `reconfirm`), lọc máu, chuỗi xét nghiệm lệch ngày, anh chị em cùng mẹ (CLN-17), đã ghép / sau Kasai.
4. Ảnh phiếu xét nghiệm cho OCR: phiếu **tự tạo** theo mẫu, có đơn vị mg/dL và µmol/L, dấu phẩy thập phân. Nếu cần dữ liệu giống thật: chỉ khi pháp chế duyệt quy trình khử định danh (chờ pháp chế).
5. Khối lượng cho NFR-006 sinh tự động theo quy mô đã chốt (OQ-017).
6. Số điện thoại, email, CCCD trong dữ liệu tổng hợp dùng dải giả không gán cho người thật; OTP/SMS ở staging chỉ gửi tới số thử của nhóm dự án (danh sách do PM quản lý).
7. Seed tái lập được (cố định seed ngẫu nhiên, gắn phiên bản cùng migration); staging có quy trình reset dữ liệu trước mỗi đợt UAT.
8. Không đưa dữ liệu thật hay dữ liệu giống thật vào log, ảnh chụp màn hình, video lỗi, báo cáo crash (GlitchTip — đề xuất) hay ticket.
9. Thí điểm M8 dùng dữ liệu thật **chỉ ở production**; tài khoản thử và dữ liệu tổng hợp phải gỡ khỏi production trước M8; test sau triển khai ở production chỉ là smoke không phá hủy bằng tài khoản kỹ thuật riêng.

## 6. Bộ ca kiểm thử lâm sàng độc lập

- **Nội dung:** triage (bảng quyết định tổ hợp ≈ 40 dòng, gồm biên 38,4/38,5 °C, sốt không đo, nhóm 115 + callNow, khóa sai nhóm tuổi qua API), PELD/MELD (≥ 20 ca độc lập: mọi biên kẹp, tuổi 11/12 tháng và 12 tuổi, lọc máu), chuẩn hóa đơn vị, ghép mẫu theo ngày, giá trị nguy hiểm, thông điệp hiển thị cho gia đình.
- **Nguồn kết quả mong đợi:** công cụ tính tham chiếu bên ngoài hoặc tính tay của dược sĩ/bác sĩ lâm sàng — **không** sinh từ `peld.ts`/`meld.ts`/`triage.ts`.
- **Ký duyệt:** Trưởng khoa (hoặc người được ủy quyền); mỗi bản có phiên bản, ngày, người ký, và gắn với `rulesetVersion` (FR-209).
- **Quản lý:** lưu dạng dữ liệu (JSON/CSV) trong repo, test tự động đọc trực tiếp; thay ngưỡng → khoa ký bản mới → CI chạy lại.
- **Trạng thái trước khi ký:** bộ ca dùng giá trị tạm, gắn nhãn "chưa ký" (nguyên tắc 4); CI chạy và **báo cáo** kết quả nhưng không chặn PR (mục 11, cổng 5). Từ khi khoa ký phiên bản đầu, cổng chuyển sang chặn.

## 7. Truy vết

- Mở rộng SRS 5.1 thành RTM: **BR → FR/NFR → mã ca kiểm thử → phương pháp kiểm chứng (Test / Analysis / Inspection / Demo) → trạng thái**. QA Lead sở hữu.
- Mã ca kiểm thử: `TC-<FR|NFR>-<số>-<nn>` (ví dụ `TC-FR-202-07`). Ca lâm sàng: `CTC-<nhóm>-<nn>`.
- Mỗi mối nguy trong `docs/04-quality/HAZARD-LOG.md` trỏ tới ít nhất một ca kiểm chứng biện pháp kiểm soát.
- Script CI đối chiếu: BR trong SRS 5.1 ↔ BRD §11 (QA-31); vai trò trong cột FR ↔ `grants` trong `access.ts` (QA-21).

## 8. Kiểm thử phi chức năng — phương pháp đo

| Yêu cầu | Phương pháp | Điều kiện đo |
|---|---|---|
| NFR-003 (p95/p99 API) | Kiểm thử tải bằng k6 (đề xuất), kịch bản trộn đọc/ghi theo vai trò | Staging, dữ liệu ở quy mô NFR-006, đo ≥ 30 phút ổn định |
| NFR-004 (LCP web) | Lighthouse CI / Playwright trace | Các trang hàng chờ, danh sách BN, hồ sơ; cấu hình mạng chuẩn ghi trong kế hoạch |
| NFR-005 (OCR) | Đo trên server OCR nội bộ với bộ phiếu chuẩn | Theo SLA CNTT BV cung cấp |
| NFR-034 (khả dụng) | Giám sát uptime tổng hợp | Báo cáo tháng |
| NFR-035 (không mất sự kiện) | Test lỗi: kill worker/Valkey giữa chừng và xóa sạch Valkey sau khi relay đã phát → replay outbox; mỗi consumer xử lý đúng một lần nhờ `processed_events` (`jobId` chỉ là tối ưu); event `aggregateVersion` cũ bị bỏ qua (HZ-48, HZ-49) | Tích hợp + staging |
| Chuỗi an toàn danger | Đo thời gian báo cáo danger → hiện ở hàng chờ → thông báo → ack → leo thang (FR-1207) | Staging, ngưỡng chờ khoa |
| NFR-010…NFR-017 (bảo mật web/API) | Kiểm theo **OWASP ASVS** (mức đề xuất L2), SAST + kiểm phụ thuộc trong CI, DAST trên staging | Mỗi phát hành |
| NFR-019 (mobile) | Kiểm theo **OWASP MASVS** (L1 tối thiểu, L2 cho dữ liệu sức khỏe — đề xuất): SecureStore, khóa app khi ở nền, nội dung thông báo màn hình khóa, chặn chụp màn hình | Thiết bị thật iOS + Android |
| Pentest | Bên độc lập, trước go-live và khi thay đổi lớn | Phạm vi: web, API, mobile, hạ tầng; lỗi Critical/High phải đóng trước go-live |
| NFR-020, NFR-021 (WCAG 2.2 AA) | axe-core tự động + kiểm tay bằng VoiceOver/TalkBack trên các màn đã liệt kê | Mỗi phát hành |
| NFR-017 (sao lưu/khôi phục) | Diễn tập khôi phục, đo RPO/RTO thực tế | Tần suất chờ CNTT BV chốt |
| NFR-066 (phát hành mobile & OTA) | Mục 12 | Mỗi bản OTA và store |
| Ma trận thiết bị | iOS/Android/trình duyệt tối thiểu (chờ CNTT + khoa chốt) | Nhắc thuốc cục bộ: kiểm giới hạn số thông báo chờ của hệ điều hành |

## 9. Mô hình mức độ lỗi

| Mức | Định nghĩa | Ví dụ | Xử lý (đề xuất) |
|---|---|---|---|
| S1 — Nguy hiểm an toàn / chặn | Có thể gây hại người bệnh, lộ dữ liệu sức khỏe, hoặc chặn luồng chính | Báo cáo danger bị từ chối/không vào hàng chờ; sai đơn vị đi vào điểm; truy cập ngoài phạm vi BN | Dừng phát hành; sửa ngay; cập nhật hazard log |
| S2 — Nghiêm trọng | Sai chức năng Must, không có cách tạm thời | Leo thang không chạy; lịch hẹn chuyển trạng thái sai | Sửa trước khi ra giai đoạn |
| S3 — Trung bình | Sai chức năng có cách tạm thời, hoặc sai Should | Lọc danh sách sai; thông báo đến chậm trong ngưỡng | Lên kế hoạch, PO chấp nhận |
| S4 — Nhẹ | Hiển thị, chính tả | Lệch căn lề | Backlog |

Mọi lỗi liên quan logic lâm sàng được khoa xem xét để quyết định có tạo/cập nhật mối nguy hay không. Sổ câu hỏi mở [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md) (ID, chủ sở hữu, hạn, FR/ca bị ảnh hưởng) theo dõi các giá trị chờ chốt.

## 10. UAT và ký duyệt lâm sàng

| Vai trò | Trách nhiệm |
|---|---|
| Trưởng khoa | Chủ sở hữu lâm sàng; ký bộ ca lâm sàng, biên bản UAT cuối |
| Trưởng khoa (hoặc người được ủy quyền) | Rà soát hazard log, xác nhận biện pháp kiểm soát đã kiểm chứng, ký báo cáo an toàn lâm sàng |
| Bác sĩ, điều dưỡng (đại diện) | Chạy kịch bản UAT theo vai trò `doctor`, `nurse`, `head` |
| Đại diện gia đình người bệnh (5–10 gia đình — đề xuất) | Kiểm thử khả dụng màn người chăm sóc với dữ liệu tổng hợp |
| PO | Chuẩn bị kịch bản, điều phối, chấp nhận lỗi S3/S4 |
| QA Lead | Báo cáo kết quả, RTM, tiêu chí ra |
| CNTT BV | Ký phần vận hành, bảo mật, khôi phục; `admin` |

Quy trình: (1) khoa ký bộ ca lâm sàng và số trực thật; (2) kiểm thử hệ thống đạt; (3) UAT theo vai trò trên staging; (4) khoa ký xác nhận an toàn lâm sàng; (5) thí điểm (M8) với nhóm gia đình giới hạn, **dùng dữ liệu thật** — mọi điều kiện dữ liệu thật phải xong trước M8 (mục 3); (6) go-live (M9). Mốc M7–M9 theo BRD 2.7 — ngày chờ kế hoạch dự án.

## 11. Cổng hồi quy trong CI

**Giai đoạn đầu (OQ-060, quyết định tạm 2026-12-22):** repo chỉ lưu local; chạy `pnpm typecheck && pnpm test && pnpm lint` trước mỗi commit; workflow dưới đây giữ sẵn, chưa chạy cho tới khi chọn remote.

Workflow: `.github/workflows/ci.yml` (job `check`, chạy trên PR và push `main`, `develop`, Node theo `.nvmrc`, pnpm theo `packageManager`). Nhãn **hiện có** phản ánh workflow ngày 2026-12-22; cổng chưa có thêm vào cùng workflow theo milestone ghi kèm.

Mỗi PR vào `main` phải qua:
1. `pnpm typecheck` (TypeScript 7), `pnpm lint` (Biome — lint + format toàn repo) — **hiện có**; local thêm hook pre-commit lefthook.
2. `pnpm test` (`pnpm -r --if-present test`): unit `packages/core` (`node --test`), test `apps/api` (Vitest) — **hiện có**. Package mới phải khai báo script `test`; không dùng script giả luôn pass.
3. Test tích hợp API với service container Postgres/Valkey — bổ sung M1.
4. `pnpm contracts:build` + `pnpm contracts:openapi` — **hiện có**; so diff `openapi/openapi.json` với bản đã commit, thay đổi phá vỡ contract cần duyệt rõ (FR-1402) — bổ sung M1.
5. Bộ ca lâm sàng: chạy toàn bộ, không được skip. **Không chặn (chỉ báo cáo) cho tới khi bộ ca được khoa ký**; sau đó chặn (F14).
6. Kiểm phụ thuộc có lỗ hổng mức High trở lên → fail — bổ sung M1.
7. Cổng phát hành: fail khi còn chú thích `shortcut:` cho ngưỡng lâm sàng chưa ký hoặc bài viết `draft` (CLN-13, CLN-14) — bổ sung trước M7; chặn khi phát hành, không chặn PR thường.
8. Kiểm khớp quyền: cột vai trò FR ↔ `grants` — bổ sung M2.

Mỗi bản phát hành lên staging: E2E web đầy đủ, E2E mobile, quét DAST, smoke a11y. Lỗi hồi quy được thêm thành ca test cố định trước khi đóng.

## 12. Kiểm thử phát hành mobile và OTA (NFR-066)

Áp dụng cho mọi bản build store và mọi bản EAS Update (OTA) của app người chăm sóc và app nhân viên. Cấu hình phát hành chưa có trong repo (`docs/04-quality/PROTOTYPE-GAPS.md` GAP-26); mục này là tiêu chí khi cấu hình.

| Kiểm tra | Cách làm | Khi nào |
|---|---|---|
| Ký mã OTA | App chỉ nhận bundle có chữ ký hợp lệ; thử bundle không ký / ký sai khóa → app từ chối và giữ bản cũ | Mỗi thay đổi cấu hình phát hành; trước M7 |
| `runtimeVersion` | Bundle OTA chỉ đến bản native tương thích; thử đẩy bundle sai `runtimeVersion` → thiết bị không nhận | Mỗi bản OTA |
| Kênh theo môi trường | Kênh/dự án EAS tách cho dev, staging, production; bản staging không đến thiết bị production | Mỗi bản phát hành |
| Phát hành theo giai đoạn + rollback | Đẩy tới nhóm nhỏ trước; diễn tập rollback về bản trước, đo thời gian và xác nhận thiết bị nhận lại bản cũ | Trước M7 và định kỳ theo runbook OTA rollback |
| Nội dung an toàn | So diff chuỗi hiển thị (thông điệp cảnh báo, hướng dẫn khẩn cấp, số liên hệ, câu chữ triage); có thay đổi → cần khoa ký trước khi phát hành (HZ-46) | Mỗi bản OTA và store |
| Logic triage không nằm trong OTA | Kiểm bundle không thay đổi bộ luật triage; app dùng kết quả server và bộ luật đã ký tải từ server (FR-209, F12); thiếu bộ luật cache → hướng dẫn an toàn tĩnh | Mỗi bản OTA |
| Hồi quy trên thiết bị | Smoke E2E mobile (Maestro — đề xuất) trên ma trận thiết bị tối thiểu, gồm luồng báo cáo triệu chứng Nguy hiểm và màn Khi khẩn cấp | Mỗi bản OTA và store |
| Khóa và chứng chỉ | Khóa ký store, chứng chỉ APNs/FCM thuộc tài khoản đứng tên BV, có trong sổ bí mật; kiểm push đến được trên build production | Trước M7 |

Bằng chứng (ID bản phát hành, `runtimeVersion`, chữ ký Trưởng khoa nếu có nội dung an toàn, kết quả smoke) lưu cùng biên bản phát hành.

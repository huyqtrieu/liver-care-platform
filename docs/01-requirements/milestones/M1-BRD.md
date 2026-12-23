# BRD milestone M1: Nền móng — phần còn lại

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.1 |
| Ngày | 2026-12-24 |
| Nguồn | [BRD](../BRD.md) 2.9 mục 13.2, [MOSCOW-PROPOSAL](../MOSCOW-PROPOSAL.md) (2026-12-22, đề xuất — chờ OQ-076), [SRS](../SRS.md) 2.10 (dòng tiêu đề; bảng thuộc tính SRS còn ghi 2.9); đối chiếu `tasks/plan.md`, `tasks/todo.md`, [ARCHITECTURE](../../02-architecture/ARCHITECTURE.md) 1.13 (ADR-008, ADR-012, ADR-015, ADR-017), [PROTOTYPE-GAPS](../../04-quality/PROTOTYPE-GAPS.md) 1.3, [OPEN-QUESTIONS](../../decisions/OPEN-QUESTIONS.md) 1.4, [HAZARD-LOG](../../04-quality/HAZARD-LOG.md) 1.3, [DEPLOYMENT](../../02-architecture/DEPLOYMENT.md), [TECH-STACK](../../02-architecture/TECH-STACK.md) 1.9 |
| Trạng thái | Chờ phê duyệt |

## Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 | 2026-12-22 | Nhóm phân tích nghiệp vụ (workflow Muster milestone-brd) | Tạo mới từ bản BRD milestone đã qua 3 vòng review (truy vết, an toàn lâm sàng, task) và gate của workflow (huyqtrieu, 2026-12-22). Phạm vi: phần chưa xong của M1 theo `tasks/todo.md` (T4a…T9, S1, S2), tách thành task chạy riêng bằng workflow brd-to-pr. Phụ lục A, B ghi cách xử lý ghi chú review vòng 1, 2. |
| 1.1 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |

## 1. Mục tiêu và tiêu chí thoát

**Mục tiêu.** Hoàn tất nền móng kỹ thuật còn lại của M1 để M2 (xác thực & phân quyền) và các task nghiệp vụ lõi M2–M5 chạy trên DB, audit và event bus thật thay vì mock.

**Trích nguyên văn BRD 13.2, dòng M1:**

- **Tên:** M1 — Nền móng: repo + contracts + nền api + khung module/event + DB + auth nhân viên khung + spike
- **Kết quả đầu ra:** Repo + kiểm tra local (`pnpm typecheck && pnpm test && pnpm lint`) trước mỗi commit, CI bật khi chốt OQ-060; Docker Compose chạy local; `@liver-care/contracts` hoàn chỉnh cho M1; **F1 nền api** (env validate bằng zod, kết nối DB + Valkey, `ZodValidationPipe`, prefix `/v1`, khóa JWT từ env); **E1 khung module + event envelope** (modular monolith hướng sự kiện — ADR-017); schema PostgreSQL/Drizzle 0.45 + migration đầu tiên; khung xác thực nhân viên; **event bus tối thiểu** (outbox + relay + `processed_events`; không dựng bus tổng quát; `DangerAlert` không đi qua bus — SRS FR-1207); spike tích hợp server OCR nội bộ (BR-78); spike xác minh backend hàng đợi PostgreSQL (S2 — ADR-008). Staging dựng khi chốt phương án hạ tầng (OQ-012) — không là điều kiện thoát M1
- **Phụ thuộc:** Sprint 0; event bus làm **sau kết luận spike S2**; HZ-48…HZ-53 đã ghi hazard log và chờ khoa đánh giá trước event bus (OQ-003)
- **Điều kiện hoàn thành:** Kiểm tra local xanh (thay "CI xanh" cho tới khi bật CI — OQ-060); build contracts sạch; `openapi/openapi.json` được commit; migration chạy được trên Docker Compose local; mỗi checkpoint M1 có **cổng quyết định kiến trúc** (vd. CP1: chốt các điểm thiết kế chặn của review kiến trúc trước khi làm schema; trước event bus: kết luận S2 + hazard log cập nhật) — chưa qua gate thì không làm task phụ thuộc; có kết luận spike OCR (hợp đồng API, đơn vị trả về) — nếu CNTT BV chưa cấp spec: adapter chạy với mock theo spec giả định, spike thật dời sang M3 (đề xuất)

**Đã xong (không thuộc phạm vi tài liệu này):** T1 guard + envelope, T2 build core, T3 contracts M1 + OpenAPI, E1 khung module + event envelope, CP1 (review kiến trúc 2026-12-22, ADR-017 bản 1.12), F1 nền api. Phần còn lại: T4a, T4b, T5, T6a, T6b, T7, T8, T9, S1, S2 và các checkpoint CP2, CP3, CP4.

## 2. Phạm vi theo MoSCoW

**FR có cột milestone = M1 (MOSCOW-PROPOSAL mục 4).** Mỗi FR có đúng một **closing task**; task khác chỉ "liên quan".

| FR | Tên ngắn | MoSCoW | BR | Chặn tiêu chí thoát | Closing task (liên quan) |
|---|---|---|---|---|---|
| FR-1401 | Package contracts (zod) là nguồn chân lý | SRS: Must · đề xuất OQ-076: Should | BR-59, BR-72 | Có (theo SRS hiện hành) | L17 (L14, L16a) |
| FR-1402 | OpenAPI sinh từ zod | SRS: Must · đề xuất OQ-076: Should | BR-59 | Có (theo SRS hiện hành) | L1a |
| FR-1403 | Validate mọi request + response đúng schema | Must · Must | BR-59 | Có | L10 (L1a) |
| FR-1404 | Envelope lỗi chuẩn | Must · Must | BR-59 | Có | L6 (L5) |
| FR-1405 | Quy ước `/v1`, pagination… | SRS: Must · đề xuất OQ-076: Should | BR-59 | Có (theo SRS hiện hành) | L10 |
| FR-1406 | Contract test chống drift (backend + mock fe/mobile) | SRS: Must · đề xuất OQ-076: Should | BR-59 | Có (theo SRS hiện hành) | L17 (L5, L10) |

Quy tắc "chỉ FR Must chặn thoát; Should/Could không chặn" lấy từ MOSCOW-PROPOSAL mục 3, chưa ký (OQ-076); điều kiện hoàn thành M1 ở BRD 13.2 không liệt kê FR. Tài liệu này áp quy tắc đó với ưu tiên của SRS hiện hành: cả 6 FR là Must và chặn thoát M1. Nếu PO + khoa duyệt OQ-076 như đề xuất, FR-1401, FR-1402, FR-1405, FR-1406 thôi chặn.

**Hiện trạng (đáp ứng một phần):**
- FR-1401: `apps/api` import được bản build (T2). Chưa có bằng chứng Metro SDK 58 import contracts và 1 instance zod cho 3 app: `apps/web`, `apps/mobile`, `packages/core` chưa import `@liver-care/contracts` trong mã nguồn. Đóng ở L17.
- FR-1402: OpenAPI sinh từ zod (T3). Gate CI "`openapi && git diff --exit-code`" thay bằng kiểm tra local tới khi chốt OQ-060; hiện kiểm tra local không sinh lại `openapi.json`. Đóng ở L1a: thêm test trong `pnpm test` sinh OpenAPI rồi so với file đã commit.
- FR-1403: `ZodValidationPipe` global (F1). Còn thiếu cơ chế serialize response dùng chung (chống field ngoài hợp đồng) cho mọi endpoint M1. Đóng ở L10.
- FR-1404: envelope + filter (T1, F1). Còn nhánh 429 kèm `retryAfter`. Đóng ở L6.
- FR-1405: `/v1` (F1). Còn list `{data, pagination}` đọc DB. Đóng ở L10.
- FR-1406: chưa có contract test cho endpoint đọc DB, mock fe/mobile chưa parse bằng schema. Đóng ở L17 (sau L10): hàm mock dạng hợp đồng parse bằng schema; màn hình chuyển dần sang hàm mới theo milestone (GAP-28, quyết định gate vòng 2).

**FR thuộc milestone khác có phần khung làm ở M1** (BRD 13.2 đầu ra "khung xác thực nhân viên", "schema … + migration đầu tiên", "event bus tối thiểu", "spike OCR"). Các FR này **không chặn thoát M1**; phần còn lại làm ở milestone chủ.

| FR | Tên ngắn | MoSCoW | BR | Chặn tiêu chí thoát |
|---|---|---|---|---|
| FR-1001 | Đăng nhập nhân viên + MFA (M2) — L5, L6 | Must | BR-59, BR-80 | Không |
| FR-1002 | JWT + refresh rotation (M2) — L6, L7 | Must | BR-59, BR-80 | Không |
| FR-1003 | Khóa tài khoản (M2) — chỉ cột dữ liệu ở L1b; bộ đếm khóa đề xuất để M2 | Must | BR-59, BR-80 | Không |
| FR-1004 | Mời nhân viên (M2) — chỉ cột `pledgeVersion` ở L1b | Must | BR-59, BR-80 | Không |
| FR-1006 | Phân quyền `can()`/`PERMS` (M2) — guard fail-closed L7, phạm vi BN L9, L10 | Must | BR-21, BR-59, BR-80 | Không |
| FR-1007 | Break-glass (M2) — chỉ bảng `access_grants` ở L1b | Must | BR-21, BR-59, BR-65, BR-80 | Không |
| FR-1008 | Audit xác thực + khóa/deactivate chấm dứt phiên (M2) — L5, L6, L7 | Must | BR-20, BR-59, BR-80 | Không |
| FR-1009 | Idle timeout + reauth (M2) — phần server L8; reauth để M2 | Must | BR-59, BR-80 | Không |
| FR-903 | Phân quyền hồ sơ + AccessGrant (M2) — bảng + view phạm vi L1b, L4, L9 | Must | BR-15, BR-21, BR-58, BR-65 | Không |
| FR-904 | Nhật ký audit (M2) — bảng append-only L3 | Must | BR-15, BR-20, BR-58, BR-69, BR-76 | Không |
| FR-109 | Tạo hồ sơ (M2) — chỉ bảng `patients` với trường tối thiểu ở L4; endpoint để M2 | Must | BR-01, BR-11, BR-51, BR-66, BR-90 | Không |
| FR-402 | API trích xuất qua OCR nội bộ (M3) — chỉ một phần hình dạng đầu ra `labs[]` ở L14; `findings`, `identity`, `sheetDate`, `quality`, dải tham chiếu/cờ đề xuất dời M3 | Must | BR-04, BR-13, BR-53, BR-61, BR-78 | Không |
| FR-403 | AI chỉ trích xuất, kèm `sourceText` (M3) — chỉ hình dạng hợp đồng ở L14 | Must | BR-04, BR-13, BR-53, BR-61, BR-78 | Không |
| FR-405 | Đánh dấu độ tin cậy (M3) — chỉ trường độ tin cậy ở L14; ngưỡng không cài | Must | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 | Không |
| FR-1205 | Hàng đợi gửi + outbox (M5) — outbox/relay tối thiểu L11–L13 | Must | BR-59, BR-75, BR-83 | Không |

NFR áp dụng: NFR-011, NFR-012, NFR-013, NFR-014, NFR-015, NFR-016 (L1b, L2, L3, L5–L10); NFR-035, NFR-077 (L11–L13); NFR-061 chỉ ghi nhận ở L13 (cảnh báo vận hành outbox/DLQ: đề xuất dời M5, chờ Tech lead + CNTT BV; công cụ paging theo OQ-049, trước M6). FR-409 (M3) chỉ là ràng buộc "không làm" ở L14. Hằng số lấy từ SRS 6.8; tài liệu này không chép số.

SRS mục 4 chưa có thực thể `StaffSession`, `RefreshToken` và chưa có cột `phoneHmac`/TOTP secret ở `StaffUser`. Các task trích nguồn thật của cột (FR-1002, FR-1009, NFR-013, NFR-014, NFR-016); L16a báo BA chỗ thiếu, không tự sửa yêu cầu SRS.

## 3. Khoảng cách prototype (GAP) xử lý trong milestone

Không có GAP mở nào ghi milestone M1 trong PROTOTYPE-GAPS 1.3. GAP-19 và GAP-27 đã ghi "Đã xử lý 2026-12-22" ở mục 3 của sổ (GAP-19 thuộc tiêu chí thoát M2). Các GAP sau bị task M1 chạm tới một phần; chúng **vẫn mở** và đóng ở milestone ghi trong sổ:

| GAP | Mô tả ngắn | FR liên quan |
|---|---|---|
| GAP-04 | Khóa idle app nhân viên mobile + header `X-Activity`. L8 làm phần server. Helper fetch nền web/mobile gửi header mặc định chưa làm: L16b ghi bổ sung vào GAP-04 (SEC-10). Đóng ở M2. | FR-1002, FR-1009, FR-1701 |
| GAP-18 | Cookie demo `lc_demo` + `NEXT_PUBLIC_DEMO`. API thật có đăng nhập sau L5–L7, web vẫn dùng demo. Đóng ở M2 (BFF). | FR-1001…FR-1009 |
| GAP-21 | Nhân viên trong nhóm có `link:manage`, `consent:manage`. L7 dùng nguyên `PERMS` của `@liver-care/core`, không đổi `access.ts`. Đóng ở M2. | SRS 6.7, FR-1007 |
| GAP-25 | UI báo trạng thái khóa. L5 làm server trả cùng một lỗi theo FR-1001; quyết định UI để M2. | FR-1001 |

GAP mới (nếu có, vd. mock lệch hợp đồng ở L17) thêm ở cuối dải, từ GAP-28. Mục CP3 trong `tasks/todo.md` "Cập nhật PROTOTYPE-GAPS (GAP API scaffold không auth đã đóng)" không còn việc: GAP-19 đã xử lý; L16b đánh dấu.

## 4. Câu hỏi mở cần chốt trước milestone

| OQ | Câu hỏi | Chủ sở hữu | Chặn task |
|---|---|---|---|
| OQ-003 | (Đã đóng 2026-12-24) HZ-48…HZ-53 cần khoa đánh giá trước event bus; HZ-54 (đề xuất mới) cần khoa đánh giá trước CP4 | Khoa | L11, L12, L13 (HZ-54 không chặn merge L9/L10 vì M1 chỉ dùng dữ liệu tổng hợp) |
| OQ-010 | BullMQ backend PostgreSQL | Nhóm dự án | L15 tạo bằng chứng; gate G-S2 (Nhóm dự án chấp nhận kết luận) chặn L11 |
| OQ-077 | Số lần thử TOTP trên mỗi challenge; lần sai TOTP có tính vào bộ đếm khóa không | CNTT BV | L6 |
| OQ-083 | BN ngoài phạm vi trả 403 `SCOPE_DENIED` hay 404 `NOT_FOUND` | PO + CNTT BV | L10 |
| OQ-008 | Tên endpoint AI + giao thức gọi `ai-extractor` — sổ ghi cần trước M1, "chốt trong PR triển khai" | Nhóm dự án | L14 nêu đề xuất trong PR (đề xuất, chờ Nhóm dự án); chặn CP4 tới khi chủ OQ chốt hoặc tự dời mốc trong sổ |
| OQ-007 | Hội đồng xác nhận stack (Drizzle 0.45, contract-first) | Hội đồng | Không chặn (đã chốt kỹ thuật, chờ xác nhận); rủi ro làm lại L1b, L3, L4, L11 nếu Hội đồng đổi ORM |
| OQ-011 | Mức kiểm chứng bảo mật (ASVS L2 web/API — đề xuất) | Hội đồng + CNTT BV | Không chặn; L5–L10 kiểm theo FR/NFR SRS; ánh xạ ASVS làm sau khi chốt |
| OQ-080 | Thời hạn lưu outbox đã phát / `processed_events` / DLQ | Pháp chế + CNTT BV | Không chặn: L11–L13 dùng giá trị tạm cấu hình được (theo OQ-080) |
| OQ-033 | Quyền `onCall` theo cảnh báo | Khoa | Không chặn: M1 chỉ có grant `breakGlass`; `onCall` để M5 |
| OQ-078 | Phạm vi đếm khóa, khóa **tự động** có cắt phiên không (HZ-53) | PO + CNTT BV | Không chặn M1: M1 không có khóa tự động; L7 làm theo SRS hiện hành FR-1008/NFR-014 (mọi tài khoản không `active` → chấm dứt phiên). Ngoại lệ cho khóa tự động là đề xuất HZ-53, chờ OQ-078, làm cùng bộ đếm ở M2 |
| OQ-070 | `ACCOUNT_LOCKED` lộ trạng thái khóa | PO + CNTT BV | Không chặn: L5 trả cùng một lỗi, không dùng `ACCOUNT_LOCKED` |
| OQ-009, OQ-023 | Spec API + SLA server OCR nội bộ BV | CNTT BV | Không chặn: L14 chạy `MockOcrAdapter` theo spec giả định; spike thật dời M3 (đề xuất, chờ CNTT BV) |
| OQ-065 | VNG vCache bật AOF + `noeviction` | CNTT BV | Không chặn local; ảnh hưởng HZ-48 khi triển khai |
| OQ-060 | Nơi lưu mã nguồn + CI | Pháp chế + CNTT BV | Không chặn: kiểm tra local thay CI |
| OQ-076 | Phân tầng lại MoSCoW | PO + khoa | Không chặn task; đổi cột "Chặn tiêu chí thoát" ở mục 2 |
| OQ-001 | Nhân sự: hiện 1 nhà phát triển | Nhà thầu + BGĐ | Không chặn; "song song" ở mục 7 là độc lập kỹ thuật, không phải năng lực đội |

OQ khác sổ ghi "cần trước Sprint 0/M1" nhưng không chạm task nào của tài liệu này: OQ-002, OQ-004, OQ-005, OQ-006, OQ-061, OQ-063, OQ-066. Riêng OQ-061 được sổ đánh dấu "chặn M1" ở dòng ưu tiên, nhưng BRD 13.2 không có điều kiện thoát M1 liên quan — PM xác nhận khi duyệt CP4.

**Quyết định không phải OQ, cần người duyệt:**
- **Tech lead duyệt dependency ngoài TECH-STACK** (đề xuất, chờ Tech lead): `@nestjs/jwt` (ký JWT — passport-jwt chỉ verify) cho L6; `@nestjs/passport` cho L7. Chưa duyệt thì L6/L7 dừng. Metric ở L13 không thêm thư viện.
- **Dời bộ đếm khóa FR-1003 sang M2** (đề xuất, chờ PO — người duyệt CP3): khớp `tasks/plan.md` mục M2, nhưng bỏ một tiêu chí của `tasks/todo.md` T6a ("Lockout theo SRS 6.8").

## 5. An toàn lâm sàng

- **Không đổi logic lâm sàng trong `packages/core`:** không đổi ngưỡng triage, PELD/MELD hay grant trong `packages/core/src/access.ts`. L7, L10 dùng nguyên `can()`/`PERMS`.
- **Logic phạm vi truy cập (SRS 6.7) có bản thứ hai bằng SQL ở L4/L9** (`access_patient_scope_v`, `scopeFilter`). Đây là logic bảo mật theo skill liver-care-clinical-change:
  - Phạm vi theo vai trò SRS 6.7: `nurse`/`doctor` theo team + grant `breakGlass` còn hiệu lực; `head` toàn khoa; `admin` không có phạm vi; nhân viên không `active` không có phạm vi (như `hasPerm`); `caregiver` không áp dụng ở M1 (JWT `kind` khác `staff` bị từ chối ở L7).
  - View `access_patient_scope_v` chỉ trả cặp (staff, patient) theo team + grant còn hiệu lực. `scopeFilter(me)` xét `me.role` (`head` → mọi BN, `admin` → không BN nào) và `me.status` trong TypeScript, từ cùng `Me` mà `can()` nhận.
  - L9 có test đối chiếu `scopeFilter(me)` ↔ `can(me, 'record:read', p)` cho mọi vai trò và trạng thái `active`/`locked`/`invited`/`deactivated`, gồm grant hết hạn đúng tại `now`, ngay trước, ngay sau, và grant có `revokedAt`; cùng một mốc `now` lấy từ DB cho list và chi tiết (so sánh `expiresAt > now` như `access.ts`), không dùng `clock.ts` hay `new Date()` cho phạm vi.
  - L9 ghi đề xuất HZ-54 vào HAZARD-LOG (mẫu bên dưới).
  - PR của L4, L9, L10 ghi "logic phạm vi truy cập SRS 6.7 — cần Trưởng nhóm kỹ thuật duyệt — chưa có".
- **Hazard bị ảnh hưởng:**
  - HZ-36, HZ-48, HZ-49, HZ-50: biện pháp ở L11–L13, cả bốn chỉ **một phần** ở M1: giám sát (HZ-36), Valkey AOF + `noeviction` khi triển khai (HZ-48, OQ-065), ca ack/leo thang (HZ-49, M5), cảnh báo vận hành DLQ/dòng cách ly (HZ-50, NFR-061 — đề xuất M5; paging OQ-049) còn lại.
  - HZ-51 (**một phần**): L7, L9 đọc `Me` và phạm vi từ DB mỗi request; không projection theo event; test HTTP thu hồi grant → request kế tiếp không còn BN đó (L10). Kiểm lại đồng ý lúc chạy để consumer đầu tiên (M3/M5) vì M1 chưa có bảng `consents`.
  - HZ-52: L12 tạo tiến trình worker. Dead-man switch chờ OQ-081 (trước M5); M1 không có đường cảnh báo chạy trên worker.
  - HZ-53: M1 không làm bộ đếm khóa tự động (chờ OQ-078), nên không có ca khóa tự động. Khóa thủ công/deactivate chấm dứt phiên theo FR-1008 (L7); ngoại lệ "khóa tự động không cắt phiên" là đề xuất của HZ-53, chờ OQ-078.
  - HZ-01 (bất biến): không task nào cho `DangerAlert` đi qua outbox/bus (FR-1207, NFR-035); L11 có tiêu chí neo.
  - HZ-37: L4 thêm cột `version` cho `patients`; 409 `VERSION_CONFLICT` làm cùng endpoint sửa hồ sơ ở M2.
  - HZ-04, HZ-05, HZ-06, HZ-18: L14 chỉ đặt hợp đồng dữ liệu trích xuất, chưa có luồng duyệt; không cài ngưỡng độ tin cậy hay miền hợp lý.
- **Đề xuất HZ-54** (L9 ghi vào `docs/04-quality/HAZARD-LOG.md` mục 5, chờ khoa đánh giá):

| ID | Mối nguy | Nguyên nhân | Hậu quả | Biện pháp kiểm soát hiện có / đề xuất | Yêu cầu liên quan | Mức rủi ro ban đầu | Chủ sở hữu | Trạng thái | Nguồn |
|---|---|---|---|---|---|---|---|---|---|
| HZ-54 | Phạm vi danh sách người bệnh (lọc SQL) lệch với `can()` | Luật phạm vi SRS 6.7 có hai bản: `can()` trong `@liver-care/core` và `access_patient_scope_v`/`scopeFilter` trong SQL; khác vai trò (`head`), khác cách xét trạng thái tài khoản, khác đồng hồ khi xét hết hạn grant, khác cách xử lý loại grant | Trưởng khoa/bác sĩ không thấy người bệnh trong phạm vi ở danh sách (chậm xử trí khi nhận leo thang), hoặc nhân viên thấy người bệnh ngoài phạm vi (lộ dữ liệu sức khỏe) | Đề xuất: test đối chiếu `scopeFilter` ↔ `can()` cho mọi vai trò, trạng thái tài khoản và biên hết hạn grant; một nguồn thời gian; view là nguồn duy nhất cho list; review bắt buộc khi đổi một trong hai bản; đề xuất, chờ khoa. Kiểm chứng: test đối chiếu ở L9 (vai trò, `active`/`locked`/`invited`/`deactivated`, grant hết hạn tại/trước/sau `now`, grant thu hồi) | FR-1006, FR-903, FR-1007, NFR-011, SRS 6.7 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở (đề xuất — chờ khoa) | Review clinical BRD M1 (2026-12-22) |

- **Cập nhật hazard log:** L9 thêm HZ-54 và sửa câu đầu mục 5 của sổ thành "HZ-48…HZ-54". L13 cập nhật cột biện pháp của HZ-36, HZ-48, HZ-49, HZ-50, HZ-51 (đều "một phần", nêu phần còn lại kèm OQ; tên test HZ-51 là test HTTP của L10) và ghi chú HZ-52; chỉ ghi biện pháp đã có test, ghi rõ "đã hiện thực, có test tự động; chưa QA kiểm chứng". Mọi dòng giữ nguyên trạng thái và mức rủi ro hiện có. Mỗi lần sửa: tăng phiên bản HAZARD-LOG, thêm dòng lịch sử, cập nhật dòng "Tham chiếu" của sổ.
- **Ký duyệt:** khoa phải đánh giá HZ-48…HZ-53 trước khi bắt đầu L11 (gate trước event bus, BRD 13.2). Agent không ghi nhận ký duyệt. PR của L11–L13 ghi "cần khoa ký — chưa có"; PR của L4, L9, L10 ghi "cần Trưởng nhóm kỹ thuật duyệt — chưa có".

## 6. Task (mỗi task chạy brd-to-pr thành 1 PR)

Kiểm tra mặc định của mọi task: `pnpm typecheck && pnpm test && pnpm lint` xanh. Task có DB thêm `pnpm infra:up && pnpm --filter @liver-care/api test:int`. Không task nào sửa `tasks/todo.md` hay `tasks/plan.md`; L16b đánh dấu tiến độ một lần ở cuối. Task thêm dependency phải liệt kê `package.json` + `pnpm-lock.yaml`.

### L1a: Id dạng UUID trong contracts
- FR: FR-1402 (closing task), FR-1403
- Tiêu chí chấp nhận:
  - Given `idSchema`/`patientIdSchema` đổi sang `z.uuid()`, When parse id sai định dạng bằng schema params (test trực tiếp schema/`ValidationPipe`, không qua HTTP vì guard trả 401 trước pipe), Then lỗi `VALIDATION_FAILED`; HTTP 400 kiểm ở L10.
  - Seed in-memory của `apps/api` và mọi fixture dùng `idSchema`/`patientIdSchema` (patient, symptom-report, event envelope `aggregateId`/`patientId`) đổi sang UUID tổng hợp; mọi `apps/api/test/*.mjs` xanh, gồm `patients.test.mjs` và `events.test.mjs`.
  - `pnpm contracts:openapi` sinh lại `openapi.json`, commit. Thêm test trong `pnpm test` (gói contracts) sinh OpenAPI trong bộ nhớ và so với file đã commit; sửa schema mà quên `openapi.json` → test đỏ (thay gate CI tới khi chốt OQ-060).
- Phụ thuộc: không
- Vùng: contracts / api
- Task đưa vào brd-to-pr: "M1-L1a: Đổi `idSchema`/`patientIdSchema` trong `packages/contracts/src/common/ids.ts` sang `z.uuid()` (envelope event dùng chung nên `aggregateId` cũng là UUID); sinh lại và commit `openapi.json`. Thêm script `test` cho contracts (build rồi `node --test`) với test so OpenAPI sinh ra với file đã commit (FR-1402). Đổi seed + fixture test của `apps/api` sang UUID tổng hợp để `pnpm test` xanh. Test id sai định dạng ở mức schema. File: `packages/contracts/{package.json,src/common/ids.ts,openapi/openapi.json,test/openapi.test.mjs}`, `apps/api/src/modules/patients/patients.service.ts`, `apps/api/test/{patients,events}.test.mjs`."

### L2: Mã hóa cột nhạy cảm + blind index + khóa
- FR: NFR-013, NFR-016
- Tiêu chí chấp nhận:
  - Given khóa AES từ env, When mã hóa rồi giải mã, Then ra đúng bản gốc; ciphertext có `keyId` (để xoay khóa theo runbook DEPLOYMENT), khác nhau cho cùng bản rõ; sửa một byte thì giải mã ném lỗi.
  - Given cùng số điện thoại đã chuẩn hóa, When tính `phoneHmac` bằng khóa HMAC riêng (không tái dùng khóa AES), Then kết quả ổn định, không chứa số gốc.
  - Env thêm khóa HMAC và pepper hash refresh (NFR-013 "SHA-256 + pepper"); thiếu biến → app không khởi động, log tên biến không log giá trị. Lỗi và log không chứa bản rõ hay khóa.
- Phụ thuộc: không
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L2: Thêm `apps/api/src/platform/crypto.ts` (`node:crypto`, không thêm dependency): AES-256-GCM có `keyId` trong định dạng ciphertext cho `phone`, `insuranceNo`, `address`, TOTP secret; HMAC-SHA256 khóa riêng cho `phoneHmac`; hash refresh SHA-256 + pepper. Thêm biến khóa HMAC và pepper vào env (zod fail-fast), `.env.example`, env test và `docker-compose.yml` (giá trị giả). File: `apps/api/src/platform/{crypto,env}.ts`, `apps/api/.env.example`, `apps/api/test/env.mjs`, `docker-compose.yml`, `apps/api/test/crypto.test.mjs`."

### L1b: Drizzle + migration `identity`, `access` + hạ tầng `test:int` (T4a)
- FR: FR-1001, FR-1002, FR-1003, FR-1004, FR-1007, FR-903 (dữ liệu); NFR-013, NFR-014, NFR-016
- Tiêu chí chấp nhận:
  - Given DB rỗng, When chạy `db:migrate` hai lần bằng `MIGRATION_DATABASE_URL` (role owner), Then không lỗi; có `staff_users`, `staff_sessions`, `refresh_tokens`, `care_teams`, `team_members`, `access_grants`.
  - `staff_users` có `username` (unique), `passwordHash` (argon2id), `role`, `name`, `status`, `lockedUntil`, `pledgeVersion`, `mfa`, `phone` mã hóa (định dạng L2) + `phoneHmac`, TOTP secret mã hóa; `staff_sessions` có `staffId`, `startedAt`, `lastActivityAt`, `revokedAt`; `refresh_tokens` có `staffId`, `familyId` = `staff_sessions.id`, hash (không lưu token rõ), `expiresAt`, `revokedAt`; `access_grants` có `kind`, `expiresAt`, `revokedAt`, `reviewedAt`. Ở M1 `kind` chỉ nhận `breakGlass`; `onCall` để M5 (đề xuất, chờ khoa — OQ-033). Đủ cột để L5–L8 không cần migration.
  - `infra/postgres/init/01-roles.sql` tách thành phần cluster (`CREATE ROLE`) và phần theo DB (`ALTER SCHEMA public OWNER`, `GRANT USAGE`, `ALTER DEFAULT PRIVILEGES`, CONNECT/CREATE trên `current_database()`); init Docker và `test:int` cùng chạy file theo DB. `test:int` tạo DB riêng mỗi lần bằng URL bootstrap superuser (giá trị giả trong env test); `pnpm test` mặc định loại `test/int/**`; `test:int` build trước vì test chạy trên `dist/`. Ghi chú: đổi file init cần `docker compose down -v`.
  - Cấu hình drizzle-kit gom schema module và `src/platform/schema.ts`; `drizzle-kit generate` chạy sạch khi file platform chưa tồn tại.
- Phụ thuộc: L2 (định dạng ciphertext; chung `apps/api/test/env.mjs`)
- Vùng: api / infra
- Task đưa vào brd-to-pr: "M1-L1b (T4a): Thêm drizzle-kit (có trong TECH-STACK), `apps/api/drizzle.config.ts` (glob `src/modules/*/schema.ts` + `src/platform/schema.ts`). Schema module `identity` (`staff_users`, `staff_sessions`, `refresh_tokens`) và `access` (`care_teams`, `team_members`, `access_grants`) theo ADR-017 mục 7; cột theo FR-1001, FR-1002, FR-1009, NFR-013, NFR-014, NFR-016 (SRS mục 4 chưa có các thực thể này — không tự sửa SRS). Migration bằng `MIGRATION_DATABASE_URL`; app dùng `liver_care_app`. Tách SQL role thành phần cluster và phần theo DB; script `test:int` tạo DB riêng mỗi lần và áp phần theo DB. File: `apps/api/{drizzle.config.ts,package.json}`, `apps/api/src/modules/{identity,access}/schema.ts`, `apps/api/drizzle/*`, `apps/api/test/int/setup.mjs`, `apps/api/test/env.mjs`, `infra/postgres/init/*`, `pnpm-lock.yaml`."

### L3: Audit append-only (T5)
- FR: FR-904, FR-1008; NFR-012
- Tiêu chí chấp nhận:
  - Given role `liver_care_app` trong DB của `test:int`, When INSERT rồi SELECT `audit_events`, Then thành công; When UPDATE hoặc DELETE, Then DB từ chối (khẳng định quyền ghi trước để test không xanh giả).
  - Given `audit.record(tx, entry)`, When transaction nghiệp vụ rollback, Then không còn dòng `ok`; audit `denied` ghi transaction riêng, vẫn còn sau rollback.
  - `category` đủ 8 giá trị SRS mục 4 (gồm `access`); `outcome` `ok`/`denied`; test khẳng định `detail` chỉ có tên trường/số lượng.
- Phụ thuộc: L1b
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L3 (T5): Module `audit` sở hữu `audit_events` (ADR-017 mục 7); hàm dùng chung `platform/audit.record(tx, entry)`. Migration REVOKE UPDATE/DELETE cho `liver_care_app`. Test quyền INSERT/SELECT trước, rồi UPDATE/DELETE bị từ chối. Hash chain là đề xuất của FR-904, không làm ở M1. File: `apps/api/src/modules/audit/{schema,index,audit.module}.ts`, `apps/api/src/platform/audit.ts`, `apps/api/src/app.module.ts`, migration, test tích hợp."

### L4: Migration `patients` + view phạm vi + seed (T4b)
- FR: FR-109 (dữ liệu tối thiểu), FR-903, FR-1006; NFR-011, NFR-016; SRS 6.7
- Tiêu chí chấp nhận:
  - Given fixture chỉ có trường tối thiểu FR-109, When lưu rồi đọc, Then parse được bằng `patientDetailSchema`; `insuranceNo`, `address` mã hóa (L2); có cột `version`.
  - Given `access_patient_scope_v`, When đọc với dữ liệu mẫu, Then chỉ có cặp (staffId, patientId) theo team + grant `breakGlass` còn hiệu lực (so với mốc `now` truyền vào); grant hết hạn/thu hồi không cho cặp. View không xét vai trò hay trạng thái tài khoản (L9 xét từ `Me`).
  - Seed 2 nhóm + nhân viên mọi vai trò và trạng thái có TOTP secret mã hóa, idempotent, chỉ dữ liệu tổng hợp, không seed `onCall`; có script `db:seed`.
- Phụ thuộc: L2, L3 (chung `apps/api/drizzle/meta`)
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L4 (T4b): `modules/patients/schema.ts` (`patients`, cột theo SRS mục 4, `version`, cột nhạy cảm mã hóa bằng `platform/crypto`). View chỉ đọc `access_patient_scope_v` (cặp team + grant) khai trong `modules/access/schema.ts` hoặc migration SQL tùy biến với `.existing()`, sau bảng `patients` (ADR-017 mục 3 cho phép view đọc bảng module khác; import chéo chỉ từ `schema.ts` theo test kiến trúc). Seed tổng hợp idempotent + script `db:seed`. PR ghi: logic phạm vi SRS 6.7 cần Trưởng nhóm kỹ thuật duyệt — chưa có. File: `apps/api/src/modules/patients/schema.ts`, `apps/api/src/modules/access/schema.ts`, `apps/api/src/db/seed.ts`, `apps/api/package.json`, migration, test tích hợp."

### L9: Facade `access`: phạm vi BN + nạp `Me` + HZ-54 (T8 phần 1)
- FR: FR-1006, FR-903, FR-1007; NFR-011; SRS 6.7
- Tiêu chí chấp nhận:
  - Given fixture mọi vai trò × trạng thái (`active`, `locked`, `invited`, `deactivated`), When so `scopeFilter(me)` với `can(me, 'record:read', p)`, Then kết quả trùng nhau cho `nurse`, `doctor` (team), `doctor` qua grant (còn hạn, hết hạn đúng tại `now`, ngay trước, ngay sau, đã thu hồi), `head`, `admin`; hai phía dùng cùng một mốc `now`.
  - `scopeFilter(me)`: `status ≠ active` hoặc `admin` → không BN nào; `head` → mọi BN; còn lại → điều kiện `WHERE` qua view. Không join bảng module khác, không lọc sau phân trang. `loadMe(staffId)` trả `teamIds`, `grants` còn hiệu lực từ DB, không cache.
  - HAZARD-LOG có dòng đề xuất HZ-54 (mục 5 tài liệu này), câu đầu mục 5 sửa thành "HZ-48…HZ-54", tăng phiên bản + dòng lịch sử + dòng "Tham chiếu".
- Phụ thuộc: L4
- Vùng: api / docs
- Task đưa vào brd-to-pr: "M1-L9 (T8-1): Module `access` công bố trong facade `index.ts` (ADR-017 mục 3): `scopeFilter(me)` (xét `me.role`, `me.status` trong TypeScript, còn lại qua view), `loadMe(staffId)` (team + grant còn hiệu lực, đọc mỗi lần), resolver tài nguyên → `patientId`. Test đối chiếu `scopeFilter` ↔ `can()` cho mọi vai trò, trạng thái và biên hết hạn grant. Ghi đề xuất HZ-54 vào HAZARD-LOG bằng mẫu hazard-entry, mức 'Chờ đánh giá'. PR ghi: cần Trưởng nhóm kỹ thuật duyệt — chưa có. File: `apps/api/src/modules/access/{scope,me,index,access.module}.ts`, `apps/api/src/app.module.ts`, test tích hợp, `docs/04-quality/HAZARD-LOG.md`."

### L5: Đăng nhập nhân viên bước 1 (T6a)
- FR: FR-1001 (bước mật khẩu), FR-1008; NFR-013, NFR-015; FR-1404, FR-1406 (liên quan)
- Tiêu chí chấp nhận:
  - Given sai mật khẩu, username không tồn tại, hoặc tài khoản `locked`, When `POST /v1/auth/staff/login`, Then cùng status + `code` + `message`; username không tồn tại vẫn chạy argon2 giả.
  - Given mật khẩu đúng, When login, Then nhận challenge MFA lưu ở Valkey (ARCHITECTURE: Valkey cho bộ đếm auth/cache ngắn), không có JWT; TTL lấy từ SRS 6.8 là giá trị "đề xuất cần duyệt", dùng làm giá trị tạm cấu hình được; challenge quá hạn → 401 (đồng hồ giả lập qua `platform/clock.ts`).
  - Dùng challenge gọi `/v1/patients` → 401. Route login là `@Public()`; mỗi lượt ok/denied có một dòng audit `auth` đúng `outcome`; response parse bằng schema contracts. `platform/clock.ts` là hàm thường, không phải provider DI.
- Phụ thuộc: L1b, L3, L9 (chung `app.module.ts`)
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L5 (T6a): `POST /v1/auth/staff/login` theo contract T3: argon2id (`@node-rs/argon2`, có trong TECH-STACK) → challenge MFA lưu Valkey, chưa cấp JWT. Mọi lỗi đăng nhập trả cùng một envelope; argon2 giả khi không có user (SEC-09). Không làm bộ đếm khóa FR-1003 (đề xuất để M2, chờ PO; OQ-078) và không trả `ACCOUNT_LOCKED` (OQ-070). Thêm `platform/clock.ts` có thể giả lập, dùng lại ở L6, L8. File: `apps/api/src/modules/identity/{auth.controller,auth.service,identity.module,index}.ts`, `apps/api/src/platform/clock.ts`, `apps/api/src/app.module.ts`, `apps/api/package.json`, `pnpm-lock.yaml`, test tích hợp."

### L6: Bước 2 TOTP + token + refresh (T6b phần 1)
- FR: FR-1001 (bước TOTP), FR-1002, FR-1008; NFR-013, NFR-014; FR-1404 (closing task)
- Tiêu chí chấp nhận:
  - Given challenge hợp lệ, When `POST /v1/auth/staff/mfa` với TOTP đúng (secret giải mã bằng L2), Then nhận access JWT (payload chỉ `sub`/`kind`/`jti`, `jti` trỏ tới dòng `staff_sessions` — đề xuất, Tech lead xác nhận trong PR) + refresh opaque lưu hash + pepper; response có `idleExpiresAt`, `sessionExpiresAt`; mã TOTP đã dùng (lưu Valkey) không dùng lại được.
  - Given TOTP sai quá giới hạn mỗi challenge (giá trị theo OQ-077), When thử tiếp, Then challenge bị hủy, 429 `RATE_LIMITED` kèm `retryAfter`, parse đúng `errorEnvelopeSchema`.
  - Given refresh đã xoay, When dùng lại, Then 401 `AUTH_REQUIRED` `details.reason=refreshReused`, cả family và phiên bị thu hồi; quá trần `staffMaxHours` → `reason=sessionMax`; nhân viên `status ≠ active` gọi refresh → 401 và family bị thu hồi (FR-1008; `/v1/auth/refresh` là `@Public()` nên không qua guard L7). Audit MFA ok/denied và refresh reuse.
- Phụ thuộc: L5, L2; **OQ-077**; **Tech lead duyệt `@nestjs/jwt`**
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L6 (T6b-1): `POST /v1/auth/staff/mfa` (otplib, có trong TECH-STACK) cấp access JWT (ký bằng `@nestjs/jwt` sau khi Tech lead duyệt) + refresh opaque; `POST /v1/auth/refresh` xoay vòng, dùng lại thì thu hồi family + phiên (FR-1002). Bộ đếm thử TOTP và mã đã dùng lưu Valkey. Hằng số từ SRS 6.8. Giới hạn thử TOTP theo OQ-077: chưa chốt thì dừng và hỏi CNTT BV; không tự đặt số. File: `apps/api/src/modules/identity/{mfa,tokens,auth.controller,identity.module}.ts`, `apps/api/package.json`, `pnpm-lock.yaml`, test tích hợp."

### L7: Guard JWT + `@RequirePerm` fail-closed (T6b phần 2)
- FR: FR-1006, FR-1002, FR-1008; NFR-014; SEC-02
- Tiêu chí chấp nhận:
  - Given access JWT hợp lệ, When gọi route, Then guard dựng `Me` mỗi request = phần identity (`role`, `status`, `name`, phiên theo `jti`, qua `identity/index.ts`) + phần access (`teamIds`, `grants`, qua `access.loadMe`); JWT `kind` khác `staff` → 401; access hết hạn → 401 `AUTH_REQUIRED` `details.reason=accessExpired`.
  - Given phiên/family đã thu hồi, hoặc nhân viên `status ≠ active` (`locked`, `invited`, `deactivated`), When request kế tiếp với access còn hạn, Then 401 và family refresh bị thu hồi (FR-1008, NFR-014, ADR-017 mục 6). Ngoại lệ "khóa tự động không cắt phiên" là đề xuất HZ-53, chờ OQ-078, không cài ở M1.
  - Given mọi route đã đăng ký, When test quét metadata, Then route không `@Public()` và không `@RequirePerm` → 403; tập route `@Public()` ⊆ danh sách công khai FR-1006 (`/health`, `/v1/auth/staff/login`, `/v1/auth/staff/mfa`, `/v1/auth/refresh`). `access.ts` không đổi.
- Phụ thuộc: L6, L9; **Tech lead duyệt `@nestjs/passport`**
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L7 (T6b-2): `AuthGuard` đọc JWT (passport-jwt) và dựng `Me` mỗi request từ facade identity (vai trò, trạng thái, phiên) + facade `access.loadMe` (ADR-017 mục 3); tài khoản không `active` hoặc phiên thu hồi → 401 + thu hồi family. Decorator `@RequirePerm` + permission guard fail-closed đăng ký `APP_GUARD` sau auth (SEC-02). Test quét route và danh sách `@Public()`. Không sửa `access.ts`. File: `apps/api/src/common/{auth.guard,permission.guard,require-perm.decorator}.ts`, `apps/api/src/modules/identity/{index,auth.service}.ts`, `apps/api/src/app.module.ts`, `apps/api/src/modules/patients/patients.controller.ts` (chỉ decorator), `apps/api/package.json`, `pnpm-lock.yaml`, test."

### L8: Idle phía server + `X-Activity: passive` (T7)
- FR: FR-1009 (phần server); GAP-04 (phần server)
- Tiêu chí chấp nhận:
  - Given phiên chỉ có request `X-Activity: passive` và `/v1/auth/refresh` suốt `staffIdleMin` (SRS 6.8), When request tương tác kế tiếp, Then 401 `AUTH_REQUIRED` `details.reason=idle` (`platform/clock.ts`).
  - Given request tương tác trong hạn, When gọi, Then `lastActivityAt` của dòng `staff_sessions` (theo `jti`) được gia hạn.
  - Header khai trong contract (`activityHeaderSchema` đã có); `/v1/auth/reauth` không làm (M2).
- Phụ thuộc: L7
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L8 (T7): `staff_sessions.lastActivityAt` chỉ cập nhật khi request tương tác; `X-Activity: passive` và `/v1/auth/refresh` không gia hạn; quá `staffIdleMin` → 401 `reason=idle` (FR-1009). Reauth để M2. Helper fetch web/mobile không thuộc task này (GAP-04, M2). File: `apps/api/src/common/auth.guard.ts`, `apps/api/src/modules/identity/{session,tokens,index}.ts`, test tích hợp."

### L10: `/v1/patients` đọc từ DB + serialize response + chống IDOR (T8 phần 2)
- FR: FR-1403 (closing task), FR-1405 (closing task), FR-1006, FR-1406 (liên quan), FR-904
- Tiêu chí chấp nhận:
  - Given nhân viên nhóm A, When `GET /v1/patients/:id` của BN nhóm B, Then mã lỗi theo OQ-083 + audit `denied`; `head` xem được BN nhóm B ở cả list và chi tiết; id sai định dạng → 400 `VALIDATION_FAILED`. Chi tiết gọi `can()` với cùng mốc `now` lấy từ DB như list.
  - Given grant `breakGlass` vừa bị thu hồi, When request kế tiếp gọi chi tiết và list, Then BN đó không còn (mã lỗi theo OQ-083) — test HTTP cho HZ-51.
  - Given list, When `GET /v1/patients?page=&pageSize=`, Then `{data, pagination}` chỉ gồm BN trong phạm vi, `totalItems` chỉ đếm trong phạm vi; `admin` → 403 `SCOPE_DENIED`.
  - Serialize response dùng `ZodSerializerInterceptor` + `@ZodSerializerDto` của nestjs-zod (đã cài) cho mọi endpoint M1 (auth + patients), chế độ strip: test khẳng định field thừa không có trong response; contract test parse response thật bằng schema.
- Phụ thuộc: L3, L8, L9; **OQ-083**
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L10 (T8-2): Thay seed in-memory của `/v1/patients` bằng truy vấn DB theo contract T3. List dùng `access.scopeFilter(me)`; chi tiết dùng resolver + `can()` cùng mốc `now`; audit đọc ok/denied. Đăng ký `ZodSerializerInterceptor` (`APP_INTERCEPTOR`) và gắn schema response cho route auth + patients (FR-1403, strip). Mã lỗi ngoài phạm vi theo OQ-083: chưa chốt thì dừng và hỏi PO + CNTT BV. Chuyển test patients sang `test/int`. PR ghi: logic phạm vi SRS 6.7 cần Trưởng nhóm kỹ thuật duyệt — chưa có. File: `apps/api/src/modules/patients/{patients.controller,patients.service,patients.module}.ts`, `apps/api/src/modules/identity/auth.controller.ts`, `apps/api/src/app.module.ts`, `apps/api/test/int/patients.test.mjs` (chuyển từ `test/patients.test.mjs`), `apps/api/README.md`, `README.md`."

### L11: Outbox publish + `processed_events` (T9 phần 1)
- FR: NFR-035, NFR-077, FR-1205 (tối thiểu)
- Tiêu chí chấp nhận:
  - Given `outbox.publish(tx, event)` trong transaction nghiệp vụ, When rollback, Then không có dòng outbox; When commit, Then đúng một dòng. Payload validate bằng schema khi publish; sai → ném lỗi, không ghi.
  - `processed_events(consumer, eventId)` unique; thời hạn lưu là giá trị cấu hình (OQ-080); bảng cùng role/quyền DB như bảng lâm sàng; không log payload (NFR-077).
  - Không có loại event nào tạo bản ghi cảnh báo; `DangerAlert` không đi qua outbox (HZ-01, FR-1207).
- Phụ thuộc: L4 (chung `apps/api/drizzle/meta`); **L15 + gate G-S2**; **OQ-003 (khoa đánh giá HZ-48…HZ-53)**
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L11 (T9-1): `apps/api/src/platform/outbox.ts` — `publish(tx, event)` ghi `outbox` cùng transaction, validate bằng `defineEvent` (E1). Schema platform `outbox` + `processed_events` (ADR-017 mục 7) và migration. Event mẫu chỉ khai trong test. PR ghi: HZ-36/48/49/50 cần khoa ký — chưa có. File: `apps/api/src/platform/{outbox,schema}.ts`, migration, test tích hợp."

### L12: Relay + subscribe + worker (T9 phần 2)
- FR: NFR-035, NFR-077, FR-1205
- Tiêu chí chấp nhận:
  - Given API dừng sau commit, When relay chạy lại, Then event vẫn phát; `publishedAt` chỉ ghi sau enqueue thành công; 2 relay song song (`FOR UPDATE SKIP LOCKED`) không phát trùng.
  - Given một dòng outbox hỏng hoặc payload sai schema, When relay chạy, Then dòng đó bị cách ly, các dòng sau vẫn phát (HZ-50). Given cùng event giao 2 lần, Then handler chạy 1 lần (`processed_events`).
  - Given hook `currentVersion(aggregateId)` và `precheck(event)` do handler cung cấp, When event cũ hơn trạng thái hoặc precheck từ chối, Then bỏ qua và ghi audit actor `system` (HZ-49, SRS 4.1) — test bằng consumer mẫu; `jobId` = `<consumer>__<eventId>`; hết retry → DLQ.
  - Given payload sai schema khi consume (lệch phiên bản producer/consumer), When handler nhận, Then parse bằng schema trước khi chạy, vào DLQ ngay không retry, các job sau không kẹt (HZ-50). Có test.
- Phụ thuộc: L11; L7 (chung `apps/api/package.json`)
- Vùng: api
- Task đưa vào brd-to-pr: "M1-L12 (T9-2): Relay `FOR UPDATE SKIP LOCKED`, enqueue BullMQ (có trong TECH-STACK) mỗi consumer một queue, cách ly dòng hỏng. `subscribe` ghi `processed_events`, gọi hook `currentVersion`/`precheck` của handler, bỏ qua thì audit actor `system`, hết retry → DLQ. Kiểm đồng ý thật để consumer đầu tiên (M3/M5). Entry point worker + script `start:worker` (một image hai chế độ, ADR-017 mục 1). Không dựng bus tổng quát (SL-04). File: `apps/api/src/platform/{relay,subscribe}.ts`, `apps/api/src/worker.ts`, `apps/api/package.json`, `pnpm-lock.yaml`, test tích hợp (cần Valkey)."

### L13: Replay outbox + số liệu hàng đợi + runbook + hazard log (T9 phần 3)
- FR: NFR-035, NFR-061 (ghi nhận); HZ-36, HZ-48, HZ-49, HZ-50, HZ-51, HZ-52
- Tiêu chí chấp nhận:
  - Given Valkey bị xóa sạch sau khi relay đã phát, When chạy lệnh replay outbox theo khoảng thời gian, Then event phát lại, consumer không chạy trùng (RA-03).
  - Lệnh CLI in outbox lag, độ dài DLQ và số dòng outbox bị cách ly (không mở endpoint HTTP, không thêm thư viện metric); cập nhật runbook DEPLOYMENT #5 (outbox tồn đọng/phát lại) và #19 (DLQ, phủ cả dòng cách ly) bằng lệnh thật; cảnh báo vận hành (NFR-061) đề xuất dời M5, chờ Tech lead + CNTT BV (paging OQ-049, trước M6).
  - HAZARD-LOG: HZ-36, HZ-48, HZ-49, HZ-50, HZ-51 ghi biện pháp đã làm + tên test, đều "một phần" kèm phần còn lại và OQ (mục 5); HZ-52 ghi chú "M1 tạo worker; dead-man switch chờ OQ-081". Ghi "đã hiện thực, có test tự động; chưa QA kiểm chứng". Giữ nguyên trạng thái và mức rủi ro; tăng phiên bản + dòng lịch sử + dòng "Tham chiếu".
- Phụ thuộc: L12, L9 (chung HAZARD-LOG)
- Vùng: api / docs
- Task đưa vào brd-to-pr: "M1-L13 (T9-3): Lệnh replay outbox theo khoảng thời gian và lệnh in số liệu hàng đợi (script `package.json`). Runbook trong `docs/02-architecture/DEPLOYMENT.md`. Cập nhật HAZARD-LOG bằng mẫu hazard-entry, chỉ ghi biện pháp có test, ghi cần khoa ký. File: `apps/api/src/platform/{replay,queue-stats}.ts`, `apps/api/package.json`, test tích hợp, `docs/02-architecture/DEPLOYMENT.md`, `docs/04-quality/HAZARD-LOG.md`."

### L14: Scaffold `apps/ai-extractor` + `MockOcrAdapter` (S1)
- FR: FR-1401 (liên quan), FR-402, FR-403, FR-405 (chỉ hình dạng hợp đồng, M3); FR-409 (chỉ ràng buộc "không làm"); BR-78; ADR-015
- Tiêu chí chấp nhận:
  - Given `MockOcrAdapter.extract(file, kind)`, When chạy test, Then output parse bằng schema trích xuất trong `@liver-care/contracts`: mỗi giá trị có đơn vị như trên phiếu, `sourceText`, độ tin cậy; không có trường chẩn đoán; giá trị thiếu là `null`, không suy đoán (FR-403); dữ liệu tổng hợp; không cài ngưỡng độ tin cậy hay miền hợp lý (FR-405, FR-409, OQ-009). Phần đầu ra FR-402 chưa làm — `findings`, `identity`, `sheetDate`, `quality`, dải tham chiếu/cờ — đề xuất dời M3.
  - `apps/ai-extractor` chỉ phụ thuộc `@liver-care/contracts`, không package nào import ngược; `docker build -f apps/ai-extractor/Dockerfile .` (context gốc repo) thành công; image api và web vẫn build (thêm dòng COPY manifest).
  - Không gọi mạng; không `BvOcrAdapter` khi chưa có spec (OQ-009); không đăng ký OpenAPI cho schema này. PR nêu đề xuất giao thức gọi (OQ-008, chờ Nhóm dự án).
- Phụ thuộc: không
- Vùng: contracts / ai-extractor
- Task đưa vào brd-to-pr: "M1-L14 (S1): Tạo `apps/ai-extractor` độc lập (package, Dockerfile build từ gốc repo) với port `OcrProvider.extract(file, kind)` và `MockOcrAdapter` (ADR-015, OQ-064 đã đóng). Thêm schema kết quả trích xuất vào `packages/contracts/src/labs/` (giá trị, đơn vị trên phiếu, `sourceText`, độ tin cậy; không trường chẩn đoán; thiếu → null). Thêm COPY manifest `apps/ai-extractor` vào Dockerfile api và web. Không ghi kết luận vào ADR ở task này (L16b). File: `apps/ai-extractor/{package.json,Dockerfile,src/ocr-provider.ts,src/mock-ocr.adapter.ts,test/*}`, `packages/contracts/src/labs/*.ts`, `packages/contracts/src/index.ts`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `pnpm-lock.yaml`."

### L15: Spike BullMQ backend PostgreSQL → đề xuất kết luận ADR-008 (S2)
- FR: FR-1205 (ADR-008); OQ-010
- Tiêu chí chấp nhận:
  - Given script spike (ngoài repo) chạy enqueue/consume trên Valkey và PostgreSQL, When restart broker/worker, Then ADR-008 ghi phiên bản, kịch bản restart và số liệu đo để người duyệt kiểm lại.
  - ADR-008 ghi đề xuất kết luận (giữ BullMQ-PG hay đổi pg-boss) + runbook chuyển thủ công; ARCHITECTURE tăng phiên bản + dòng lịch sử; OQ-010 ghi "đề xuất, chờ Nhóm dự án" kèm link.
  - `pnpm typecheck` không đổi; không có code spike trong repo.
- Phụ thuộc: không; phải xong trước gate G-S2 (RA-14)
- Vùng: docs
- Task đưa vào brd-to-pr: "M1-L15 (S2): Chạy spike BullMQ trên Valkey và PostgreSQL ngoài repo; đo hành vi khi restart; viết runbook chuyển thủ công. Ghi đề xuất kết luận + số liệu vào ADR-008 (`docs/02-architecture/ARCHITECTURE.md`, tăng phiên bản + lịch sử) và trạng thái OQ-010 dạng đề xuất. File: `docs/02-architecture/ARCHITECTURE.md`, `docs/decisions/OPEN-QUESTIONS.md`."

### Gate G-S2 (người duyệt, không phải task)
- Nhóm dự án (chủ OQ-010) đọc ADR-008 sau L15 và chấp nhận hoặc từ chối kết luận S2; cập nhật trạng thái OQ-010. Cùng với khoa đánh giá HZ-48…HZ-53 (OQ-003), đây là gate "trước event bus" của BRD 13.2. Chưa qua thì không bắt đầu L11.

### L16a: Đồng bộ tài liệu sau `/v1/patients` thật
- FR: FR-1401 (liên quan)
- Tiêu chí chấp nhận:
  - SRS mục 4: dòng ghi chú "`patient.interface.ts` … gây schema drift" cập nhật đúng hiện trạng; bảng thuộc tính SRS khớp số phiên bản ở dòng tiêu đề; tăng phiên bản + dòng lịch sử.
  - TECH-STACK mục 3 + mục 11 cập nhật trạng thái M1; tăng phiên bản.
  - Ghi chú cho BA (trong PR) chỗ SRS mục 4 thiếu `StaffSession`, `RefreshToken`, `phoneHmac`, TOTP secret; không tự thêm yêu cầu.
- Phụ thuộc: L10
- Vùng: docs
- Task đưa vào brd-to-pr: "M1-L16a: Sau L10, cập nhật dòng ghi chú schema drift ở SRS mục 4, sửa bảng thuộc tính SRS cho khớp phiên bản, cập nhật TECH-STACK mục 3 + 11; tăng phiên bản và thêm dòng lịch sử cho từng tài liệu. Chỉ sửa câu mô tả hiện trạng, không sửa yêu cầu. File: `docs/01-requirements/SRS.md`, `docs/02-architecture/TECH-STACK.md`."

### L17: Mock `packages/core` parse bằng contracts (close FR-1406, FR-1401)
- FR: FR-1406 (closing task), FR-1401 (closing task)
- Tiêu chí chấp nhận:
  - Given hàm mock mới dạng hợp đồng (`api.patientPage(query)` → `{data, pagination}` của `patientSummarySchema`, `api.patientDetail(id)` → `patientDetailSchema`, map trường thiếu bằng `?? null`, `version: 1`), When gọi, Then kết quả parse bằng schema `@liver-care/contracts` trước khi trả; mock lệch hợp đồng làm test core đỏ.
  - Id người bệnh, nhân viên, nhóm trong `mock.ts` đổi sang hằng UUID tổng hợp có tên; `id()` sinh UUID cho tiền tố `s`, `t`; danh sách tài khoản demo mobile dùng hằng mới. Hàm mock hiện có cho màn hình giữ nguyên hình dạng; GAP-28 ghi "màn hình còn dùng hình dạng prototype — chuyển dần theo milestone" (quyết định gate vòng 2).
  - Core khai `zod` và `@liver-care/contracts` là dependency; script test core build contracts trước. Kiểm tra: `pnpm --filter @liver-care/core test`, `pnpm typecheck` (web/mobile không có script test), `pnpm --filter mobile exec expo export --platform android` (Metro SDK 58 bundle được), `pnpm why zod` (1 instance).
- Phụ thuộc: L1a, L10
- Vùng: core / mobile / docs
- Task đưa vào brd-to-pr: "M1-L17: Thêm hàm mock dạng hợp đồng trong `packages/core` cho danh sách + chi tiết người bệnh, parse bằng schema contracts trước khi trả (FR-1406). Thay id literal người bệnh/nhân viên/nhóm bằng hằng UUID; `id()` sinh UUID cho `s`/`t`. Giữ hàm màn hình cũ; ghi GAP-28 vào PROTOTYPE-GAPS. Kiểm Metro bundle + 1 instance zod (FR-1401). File: `packages/core/package.json`, `packages/core/src/{api,mock,types}.ts`, `packages/core/src/core.test.ts`, `apps/mobile/src/lib/session.ts`, `docs/04-quality/PROTOTYPE-GAPS.md`, `pnpm-lock.yaml`."

### L16b: Kết luận spike OCR + đóng sổ M1
- FR: BR-78; ADR-015; GAP-04
- Tiêu chí chấp nhận:
  - ADR-015 ghi kết luận S1 (hoặc "chờ spec"); OQ-009/OQ-023 ghi trạng thái, không tự đóng; OQ-008 ghi đề xuất từ PR L14.
  - PROTOTYPE-GAPS: GAP-04 bổ sung rủi ro helper fetch nền chưa gửi `X-Activity` (SEC-10); tăng phiên bản.
  - `tasks/todo.md` + `tasks/plan.md` đánh dấu task M1 đã xong (mục CP3 về GAP-19 ghi "đã xử lý"); checklist CP4 điền để người duyệt xem, gồm HZ-54 chờ khoa và OQ-061 chờ PM xác nhận.
  - `docs/README.md`: cột phiên bản khớp mọi tài liệu đã đổi ở M1 (SRS, ARCHITECTURE, TECH-STACK, DEPLOYMENT, HAZARD-LOG, PROTOTYPE-GAPS, OPEN-QUESTIONS).
- Phụ thuộc: L8, L10, L13, L14, L15, L16a, L17
- Vùng: docs
- Task đưa vào brd-to-pr: "M1-L16b: Ghi kết luận spike S1 vào ADR-015 và trạng thái OQ-008/OQ-009/OQ-023 (không đóng OQ). Bổ sung GAP-04 về helper `X-Activity` phía client (SEC-10). Đánh dấu tiến độ M1 trong `tasks/todo.md`, `tasks/plan.md`, chuẩn bị checklist CP4; đồng bộ cột phiên bản `docs/README.md`. File: `docs/02-architecture/ARCHITECTURE.md`, `docs/decisions/OPEN-QUESTIONS.md`, `docs/04-quality/PROTOTYPE-GAPS.md`, `docs/README.md`, `tasks/todo.md`, `tasks/plan.md`."

## 7. Thứ tự và song song

```
Bắt đầu ngay (song song): L1a, L2, L14, L15
L2 ─→ L1b ─→ L3 ─→ L4 ─→ L9 ─→ L5 ─→ L6 (OQ-077, Tech lead) ─→ L7 (Tech lead) ─→ L8
L8 + L9 ─→ L10 (OQ-083) ─→ L16a
L1a + L10 ─→ L17
L15 ─→ G-S2 ┐
Khoa đánh giá HZ ┼─→ L11 (sau L4) ─→ L12 (sau L7) ─→ L13
L8 + L10 + L13 + L14 + L15 + L16a + L17 ─→ L16b
```

- **Song song được (không chung file, không phụ thuộc):** L1a, L2, L14, L15 lúc bắt đầu; L1a với L1b (không chung file); L11 với L5–L10 (L11 không sửa `package.json`, `app.module.ts`, `platform.module.ts`; L5–L10 không có migration vì L1b đã đủ cột và trạng thái challenge/TOTP ở Valkey; `platform/clock.ts`, `platform/outbox.ts` là hàm thường, không đăng ký DI); L17 với L11–L13; L16a với L11–L13.
- **Ngoại lệ chung file duy nhất:** `pnpm-lock.yaml` đổi ở L1b, L5, L6, L7, L12, L14, L17. Task merge sau rebase và chạy lại `pnpm install`, không sửa tay lockfile.
- **Nối tiếp bắt buộc (chung file):** L2 → L1b (`test/env.mjs`); L1b → L3 → L4 → L11 (`apps/api/drizzle/meta`); L3 → L9 → L5 → L7 (`app.module.ts`); L5 → L6 → L7 (`auth.controller.ts`, `package.json`); L7 → L8 (`auth.guard.ts`, `identity/index.ts`); L8 → L10 (`identity/*`, `auth.controller.ts`); L7 → L12 (`apps/api/package.json`); L9 → L13 (`HAZARD-LOG.md`); L15 → L16b (`ARCHITECTURE.md`, `OPEN-QUESTIONS.md`); L17 → L16b (`PROTOTYPE-GAPS.md`).
- **Checkpoint (theo `tasks/plan.md`):** CP2 sau L1a–L4, L9; CP3 sau L5–L8, L10 (checklist gồm HZ-54 đã ghi, chờ khoa); gate event bus G-S2 + OQ-003 trước L11; CP4 thoát M1 sau L16b (checklist gồm khoa đánh giá HZ-54).
- **Khác `tasks/todo.md`:** T4a tách thành L1a, L1b và L2; T6b tách L6, L7; T8 tách L9, L10; T9 tách L11–L13; thêm L17 (FR-1406 mock); `test:int` làm ở L1b vì T4a đã cần; T5 (L3) trước T4b (L4); `access_grants.kind` chỉ `breakGlass` ở M1 (OQ-033); trạng thái MFA ở Valkey; bộ đếm khóa FR-1003 đề xuất dời M2 (chờ PO, mục 4); sửa SRS/TECH-STACK tách sang L16a; số liệu hàng đợi (T9 "endpoint/metric") làm bằng lệnh CLI ở L13, không mở endpoint.

## 8. Ngoài phạm vi, giả định và rủi ro

**Ngoài phạm vi M1:** bộ đếm khóa + mở khóa FR-1003 (đề xuất, chờ PO); lời mời nhân viên FR-1004; OTP SMS FR-1005; endpoint break-glass FR-1007; grant `onCall` (OQ-033, M5); endpoint tạo hồ sơ FR-109; `/v1/auth/reauth` (FR-1009); BFF web cookie httpOnly (GAP-18); helper `X-Activity` phía client (GAP-04); `BvOcrAdapter` (chờ OQ-009); phần đầu ra FR-402 chưa làm (`findings`, `identity`, `sheetDate`, `quality`, dải tham chiếu/cờ — M3); chuyển màn hình web/mobile sang hàm mock dạng hợp đồng (GAP-28); ngoại lệ "khóa tự động không cắt phiên" (OQ-078); kiểm đồng ý thật trong consumer (M3/M5, chưa có bảng `consents`); dead-man switch worker (OQ-081, M5); cảnh báo vận hành outbox/DLQ (NFR-061, OQ-049, M5); hash chain audit (FR-904, đề xuất); staging (OQ-012); bật CI (OQ-060).

**Giả định:**
- Docker Compose local có PostgreSQL + Valkey (`pnpm infra:up`); test tích hợp không cần staging. Valkey local nên cấu hình AOF + `noeviction` cho khớp biện pháp HZ-48 (OQ-065); ca `FLUSHALL` ở L13 vẫn bắt buộc.
- drizzle-kit, `@node-rs/argon2`, otplib, passport-jwt, bullmq có trong TECH-STACK (TECH-STACK còn chờ Hội đồng xác nhận — OQ-007). `@nestjs/jwt`, `@nestjs/passport` chờ Tech lead (mục 4).
- Chỉ dùng dữ liệu tổng hợp; không đọc `client-docs/`.

**Rủi ro:**
- Khoa chưa đánh giá HZ-48…HZ-53: L11–L13 bị chặn, nên M1 chưa thoát được. Giảm thiểu: gửi hazard log cho khoa sớm; các task khác vẫn chạy.
- OQ-077, OQ-083 hoặc duyệt dependency chậm: L6, L7, L10 dừng; vì L10 là closing task của FR-1403/FR-1405 và L17 close FR-1406, chuỗi xác thực L5–L10 nằm trên critical path thoát M1.
- L17 đổi khoảng vài trăm literal id trong `mock.ts`/`core.test.ts` (thay cơ học bằng hằng); màn hình giữ hàm cũ nên không phải sửa 19 file web/mobile. Rủi ro còn lại: màn hình chưa dùng hình dạng hợp đồng (GAP-28) cho tới khi chuyển theo milestone.
- OQ-007 đổi ORM: làm lại L1b, L3, L4, L11.
- Một nhà phát triển (OQ-001): song song chỉ giảm xung đột merge, không rút ngắn lịch.

## Phụ lục A. Xử lý ghi chú review vòng 1

Ký hiệu: T = review-trace, C = review-clinical, S = review-slices; số theo thứ tự trong ghi chú (Cr = Critical, I = Important, Su = Suggestion).

| Ghi chú | Xử lý |
|---|---|
| T-Cr1 (FR-1406 mock) | Thêm L17, closing task của FR-1406 (quyết định gate vòng 1). |
| T-I1 (mỗi FR một task) | Cột "Closing task" ở mục 2. |
| T-I2 (FR-1401/1402 đã đáp ứng?) | Đổi thành "một phần"; L17 kiểm Metro + 1 zod; FR-1402 ghi gate local thay CI. |
| T-I3 (FR-1403 response) | Interceptor strict dùng chung ở L10 (closing task). |
| T-I4 (L16b thiếu phụ thuộc; mâu thuẫn mục 8) | L16b phụ thuộc L10, L16a, L17; sửa rủi ro mục 8. |
| T-I5 (FR milestone khác chưa khai) | Thêm FR-403, FR-405, FR-1004 vào bảng mục 2. |
| T-I6 (OQ-008) | Sửa: cần trước M1; L14 nêu đề xuất trong PR; chặn CP4 tới khi chủ OQ quyết. |
| T-I7 (OQ-007, OQ-011) | Thêm vào mục 4. |
| T-I8 (gate S2) | Thêm gate người duyệt G-S2. |
| T-I9, S-I2 (khóa HMAC, pepper) | L2 thêm biến env + file. |
| T-I10, S-I4 (lưu challenge/TOTP) | Valkey; `jti` trỏ `staff_sessions`; không migration ở L5/L6. |
| T-I11, C-Cr3 (HZ-50, HZ-49) | L12 thêm cách ly dòng hỏng + audit bỏ qua; L13 ghi "một phần"; NFR-061 ghi nhận. |
| T-I12 (NFR-077) | Thêm vào L11, L12. |
| T-I13 (bộ đếm khóa) | Ghi "đề xuất, chờ PO", nêu rõ bỏ tiêu chí T6a. |
| T-Su1 (SRS 2.10) | Nguồn ghi SRS 2.10; L16a sửa bảng thuộc tính. |
| T-Su2 (GAP-19 trạng thái) | Sửa câu mục 3. |
| T-Su3 (BR FR-1205) | BR-59, BR-75, BR-83. |
| T-Su4 (ADR-017 G3/G4) | Đổi thành "mục 3/mục 7". |
| T-Su5 (SRS mục 4 thiếu thực thể) | Trích FR/NFR nguồn; L16a báo BA. |
| T-Su6, C-Su1 (TTL challenge) | L5 ghi "đề xuất cần duyệt", giá trị tạm cấu hình được. |
| T-Su7, C-I4 (danh sách `@Public()`) | L7 thêm tiêu chí tập con FR-1006. |
| T-Su8 (giữ nguyên trạng thái) | Sửa câu mục 5, L13. |
| T-Su9 (nguồn quy tắc chặn thoát) | Ghi rõ ở mục 2. |
| T-Su10 (OQ khác) | Liệt kê "không chạm task nào" ở mục 4. |
| T-Su11 (số GAP mới) | Ghi "từ GAP-28". |
| T-Su12 (CP3 GAP-19) | L16b đánh dấu "đã xử lý". |
| C-Cr1, S-I11 (`head`) | L4, L9, L10 đặc tả phạm vi theo vai trò SRS 6.7. |
| C-Cr2 (bản SQL của SRS 6.7) | Coi là logic bảo mật (quyết định gate vòng 1): test đối chiếu, HZ-54 ở L9, PR ghi cần duyệt. |
| C-I1 (`onCall`) | M1 chỉ `breakGlass`; `onCall` M5 (OQ-033). |
| C-I2 (HZ-51, HZ-52) | L13 cập nhật. |
| C-I3, S-I5 (deactivate/thu hồi phiên) | L7: phiên thu hồi hoặc deactivate → 401; `locked` chờ OQ-078. |
| C-I5 (L14 hazard + FR-403) | Thêm tiêu chí FR-403; `sheetDate`/`identity` dời M3; HZ-04/05/06/18 ở mục 5. |
| C-Su2 (khoa) | Sửa mục 5, L11, L13. |
| C-Su3 (NFR-015) | Thêm vào danh sách NFR. |
| C-Su4 (neo HZ-01) | Tiêu chí L11. |
| C-Su5 (Valkey AOF local) | Giả định mục 8. |
| C-Su6 (`kind` khác staff) | Tiêu chí L7. |
| S-Cr1 (L1 làm vỡ `pnpm test`) | L1a sửa seed + test api. |
| S-Cr2 (L9 song song L7 sai) | L9 trước L5/L7; bỏ khỏi danh sách song song. |
| S-Cr3 (DB `test:int` không có role) | L1b áp lại role SQL; L3 kiểm quyền ghi trước. |
| S-I1 (L6 cần L2) | Thêm phụ thuộc. |
| S-I3 (dependency ngoài TECH-STACK) | `@nestjs/jwt`, `@nestjs/passport` chờ Tech lead; metric không thêm thư viện; liệt kê `package.json`/lockfile. |
| S-I6 (400 qua HTTP ở L1) | L1a test schema; HTTP 400 ở L10. |
| S-I7 (file nối dây) | Bổ sung module/app.module/script/schema platform vào danh sách file. |
| S-I8 (Dockerfile) | L14 thêm COPY api/web, build context gốc repo. |
| S-I9 (consent/aggregateVersion không test được) | Hook handler + consumer mẫu; kiểm đồng ý thật dời M3/M5. |
| S-I10 (L16b phụ thuộc; CP3 GAP) | Đã xử lý (xem T-I4, T-Su12). |
| S-Su1 (L1 quá lớn) | Tách L1a/L1b. |
| S-Su2 (định dạng ciphertext) | L2 trước L1b. |
| S-Su3 (`--exclude test/int`) | Tiêu chí L1b. |
| S-Su4 (`clock.ts`) | L5 tạo, L6/L8 dùng lại. |
| S-Su5 (view đọc bảng `patients`) | Ghi rõ ở L4. |
| S-Su6 (OpenAPI L14) | L14 không đăng ký OpenAPI. |
| S-Su7 (số liệu spike) | L15 ghi số liệu vào ADR-008. |
| S-Su8 (L13 lẫn code/docs) | Giữ; HAZARD-LOG ở L13 vì đi cùng biện pháp có test. |

## Phụ lục B. Xử lý ghi chú review vòng 2

Ký hiệu như Phụ lục A, hậu tố "2" cho vòng 2 (vd. C2-Cr1).

| Ghi chú | Xử lý |
|---|---|
| C2-Cr1, T2-I3 (L7 tự quyết OQ-078 khi `locked`) | L7 theo FR-1008/NFR-014/ADR-017 mục 6 cho mọi `status ≠ active`: 401 + thu hồi family; ngoại lệ khóa tự động chờ OQ-078 (M2). Sửa mục 4 (OQ-078), mục 5 (HZ-53), mục 8. |
| C2-I1, S2-I3 (đối chiếu thiếu trạng thái; view đọc vai trò) | View chỉ cặp team/grant; `scopeFilter` xét `role`/`status` từ `Me`; fixture L9 thêm `locked`/`invited`/`deactivated`; HZ-54 thêm nguyên nhân trạng thái; view khai trong `access/schema.ts`. |
| C2-I2 (validate khi consume; dòng cách ly im lặng) | L12 parse khi consume → DLQ ngay; L13 CLI in số dòng cách ly, runbook #19 phủ dòng cách ly. |
| C2-I3 (HZ-36/48/51 ghi rộng) | Mục 5, L13 ghi cả năm HZ là "một phần" kèm phần còn lại; L10 có test HTTP thu hồi grant cho HZ-51. |
| C2-Su1 (HZ-54 ở gate) | Dòng OQ-003 mục 4; checklist CP3/CP4. |
| C2-Su2 (trạng thái HZ-54, câu mục 5 sổ) | "Mở (đề xuất — chờ khoa)"; L9 sửa câu "HZ-48…HZ-54". |
| C2-Su3 (một mốc `now`) | Mục 5, L9, L10: `now` từ DB, không dùng `clock.ts` cho phạm vi. |
| C2-Su4 (refresh của tài khoản không `active`) | Tiêu chí L6. |
| C2-Su5 (chưa kiểm chứng) | L13 ghi "đã hiện thực, có test tự động; chưa QA kiểm chứng". |
| S2-Cr1, T2-I4 (`events.test.mjs`) | L1a thêm `events.test.mjs` + mọi fixture dùng `idSchema`; ghi `aggregateId` là UUID. |
| S2-Cr2 (L17 quá lớn) | Quyết định gate vòng 2: hàm mock dạng hợp đồng mới, hằng UUID, `id()` UUID, giữ hàm màn hình, GAP-28; thêm `session.ts`, `types.ts`, PROTOTYPE-GAPS. |
| S2-I1 (role SQL) | L1b tách SQL cluster/theo DB, thêm `infra/postgres/init/*`, URL bootstrap trong env test, ghi chú `down -v`. |
| S2-I2 (thiếu cột L1b) | Thêm `username`, `passwordHash`, `role`, `name`, `staffId`, `familyId` = `staff_sessions.id`, `expiresAt`. |
| S2-I4 (nối dây identity) | L6 `identity.module.ts`; L7, L8 `identity/index.ts`; L7 nêu cách dựng `Me`. |
| S2-I5 (interceptor) | Dùng `ZodSerializerInterceptor` của nestjs-zod, chế độ strip; thêm `app.module.ts`, `auth.controller.ts` vào L10. |
| S2-I6 (L17 kiểm tra) | `pnpm typecheck` + `expo export` + script test core build contracts; core khai `zod`. |
| S2-Su1 (`platform.module.ts`) | `clock.ts`, `outbox.ts` là hàm thường (mục 7, L5). |
| S2-Su2 (glob platform chưa có file) | Tiêu chí L1b. |
| S2-Su3 (L8 ∥ L10) | Nối tiếp L8 → L10. |
| S2-Su4 (L1b ← L1a) | Bỏ phụ thuộc; L1a ∥ L1b. |
| T2-I1 (FR-402) | Thêm FR-402 vào mục 2 và L14; liệt kê phần dời M3; FR-409 chỉ "không làm". |
| T2-I2 (FR-1402 không có kiểm tra lặp lại) | L1a thêm test so OpenAPI trong `pnpm test`. |
| T2-I5 (`docs/README.md`) | L16b đồng bộ cột phiên bản; L9, L13 cập nhật dòng "Tham chiếu" của HAZARD-LOG. |
| T2-Su1 (cột liên quan) | Sửa cột mục 2. |
| T2-Su2 (BR FR-403/405) | Điền BR từ SRS 5.1. |
| T2-Su3 (NFR-061/OQ-049) | "Đề xuất dời M5, chờ Tech lead + CNTT BV; paging OQ-049 trước M6"; CLI thay endpoint ghi ở mục 7. |
| T2-Su4 (strict/strip) | Ghi rõ strip (xem S2-I5). |
| T2-Su5 (OQ-061) | Ghi chú PM xác nhận ở mục 4, CP4. |
| T2-Su6 (runbook #5, #19) | L13 cập nhật runbook có sẵn. |
| T2-Su7 (GAP-28 file; tiêu chí T6a bị bỏ) | L17 thêm PROTOTYPE-GAPS; L5 khôi phục "challenge gọi `/v1/patients` → 401". |
| T2-Su8 (vế "Kiểm chứng" HZ-54) | Thêm vào dòng HZ-54. |

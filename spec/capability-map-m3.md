# Capability map + kế hoạch chạy M3: Upload + AI chuỗi cổng + nhập tay

Status: proposed (chờ chủ dự án duyệt)
Ngày: 2026-12-23

Nguồn: BRD 13.2 dòng M3, SRS FR-401…FR-409, FR-1101…FR-1105, FR-1604, MOSCOW-PROPOSAL (cột Milestone = M3),
`tasks/plan.md` mục M3, TECH-STACK (S3 presigned), ARCHITECTURE ADR-008/ADR-015/ADR-017, OPEN-QUESTIONS, HAZARD-LOG.

## 1. Mục tiêu và tiêu chí thoát

Mục tiêu (BRD 13.2): presigned POST/GET 60 giây, scan virus (`scanStatus`), worker tạo job trích xuất sau scan sạch,
chuỗi cổng AI, duyệt kết quả; nhập xét nghiệm thủ công + chuẩn hóa đơn vị.

Tiêu chí thoát (BRD 13.2): "Upload presigned hoạt động cả 3 phía; chuỗi cổng kiểm thử đủ 503/401/403". Kiểm cụ thể:

- (a) web, mobile (người chăm sóc + nhân viên), api: upload 3 bước → tài liệu `scanStatus: clean` → xem qua presigned GET.
- (b) Test HTTP chuỗi cổng FR-407: OCR tắt/không cấu hình → 503 `SERVICE_UNAVAILABLE`; không phiên → 401;
  ngoài phạm vi → 403 `SCOPE_DENIED`; không có `aiReading` → 403; tài liệu chưa sạch → `DOCUMENT_NOT_CLEAN`.
- (c) FR-409: test biên đổi đơn vị + miền hợp lý cho mọi `LabKey` đi vào PELD/MELD.
- (d) Kiểm tra local xanh (`pnpm typecheck && pnpm test && pnpm lint`) trên nhánh cuối; test tiêu chí thoát M2 vẫn xanh.

## 2. Capability map

| Module id      | Trách nhiệm                                                                                                                                       | FR / GAP                                                      | Phụ thuộc                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------- |
| m3-units       | Chuẩn hóa đơn vị + miền hợp lý (logic thuần trong `packages/core/src/labs.ts`)                                                                    | FR-409; HZ-05                                                 | —                                                    |
| m3-documents   | Module api `documents` (ADR-017, sở hữu bảng `medical_documents`): `upload-url` presigned POST, `complete`, presigned GET                         | FR-401, FR-1101, FR-1102, FR-1104                             | M2 (auth, `can()`, scope)                            |
| m3-scan        | Hàng đợi scan ClamAV, `scanStatus` `pending → clean/infected/failed`, event `document.scanned`                                                    | FR-1103                                                       | m3-documents                                         |
| m3-extract     | Worker tạo job `ai.extract` sau scan sạch → `ai-extractor` (HTTP nội bộ, `MockOcrAdapter`); chuỗi cổng; hủy job khi rút `aiReading`               | FR-402, FR-403, FR-406, FR-407, FR-1604; GAP-20; HZ-06, HZ-51 | m3-scan, M2-L17 (đồng ý theo hồ sơ)                  |
| m3-review      | Duyệt từng giá trị (`document:approve`), cờ confidence < 0,8, ghi xét nghiệm đã duyệt                                                             | FR-404, FR-405; GAP-06, GAP-07; HZ-07, HZ-22                  | m3-extract, m3-units                                 |
| m3-manual-labs | Nhập xét nghiệm thủ công (chỉ số, giá trị, đơn vị, ngày lấy mẫu, `dialysis`, ảnh đối chiếu tùy chọn)                                              | FR-408                                                        | m3-units, m3-documents                               |
| m3-clients     | Web + mobile thay mock bằng client thật cho upload/xem/duyệt/nhập tay (làm theo lát, cùng PR với api nếu ≤ 5 file, không thì task riêng ngay sau) | GAP-28 (phần M3)                                              | từng module api tương ứng; M2-L5 (client API mobile) |

Thứ tự build:

```
M2 còn lại (L5, L17 chặn M3) ─┐
m3-units ─────────────────────┼─→ m3-manual-labs ──────────────┐
m3-documents ─→ m3-scan ─→ m3-extract ─→ m3-review ────────────┼─→ kiểm tiêu chí thoát M3
                (mỗi bước api kèm lát m3-clients ngay sau) ────┘
```

m3-units và m3-documents chạy song song được (không chung file). Mọi bước sau tuần tự.

## 3. Cách chạy toàn bộ M3 (theo quy trình M1/M2)

1. **Cổng vào M3.** Xong các task M2 chặn M3: L5 (client API mobile — upload từ mobile), L17 (đồng ý theo hồ sơ — cổng
   `aiReading`). Task M2 còn lại (L7, L9, L10, L14, L15a, L15b) không chặn M3 — xem câu hỏi Q1.
2. **Sinh M3-BRD.** Chạy workflow Muster `milestone-brd` với capability map này làm đầu vào →
   `docs/01-requirements/milestones/M3-BRD.md` (mục 6 = task L1…Ln, mỗi task ≤ ~5 file, có FR, tiêu chí Given/When/Then,
   phụ thuộc, vùng). Gate: chủ dự án duyệt M3-BRD.
3. **Chạy task.** Mỗi task M3-BRD qua workflow `task-to-pr`: nhánh `feat/m3-<task>` xếp chồng, spec
   `spec/SPEC-m3-<task>.md`, một commit `feat(<scope>): … (M3-Lx)`, kiểm tra local trước commit, không push.
   Chạy liền mạch; bị chặn bởi OQ/quyết định thì dừng và hỏi kèm 2–3 phương án (đề xuất đứng đầu).
4. **Kiểm tiêu chí thoát** (mục 1) trên nhánh cuối; cập nhật `tasks/plan.md` (M3 ✅), PROTOTYPE-GAPS, HAZARD-LOG
   (dòng HZ ghi "chờ CSO kiểm chứng"), OPEN-QUESTIONS (giá trị tạm).

## 4. Ranh giới

- Luôn: contract trước trong `packages/contracts` (shape mới + event `document.*` có phiên bản); test HTTP theo vai trò
  cho mọi endpoint mới; ngưỡng có test hai phía biên (20 MB, 60 giây, confidence 0,8, miền hợp lý); giá trị "đề xuất"
  của SRS 6.8 là cấu hình; dữ liệu tổng hợp; audit qua `platform/audit.record(tx)`.
- Hỏi trước: dependency ngoài TECH-STACK (ClamAV: đề xuất nói giao thức clamd `INSTREAM` qua `node:net`, không thêm
  thư viện); thay đổi bảng grants `access.ts`; mọi ngưỡng/công thức lâm sàng (cần SRS + test + HAZARD-LOG).
- Không bao giờ: gọi server OCR ngoài mạng BV hay API AI nước ngoài; URL công khai cho tài liệu; đọc `client-docs/`;
  AI suy đoán giá trị (FR-403); giá trị AI vào hồ sơ/điểm khi chưa duyệt.

## 5. Ngoài phạm vi (hoãn)

- FR-1105 ảnh trong tin nhắn: Should, và module tin nhắn api chưa có — làm khi có lát cắt tin nhắn (tái dùng m3-documents).
- `BvOcrAdapter` thật: chờ spec OCR của CNTT BV (OQ-009, OQ-023); M3 chạy `MockOcrAdapter`.
- E2E Playwright/Maestro: chưa có runner; UI kiểm tay trong PR.

## 6. Câu hỏi mở

| #   | Câu hỏi                                                                                  | Đề xuất                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Làm hết M2 còn lại (L7, L9, L10, L14, L15a, L15b) trước M3, hay chỉ L5 + L17 rồi vào M3? | Làm hết M2 trước: BRD ghi M3 phụ thuộc M2, nhánh xếp chồng đơn giản hơn                                                           |
| Q2  | Xét nghiệm đã duyệt thuộc module nào (ADR-017)?                                          | Module `patients` sở hữu bảng xét nghiệm; `documents` phát event `document.values-approved`, `patients` ghi (consumer idempotent) |
| Q3  | OQ-024 người duyệt AI: bác sĩ + điều dưỡng hay chỉ bác sĩ?                               | Tạm giữ SRS 6.7 (cả hai), đặt cấu hình; chờ khoa                                                                                  |
| Q4  | OQ-025 nhập tay: người nhập ≠ người duyệt? Miền sinh lý từng chỉ số?                     | Tạm: bắt buộc người nhập ≠ người duyệt cho chỉ số vào điểm; miền lấy từ SRS 6.1–6.2, cấu hình, nhãn "chưa duyệt"                  |
| Q5  | OQ-027 rút `aiReading`: giá trị chưa duyệt xử lý sao?                                    | Tạm: hủy job chưa chạy, kết quả về sau khi rút bị bỏ (không hiện để duyệt), ghi audit                                             |
| Q6  | OQ-008 giao thức worker → `ai-extractor`                                                 | Theo đề xuất M1-L14: HTTP nội bộ `POST /extract`, không route công khai                                                           |

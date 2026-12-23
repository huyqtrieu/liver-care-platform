# Spec: M2-L12 — Trang nhật ký audit đọc dữ liệu thật — V1

Status: implemented (agent làm tiếp theo yêu cầu "làm tiếp" của chủ dự án, 2026-12-23; các lựa chọn dưới đây là đề xuất,
chủ dự án duyệt khi review)

Nguồn: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L12"; SRS FR-904, FR-1006, SRS 6.7 (`audit:read`:
head, admin); ADR-010 (cursor `{data, nextCursor}`), ADR-017 (module `audit` sở hữu `audit_events`).

## Objective

Head và admin xem `/admin/audit-log` bằng dữ liệu `audit_events` thật, lọc theo nhóm (`category`), kết quả (`outcome`)
và khoảng ngày; vai trò khác → 403. Trang chỉ hiện những gì `detail` chứa (tên trường, số lượng), không giá trị lâm sàng.

## Thiết kế

- Contract `packages/contracts/src/audit/audit-event.schema.ts` + route OpenAPI: `GET /v1/audit-events`
  query `category` (một hoặc nhiều, phân tách bằng dấu phẩy, trong 8 giá trị SRS 4), `outcome` (`ok`/`denied`),
  `since` (ISO), `cursor`, `limit` (1–100, mặc định 50) → `{data, nextCursor}` mới nhất trước.
- Mỗi dòng: `id`, `at`, `actor {kind, id, name, role}`, `category`, `action`, `outcome`, `patientId`, `patientCode`,
  `targetId`, `detail {fields?, count?}`. **Không trả `reason`** (văn bản tự do, có thể chứa chi tiết lâm sàng — FR-904;
  lý do break-glass đọc qua endpoint riêng của L13), không trả `device`, `correlationId`.
- Tên người thực hiện: cột `actorName` nếu có, không thì tra qua facade `identity` (`accountNames`); mã hồ sơ qua facade
  `patients` (`patientCodes`). Không join bảng của module khác (ADR-017).
- Mỗi lần đọc trang đầu ghi audit `admin` / `audit.view` kèm `detail.count` (người đọc nhật ký cũng để lại vết).
- Web: chế độ thật (M2-L4) dùng component mới đọc `/api/v1/audit-events` qua BFF — chip 8 nhóm, lọc kết quả, 1/7/30
  ngày, "Xem thêm" theo cursor. Chế độ mock giữ trang cũ. Tab "Cần xem xét", lọc theo người/hồ sơ và ghi chú rà soát
  chỉ có ở mock; phần rà soát làm ở L13.

## Success Criteria

1. head, admin → 200; nurse, doctor → 403 `SCOPE_DENIED`; không token → 401 (test ma trận L6 tự quét route mới).
2. Lọc `category`, `outcome`, `since` đúng; cursor đi hết danh sách không trùng, không sót (test tích hợp).
3. Response không có khóa `reason`; `detail` chỉ có `fields`/`count`.
4. Đọc trang đầu ghi một dòng `audit.view`.
5. Web chế độ thật hiện dữ liệu thật; chế độ mock không đổi. Kiểm tra mặc định xanh, không thêm warning.

## Out of Scope

Rà soát/đánh dấu quá hạn break-glass (L13); lọc theo người hoặc mã hồ sơ trên API; xuất nhật ký.

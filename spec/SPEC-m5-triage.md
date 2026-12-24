# Spec: m5-triage — Nhận báo cáo, phân loại ở server, hàng chờ (M5-L6a, L6b, L7a, L7b) — V1

Status: implemented (duyệt 2026-12-24; L6a…L7b trên chuỗi nhánh `feat/m5-l*`, ký duyệt an toàn chờ khoa)

Nguồn: [M5-BRD](../docs/01-requirements/milestones/M5-BRD.md) 1.2 mục 6 (D-02…D-07, D-14, D-17, D-19…D-22, D-33) và mục 7;
[SPEC-m5-alerts](./SPEC-m5-alerts.md) (đã hiện thực); SRS FR-201…FR-205, FR-209, 4, 4.1e, 5.2, 6.4, 6.7; ADR-013, ADR-017;
HZ-01, HZ-13, HZ-24, HZ-33, HZ-59, HZ-68, HZ-70, HZ-71. Hiện trạng code: nhánh `feat/m5-alerts-review-fixes`.

## Objective

Người chăm sóc gửi báo cáo triệu chứng qua API; server phân loại, lưu kết quả, và tạo cảnh báo trong cùng giao dịch khi là
Nguy hiểm. Nhân viên đọc hàng chờ, mở chi tiết cảnh báo và ghi kết quả xử lý.

Xong spec này, cả vòng gửi → phân loại → cảnh báo → ack → xử lý chạy được qua API. Màn hình vẫn là L8a…L10b, nên đường gửi
báo cáo thật mặc định đóng ngoài dev/test (D-33).

Kế thừa từ SPEC-m5-alerts: tech stack, lệnh, code style, ranh giới. Dưới đây chỉ ghi phần thêm.

## Project Structure

```
packages/core/src/triage.ts                    thêm hằng TRIAGE_RULES_VERSION, không sửa luật        (L6a)
apps/api/src/modules/triage/
  schema.ts                                    symptom_reports, triage_rulesets, symptom_reviews     (L6a)
  classify.ts                                  chọn bộ luật theo môi trường, gọi triage()            (L6a)
  reports.service.ts, reports.controller.ts    nộp, lịch sử, hàng chờ, xử lý                         (L6b, L7a, L7b)
  alert-detail.service.ts, .controller.ts      GET /alerts/:id, GET /alerts/summary                  (L7a)
apps/api/src/modules/alerts/                   facade alertsOfReports; khóa ngoại report_id; kpi.ts   (L6b, L7a, L7b)
apps/api/src/modules/identity, patients        facade đọc người gửi và liên hệ khẩn cấp              (L7a)
apps/api/test/int/triage-*.test.mjs
```

## Thiết kế

### Dữ liệu (L6a)

| Bảng              | Cột chính                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `triage_rulesets` | `version` (khóa chính); `status` (`draft`/`active`/`retired`); `rules` (mô tả, chưa dùng để tính); `approved_by`, `approved_at`, `activated_at`. CHECK: `active` thì phải có người duyệt và giờ duyệt. Nhiều nhất một bản `active`                |
| `symptom_reports` | `id`; `patient_id`; `submitted_by`; `at`; `received_at` (giờ DB); các trường của body; `severity` (cho phép trống); `reasons`; `call_now`; `ruleset_version` (khóa ngoại); `status`; `reviewed_by`, `reviewed_at`; `idempotency_key`; `body_hash` |
| `symptom_reviews` | `id`; `report_id`; `by`; `at`; `outcome`. Chỉ thêm, không sửa. Mỗi lần gọi không được là một dòng                                                                                                                                                 |

- CHECK: `severity` trống khi và chỉ khi `ruleset_version` trống. Role ứng dụng không được sửa nội dung đã nộp: chỉ được
  UPDATE các cột trạng thái xử lý (quyền theo cột), nên không code nào đổi hồi tố mức độ (HZ-13).
- `danger_alerts.report_id` có khóa ngoại tới `symptom_reports` từ L6b.
- Migration thêm dòng `tam-1` ở trạng thái `draft`. Seed dev có báo cáo đủ mức, hai báo cáo Nguy hiểm kèm cảnh báo.

### Phân loại (L6a)

`TRIAGE_RULES_VERSION = 'tam-1'` đặt cạnh `triage()`; đổi luật thì phải đổi hằng này, có test ghim nội dung bảng sự thật 6.4
với phiên bản.

| Môi trường                                     | Bộ luật                     | Kết quả                                                                           |
| ---------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------- |
| Ngoài production                               | Bản trong mã, dù là `draft` | `rulesetVersion: 'tam-1'`                                                         |
| Production, có bản `active` trùng phiên bản mã | Bản đó                      | Như trên                                                                          |
| Production, không có hoặc không trùng          | Không có                    | `severity: null`, `reasons: []`, `callNow: false`; **không tạo cảnh báo** (HZ-70) |

- Chạy đúng một lần, trên body đã validate. Trường vắng là `undefined`, không bao giờ là `null` (OQ-089).
- Báo cáo chưa phân loại ghi log lỗi (không PHI) để vận hành thấy; `summary.unclassifiedReports` đếm.

### Nộp báo cáo (L6b): `POST /v1/patients/:id/symptoms`

Thứ tự kiểm: quyền và phạm vi → `Idempotency-Key` → body → cờ `SYMPTOM_REPORTING_ENABLED` → ghi.

- Quyền `symptom:report` trên hồ sơ: liên kết `view` → 403; ngoài phạm vi → 404, audit `denied`.
- Cờ tắt → 503 `SERVICE_UNAVAILABLE`, không ghi gì. Không đặt cờ: bật ở `development`/`test`, tắt ở `production`.
- Không kiểm đồng ý (HZ-59). `at` lệch bao nhiêu cũng nhận; vắng thì bằng `received_at`.
- **Chống gửi trùng (D-06):** unique (`submitted_by`, `patient_id`, `idempotency_key`, `body_hash`); `body_hash` là SHA-256 của
  body đã validate, gồm cả `at`. Chèn bằng `ON CONFLICT DO NOTHING`; trùng thì đọc lại dòng đã có và trả 200. Khác nội dung
  hoặc khác người bệnh là báo cáo mới. App phải giữ nguyên `at` khi gửi lại y hệt (L10b).
- Một giao dịch: báo cáo → audit `symptom.report` → `raiseAlert` khi `danger`.

### Đọc (L7a)

| Endpoint                        | Cách làm                                                                                                                                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/patients/:id/symptoms` | `record:read`; mới nhất trước; có `noSymptoms`; audit                                                                                                                                                                                                |
| `GET /v1/symptom-reports`       | `symptom:review` + `scopeFilter`; chưa xử lý, không `noSymptoms`; `danger` → chưa phân loại → `caution` → `stable`, cùng mức thì chờ lâu nhất trước (D-22); trong `danger`, ca chưa ai nhận đứng trước. Polling ghi audit nhiều nhất 15 phút một lần |
| `GET /v1/alerts/summary`        | `alertSummary` + số báo cáo chưa phân loại chưa xử lý trong phạm vi                                                                                                                                                                                  |
| `GET /v1/alerts/:id`            | `alertDetail` + báo cáo, báo cáo khác chưa xử lý, các lần xử lý, người gửi, liên hệ khẩn cấp, bác sĩ phụ trách. Luôn ghi audit, kể cả polling                                                                                                        |

- `acknowledgedAt` (đã có người nhận) và `handledAt` (đã xử lý) tách riêng: ack có thể là bấm nhầm, nên không gọi là "đã xem".
- `GET /v1/symptom-reports/:id` trả cùng nội dung với chi tiết cảnh báo cho báo cáo mọi mức (sửa sau review).
- Số điện thoại chỉ giải mã ở `GET /v1/alerts/:id`. Một số không đọc được thì trả `null` cho số đó, không làm hỏng cả màn.
- Quan hệ của người gửi lấy từ liên kết với đúng người bệnh, kể cả khi liên kết đã bị thu hồi sau lúc gửi.
- Báo cáo ổn định gửi sau không làm báo cáo Nguy hiểm trước đó rời hàng chờ (HZ-24): hàng chờ liệt kê từng báo cáo, không gộp
  theo người bệnh.
- Contract thêm (additive): `alertDetail.reviews[]` gồm người, giờ, kết quả.

### Xử lý (L7b): `POST /v1/symptom-reports/:id/review`

| Tình huống                                              | Kết quả                                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Có cảnh báo `open`                                      | 409 `INVALID_TRANSITION`                                                              |
| Có cảnh báo đã ack, thiếu `outcome`                     | 400 `VALIDATION_FAILED`                                                               |
| Có cảnh báo đã ack, `daGoiGiaDinh`/`huongDanDenVien`    | Báo cáo `reviewed`, cảnh báo `resolved`, sự kiện `symptom.reviewed.v1`, một giao dịch |
| `khongLienLacDuoc`, báo cáo mức nào cũng vậy            | Thêm một dòng `symptom_reviews`; báo cáo và cảnh báo giữ nguyên                       |
| Không có cảnh báo (`caution`, `stable`, chưa phân loại) | `reviewed`; `outcome` tùy chọn                                                        |
| Đã xử lý rồi                                            | 200 với kết quả đầu, không ghi thêm                                                   |

- Khóa theo thứ tự báo cáo → cảnh báo. Ack và bộ quét chỉ khóa cảnh báo, nên không khóa chéo.
- `ops:alert-kpi --from --to` in số gộp: số cảnh báo, trung vị và p90 thời gian đến ack, tỉ lệ ack trong T (T của policy có hiệu
  lực lúc nhận báo cáo), số chưa ack. Không in id hay tên.

## Testing Strategy

| File                               | Kiểm gì                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `packages/core/src/triage.test.ts` | Từng dòng bảng 6.4, hai phía 38,5 °C, nhiều dấu hiệu cùng lúc, ghim phiên bản   |
| `triage-submit.test.mjs`           | Chạy với Valkey không kết nối được: vai trò, chống trùng, giao dịch, cờ, đồng ý |
| `triage-read.test.mjs`             | Phạm vi, thứ tự, lịch sử, `seenAt`, chi tiết, audit                             |
| `triage-review.test.mjs`           | Bảng tình huống ở trên, đồng thời, KPI                                          |
| `authz-matrix.test.mjs`            | Route mới × vai trò                                                             |

## Boundaries (thêm)

- Never: sửa luật trong `triage()`; chạy lại triage khi đọc; trả 4xx cho báo cáo hợp lệ vì đồng hồ, đồng ý, hay gửi nhiều lần; bật
  cờ D-33 trong bất kỳ file compose hay cấu hình production nào.
- Ask first: đổi cột đã có của `danger_alerts`.

## Success Criteria

1. **L6a:** mọi dòng bảng 6.4 có test; production giả lập không có bản `active` → `severity: null`; bản `active` khác phiên bản mã
   cũng vậy; DB từ chối bản `active` thiếu người duyệt và từ chối sửa `severity` của báo cáo đã lưu.
2. **L6b, an toàn:** Valkey không kết nối được, nộp "khó thở" → 200, có báo cáo, một cảnh báo, một sự kiện. Ghi cảnh báo lỗi → không
   còn báo cáo (cùng giao dịch).
3. **L6b, chống trùng:** gửi lại y hệt, tuần tự và 5 request song song → một báo cáo, một cảnh báo, cùng id; cùng key thêm "khó thở"
   → báo cáo và cảnh báo mới; cùng key cho trẻ khác → báo cáo của trẻ đó; liên kết bị thu hồi rồi gửi lại → 404.
4. **L6b, không từ chối nhầm:** chưa đồng ý, `at` lệch một năm, thiếu `at` → 200. Payload của SRS 5.2 cho đúng mã. Cờ tắt → 503, không
   có dòng nào được ghi.
5. **L7a:** thứ tự hàng chờ đúng với dữ liệu trộn đủ bốn nhóm; bộ đếm khớp danh sách; `noSymptoms` chỉ có trong lịch sử; ngoài phạm vi
   không lộ; chi tiết vẫn trả được khi một số điện thoại hỏng.
6. **L7b:** đủ bảng tình huống; hai người xử lý cùng lúc → một dòng, cả hai 200; ack và xử lý chen nhau không khóa chéo.
7. Không audit, log hay sự kiện nào chứa dấu hiệu, ghi chú, lý do phân loại hay số điện thoại.
8. `pnpm typecheck && pnpm test && pnpm lint` và `test:int` xanh. HAZARD-LOG cập nhật cột biện pháp.

## Out of Scope (Deferred)

- Màn hình (L8a…L10b); bật đường gửi thật (L11 kiểm trước).
- Duyệt và kích hoạt bộ luật, tham số hóa ngưỡng, cache có chữ ký (M6).
- Ảnh và cân nặng (GAP-39): chỉ lưu `photoCount`.
- Cờ "tài khoản gửi bất thường" (D-34): cần ngưỡng, chưa ai đưa; làm cùng L8b khi PO chốt.
- Trường mức độ riêng của người bệnh trên danh sách người bệnh: chưa có màn M5 nào dùng; hàng chờ đã đáp ứng HZ-24.

## Open Questions

| OQ     | Ảnh hưởng ở đây                                | Giá trị tạm                                  |
| ------ | ---------------------------------------------- | -------------------------------------------- |
| OQ-099 | Báo cáo chưa phân loại có nên coi là Nguy hiểm | Không tạo cảnh báo; chặn ở bước triển khai   |
| OQ-098 | Kết quả nào đóng cảnh báo                      | Bảng ở mục Xử lý                             |
| OQ-103 | Thứ tự trong hàng chờ                          | Chờ lâu nhất trước                           |
| OQ-026 | Căn cứ xử lý báo cáo của người chưa đồng ý     | Vẫn nhận; chặn dùng thật (G11)               |
| OQ-080 | Hạn lưu mã chống trùng                         | Giữ cùng báo cáo; NFR-032 chỉ yêu cầu 24 giờ |

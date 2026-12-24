# Spec: m5-alerts — Cảnh báo Nguy hiểm, ack và leo thang (M5-L1…L5) — V1

Status: implemented (duyệt 2026-12-24; L1…L5 trên chuỗi nhánh `feat/m5-l*`, ký duyệt an toàn chờ khoa)

Nguồn: [M5-BRD](../docs/01-requirements/milestones/M5-BRD.md) 1.2 mục 6 (D-02…D-18, D-24, D-34) và mục 7 (L1…L5);
[capability map](./capability-map-m5.md) module `m5-alerts`; SRS FR-1207, 4.1e, 6.7, 6.8, NFR-035; ADR-012, ADR-017;
HZ-01, HZ-43, HZ-44, HZ-49, HZ-52, HZ-53, HZ-58, HZ-67. Hiện trạng code: nhánh `docs/m5-brd`, từ `main` `3eb2412`.

## Objective

Khi module khác báo có một báo cáo Nguy hiểm, hệ thống tạo đúng một cảnh báo trong cùng giao dịch, cho nhân viên trong
phạm vi thấy và ack, và tự lên mức khi quá T phút chưa ai ack, kể cả khi Valkey hỏng.

Người dùng: nurse, doctor, head (qua API; màn hình ở L8, L9). Người gọi trong code: module `triage` (L6b, L7a, L7b).

Kết quả của spec này chạy được bằng test, **chưa ai dùng được**: chưa có endpoint nộp báo cáo (L6b) nên cảnh báo chỉ sinh
ra từ test và seed.

## Tech Stack

NestJS 11, Drizzle 0.45 + PostgreSQL, zod 4 (`packages/contracts`), Vitest cho `apps/api`, `node --test` cho
`packages/core`. Không thêm dependency.

## Commands

```bash
pnpm infra:up                                         # Postgres, Valkey, MinIO cho test:int
pnpm typecheck && pnpm test && pnpm lint              # trước mỗi commit
pnpm --filter @liver-care/api test:int                # test tích hợp
pnpm --filter @liver-care/api db:generate             # sinh migration
pnpm contracts:build && pnpm contracts:openapi        # sinh lại OpenAPI
pnpm --filter @liver-care/api ops:escalation-policy <file.json> --by <username> --reason "<lý do>"   # mới, L4
```

## Project Structure

```
packages/contracts/src/alerts/              alert.schema.ts, alert.route.ts            (L1)
packages/contracts/src/patients/            symptom-report.schema.ts, .route.ts: sửa   (L1)
packages/contracts/src/events/              alerts.ts, symptoms.ts                     (L1)
packages/core/src/alert-escalation.ts       máy trạng thái + tính mức/hạn, có test     (L2)
apps/api/src/modules/alerts/
  schema.ts                                 ba bảng                                    (L3)
  alerts.service.ts, alerts.controller.ts   đọc danh sách, ack                         (L3)
  raise.ts                                  raise(tx), resolve(tx)                     (L3, L4)
  policy.ts, load-policy.ts                 đọc policy; script nạp                     (L4)
  recipients.ts                             tìm người nhận                             (L4)
  sweep.ts                                  bộ quét                                    (L5)
  index.ts                                  facade
apps/api/src/modules/identity/names.ts      thêm facade reachableStaff                 (L4)
apps/api/src/worker.ts, docker-compose.yml  vòng quét riêng; worker không chờ Valkey   (L5)
apps/api/test/int/alerts-*.test.mjs         test tích hợp
```

## Thiết kế

### Dữ liệu (L3)

| Bảng                  | Cột chính                                                                                                                                                                                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `danger_alerts`       | `id`; `report_id` unique; `patient_id` FK; `status` (`open`/`acknowledged`/`resolved`); `level` ≥ 1; `received_at`; `escalate_at` (trống = không có đồng hồ); `exhausted_at` (hết chuỗi, "cần gọi điện"); `ack_by`, `ack_at`; `resolved_by`, `resolved_at`; `version`; `created_at` |
| `alert_escalations`   | `id`; `alert_id` FK; `level`; `cause` (`timeout`/`noRecipient`/`repeat`); `recipient_count`; `at`. Chỉ thêm, không sửa: role `liver_care_app` không có quyền UPDATE/DELETE, như `audit_events`                                                                                      |
| `escalation_policies` | `version` (khóa chính, tăng dần); `chain`; `ack_timeout_min`; `rota`; `loaded_by`; `reason`; `created_at`                                                                                                                                                                           |

- CHECK: `acknowledged`/`resolved` thì phải có `ack_by` và `ack_at`. Index `(status, escalate_at)` và `(patient_id)`.
- `report_id` chưa có FK vì `symptom_reports` do L6a tạo; L6b thêm FK trong migration của mình.
- `assigneeId` của SRS không lưu: người phụ trách đọc từ `patients.doctorId` lúc hiển thị, để không lệch khi đổi bác sĩ.
- Bản ghi gửi theo kênh (push, SMS) thuộc nhóm B; L15 thêm cột hoặc bảng cho phần đó. Ở đây một dòng `alert_escalations`
  chỉ có nghĩa "đã lên mức", không có nghĩa "đã báo".

### Facade cho module `triage`

```ts
// apps/api/src/modules/alerts/index.ts
export { AlertsModule } from './alerts.module'
/** FR-1207: inserts the alert and its outbox event in the caller's transaction. */
export { raiseAlert, resolveAlert } from './raise'
export { alertDetail, alertSummary } from './read'
export { sweepAlerts } from './sweep'
```

- `raiseAlert(tx, audit, { reportId, patientId, receivedAt, actor, correlationId })`: ghi cảnh báo mức 1, sự kiện
  `alert.raised.v1`, audit. Trùng `reportId` → ném lỗi, vì người gọi đã chống trùng báo cáo (D-06).
- `resolveAlert(tx, audit, { reportId, actor, now })`: chỉ nhận `acknowledged`; còn `open` → 409 `INVALID_TRANSITION`.
- `alertDetail`, `alertSummary` chỉ trả phần của `alerts`.

**Ai phục vụ endpoint nào.** Chi tiết cảnh báo cần nội dung báo cáo, `summary` cần số báo cáo chưa phân loại; cả hai thuộc
`triage`. `alerts` không được gọi ngược `triage`, nên:

| Endpoint                                       | Module phục vụ                    | Task |
| ---------------------------------------------- | --------------------------------- | ---- |
| `GET /v1/alerts`, `POST /v1/alerts/:id/ack`    | `alerts`                          | L3   |
| `GET /v1/alerts/:id`, `GET /v1/alerts/summary` | `triage`, ghép từ facade `alerts` | L7a  |

Đường dẫn và contract không đổi. M5-BRD 1.2 đã ghi theo cách này.

### Contract (L1)

- Body nộp báo cáo thêm `at` **tùy chọn** (payload của SRS 5.2 không có; thiếu thì server dùng `receivedAt`); phản hồi 200 (contract hiện ghi 201) thêm `severity` nullable, `reasons`, `callNow`,
  `rulesetVersion`, `receivedAt`; header `Idempotency-Key` bắt buộc (dùng lại `idempotencyHeaderSchema`).
- Danh sách cảnh báo: query `.strict()` gồm `status?`, `page`, `pageSize`; trả `{data, pagination}`. Mỗi dòng: id,
  `reportId`, `patient {id, code, displayName}`, trạng thái, mức, `receivedAt`, `escalateAt`, `overdue`, `exhausted`,
  người ack (tên, giờ, `stillResponsible`), `version`.
- `overdue` = `open` và đã chờ quá T kể từ `receivedAt`; `false` khi chưa có policy, vì đã có cờ "không có đồng hồ".
- Ba sự kiện, payload `strictObject`: `alert.raised.v1` `{alertId, level}`, `alert.escalated.v1`
  `{alertId, level, escalationId}`, `symptom.reviewed.v1` `{reportId}`. `aggregateVersion` = `version` của cảnh báo.
- Test "HZ-01 anchor" (`apps/api/test/int/outbox.test.mjs`) thêm ba sự kiện kèm ghi chú: không sự kiện nào tạo cảnh báo.

### Máy trạng thái và tính mức (L2)

Hàm thuần, không đọc DB, không đọc đồng hồ:

```ts
/** SRS 4.1e. `open` → `acknowledged` → `resolved`; nothing skips the acknowledgement (D-04). */
export function alertTransition(from: AlertStatus, action: 'ack' | 'resolve'): AlertTransitionResult

/** Next level and deadline of an open alert that is due (D-10, D-12, D-13). One pass through the chain at most. */
export function nextEscalation(input: {
  level: number
  /** Recipients reachable now, per level of the chain. */
  reachable: readonly number[]
  ackTimeoutMs: number
  now: number
}): { level: number; escalateAt: number; exhausted: boolean; steps: EscalationStep[] }
```

- Tới hạn → mức kế tiếp có người nhận được; mỗi mức bị bỏ qua là một `step` với `noRecipient`.
- Đang ở mức cuối, hoặc mọi mức sau đều trống → `level` là mức cuối, `exhausted = true`, `step` là `repeat`. `step.level` là mức
  cao nhất **còn người nhận được**, để không lặp lại cho một mức trống (chờ khoa, OQ-106).
- Hạn mới là `now + T`, không cộng từ hạn cũ. Worker dừng lâu chỉ lên một lần cho mỗi lần quét, không dồn. Không còn ai nhận
  được thì hạn là `now`: thử lại mỗi lần quét, lịch sử chỉ ghi một lần.
- `passedOn`: lên mức vì mức trước trống, để lịch sử không trông như có người để hết T.

### Policy và người nhận (L4)

File JSON, validate bằng zod, từ chối trường lạ:

```json
{
  "chain": ["team", "onDuty", "head"],
  "ackTimeoutMin": 0,
  "rota": [{ "from": "2027-01-01T17:00:00+07:00", "to": "2027-01-02T07:00:00+07:00", "staffIds": ["<uuid>"] }]
}
```

- `ackTimeoutMin` phải ≥ 1; số `0` trong ví dụ cố ý không hợp lệ để không ai chép làm giá trị thật. T và lịch trực do khoa +
  BGĐ đưa (G2).
- `--by` phải là username nhân viên đang hoạt động, `--reason` bắt buộc; người trong `rota` phải là `doctor`/`head` đang
  hoạt động. Mỗi lần nạp là một phiên bản mới, ghi audit `alert.policyLoad`. Khoảng trống giữa các ca được in ra để người nạp
  biết, không chặn.
- **Giới hạn:** `--by` là lời khai của người có quyền chạy lệnh trên server, không phải đăng nhập. Quyền chạy lệnh do CNTT BV
  quản lý; đăng nhập thật cần màn quản trị (ngoài phạm vi M5).
- Cảnh báo `open` chưa có hạn nhận `escalate_at = now + T` ở lần quét kế tiếp (D-09), không ở lúc nạp: như vậy cảnh báo tạo
  đúng lúc đang nạp cũng không bị sót. Cảnh báo đã có hạn giữ hạn
  cũ nếu còn trong T mới; hạn xa hơn `now + T` mới thì rút lại, để sửa được T gõ nhầm.
- `chain` phải theo thứ tự `team`, `onDuty`, `head`; được bỏ bớt mức, không được đảo.
- `recipientsOf(db, alert, level, now)`: `team` = nurse/doctor của nhóm hiện tại của người bệnh; `onDuty` = người có ca chứa
  `now`; `head` = mọi `head`. Sau đó giữ người `active`, không bị khóa (`isLocked`) và `can('alert:ack')` trên người bệnh đó.
  Quyền xét bằng `loadMe` + `can()`, không viết lại luật. Danh sách này là đề xuất, chờ khoa (OQ-106, OQ-104).
- `raiseAlert` đặt `escalate_at = receivedAt + T`; nếu mức 1 trống thì đặt bằng `now` để lần quét kế tiếp lên mức ngay. Chưa
  có policy → để trống, cảnh báo vẫn được tạo.

### Bộ quét (L5)

`sweepAlerts(db, audit, now)` nhận `now` từ ngoài, nên test không cần chờ thật; worker truyền giờ DB.

1. Lấy id các cảnh báo `open` có `escalate_at <= now`.
2. Mỗi cảnh báo một giao dịch riêng: `SELECT … FOR UPDATE SKIP LOCKED`, kiểm lại `open` và hạn, tính mức mới, cập nhật
   `level`, `escalate_at`, `exhausted_at`, `version + 1`, thêm dòng `alert_escalations`, `publish` sự kiện, ghi audit actor
   `system`, `reason: 'level:<n>'`.
3. Một cảnh báo lỗi thì ghi log (không PHI) và đi tiếp cảnh báo sau.

- Vòng lặp riêng trong `worker.ts` (`exhaustMap`, `ALERT_SWEEP_INTERVAL_SEC` mặc định 60 theo SRS 6.8, "đề xuất cần
  duyệt"), không nằm chung với relay: relay có thể treo khi Valkey tắt.
- `docker-compose.yml`: `worker` không còn chờ `valkey` khỏe mới khởi động.
- Không dùng job trễ BullMQ. ADR-012 coi nó chỉ để tăng tốc; bộ quét mỗi phút là đủ.

### Đọc, ack, audit (L3)

- `GET /v1/alerts`: `@RequirePerm('alert:ack')` + `scopeFilter` trong `WHERE`; `open` trước, rồi `receivedAt` tăng dần
  (OQ-103). Audit `alert.list` khi request là thao tác người dùng; request `X-Activity: passive` không ghi (đề xuất, chờ
  CNTT BV).
- `POST /v1/alerts/:id/ack`: `can('alert:ack')` trên người bệnh, ngoài phạm vi → 404; `FOR UPDATE`; đã ack → 200 với người
  ack đầu tiên; đã đóng → 409 `INVALID_TRANSITION`. Ack xóa `escalate_at`. Audit `alert.ack`; từ chối ghi `denied` ở giao dịch
  riêng.
- Không seed gì ở đây: cảnh báo không có báo cáo thật sẽ chặn khóa ngoại mà L6b thêm vào `report_id`. L6a seed báo cáo kèm cảnh
  báo. Policy không bao giờ được seed.

## Code Style

Theo `CLAUDE.md` và Biome. Một ví dụ đúng kiểu: comment chỉ nói lý do, có mã yêu cầu, một câu.

```ts
// D-12: an empty level is skipped at once; waiting T would leave the alert with nobody told.
const next = levels.findIndex((count, i) => i >= level && count > 0)
```

## Testing Strategy

| Tầng      | Ở đâu                                                                               | Kiểm gì                                                       |
| --------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Contract  | `packages/contracts` (`node --test`)                                                | Payload hợp lệ/không hợp lệ, trường thừa, payload mẫu SRS 5.2 |
| Hàm thuần | `packages/core/src/alert-escalation.test.ts`                                        | Đủ ma trận trạng thái; 1 ms trước hạn, đúng hạn; chuỗi trống  |
| Tích hợp  | `apps/api/test/int/alerts.test.mjs` (L3), `alerts-policy` (L4), `alerts-sweep` (L5) | Giao dịch, khóa, quyền, bộ quét với `now` tùy ý               |
| Quyền     | `authz-matrix.test.mjs`                                                             | Route mới × mọi vai trò                                       |

Test tự đặt T và ghi rõ là giá trị thử. Test "tắt Valkey" dùng một địa chỉ Valkey không tồn tại cho riêng tiến trình đang
kiểm, không tắt container dùng chung.

## Boundaries

- Always: contract trước; audit `ok` cùng giao dịch; mọi truy vấn cảnh báo lọc bằng `scopeFilter`; cập nhật dòng HZ-01, HZ-43,
  HZ-67 với "chờ khoa kiểm chứng"; ghi "ký duyệt chờ khoa" trong PR.
- Ask first: đổi `packages/core/src/access.ts`; thêm dependency; đổi ba bảng ở mục Dữ liệu sau khi L3 đã merge.
- Never: tạo, ack hay đóng cảnh báo từ consumer; seed hoặc đặt mặc định cho T và lịch trực; ghi tên người bệnh, số điện thoại
  vào log, sự kiện hay nội dung audit (người thực hiện vẫn có tên như mọi audit khác, kể cả người bệnh tự báo cáo); từ chối tạo cảnh báo vì thiếu policy.

## Success Criteria

1. **L1:** mẫu của SRS 5.2 cho đúng kết quả; body có `at` qua, trường lạ bị từ chối; `openapi.json` sinh lại không lệch.
2. **L2:** mọi cặp trạng thái × hành động có test; hạn chính xác 1 ms hai phía; chuỗi toàn mức trống dừng sau một vòng.
3. **L3, tạo:** rollback giao dịch của người gọi → không còn cảnh báo lẫn sự kiện; `reportId` trùng → lỗi; Valkey không kết nối
   được → cảnh báo vẫn có sau commit.
4. **L3, ack:** hai người ack song song → một người được ghi, cả hai nhận 200 với cùng người ack; caregiver, admin → 403; ngoài
   phạm vi, grant hết hạn → 404 có audit `denied`; `resolveAlert` khi còn `open` → 409.
5. **L4:** từng ca có test: tài khoản khóa tự động, khóa thủ công, ngừng hoạt động, nhóm trống, người bệnh đổi nhóm sau khi tạo
   cảnh báo, ca trống, người trực ngoài nhóm. Nạp policy sau khi đã có cảnh báo mở → cảnh báo có hạn. File sai, `--by` không hợp
   lệ → không ghi gì.
6. **L5:** hai bộ quét song song trên cùng cảnh báo → đúng một lần lên mức; ack chen trước → không lên mức; worker dừng ba chu kỳ
   T → lên đúng một mức; mức cuối lặp mỗi T, mức cuối trống thì báo mức cao nhất còn người và `exhausted_at` không đổi sau lần đầu; một cảnh báo lỗi không chặn cảnh báo sau;
   worker khởi động khi Valkey tắt vẫn quét.
7. Không log, sự kiện hay audit nào trong các test trên chứa tên người bệnh.
8. `pnpm typecheck && pnpm test && pnpm lint` và `test:int` xanh. HAZARD-LOG cập nhật cột biện pháp, trạng thái giữ nguyên.

## Out of Scope (Deferred)

- Nộp báo cáo, phân loại, hàng chờ, chi tiết và `summary` (L6a…L7b): spec `m5-triage`.
- Giao diện (L8a…L9b), `onCall` (L12), giám sát worker (L11).
- Push, SMS, bản ghi gửi, metric độ trễ (nhóm B, chờ G1).
- Màn quản trị T và lịch trực; nút hoàn tác "Đã nhận" và bàn giao (OQ-098).

## Open Questions

Không câu nào chặn code; giá trị tạm nằm ở policy hoặc một hàm.

| OQ     | Ảnh hưởng ở đây                       | Giá trị tạm                     |
| ------ | ------------------------------------- | ------------------------------- |
| OQ-032 | T, lịch trực, hành vi hết chuỗi       | Không có mặc định; lặp mức cuối |
| OQ-106 | Mức trống lên ngay hay chờ T          | Lên ngay                        |
| OQ-103 | Thứ tự danh sách                      | Chờ lâu nhất trước              |
| OQ-104 | Mức 1 báo cả nhóm hay người phụ trách | Cả nhóm                         |
| OQ-105 | Ack qua break-glass                   | Cho phép theo SRS 6.7           |

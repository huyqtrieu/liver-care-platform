# Kế hoạch triển khai V1 — Sprint 0 → M9

Nguồn: BRD 13.2 (milestone V1), SRS 2.8 (FR/NFR, Phụ lục 6.7 grants, 6.8 hằng số), ARCHITECTURE 1.10 (ADR-001…016),
TECH-STACK 1.5, `docs/decisions/OPEN-QUESTIONS.md`. Danh sách task chi tiết: `tasks/todo.md`.
Ngày: chưa có — chờ kế hoạch dự án (OQ-001, OQ-002, OQ-005).

## Tổng quan

10 giai đoạn: Sprint 0 (quyết định, không code) → M1 nền móng → M2–M5 tính năng kỹ thuật (song song với lát cắt dọc
nghiệp vụ lõi) → M6 ký duyệt lâm sàng/pháp lý (chạy song song từ đầu) → M7 UAT → M8 thí điểm dữ liệu thật → M9 go-live.
Lập kế hoạch kiểu **cuốn chiếu**: chỉ giai đoạn đang làm có task chi tiết (hiện là M1); giai đoạn sau có khung lát cắt,
được tách task chi tiết khi qua checkpoint cuối giai đoạn trước.

## Quyết định kiến trúc áp dụng cho kế hoạch

- SRS là đích; code hiện tại là prototype — sai lệch ghi `docs/04-quality/PROTOTYPE-GAPS.md`, không sửa spec theo code.
- Contract-first: shape API mới vào `packages/contracts` trước, `openapi/openapi.json` commit và diff được.
- `packages/core` build bằng tsup để `apps/api` dùng chung `can()`, triage, PELD/MELD (một nguồn logic lâm sàng).
- Deny-by-default (`APP_GUARD` + `@Public()`), envelope lỗi có `code` bắt buộc (16 mã).
- **Event-driven trong modular monolith (ADR-017, ARC-11 — quyết định 2026-12-22):** module `apps/api/src/modules/<m>/` sở hữu bảng riêng, chỉ lộ facade `index.ts` + domain event (`packages/contracts/src/events/`, có phiên bản); lệnh xuyên module qua outbox → BullMQ, consumer idempotent; phân quyền + audit đồng bộ. Không thêm hạ tầng.
- Drizzle 0.45 + PostgreSQL 18; argon2id (`@node-rs/argon2`); BullMQ trên Valkey (spike backend PG — ADR-008).
- `apps/ai-extractor` độc lập, port `OcrProvider` + `MockOcrAdapter`/`BvOcrAdapter` (ADR-015, OQ-064).
- Test: `apps/api` Vitest (OQ-062), `packages/*` `node --test`. Repo local, kiểm tra chạy local trước commit (OQ-060).
- Thêm dependency đã có trong TECH-STACK (drizzle, pg, argon2, tsup, bullmq) không cần hỏi lại; dependency ngoài
  TECH-STACK → hỏi Tech lead trước.

## Đồ thị phụ thuộc M1

```
E1 khung module + event envelope ─┐
T1 guard + envelope (xong) ───────┤
T2 build core (tsup) ───────────┼─→ T8 /v1/patients từ DB + guard phạm vi (IDOR)
T3 contracts M1 + OpenAPI ──────┤        ▲
T4 Drizzle schema + migration ──┼─→ T6 login nhân viên ─→ T7 idle/X-Activity
        ├─→ T5 audit append-only ┘
        └─→ T9 outbox + event bus (cần E1)
S1 ai-extractor + MockOcrAdapter   (độc lập, chạy song song)
S2 spike BullMQ backend PG         (độc lập, chạy song song)
```

Rủi ro cao làm sớm: S1, S2 (spike) chạy song song từ đầu M1; T2 trước mọi task API dùng `can()`.

## Danh sách giai đoạn

### Sprint 0 — quyết định chặn M1 (không phải code)
- [~] OQ-060 repo local (tạm); còn chọn remote trước thành viên thứ hai → bật CI. Chủ: pháp chế + CNTT BV.
- [ ] OQ-061 bundle ID, tài khoản store, D-U-N-S đứng tên BV — chưa có thông tin. Chủ: BV.
- [x] OQ-062 Vitest cho `apps/api` (đóng 2026-12-22).
- [x] OQ-064 `apps/ai-extractor` độc lập + adapter (đóng 2026-12-22).
- [ ] OQ-076 MoSCoW: `docs/01-requirements/MOSCOW-PROPOSAL.md` (93 → 75 Must; duyệt kỹ FR-502/FR-1203) chờ PO + khoa.
- [ ] Gửi CNTT BV yêu cầu spec API OCR (OQ-009/OQ-023); đề cử CSO (OQ-003); chọn vendor SMS (OQ-006, trước M2).

### M1 — Nền móng (task chi tiết: `tasks/todo.md`)
T1 guard/envelope · T2 build core · T3 contracts M1 · E1 khung module + event envelope · T4 Drizzle + migration · T5 audit · T6 login nhân viên ·
T7 idle · T8 `/v1/patients` + IDOR · T9 outbox + event bus · S1 ai-extractor · S2 spike BullMQ PG.
Thoát M1 (BRD 13.2): build contracts sạch, `openapi.json` commit, migration chạy trên Docker Compose local, kết luận
spike OCR (hoặc mock theo spec giả định nếu BV chưa cấp spec — spike thật dời M3). "CI xanh" thay bằng kiểm tra local
cho tới khi có remote (OQ-060).

### M2 — Xác thực & phân quyền (khung, tách task khi qua checkpoint M1)
- MFA TOTP + reauth (FR-1003, FR-1009 hoàn chỉnh) · khóa tài khoản `ACCOUNT_LOCKED` (FR-1005)
- OTP SMS người bệnh/người nhà (cần vendor SMS + brandname — OQ-006) · kích hoạt lời mời
- `can()`/33 PERMS áp vào mọi endpoint, scope `teamId`, break-glass + `access:review`
- FR-109 tạo hồ sơ (`patient:create`) — lát cắt dọc API + web
- BFF web giữ token cookie httpOnly (ADR-011) — thay demo cookie
- Thoát: 100% endpoint ngoài danh sách công khai yêu cầu xác thực; test phân quyền khớp SRS 6.7.

### M3 — Upload + AI chuỗi cổng + nhập tay
- Presigned POST/GET (MinIO) cả 3 phía · ClamAV `scanStatus`, `DOCUMENT_NOT_CLEAN`
- Worker tạo job trích xuất sau scan sạch → `ai-extractor` (`BvOcrAdapter` nếu có spec) · cổng `aiReading`
- Duyệt kết quả (`document:approve`) · FR-408 nhập tay · FR-409 chuẩn hóa đơn vị + kiểm tra hợp lý
- Thoát: upload chạy cả web/mobile/api; chuỗi cổng có test 503/401/403.

### M4 — Video LiveKit self-host trong nước
- Token theo lịch hẹn (`video:join`, `VIDEO_WINDOW_CLOSED`) · LiveKit + TURN tự host (profile `video`) · UI web/mobile
- Thoát: gọi video thật theo lịch hẹn. E2EE chờ OQ-029.

### M5 — Push + kênh dự phòng + ack/leo thang
- Expo Push/Web Push qua worker, payload không PHI · `DangerAlert.escalateAt` + bộ quét mỗi phút (ADR-012)
- `alert:ack` UI web/mobile · SMS/ZNS dự phòng (FR-1206) · `onCall` tạm thời (OQ-033)
- Cần trước: giá trị T + lịch trực (OQ-032). Thoát: cảnh báo Nguy hiểm tới nurse/doctor qua ≥ 1 kênh; ack/leo thang có test.

### Nghiệp vụ lõi — lát cắt dọc song song M2–M5
Triage server + bộ luật phiên bản (FR-209, ADR-013), hồ sơ, thuốc, lịch hẹn, tin nhắn, ghép gan, liên kết/đồng ý — mỗi
lát cắt: contract → migration → endpoint → thay mock trong web/mobile. Thứ tự release chờ PO + BGĐ (OQ-005) và OQ-076.

### M6 — Ký duyệt lâm sàng & pháp lý (song song từ đầu, không phải code)
Bộ luật triage ký (`ruleset:approve`), DPIA (OQ-053), kết luận SaMD (OQ-052), hồ sơ ATTT cấp độ (OQ-013, chốt trước M2),
pentest, quy trình OCR + đồng ý `aiReading`, đánh giá xuyên biên giới Expo Push/EAS. Là cổng vào M8.

### M7 — UAT + ký duyệt lâm sàng
UAT 5 vai trò theo TEST-STRATEGY; bộ ca lâm sàng độc lập do khoa ký (cổng CI chuyển sang chặn); hazard log CSO ký.

### M8 — Thí điểm dữ liệu thật
Chỉ khi đủ "Điều kiện tiên quyết trước khi dùng dữ liệu thật" (BRD 13.2). Một nhóm điều trị, đo baseline BR-16/17/43.

### M9 — Go-live
Go/no-go BGĐ + khoa; helpdesk + bên nhận bàn giao vận hành sẵn sàng.

## Checkpoint

| Checkpoint | Sau | Điều kiện |
|---|---|---|
| CP1 Nền | T1–T3, E1 | `pnpm typecheck && pnpm test && pnpm lint` xanh; api import `@liver-care/core`; `openapi.json` sinh lại không diff |
| CP2 Dữ liệu | T4–T5 | migration chạy trên `pnpm infra:up`; UPDATE/DELETE `audit_events` bị DB từ chối |
| CP3 Lát cắt đầu | T6–T8 | login → access/refresh → `GET /v1/patients` chỉ trả BN cùng nhóm; khác nhóm 403 `SCOPE_DENIED` |
| CP4 Thoát M1 | T9, S1, S2 | đủ điều kiện thoát M1 (BRD 13.2); một event mẫu đi đủ đường producer → outbox → relay → consumer idempotent; kết luận spike ghi ADR-008/ADR-015/OQ-009; người duyệt xem lại trước khi tách task M2 |

## Rủi ro và giảm thiểu

| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| CNTT BV chưa cấp spec OCR | Cao | S1 chạy với `MockOcrAdapter` theo spec giả định; spike thật dời M3; FR-408 nhập tay là dự phòng |
| Vendor SMS/brandname trễ | Cao (chặn M2 OTP) | Chọn vendor ở Sprint 0; M2 làm auth nhân viên trước, OTP sau; mock SMS trong dev |
| BullMQ trên PG không đạt | Trung bình | S2 sớm; phương án pg-boss (ADR-008) |
| Logic lâm sàng lệch giữa core và api | Cao (an toàn BN) | T2 dùng chung `@liver-care/core`, không chép công thức sang api |
| Repo local không CI, mất dữ liệu | Trung bình | Kiểm tra local trước commit; `git bundle` định kỳ (OQ-060) |
| MoSCoW chưa duyệt → phạm vi M2–M5 trôi | Trung bình | M1 không phụ thuộc OQ-076; tách task M2 chỉ sau khi duyệt |
| Ranh giới module bị vi phạm dần (import chéo, join bảng chéo) | Trung bình | Test kiến trúc E1 chạy trong `pnpm test`; review PR |
| Nhất quán sau giữa module gây hiển thị lệch | Trung bình | Việc cần đúng ngay (triage, quyền, audit) làm đồng bộ (ADR-017 §5); UI hiển thị "đang xử lý" |
| Node local < sàn engines (26.14 < 26.15) | Thấp | `nvm use` (.nvmrc = 24) |

## Câu hỏi mở chặn kế hoạch
OQ-001/002/005 (đội, nhịp sprint, ngày), OQ-061 (store), OQ-076 (MoSCoW), OQ-009/023 (spec OCR), OQ-006 (SMS),
OQ-003 (CSO), OQ-012 (phương án hạ tầng → staging), OQ-032 (T + lịch trực, trước M5), OQ-013 (cấp độ ATTT, trước M2).

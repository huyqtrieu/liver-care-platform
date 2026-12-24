# Kế hoạch triển khai V1 — Sprint 0 → M9

Nguồn: BRD 13.2 (milestone V1), SRS 2.9 (FR/NFR, Phụ lục 6.7 grants, 6.8 hằng số), ARCHITECTURE 1.12 (ADR-001…017),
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
- **Event-driven trong modular monolith (ADR-017, ARC-11 — quyết định 2026-12-22):** module `apps/api/src/modules/<m>/` sở hữu bảng riêng, chỉ lộ facade `index.ts` + domain event (`packages/contracts/src/events/`, có phiên bản); lệnh xuyên module qua outbox → BullMQ, consumer idempotent; **ngoại lệ đồng bộ**: tạo `DangerAlert` cùng transaction với báo cáo (chỉ thông báo đi qua event), thu hồi quyền/đồng ý, phân quyền, audit (bảng chế độ nhất quán ADR-017). Không thêm hạ tầng.
- Drizzle 0.45 + PostgreSQL 18; argon2id (`@node-rs/argon2`); BullMQ trên Valkey (spike backend PG — ADR-008).
- `apps/ai-extractor` độc lập, port `OcrProvider` + `MockOcrAdapter`/`BvOcrAdapter` (ADR-015, OQ-064).
- Test: `apps/api` Vitest (OQ-062), `packages/*` `node --test`. Repo local, kiểm tra chạy local trước commit (OQ-060).
- Thêm dependency đã có trong TECH-STACK (drizzle, pg, argon2, tsup, bullmq) không cần hỏi lại; dependency ngoài
  TECH-STACK → hỏi Tech lead trước.

## Đồ thị phụ thuộc M1

```
T1 ✅ T2 ✅ T3 ✅ E1 ✅ ─→ CP1 (cổng quyết định kiến trúc, review 5 vai trò)
                         └─→ F1 nền api ─→ T4a identity/access ─┬─→ T4b patients + view phạm vi ─┐
                                                                ├─→ T5 audit ─→ T6a login ─→ T6b TOTP/token ─→ T7 idle
                                                                │                                     └─→ T8 /v1/patients
                                                                └─→ T9 outbox + event bus (cần S2) ◄───────────────┘
S1 ai-extractor + MockOcrAdapter   (song song)
S2 spike BullMQ backend PG         (song song, xong trước T9)
```

Rủi ro cao làm sớm: S1, S2 (spike) chạy song song từ đầu M1. Thiết kế áp dụng: ADR-017 bản ARCHITECTURE 1.12 (sau review CP1:
`DangerAlert` tạo đồng bộ cùng transaction, view chỉ đọc do module sở hữu công bố, transaction truyền qua facade).

## Danh sách giai đoạn

### Sprint 0 — quyết định chặn M1 (không phải code)

- [~] OQ-060 repo có remote GitHub `origin` (chủ repo quản lý và tự push `main`; agent được push nhánh và `develop`, từ 2026-12-24); còn chốt remote dài hạn + bật CI. Chủ: pháp chế + CNTT BV.
- [ ] OQ-061 bundle ID, tài khoản store, D-U-N-S đứng tên BV — chưa có thông tin. Chủ: BV.
- [x] OQ-062 Vitest cho `apps/api` (đóng 2026-12-22).
- [x] OQ-064 `apps/ai-extractor` độc lập + adapter (đóng 2026-12-22).
- [ ] OQ-076 MoSCoW: `docs/01-requirements/MOSCOW-PROPOSAL.md` (93 → 75 Must; duyệt kỹ FR-502/FR-1203) chờ PO + khoa.
- [ ] Gửi CNTT BV yêu cầu spec API OCR (OQ-009/OQ-023); chọn vendor SMS (OQ-006, trước M2).

### M1 — Nền móng (task chi tiết: `tasks/todo.md`)

✅ T1 guard/envelope · ✅ T2 build core · ✅ T3 contracts M1 · ✅ E1 khung module + event envelope · ✅ F1 nền api ·
✅ T4a identity/access · ✅ T4b patients + view phạm vi · ✅ T5 audit · ✅ T6a login · ✅ T6b TOTP/token · ✅ T7 idle ·
✅ T8 `/v1/patients` + IDOR · ✅ T9 outbox + event bus tối thiểu (chưa merge — chờ khoa, OQ-003) · ✅ S1 ai-extractor (ADR-015: chờ spec) ·
✅ S2 spike BullMQ PG (ARCHITECTURE 10.2). Theo lát M1-BRD §6: L1a…L17, L16a, L16b (2026-12-23). Chờ người duyệt CP4
(`tasks/todo.md`): giá trị tạm OQ-077/OQ-080/OQ-083, HZ-54, logic phạm vi SRS 6.7, lockout dời M2.
Thoát M1 (BRD 13.2): build contracts sạch, `openapi.json` commit, migration chạy trên Docker Compose local, kết luận
spike OCR (hoặc mock theo spec giả định nếu BV chưa cấp spec — spike thật dời M3). "CI xanh" thay bằng kiểm tra local
cho tới khi bật CI (OQ-060).

### M2 — Xác thực & phân quyền (khung, tách task khi qua checkpoint M1)

- Reauth sau idle (FR-1009 hoàn chỉnh) · khóa tài khoản `ACCOUNT_LOCKED` (FR-1003, OQ-070, OQ-078)
- OTP SMS người bệnh/người nhà (FR-1005; cần vendor SMS + brandname — OQ-006) · lời mời + kích hoạt nhân viên, đăng ký/reset TOTP (FR-1004)
- `can()`/33 PERMS áp vào mọi endpoint, scope `teamId`, break-glass + `access:review`
- FR-109 tạo hồ sơ (`patient:create`) — lát cắt dọc API + web
- BFF web giữ token cookie httpOnly (ADR-011) — thay demo cookie
- Thoát: 100% endpoint ngoài danh sách công khai yêu cầu xác thực; test phân quyền khớp SRS 6.7.

### M3 — Upload + AI chuỗi cổng + nhập tay

- Presigned POST/GET (MinIO) cả 3 phía · ClamAV `scanStatus`, `DOCUMENT_NOT_CLEAN`
- Worker tạo job trích xuất sau scan sạch → `ai-extractor` (`BvOcrAdapter` nếu có spec) · cổng `aiReading`
- Duyệt kết quả (`document:approve`) · FR-408 nhập tay · FR-409 chuẩn hóa đơn vị + kiểm tra hợp lý
- Thoát: upload chạy cả web/mobile/api; chuỗi cổng có test 503/401/403.
- **Trạng thái 2026-12-24:** đã thực hiện trên nhánh `feat/m3-*` (ghép trên `main`, chưa merge) — kết quả, lệch so với BRD và việc còn chờ ở M3-BRD mục 10. Chưa làm: `BvOcrAdapter` + spike OCR thật (D17, chờ OQ-009/OQ-023), FR-1105 ảnh trong tin nhắn (D11, lát cắt tin nhắn), M3.16 app nhân viên (D25).

### M4 — Video LiveKit self-host trong nước

- Token theo lịch hẹn (`video:join`, `VIDEO_WINDOW_CLOSED`) · LiveKit + TURN tự host (profile `video`) · UI web/mobile
- Thoát: gọi video thật theo lịch hẹn. E2EE chờ OQ-029.
- Task chi tiết: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) 1.1 (L1…L15, gồm L7a/L7b/L7c; gộp lịch hẹn FR-601/FR-602 theo quyết định người dùng 2026-12-23).
- Trạng thái (2026-12-24): L1…L15 đã làm trên chuỗi nhánh `feat/m4-*` (chưa merge, chưa push). Kiểm thoát local đạt (M4-BRD mục 11): test theo vai trò và test biên xanh, gọi web hai chiều qua TURN ép relay, hủy lịch đóng phòng, không ghi hình, chặn LiveKit Cloud. FR-1304 đóng; FR-1301, FR-1303, FR-603 chưa đóng; ký duyệt chờ CSO + khoa.
- Phần còn lại sau thoát M4 (M4-BRD mục 9): FR-1303 bật cờ E2EE + kiểm "server không giải mã được" sau OQ-029 (đóng GAP-34; trước M8 — BR-45); kiểm staging của FR-1301 (media trong lãnh thổ VN, TURN/TLS) sau OQ-028/OQ-012 (D-24 của M4-BRD); đá người mất quyền khỏi phòng video theo HZ-51 — task/milestone theo OQ-093. FR-603 đóng khi FR-1301 và FR-1303 đóng.
- Phần còn lại ghi ở M4-L15 (có chủ): (1) kiểm tay bác sĩ web ↔ người chăm sóc trên app dev build, máy Android thật (iOS tùy chọn), kể cả ép relay và E2EE web ↔ app khi bật cờ — nhóm phát triển, khi có thiết bị; (2) kiểm thoát staging: media trong lãnh thổ VN, TURN/TLS, ép relay với cấu hình mạng thật (không phải NAT Docker Desktop) — CNTT BV + nhóm phát triển, sau OQ-028/OQ-012 (D-24); (3) trang phòng web cập nhật trạng thái khi lịch bị hủy lúc đang gọi — đề xuất, chờ PO + khoa; (4) câu hỏi mở OQ-094 (khóa idle trong cuộc gọi), OQ-095 (D-30), OQ-096 (outcome audit), OQ-029 (dạng khóa ADR-018), OQ-080 (`video_webhook_events`).

### M5 — Push + kênh dự phòng + ack/leo thang

- Task chi tiết: [M5-BRD](../docs/01-requirements/milestones/M5-BRD.md) 1.5 (27 task, L1…L20; gộp lát cắt triage server theo quyết định chủ dự án 2026-12-24). L15…L19 chỉ merge sau khi khoa đánh giá HZ-48…HZ-53 (OQ-003). **Trạng thái 2026-12-24:** xong phần mã không cần G1 (L1…L14), đã merge vào `develop`; nhóm B (L15…L19) có mã trên nhánh, chờ G1 mới merge; chưa thoát M5.
- Phần FR còn mở sau M5: nhắc thuốc (FR-1203, Must) và báo đổi/ngừng thuốc (FR-1208) — làm cùng lát cắt đơn thuốc; thông báo tin nhắn mới — lát cắt tin nhắn; cả hai chưa có mốc, PO xếp lịch; bộ luật triage có chữ ký + cache (FR-209) — M6.
- Expo Push/Web Push qua worker, payload không PHI · `DangerAlert.escalateAt` + bộ quét mỗi phút (ADR-012)
- `alert:ack` UI web/mobile · SMS/ZNS dự phòng (FR-1206) · `onCall` tạm thời (OQ-033)
- Chuyển tiếp từ M2-L4a (FR-1201): `POST /v1/auth/logout` của L4a chỉ thu hồi phiên và family refresh, **chưa xóa Expo push token**. Task FR-1201 mở rộng logout (và đổi tài khoản) để xóa push token theo SRS FR-1201; tới lúc đó thiết bị đã đăng xuất vẫn nhận push cho nhân viên (payload không PHI, không phải hazard mới).
- Chuyển tiếp từ M4-BRD (C-05, C-12): phần nhắc lịch của FR-602 (push FR-1201, nhắc cục bộ FR-1203) và consumer của `appointment.statusChanged.v1` (thông báo "bên còn lại" khi hủy/đổi lịch — HZ-66). M4 chỉ phát sự kiện qua outbox, không có consumer.
- Giá trị T + lịch trực (OQ-032) chặn dùng ngoài dev, không chặn code nhóm A (chủ dự án 2026-12-24). Thoát: cảnh báo Nguy hiểm tới nurse/doctor qua ≥ 1 kênh; ack/leo thang có test.

### Nghiệp vụ lõi — lát cắt dọc song song M2–M5

Triage server + bộ luật phiên bản (FR-209, ADR-013), hồ sơ, thuốc, lịch hẹn (làm ở M4 — [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md)), tin nhắn, ghép gan, liên kết/đồng ý — mỗi
lát cắt: contract → migration → endpoint → thay mock trong web/mobile. Thứ tự release chờ PO + BGĐ (OQ-005) và OQ-076.

### M6 — Ký duyệt lâm sàng & pháp lý (song song từ đầu, không phải code)

Bộ luật triage ký (`ruleset:approve`), DPIA (OQ-053), kết luận SaMD (OQ-052), hồ sơ ATTT cấp độ (OQ-013, chốt trước M2),
pentest, quy trình OCR + đồng ý `aiReading`, đánh giá xuyên biên giới Expo Push/EAS. Là cổng vào M8.

### M7 — UAT + ký duyệt lâm sàng

UAT 5 vai trò theo TEST-STRATEGY; bộ ca lâm sàng độc lập do khoa ký (cổng CI chuyển sang chặn); hazard log khoa ký.

### M8 — Thí điểm dữ liệu thật

Chỉ khi đủ "Điều kiện tiên quyết trước khi dùng dữ liệu thật" (BRD 13.2). Một nhóm điều trị, đo baseline BR-16/17/43.

### M9 — Go-live

Go/no-go BGĐ + khoa; helpdesk + bên nhận bàn giao vận hành sẵn sàng.

## Checkpoint

| Checkpoint               | Sau              | Điều kiện                                                                                                                                                                                                                |
| ------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CP1 Nền + cổng kiến trúc | T1–T3, E1        | kiểm tra local xanh; `openapi.json` ổn định; review 5 vai trò xong (2026-12-22); người duyệt xác nhận ADR-017 bản 1.12 trước F1                                                                                          |
| CP2 Dữ liệu              | F1, T4a, T4b, T5 | migration chạy bằng role owner; app role không UPDATE/DELETE được `audit_events`; test kiến trúc xanh với layout mới                                                                                                     |
| CP3 Lát cắt đầu          | T6a–T8           | login → TOTP → refresh → `GET /v1/patients` chỉ trả BN trong phạm vi; ngoài phạm vi theo OQ-083; audit ok + denied                                                                                                       |
| CP4 Thoát M1             | T9, S1, S2       | đủ điều kiện thoát M1 (BRD 13.2); S2 kết luận trước T9; một event mẫu đi đủ đường producer → outbox → relay → consumer idempotent; kết luận spike ghi ADR-008/ADR-015/OQ-009; người duyệt xem lại trước khi tách task M2 |

## Rủi ro và giảm thiểu

| Rủi ro                                                            | Ảnh hưởng         | Giảm thiểu                                                                                                             |
| ----------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| CNTT BV chưa cấp spec OCR                                         | Cao               | S1 chạy với `MockOcrAdapter` theo spec giả định; spike thật dời M3; FR-408 nhập tay là dự phòng                        |
| Vendor SMS/brandname trễ                                          | Cao (chặn M2 OTP) | Chọn vendor ở Sprint 0; M2 làm auth nhân viên trước, OTP sau; mock SMS trong dev                                       |
| BullMQ trên PG không đạt                                          | Trung bình        | S2 sớm; phương án pg-boss (ADR-008)                                                                                    |
| Logic lâm sàng lệch giữa core và api                              | Cao (an toàn BN)  | T2 dùng chung `@liver-care/core`, không chép công thức sang api                                                        |
| Chưa bật CI; commit chưa push thì chỉ có trên máy dev             | Trung bình        | Kiểm tra local trước commit; chủ repo push lên `origin` định kỳ (OQ-060)                                               |
| MoSCoW chưa duyệt → phạm vi M2–M5 trôi                            | Trung bình        | M1 không phụ thuộc OQ-076; tách task M2 chỉ sau khi duyệt                                                              |
| Ranh giới module bị vi phạm dần (import chéo, join bảng chéo)     | Trung bình        | Test kiến trúc E1 chạy trong `pnpm test`; review PR                                                                    |
| Nhất quán sau giữa module gây hiển thị lệch                       | Trung bình        | Việc cần đúng ngay (triage, quyền, audit) làm đồng bộ (ADR-017 §5); UI hiển thị "đang xử lý"                           |
| Một dev (bus factor 1) so với kế hoạch 7+ vai trò (RA-08)         | Cao               | Đưa vào OQ-001 cho BGĐ/nhà thầu; tài liệu + test giữ đủ để người mới tiếp nhận                                         |
| Đường cảnh báo Nguy hiểm bị ảnh hưởng bởi event bus (HZ-48…HZ-53) | Cao (an toàn BN)  | `DangerAlert` tạo đồng bộ; bộ quét `escalateAt` là nguồn chuẩn; dead-man switch worker (OQ-081, trước M5); chờ khoa ký |
| Node local < sàn engines (26.14 < 26.15)                          | Thấp              | `nvm use` (.nvmrc = 24)                                                                                                |

## Câu hỏi mở chặn kế hoạch

OQ-001/002/005 (đội, nhịp sprint, ngày), OQ-061 (store), OQ-076 (MoSCoW), OQ-009/023 (spec OCR), OQ-006 (SMS),
OQ-012 (phương án hạ tầng → staging), OQ-032 (T + lịch trực, trước M5), OQ-013 (cấp độ ATTT, trước M2),
OQ-077 (giới hạn thử TOTP, trước T6b), OQ-078 (lockout vs nhân viên trực), OQ-083 (403/404 ngoài phạm vi, trước T8),
OQ-079/080/081/082 (độ trễ cảnh báo, thời hạn lưu queue, dead-man switch, đối soát PITR).

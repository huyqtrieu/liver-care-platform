# Spec: M4-L15 — Kiểm tiêu chí thoát M4 — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 1 (tiêu chí thoát, cách kiểm (a)–(c)), mục 7 "L15";
SRS FR-1301…FR-1304, FR-601, FR-602; D-24, C-10, C-18; HZ-63…HZ-66; GAP-34…GAP-36.

## Thiết kế

- Không thêm code sản phẩm. Kiểm (a), (b) bằng test có sẵn của L1…L14 (`pnpm typecheck && pnpm test && pnpm lint`,
  `pnpm --filter @liver-care/api test:int` trên Postgres + Valkey riêng `-p m4test-int`).
- Test thêm: `apps/api/test/int/video-token.test.mjs` — token phòng không có `roomRecord`, `roomAdmin`, `roomCreate`,
  `roomList`, `ingressAdmin` (FR-1301 không ghi hình; FR-1304 ghi hình là P2).
- Kiểm tay (c) trên Docker Compose local (stack `-p m4test`, LiveKit profile `video` bind `127.0.0.1`), hai trang web
  (bác sĩ + điều dưỡng), dữ liệu tổng hợp: lịch tạo qua API L6 trong cửa sổ, đầu phòng (D-38), danh sách người trong
  phòng, gọi hai chiều với client ép relay (`iceTransportPolicy: 'relay'`, kiểm cặp ICE bằng `getStats`), hủy khi đang
  gọi → phòng đóng, token sau hủy bị từ chối, audit theo lịch hẹn. Trên Docker Desktop ép relay cần `NODE_IP` = IP
  container (cấu hình kiểm tạm, không commit; README ghi cách làm).
- Báo cáo thoát: M4-BRD mục 11 (đạt, chưa kiểm trên máy thật, staging, phát hiện, ký duyệt chờ CSO + khoa).
- Sổ: HAZARD-LOG chỉ cột biện pháp HZ-63…HZ-66 (trạng thái giữ); PROTOTYPE-GAPS GAP-34/35/36 không đóng; OPEN-QUESTIONS
  thêm OQ-094…OQ-096, gộp vào OQ-029 và OQ-080; `tasks/plan.md` M4 trạng thái + phần còn lại có chủ; mục lục
  `docs/README.md` (gồm sửa TEST-STRATEGY 1.4 → 1.5).

## Success Criteria

1. `pnpm typecheck && pnpm test && pnpm lint` xanh; `test:int` toàn bộ xanh.
2. Kiểm tay (c) phần web đạt kèm ép relay; ảnh `m4-shots/l15-*.png`.
3. M4-BRD 1.1, HAZARD-LOG 1.53, PROTOTYPE-GAPS 1.32, OPEN-QUESTIONS 1.22 có dòng lịch sử; không đổi trạng thái hazard,
   không đóng GAP gắn hazard.

## Out of Scope (Deferred)

Gọi web ↔ app trên máy thật (cần thiết bị + dev build); kiểm staging (lãnh thổ VN, TURN/TLS — OQ-028, D-24); bật E2EE
(OQ-029); sửa trang phòng web sau hủy (chờ PO + khoa); sửa SRS (BA).

# Spec: M4-L12 — ADR-018 đề xuất phân phối khóa E2EE video — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L12"; SRS FR-1303; D-15, D-18, D-19; OQ-029;
GAP-34; HZ-65.

## Thiết kế

- Chỉ tài liệu. ARCHITECTURE mục 10 thêm dòng ADR-018 vào sổ ADR và hồ sơ ADR-018 ở mục 10.1 theo template ADR:
  bối cảnh (FR-1303, LiveKit E2EE khóa chung), quyết định đề xuất (D-18), phương án khác (ECDH giữa client; khóa suy
  ra từ bí mật server; khóa gửi qua data channel LiveKit), mô hình đe dọa và tồn dư (người vận hành `apps/api` đọc
  được khóa; người bị thu hồi giữa cuộc gọi giữ khóa — OQ-093), cách kiểm "server không giải mã được".
- Trạng thái ADR-018: "Đề xuất — chờ OQ-029 (nhóm dự án)". OQ-029 giữ "Mở"; OPEN-QUESTIONS không sửa (tiêu chí không
  yêu cầu). HZ-65 và GAP-34 đã trỏ "đề xuất ADR-018" từ M4-BRD/L4 nên không sửa.
- Tên API LiveKit kiểm qua Context7 (2026-12-24): web `ExternalE2EEKeyProvider.setKey(string | ArrayBuffer)` (chuỗi →
  PBKDF2, `ArrayBuffer` → HKDF), worker `livekit-client/e2ee-worker`, tùy chọn `encryption` của `Room`,
  `room.setE2EEEnabled(true)`; mobile `useRNE2EEManager({ sharedKey })` → `{ e2eeManager, keyProvider }`,
  `RNKeyProvider.setSharedKey(string | Uint8Array)`.
- Luồng (e) bước 3 trỏ ADR-018. ARCHITECTURE 1.32 → 1.33; `docs/README.md` cập nhật phiên bản.

## Success Criteria

1. ARCHITECTURE mục 10 có ADR-018 đủ năm phần trên, trạng thái "Đề xuất — chờ OQ-029 (nhóm dự án)".
2. Không câu nào tuyên bố "server chỉ thấy ciphertext" đã được chứng minh (mọi lần xuất hiện đi kèm "chưa chứng minh").
3. ARCHITECTURE 1.33 + dòng lịch sử 2026-12-24; OQ-029 không đổi trạng thái.
4. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope (Deferred)

Code E2EE sau cờ (L13 API + web, L14 mobile); bảng lưu khóa và cách dọn (L13); kiểm web ↔ mobile suy ra cùng khóa
(`ArrayBuffer`/HKDF so với `Uint8Array` trên React Native — chưa kiểm, L14); kiểm "server không giải mã được" và đóng
GAP-34 (sau OQ-029).

# Spec: M4-L14 — E2EE sau cờ: mobile — V1

Status: implemented

Nguồn: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md) mục 7 "L14"; SRS FR-1303; ADR-018 (ARCHITECTURE mục 10,
1.35 — đề xuất, chờ OQ-029); D-15, D-18, D-28; HZ-65; GAP-34 (SRS deviation, không đóng). Phòng mobile từ M4-L11, khóa +
nhãn `VIDEO_E2EE_LABEL` từ M4-L13.

## Thiết kế

- Cờ do server quyết (D-15): app không có cờ riêng, chỉ theo trường `e2ee` của response token.
- Không có `e2ee`: `RoomStage` (native) render phòng như L11 — `LiveKitRoom` tự tạo `Room`, không nhãn, không key provider.
- Có `e2ee` (`RoomStage.native.tsx`, component `EncryptedCall`): `useRNE2EEManager({ sharedKey: e2ee.key })` của
  `@livekit/react-native` 3.1.0 (API thử nghiệm, `@experimental` trong mã SDK) trả `{ keyProvider, e2eeManager }`; tạo
  `new Room({ encryption: { e2eeManager } })` một lần; `keyProvider.setSharedKey(key)` rồi `room.setE2EEEnabled(true)`
  xong mới cho `LiveKitRoom` kết nối (`connect`), vì hook đặt khóa trong effect mà không báo xong. Lỗi bật mã hóa hoặc
  `onEncryptionError` → màn dự phòng như L11 (`onDropped`). Rời màn: `LiveKitRoom` ngắt phòng, hook `dispose` key provider.
- Khóa: chuỗi base64url đưa vào như passphrase — cùng dạng web L13 (ADR-018 bước 4). Khóa chỉ trong bộ nhớ (props/state của
  phiên gọi), không log, không `expo-secure-store`/AsyncStorage.
- Nhãn (D-28, HZ-65): `VIDEO_E2EE_LABEL` từ core (dùng chung với web), `Pill` + câu "khóa do máy chủ của bệnh viện cấp và
  lưu giữ", chỉ khi có `e2ee`. Không nói hay ngụ ý server không đọc được media. Câu chữ đề xuất, chờ PO + khoa + pháp chế.
- Expo web: `RoomStage.tsx` không đổi, vẫn màn dự phòng (bundle web không chứa phòng native hay nhãn).

## Đối chiếu suy khóa web ↔ mobile (đọc mã trong `node_modules`)

|                       | Web `livekit-client` 2.26.3 (`ExternalE2EEKeyProvider.setKey(string)`) | Mobile `@livekit/react-native` 3.1.0 → `@livekit/react-native-webrtc` 150.2.0 |
| --------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Byte passphrase       | `TextEncoder` UTF-8                                                    | `keyIsBase64: false` → Android `getBytes(UTF_8)`, iOS `NSUTF8StringEncoding`  |
| Suy khóa              | PBKDF2 SHA-256, 100000 vòng                                            | `keyDerivationAlgorithm` 0 = PBKDF2 (tham số trong libwebrtc nhị phân)        |
| Salt                  | `LKFrameEncryptionKey`                                                 | `LKFrameEncryptionKey` (mặc định `RNKeyProvider`)                             |
| Mã hóa                | AES-GCM, `keySize` 128                                                 | `kAesGcm`; `keySize` không truyền xuống native                                |
| Khóa chung / dung sai | `sharedKey: true`, `failureTolerance: -1`, `ratchetWindowSize: 0`      | `sharedKey: true`, `failureTolerance: -1`, `ratchetWindowSize: 16`            |

Kết luận: cùng byte, salt, thuật toán suy khóa và mã hóa → giữ phương án passphrase, không đổi code web. `ratchetWindowSize`
khác chỉ dùng khi giải mã lỗi; ADR không xoay khóa. Chưa xác minh: số vòng PBKDF2 và độ dài khóa 128 bit phía native
(libwebrtc `io.github.webrtc-sdk:android-prefixed:150.7871.04` / pod WebRTC-SDK là nhị phân).

## Success Criteria

1. `pnpm typecheck` (mobile gồm `RoomStage.native.tsx`), `pnpm test`, `pnpm lint` xanh.
2. `expo export --platform android` đóng gói được; `expo export --platform web` đóng gói được và bundle web không chứa
   `useRNE2EEManager` hay nhãn (đường dự phòng web không đổi — không có thay đổi hình ảnh nên không chụp ảnh).
3. HAZARD-LOG 1.37 (HZ-65 cột biện pháp; trạng thái giữ nguyên), PROTOTYPE-GAPS 1.23 (GAP-34 "code sau cờ đã có trên web
   và mobile; chờ OQ-029", không đóng), ARCHITECTURE 1.35 (ADR-018 đối chiếu suy khóa; trạng thái giữ nguyên); OQ-029 vẫn
   Mở. Ký duyệt chờ CSO + khoa; nhãn chờ pháp chế.
4. **Chưa kiểm trên máy thật:** cuộc gọi E2EE app ↔ web (kiểm tay khi có thiết bị + dev build), và cờ tắt trên máy thật như L11.

## Out of Scope (Deferred)

Kiểm "server không giải mã được" với client thứ ba không có khóa (GAP-34, sau OQ-029); xoay khóa khi gỡ người (OQ-093,
HZ-51); bật cờ ngoài dev/test (OQ-029); app nhân viên (vẫn mock, FR-1704).

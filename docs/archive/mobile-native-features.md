> **Lưu trữ — không dùng để triển khai.** Chuẩn hiện hành: ARCHITECTURE (ADR), TECH-STACK, SRS.

# Research: 3 feature native cho mobile (Notification, Upload, Video Call) + Boilerplate Expo

> **Ghi chú cập nhật 2026-12-22:** liên kết tới mã nguồn đã đổi sang đường dẫn tương đối; token video do NestJS API cấp tại `POST /v1/appointments/{aid}/video-token` (TTL = min(2 giờ, hết cửa sổ vào phòng + 60 phút) — đề xuất, SRS Phụ lục 6.8).
> **Ghi chú audit đa vai trò vòng 1 (2026-12-22) — thay thế nội dung tương ứng bên dưới; chuẩn là [`docs/02-architecture/TECH-STACK.md`](../02-architecture/TECH-STACK.md) 1.2 và [`docs/02-architecture/DEPLOYMENT.md`](../02-architecture/DEPLOYMENT.md) 1.2:** (1) Video dùng **LiveKit self-host trong nước ngay từ V1** + TURN tự host — **không dùng LiveKit Cloud Singapore** (đoạn "Dùng LiveKit Cloud cho MVP" ở mục video đã bị thay thế); cửa sổ vào phòng 10 phút trước / 60 phút sau. (2) Expo Push Service chuyển tiếp qua **FCM/APNs** → thuộc danh sách đánh giá xuyên biên giới; payload không chứa dữ liệu sức khỏe, thông báo màn hình khóa ẩn nội dung nhạy cảm (NFR-019). (3) Upload dùng **presigned POST policy** có `content-length-range` (thay presigned PUT).
>
> **Ghi chú audit đa vai trò vòng 2 (2026-12-22) — chuẩn là [`docs/02-architecture/TECH-STACK.md`](../02-architecture/TECH-STACK.md) 1.3 và [`docs/02-architecture/DEPLOYMENT.md`](../02-architecture/DEPLOYMENT.md) 1.3:** (1) Số liệu giá/gói LiveKit Cloud trong bảng mục 5.1 **đã gỡ** (lỗi thời, V1 không dùng LiveKit Cloud); chi phí video self-host cần báo giá (OQ-005, OQ-028). (2) **OTA (EAS Update) theo NFR-066**: bật code signing (khóa do BV giữ), chính sách `runtimeVersion`, phát hành theo giai đoạn + rollback; thay đổi nội dung an toàn (thông điệp cảnh báo, hướng dẫn khẩn cấp) cần CSO ký; **logic triage không nằm trong OTA** (server là chuẩn — FR-209) — chi tiết DEPLOYMENT 1.3 mục 9.7. (3) Khóa ký store, chứng chỉ APNs, service account FCM thuộc **tài khoản đứng tên BV**, ghi vào sổ đăng ký bí mật (DEPLOYMENT mục 10.5). (4) Câu hỏi mở chỉ theo [`docs/decisions/OPEN-QUESTIONS.md`](../decisions/OPEN-QUESTIONS.md) (OQ-xxx).
>
> Ngày: 19/12/2026 · Áp dụng cho: `apps/mobile` (Expo SDK 58, React Native 0.88.2, Expo Router + Tamagui)
> Phạm vi: người bệnh/cha mẹ/người chăm sóc + điều dưỡng/bác sĩ đi buồng; backend NestJS tại `apps/api`.

---

## 1. Tóm tắt khuyến nghị

| Feature | Khuyến nghị chính | Lý do |
| --- | --- | --- |
| **Notification** | `expo-notifications` (~58.1.12): local scheduled cho **nhắc uống thuốc + nhắc lịch hẹn**; remote push qua **Expo Push Service** (backend NestJS gửi bằng `expo-server-sdk`) cho **kết quả đã duyệt, tin nhắn, thay đổi lịch**. | Miễn phí, 1 API cho cả iOS/Android, không phải tự quản APNs/FCM. Chưa cần FCM trực tiếp ở giai đoạn MVP. |
| **Upload file** | Giữ `expo-image-picker` (đã có) + thêm `expo-document-picker` (PDF), `expo-image-manipulator` (nén/resize), upload bằng **`file.upload()` của `expo-file-system` (API mới)** → **presigned S3 PUT** do NestJS cấp. | API `uploadAsync` cũ đã deprecated; presigned URL tránh nghẽn băng thông API và là chuẩn cho tài liệu y tế nhiều trang. |
| **Video call** | **LiveKit** (`@livekit/react-native` 3.1.x + Expo plugin, nền `react-native-webrtc` 155.x) chạy trên **dev build**; NestJS cấp room token (`livekit-server-sdk`). MVP 1:1 bác sĩ–gia đình; lộ trình mở rộng cuộc gọi nhóm + CallKit. | Hỗ trợ Expo/New Architecture đầy đủ, SFU, E2EE, self-host được trong nước (V1 self-host — không dùng LiveKit Cloud); Jitsi RN SDK (13.x) kẹt ở RN 0.85.2, không dùng được với SDK 58 (RN 0.88.2). |
| **Boilerplate** | Dev build với `expo-dev-client` + EAS Build/Update; tách `src/features/*` cho các module native (để isolate khi chạy Expo Go); env theo `EXPO_PUBLIC_*` + EAS secrets. | Hiện app chưa có `android.package`/`ios.bundleIdentifier` và `extra.eas.projectId` — bắt buộc cho push token và EAS Build. |

**Nguyên tắc xuyên suốt:** cả 3 feature đều cần **dev build (expo-dev-client)** — Expo Go chỉ chứa module native có sẵn. Với app này (dùng CNG, chưa có thư mục `ios/`/`android/`), mọi lib native thêm vào đều phải đi qua config plugin + build lại binary.

---

## 2. Ràng buộc hiện trạng

### 2.1. Stack hiện tại (`apps/mobile/package.json`)

- **Expo SDK 58** (`expo ~58.1.3`), **React Native 0.88.2**, React 19.3.0, Hermes.
- **New Architecture bắt buộc**: từ SDK 55 trở đi New Architecture (Fabric + TurboModules) luôn bật và **không thể tắt** — bất kỳ lib native nào phải tương thích New Arch ([docs.expo.dev/guides/new-architecture](https://docs.expo.dev/guides/new-architecture/)).
- Các `expo-*` đã có: `expo-image-picker ~58.0.10`, `expo-linking`, `expo-router ~58.1.0`, `expo-splash-screen`, `expo-image ~58.0.19`, `expo-constants`, `expo-device ~58.0.5`, `expo-web-browser`, `expo-system-ui`, `expo-symbols`, `expo-font`, `expo-glass-effect`, `@expo/ui ~58.1.2`; UI: Tamagui 3.3.3, `react-native-reanimated` 4.7.1, `react-native-gesture-handler` 3.3.0.
- `app.json`: plugins hiện có `expo-router`, `expo-splash-screen`, `expo-image-picker` (đã khai chuỗi permission tiếng Việt cho ảnh/camera); `experiments.typedRoutes + reactCompiler` bật. **Chưa có** `android.package`, `ios.bundleIdentifier`, `extra.eas.projectId`.

### 2.2. Giới hạn Expo Go

- Expo Go **chỉ chạy được module native đã bundle sẵn**. `expo-file-system`, `expo-document-picker`, `expo-image-manipulator`, `expo-notifications` (local) có sẵn trong Expo Go; **push remote không hoạt động trên Expo Go Android từ SDK 53**, và mọi SDK video call (WebRTC/Agora/LiveKit) đều không có trong Expo Go → bắt buộc dev build ([docs.expo.dev/versions/v58.0.0/sdk/notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/), [docs.expo.dev/develop/development-builds](https://docs.expo.dev/develop/development-builds/introduction/)).
- Vì repo dùng Continuous Native Generation (không có `ios/`/`android/`), native config chỉ được sửa qua **config plugin trong `app.json`** — không sửa tay thư mục native ([AGENTS.md của apps/mobile](../../apps/mobile/AGENTS.md)).

### 2.3. Cấu trúc code hiện tại

- Routes: `src/app/` — `login/*` (OTP, chọn hồ sơ), `patient/*` (thuốc, lịch hẹn, hồ sơ, tài liệu, triệu chứng, tin nhắn), `staff/*` (patients, lịch hẹn, tin nhắn, quét), `video-call/[id].tsx` (**hiện chỉ là UI demo camera, chưa có media thật** — comment trong file: *"call UI only, no media"*).
- `src/lib/`: trộn cả component (`Page`, `ScanFlow`, `OtpInput`, `ApptRow`…) lẫn util thuần (`pickPhotos.ts`, `session.ts`, `who.ts`).
- `pickPhotos.ts`: dùng `launchImageLibraryAsync`/`launchCameraAsync` với `allowsMultipleSelection + selectionLimit + quality 0.7`; `ScanFlow.tsx` đã có luồng **chụp nhiều trang giấy xét nghiệm** (MAX_PAGES = 20, ngưỡng cảnh báo ảnh nhỏ 1000px) — tận dụng làm nền cho feature upload đa trang.
- `packages/ui` (`@liver-care/ui`): design tokens Tamagui (palette `#2563EB`, theme `care` xanh lá cho người bệnh); `packages/core` (`@liver-care/core`): `api`, `session` (hiện là mock in-memory `auth.set/get` — cần thay bằng token thật khi nối backend).
- Backend: **NestJS 11** tại `apps/api` (hiện mới là skeleton).

---

## 3. Notification

### 3.1. Các thành phần

**A. Local scheduled (không cần backend, hoạt động trong Expo Go):**
- `Notifications.scheduleNotificationAsync()` với trigger thời gian (TIME_INTERVAL, DAILY, CALENDAR) — phù hợp **nhắc uống thuốc theo lịch** và **nhắc lịch tái khám** ngay cả khi offline.
- Cần `setNotificationHandler()` để quy định hành vi foreground (show banner, sound, badge), và tạo **Android channel** trước khi xin quyền ([docs v58 notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)).
- **Quyền:** Android 13+ yêu cầu runtime permission `POST_NOTIFICATIONS` — gọi `requestPermissionsAsync()` (theo docs, phải `setNotificationChannelAsync` trước thì prompt mới hiện); iOS xin qua `requestPermissionsAsync` (alert/badge/sound). Khai chuỗi lý do tiếng Việt trong config plugin/`ios.infoPlist`.
- Lưu ý SDK 58: trên **debug build**, mở app từ push có thể làm splash screen không hiển thị đúng (~70% lần) — test luồng launch-from-push trên **release build** ([known issue trong docs](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/#known-issues-)).

**B. Remote push — 3 phương án:**

| Tiêu chí | Expo Push Service | FCM/APNs trực tiếp (custom) | FCM qua react-native-firebase |
| --- | --- | --- | --- |
| Setup | Nhẹ nhất: chỉ cần `extra.eas.projectId` + credentials trên EAS | Nặng: tự quản FCM v1 HTTP API + APNs token/key từng thiết bị | Cần `google-services.json`, dev build, thêm nhiều config native |
| Chi phí | **Miễn phí**, giới hạn **600 msg/giây/project**; **không có SLA** | Miễn phí, tự chịu SLA | Miễn phí |
| Backend NestJS | `expo-server-sdk` (chính thức) hoặc fetch `POST https://exp.host/--/api/v2/push/send` | Tự implement FCM v1 + APNs HTTP/2 | `@react-native-firebase/messaging` + FCM admin SDK |
| Kiểm soát payload/tính năng | Đủ cho MVP (title/body/data/sound/badge/channel) | Đầy đủ FCM/APNs | Đầy đủ FCM; iOS vẫn cần APNs riêng |
| Rủi ro khóa vendor | Token `ExponentPushToken[...]` gắn với Expo | Không | Không |

Nguồn: [docs.expo.dev/push-notifications/sending-notifications](https://docs.expo.dev/push-notifications/sending-notifications/), [docs.expo.dev/push-notifications/faq](https://docs.expo.dev/push-notifications/faq/), [docs.expo.dev/push-notifications/sending-notifications-custom](https://docs.expo.dev/push-notifications/sending-notifications-custom/).

### 3.2. Cách backend NestJS gửi (Expo Push Service)

1. Mobile: `getExpoPushTokenAsync({ projectId })` (projectId lấy từ `Constants.expoConfig.extra.eas.projectId`) → gửi token + deviceId + userId lên API lưu DB (xóa khi đăng xuất/đổi tài khoản).
2. NestJS: dùng **`expo-server-sdk`** (throttle + gzip + max 6 connection tự động) hoặc gọi trực tiếp `POST https://exp.host/--/api/v2/push/send` (hiện **không yêu cầu auth**), batch tối đa **100 message/request** cùng project.
3. Xử lý **push tickets → push receipts** (kiểm tra receipt ~15 phút sau khi gửi; receipt tồn tại 24h): xử lý `DeviceNotRegistered` bằng cách xóa token khỏi DB; retry với exponential backoff cho 429/5xx.
4. Credentials: **iOS cần APNs key** (tải lên qua `eas credentials`); **Android mặc định đi qua FCM của Expo** — không cần `google-services.json` cho luồng này.
5. **Riêng tư y tế:** chỉ gửi `data` không chứa thông tin bệnh nhân trong payload (title/body chung chung như *"Kết quả mới đã được duyệt"*); app nhận push → gọi API có xác thực để lấy nội dung thật.

### 3.3. Khuyến nghị cho 3 nhu cầu

- **Nhắc thuốc:** local scheduled trên thiết bị (dữ liệu lịch thuốc đồng bộ từ backend khi app mở); push chỉ làm kênh dự phòng.
- **Cảnh báo kết quả đã duyệt / thay đổi lịch hẹn:** push remote qua Expo Push Service, do NestJS gửi khi trạng thái đổi.
- **Tin nhắn:** push "data-only" (không hiện nội dung nhạy cảm trong notification) + app fetch nội dung khi mở/tap; deep-link bằng `data.url` → `expo-router` (`expo-linking` đã có).
- **Lộ trình:** Expo Push Service cho MVP → nếu sau này cần tính năng FCM chuyên sâu hoặc yêu cầu pháp lý bắt buộc tự quản, chuyển sang FCM/APNs trực tiếp (có lối đi chính thức trong docs, không phải viết lại client).

---

## 4. Upload file

### 4.1. Các lib

- **Chọn ảnh:** `expo-image-picker ~58.0.10` (đã cài — multi-select, `selectionLimit`, `quality`) cho chụp/chọn ảnh xét nghiệm, triệu chứng.
- **Chọn PDF/tài liệu:** `expo-document-picker ~58.0.5` — `getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true })`; **bắt buộc `copyToCacheDirectory: true`** để đọc file ngay sau khi chọn ([docs v58 document-picker](https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/)).
- **Nén/resize ảnh:** `expo-image-manipulator ~58.0.16` — **API mới chainable**: `ImageManipulator.manipulate(uri).resize({ width }).renderAsync()` → `saveAsync({ format: JPEG, compress: 0.7 })` (API cũ `manipulateAsync` đã deprecated) ([docs v58 imagemanipulator](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/)).
- **Upload:** `expo-file-system ~58.0.18` — **API mới** `File`/`Directory`/`Paths`; method upload là **`file.upload(url, options)`**:
  - `uploadType: UploadType.BINARY_CONTENT` (gửi file thô — dùng cho **presigned S3 PUT**) hoặc `UploadType.MULTIPART` (FormData — dùng khi gửi thẳng lên NestJS);
  - `httpMethod: 'POST' | 'PUT' | 'PATCH'`, `headers`, `mimeType`, `parameters`, `fieldName`, `onProgress` (%), `signal` (AbortController), `sessionType: 'background'` (iOS tiếp tục upload khi app bị suspend);
  - `file.createUploadTask(url, options)` để tạo task trì hoãn/chạy sau;
  - ⚠️ API cũ `FileSystem.uploadAsync()` **đã deprecated và sẽ throw** — phải import từ `expo-file-system/legacy`; ⚠️ trên iOS cần **58.0.16+** khi gọi `file.upload()` (bản cũ hơn có thể crash khi upload bắt đầu).
  - Thay thế cho file nhỏ: `expo/fetch` (hỗ trợ streaming, `FormData` với instance `File`).
  ([docs v58 filesystem](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/), [blog Expo File System SDK 54](https://expo.dev/blog/expo-file-system))

### 4.2. Hai kiến trúc upload

| | A. Presigned S3 (khuyến nghị) | B. Multipart thẳng lên NestJS |
| --- | --- | --- |
| Luồng | Mobile → NestJS cấp presigned URL (PUT, hết hạn 60 giây) → mobile `file.upload(url, { httpMethod: 'PUT', uploadType: BINARY_CONTENT, headers: {'Content-Type': mime} })` → S3 → báo NestJS hoàn tất | Mobile → `file.upload('/api/uploads', { uploadType: MULTIPART, fieldName: 'file', headers: {Authorization} })` → NestJS (multer) lưu storage |
| Ưu | Không nghẽn API, không giới hạn body proxy, tách biệt storage, sẵn sàng scale | Đơn giản, 1 request, dễ audit ngay |
| Nhược | Thêm endpoint cấp URL; phải validate content-type/size phía S3 policy | Tốn băng thông/CPU API, giới hạn size qua proxy, khó resume |
| Khi nào dùng | Production (đặc biệt tài liệu y tế nhiều trang) | MVP nội bộ hoặc file nhỏ (< 10 MB) |

**Khuyến nghị:** đi thẳng presigned S3 ngay từ MVP vì app này có luồng **đa trang giấy xét nghiệm (tối đa 20 trang/ScanFlow)** — tránh phải refactor sau.

### 4.3. Luồng đa trang tài liệu (tái sử dụng `ScanFlow.tsx`)

1. `takePage()`/`pickPages()` (đã có trong `pickPhotos.ts`) → danh sách `PageShot[]` theo thứ tự chọn.
2. Mỗi trang: resize (cạnh dài ≤ ~2400px, JPEG quality 0.7) bằng `expo-image-manipulator`; cảnh báo trang < 1000px (logic `SMALL_PX` đã có).
3. Upload song song tối đa 3–4 trang, hiện `onProgress` từng trang; retry trang lỗi (dùng `AbortController` cho cancel).
4. Upload xong → tạo record tài liệu với **danh sách trang đã sắp thứ tự** (đừng để thứ tự phụ thuộc vào thời điểm upload xong).
5. Dọn `Paths.cache` sau khi thành công (picker copy vào cache).
6. Xem lại: tải PDF/ảnh qua **signed GET URL** (bucket private) hoặc `File.downloadFileAsync` + `file.preview()` (Quick Look iOS / app xem file Android).

### 4.4. Giới hạn nền tảng & bảo mật

- **iOS:** giới hạn số ảnh chọn nhiều, ảnh HEIC cần chuyển JPEG khi xử lý; không lưu trực tiếp vào thư viện ảnh nếu không cần (EXIF đã tắt mặc định trong picker).
- **Android:** URI `content://` cần `copyToCacheDirectory`; file từ SAF có thể không đọc được ở chế độ `ReadWrite`.
- **Bảo mật (bắt buộc với dữ liệu y tế):** presigned URL chỉ cho phép đúng key + `Content-Type` + giới hạn `Content-Length`; key object là UUID ngẫu nhiên (không dùng tên file gốc); **không nhúng khóa AWS vào app**; validate + quét virus phía server trước khi duyệt tài liệu; token người dùng lưu trong `expo-secure-store` (không phải AsyncStorage); audit log mọi thao tác xem/tải tài liệu.

---

## 5. Video call

### 5.1. Bảng so sánh (trạng thái 2026, Expo SDK 58 / New Architecture)

| Tiêu chí | **LiveKit RN SDK** | Agora RN SDK | Jitsi RN SDK | react-native-webrtc (thô) | WebView nhúng (Jitsi/LiveKit) |
| --- | --- | --- | --- | --- | --- |
| Phiên bản hiện tại | `@livekit/react-native` **3.1.0** (+ `@livekit/react-native-webrtc`, plugin `@livekit/react-native-expo-plugin` ≥ 1.1.0) | `react-native-agora` **4.6.2** | `@jitsi/react-native-sdk` **13.3.0** (10/2026) | **155.0.2** (12/2026) | — |
| Expo / New Arch | ✅ Expo plugin chính thức (prebuild thêm podspec source), dev build; New Arch hỗ trợ | ✅ Có hướng dẫn Expo + dev-client; repo có ví dụ New Arch | ⚠️ **13.0.0 dựa trên RN 0.85.2** → xung đột với RN 0.88.2 của SDK 58; lịch sử luôn chậm chân | ✅ New Arch từ 118.x; cần `@config-plugins/react-native-webrtc` + dev build | ✅ chạy cả trong Expo Go (PoC) |
| Kiến trúc | SFU (V1: self-host OSS trong nước) | SD-RTN (Agora Cloud) | SFU (Jitsi server) | P2P — tự dựng signaling/STUN/TURN | SFU qua web |
| Chi phí | Self-host: VM + băng thông — cần báo giá (OQ-028) *(giá gói Cloud đã gỡ — audit vòng 2)* | Theo gói vendor (không khảo sát lại) | Miễn phí nếu self-host (nặng vận hành); meet.jit.si dùng chung | Không có phí dịch vụ (chỉ hạ tầng TURN của mình) | Phụ thuộc server nhúng |
| Bảo mật | E2EE có sẵn; self-host trong nước nên media không rời VN | Mã hóa riêng của Agora | Self-host kiểm soát hoàn toàn | Tự chịu trách nhiệm | Phụ thuộc nhà cung cấp |
| Tích hợp token | NestJS cấp token bằng `livekit-server-sdk` (chuẩn, khóa ngắn hạn) | NestJS tính token bằng App ID + App Certificate | Không có khái niệm token room; cấu hình URL room | Tự thiết kế | Tự cấp |
| UI | Tự dựng với `LiveKitRoom`/`useTracks`/`VideoTrack` → **ăn khớp Tamagui/`@liver-care/ui`** | Tự dựng view qua `RtcSurfaceView` | **UI JitsiMeetView đóng gói sẵn** — khó tùy biến thương hiệu/design | Tự dựng `RTCView` | WebView — không phải native |
| Hạn chế | Mới hơn Agora ở mảng RN; không có CallKit sẵn (thêm `react-native-callkeep` nếu cần) | Vendor lock-in; giao thức riêng | **Không tương thích SDK 58 hiện tại**; UI kém linh hoạt; 16KB page size từng là vấn đề | Phải tự làm mọi thứ (SFU, TURN, reconnect, room) | Không chuông CallKit, chất lượng/âm thanh kém, không background tin cậy |

Nguồn: [LiveKit Expo quickstart](https://docs.livekit.io/home/quickstarts/expo.md), [LiveKit client-sdk-react-native](https://github.com/livekit/client-sdk-react-native), [LiveKit self-hosting](https://docs.livekit.io/transport/self-hosting/vm/), [react-native-webrtc 155.0.2](https://github.com/react-native-webrtc/react-native-webrtc/releases/tag/155.0.2), [Agora RN SDK](https://github.com/agoraio-extensions/react-native-agora), [Agora free minutes](https://docs.agora.io/en/api-reference/faq/account/billing_free), [@jitsi/react-native-sdk versions](https://security.snyk.io/package/npm/@jitsi%2Freact-native-sdk), [Jitsi community: 13.0.0 dùng RN 0.85.2](https://community.jitsi.org/t/screen-freezing-for-2-minutes-on-initial-mount-or-when-participant-joins-the-first-time/142394/2), [Jitsi community: chưa hỗ trợ RN mới](https://community.jitsi.org/t/ios-stuck-on-connecting-you-to-your-meeting-and-android-gradle-sync-failing-jitsi-sdk-not-found-in-react-native-0-79/141359/8).

### 5.2. Khuyến nghị: LiveKit cho MVP 1:1

- **Cài đặt:** `npx expo install @livekit/react-native @livekit/react-native-webrtc @livekit/react-native-expo-plugin @config-plugins/react-native-webrtc livekit-client` → thêm plugin vào `app.json` (plugin ≥ 1.1.0 tự thêm podspec source cho `LiveKitWebRTC` khi prebuild, không cần sửa Podfile tay).
- **Quyền camera/mic:** plugin webrtc khai Android permissions (`CAMERA`, `RECORD_AUDIO`); iOS cần `NSCameraUsageDescription`/`NSMicrophoneUsageDescription` bằng tiếng Việt qua `ios.infoPlist` (CNG merge tự động). Xin quyền runtime trước khi vào phòng (điều dưỡng đã quen flow từ `pickPhotos.ts`).
- **Luồng room:** NestJS tạo room **mỗi buổi khám một room** (id = `appointment.id`, kiểm tra quyền `video:join` như mock API hiện tại), cấp token ngắn hạn theo vai (bác sĩ/điều dưỡng vs gia đình) bằng `livekit-server-sdk`. Screen `video-call/[id].tsx` hiện có sẵn waiting room + control UI — chỉ việc thay phần "demo camera" bằng `LiveKitRoom` + `useTracks` + `VideoTrack`, giữ nguyên design Tamagui.
- ~~Dùng LiveKit Cloud cho MVP~~ — **đã thay thế**: self-host `livekit/livekit` OSS + TURN trong nước ngay từ V1 (cùng client SDK, không đổi code).
- **Vì sao không chọn các phương án khác:** Jitsi RN SDK kẹt RN 0.85.2 (xung đột SDK 58) và UI đóng gói khó tùy biến; Agora là lựa chọn thay thế tốt (mạng SD-RTN mạnh ở mạng yếu, 10k phút free) nhưng vendor lock-in và token riêng; WebRTC thô quá nhiều việc hạ tầng; WebView chỉ dùng làm bản PoC chạy trên Expo Go trước khi có dev build.

### 5.3. Lộ trình

1. **P0 – MVP:** dev build + LiveKit 1:1 trong `video-call/[id]` (join room theo appointment, bật/tắt cam/mic, tự nhìn thấy mình, chờ bác sĩ, báo trạng thái kết nối, reconnect).
2. **P1:** cuộc gọi nhóm nhỏ (gia đình nhiều thiết bị cùng vào), mute-from-server, đếm giờ khám, log chất lượng (`Room` events) để đo đạc mạng bệnh viện.
3. **P2:** chuông khi bác sĩ gọi tới — push notification "data-only" + CallKit/ConnectionService qua `react-native-callkeep` (cần thêm config native + `voip` background mode trên iOS); ghi hình buổi khám (LiveKit Egress, có phí transcode) nếu pháp lý cho phép.

---

## 6. Boilerplate mobile đề xuất

### 6.1. Cây thư mục

```
apps/mobile/
├── app.json / app.config.ts      # config app + config plugin (CNG)
├── eas.json                      # profiles: development | preview | production
├── .env / .env.development / .env.production   # EXPO_PUBLIC_* (không commit .env)
├── src/
│   ├── app/                      # CHỈ routes (expo-router) — không để component/hook ở đây
│   │   ├── _layout.tsx           # providers (Tamagui, font, NotificationHandler, deep-link)
│   │   ├── index.tsx
│   │   ├── login/  patient/  staff/  video-call/[id].tsx
│   ├── features/                 # module theo domain, isolate native lib
│   │   ├── notifications/        #   permissions.ts, register.ts, scheduleMeds.ts, handler.ts
│   │   ├── uploads/              #   pickDocuments.ts, compress.ts, presign.ts, uploadPages.ts
│   │   └── calls/                #   livekit.ts (registerGlobals, connectRoom), permissions.ts
│   ├── components/               # UI dùng @liver-care/ui (dời dần các file .tsx khỏi src/lib)
│   ├── hooks/
│   ├── lib/                      # util thuần TS: apiClient, session, env, who, format
│   └── constants/                # route names, notification channel ids, giới hạn upload…
├── assets/images/
└── package.json
```

### 6.2. Convention

- **Màn hình mỏng:** screen trong `src/app` chỉ ghép component từ `@liver-care/ui` + `src/components`; logic domain ở `packages/core` (như `api`, `can` hiện tại); logic native (quyền, token, upload) trong `src/features/*`.
- **Isolate native module khỏi Expo Go:** mỗi feature native export 1 entry; nơi dùng gọi qua dynamic import + fallback UI "cần bản dev build" khi module không tồn tại (giữ Expo Go dùng được cho demo local-notification/picker).
- **Session thật:** thay mock `auth` trong `packages/core/src/session.ts` bằng token lưu **`expo-secure-store`** (mobile) — không dùng AsyncStorage cho token.
- **Env:** client chỉ dùng `EXPO_PUBLIC_*` (không bí mật: API origin, LiveKit URL…); bí mật (APNs, S3 policy key, LiveKit key) nằm ở **backend/EAS secrets** (tài khoản đứng tên BV, ghi vào sổ đăng ký bí mật), không bao giờ vào bundle mobile. Thêm `extra.eas.projectId` vào `app.json` (cần cho push token + EAS Update).
- **Dev build workflow:** `npx expo install expo-dev-client` → `eas build --profile development` (hoặc `npx expo run:ios|android`) → cài dev client lên máy → `npx expo start --dev-client`. Mỗi lần thêm lib native mới phải **rebuild dev client**.
- **EAS Build/Update:** `eas.json` 3 profile — `development` (dev-client, debuggable), `preview` (internal, như production), `production` (store). EAS Update cho OTA theo channel (`production`/`staging`), bật `runtimeVersion` policy; dùng cho bản vá UI — **không** vá được native module (phải build binary mới). Quản trị OTA theo NFR-066 (audit vòng 2): code signing, phát hành theo giai đoạn + rollback, CSO ký khi đổi nội dung an toàn; logic triage không đi qua OTA.

---

## 7. Danh sách lib & phiên bản cần thêm

| Package | Phiên bản (SDK 58) | Mục đích | Ghi chú |
| --- | --- | --- | --- |
| `expo-notifications` | `~58.1.12` | Local + push | Cần dev build cho push Android; cấu hình plugin + credentials |
| `expo-file-system` | `~58.0.18` | Upload/download/preview file | Dùng API mới `File.upload()`; iOS cần ≥ 58.0.16 |
| `expo-document-picker` | `~58.0.5` | Chọn PDF | `copyToCacheDirectory: true` |
| `expo-image-manipulator` | `~58.0.16` | Nén/resize ảnh | API mới `ImageManipulator.manipulate()` |
| `expo-dev-client` | (theo SDK, `npx expo install`) | Dev build | Bắt buộc cho mọi module native |
| `expo-updates` | (theo SDK, `npx expo install`) | EAS Update (OTA) | Không vá được native code |
| `expo-secure-store` | (theo SDK, `npx expo install`) | Lưu token/auth | Thay mock session |
| `@livekit/react-native` | `3.1.0` | Video call (client) | + `@livekit/react-native-webrtc` |
| `@livekit/react-native-expo-plugin` | ≥ `1.1.0` | Config plugin cho LiveKit | Tự thêm podspec source khi prebuild |
| `livekit-client` | mới nhất | Room model (JS) | Cài chung theo quickstart |
| `@config-plugins/react-native-webrtc` | mới nhất | Config plugin WebRTC | Quyền camera/mic |
| `react-native-webrtc` | `155.x` | Native WebRTC (nền LiveKit) | Được lắp transitively bởi LiveKit fork |
| `expo-server-sdk` | mới nhất | **Backend** NestJS gửi push | Throttle/retry tự động |
| `livekit-server-sdk` | mới nhất | **Backend** NestJS cấp room token | — |
| *(giai đoạn sau)* `react-native-callkeep` | mới nhất | CallKit/chuông | P2 lộ trình video call |

> Mọi package Expo: cài bằng `npx expo install <pkg>` để khớp phiên bản SDK 58 (không `npm add` trực tiếp). Chạy `npx expo-doctor` sau khi thêm.

---

## 8. Nguồn tham khảo

**Expo SDK 58 (docs chính thức):**
- [expo-notifications v58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)
- [expo-file-system v58](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/)
- [expo-document-picker v58](https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/)
- [expo-image-manipulator v58](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/)
- [Expo File System upgrade blog (SDK 54)](https://expo.dev/blog/expo-file-system)
- [New Architecture guide — SDK 55+ bắt buộc](https://docs.expo.dev/guides/new-architecture/)
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [EAS Build/Update](https://docs.expo.dev/eas/)
- [Environment variables](https://docs.expo.dev/guides/environment-variables/)

**Push:**
- [Send notifications with Expo Push Service](https://docs.expo.dev/push-notifications/sending-notifications/)
- [Push notifications FAQ (chi phí/giới hạn)](https://docs.expo.dev/push-notifications/faq/)
- [Push setup (projectId, credentials)](https://docs.expo.dev/push-notifications/push-notifications-setup/)
- [Send with FCM/APNs trực tiếp](https://docs.expo.dev/push-notifications/sending-notifications-custom/)
- [Expo pricing (EAS plans)](https://expo.dev/pricing)

**Video call:**
- [LiveKit Expo quickstart](https://docs.livekit.io/home/quickstarts/expo.md)
- [LiveKit client-sdk-react-native (README)](https://github.com/livekit/client-sdk-react-native)
- [@livekit/react-native 3.1.0 (npm)](https://www.npmjs.com/package/@livekit/react-native/v/3.1.0)
- [LiveKit Cloud pricing](https://livekit.com/pricing), [LiveKit Cloud regions](https://docs.livekit.io/deploy/admin/regions/endpoints/) — lịch sử, V1 không dùng LiveKit Cloud
- [react-native-webrtc release 155.0.2](https://github.com/react-native-webrtc/react-native-webrtc/releases/tag/155.0.2)
- [react-native-agora (Agora RN SDK)](https://github.com/agoraio-extensions/react-native-agora)
- [Agora 10.000 phút free/tháng](https://docs.agora.io/en/api-reference/faq/account/billing_free)
- [@jitsi/react-native-sdk versions (13.3.0, 10/2026)](https://security.snyk.io/package/npm/@jitsi%2Freact-native-sdk)
- [Jitsi community — RN SDK 13.0.0 dùng RN 0.85.2 + New Arch](https://community.jitsi.org/t/screen-freezing-for-2-minutes-on-initial-mount-or-when-participant-joins-the-first-time/142394/2)
- [Jitsi community — SDK chưa hỗ trợ RN mới (0.79)](https://community.jitsi.org/t/ios-stuck-on-connecting-you-to-your-meeting-and-android-gradle-sync-failing-jitsi-sdk-not-found-in-react-native-0-79/141359/8)

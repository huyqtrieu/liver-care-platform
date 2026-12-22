> **Lưu trữ — không dùng để triển khai.** Chuẩn hiện hành: ARCHITECTURE (ADR), TECH-STACK, SRS.

# Research: Notification – Upload file – Video call cho nền web (Next.js 16)

> Tài liệu nghiên cứu kỹ thuật cho app web `apps/web` (Next.js 16.5.1 + React 19.3 + Tamagui 3.3.3 + react-native-web).
> **Ghi chú cập nhật 2026-12-22:** token video **chỉ do NestJS API cấp** tại `POST /v1/appointments/{aid}/video-token` (guard `video:join` + scope + audit); Next.js **không** cấp token (không dùng route handler `app/api/video/token` — ARC-02). Các đoạn bên dưới nhắc route handler/BFF cấp token là phương án cũ, đã thay thế. Web Push do worker BullMQ gửi (ARC-08).
> **Ghi chú audit đa vai trò vòng 1 (2026-12-22) — thay thế nội dung tương ứng bên dưới; chuẩn là [`docs/02-architecture/TECH-STACK.md`](../02-architecture/TECH-STACK.md) 1.2 và [`docs/02-architecture/DEPLOYMENT.md`](../02-architecture/DEPLOYMENT.md) 1.2:** (1) Video dùng **LiveKit self-host trong nước ngay từ V1** + TURN tự host — **không dùng LiveKit Cloud Singapore**; các đoạn về tier Cloud/giá Cloud/region Singapore bên dưới chỉ còn giá trị tham khảo lịch sử; ghi hình P2 lưu MinIO/vStorage nội địa, cần đồng ý. (2) Upload dùng **presigned POST policy** có `content-length-range` (thay presigned PUT); magic bytes kiểm tra trong job scan sau upload; tài liệu chưa scan sạch không xem/tải được. (3) Web Push không tích hợp SDK FCM nhưng được giao qua push service của trình duyệt (FCM/Apple/Mozilla) → thuộc danh sách đánh giá xuyên biên giới. (4) AI trích xuất: adapter gọi **server OCR nội bộ BV** (không tự train); route prototype gọi qua `OCR_SERVICE_URL`. (5) Web giữ token theo mô hình **BFF** (cookie `httpOnly; Secure; SameSite=Strict`); Next.js không cấp token video.
>
> **Ghi chú audit đa vai trò vòng 2 (2026-12-22):** chuẩn hiện hành là [`docs/02-architecture/TECH-STACK.md`](../02-architecture/TECH-STACK.md) 1.3 và [`docs/02-architecture/DEPLOYMENT.md`](../02-architecture/DEPLOYMENT.md) 1.3. Bảng giá vendor video managed (LiveKit Cloud/Agora/Twilio) ở mục 5.2 cũ **đã gỡ** vì lỗi thời và không còn liên quan (V1 self-host LiveKit trong nước, không mua dịch vụ video cloud); chi phí hạ tầng video (VM + băng thông) cần báo giá chính thức — OQ-005, OQ-028. Câu hỏi mở chỉ theo [`docs/decisions/OPEN-QUESTIONS.md`](../decisions/OPEN-QUESTIONS.md) (mã OQ-xxx). Các đoạn còn nhắc LiveKit Cloud/region Singapore bên dưới là **lịch sử, đã bị thay thế**.
>
> Ngày khảo sát: 12/2026. Mọi convention Next.js được đối chiếu với tài liệu chính thức kèm theo phiên bản cài đặt tại
> `node_modules/next/dist/docs/` (đường dẫn từ repo root) — KHÔNG dùng kiến thức Next.js cũ trong training data.

---

## 1. Tóm tắt khuyến nghị

| Feature | Khuyến nghị | Lý do chính |
| --- | --- | --- |
| **Notification** | Tự host **Web Push (VAPID + service worker)** bằng thư viện `web-push` trên server + trung tâm thông báo in-app làm kênh chính. **Không** dùng FCM/OneSignal ở giai đoạn đầu | Không phụ thuộc vendor nước ngoài (tuân thủ dữ liệu cá nhân), gần như miễn phí, có hướng dẫn chính thức trong docs Next.js 16; FCM/OneSignal chỉ đáng khi cần SDK native chung với app mobile. Lưu ý cứng: **iOS Safari chỉ nhận push khi web đã được "Thêm vào màn hình chính"** |
| **Upload file** | **Presigned URL PUT thẳng lên S3** (server chỉ cấp chữ ký 60 giây, không chuyển file qua server) + nén ảnh trước khi tải bằng `browser-image-compression`. Giữ nguyên UI kéo-thả/dán hiện có của `Intake.tsx` | Giảm tải server (file PDF xét nghiệm tới 20 MB), khớp mô hình bảo mật OWASP, không cần thay UI đã làm; Uppy chỉ là phương án B |
| **Video call** | **LiveKit self-host trong nước ngay từ V1** + TURN tự host (thay đề xuất LiveKit Cloud cũ — audit vòng 1). Token do NestJS API cấp (`/v1/appointments/{aid}/video-token`, Next.js không cấp — ghi chú cập nhật 2026-12-22); bật E2EE có sẵn | Mã nguồn mở, self-host được trên hạ tầng nội địa (video không chuyển dữ liệu xuyên biên giới), E2EE built-in, đủ tính năng cho 1:1 → hội chẩn. **Tránh Twilio Video** (đã từng tuyên bố EOL, rủi ro chiến lược) |
| **Boilerplate** | App Router + Server Components mặc định; Route Handler cho API/webhook; Server Actions cho mutation; zod cho mọi đầu vào; `proxy.ts` chỉ để chặn cửa (không phải `middleware.ts` nữa) | Theo đúng convention Next.js 16 đã xác minh trong `node_modules/next/dist/docs/` |

Quyết định nền tảng chung: **đẩy logic nhạy cảm (presign upload, gửi push, cấp token video) về `apps/api` (NestJS)** — nơi duy nhất kiểm tra `can()` + scope bệnh nhân + ghi audit; Next.js chỉ đóng vai BFF/thin route handler khi cần (tiền lệ: `app/api/ai/trich-xuat/route.ts`).

---

## 2. Ràng buộc hiện trạng

### 2.1. Monorepo

```
apps/web     Next.js 16.5.1 + React 19.3 + Tamagui 3.3.3 + react-native-web (Turbopack, alias RN→RNW)
apps/api     NestJS 11 (skeleton, chưa có business logic)
apps/mobile  Expo (app người bệnh/người nhà)
packages/core  @liver-care/core: types, mock API in-memory (api.ts), access control, labs/meld/peld…
packages/ui    @liver-care/ui: design system Tamagui (config.ts), primitives, charts, forms
```

### 2.2. Next.js 16 — khác biệt đã xác minh qua docs cục bộ

Đọc kỹ `apps/web/AGENTS.md` → cảnh báo bắt buộc đọc `node_modules/next/dist/docs/` trước khi code. Các điểm khác biệt chính (có trích dẫn file docs đã đọc):

1. **`middleware.ts` → `proxy.ts`** (đã áp dụng trong repo). Proxy **luôn chạy Node.js runtime**, không còn Edge runtime; không được khai báo `runtime` trong proxy.
   - Đã đọc: `node_modules/next/dist/docs/messages/middleware-to-proxy.md` (lý do đổi tên, codemod `npx @next/codemod@canary middleware-to-proxy .`, "Proxy always runs on the Node.js runtime"); `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md#Runtime`.
   - Hiện trạng: `apps/web/proxy.ts` chỉ làm optimistic check cookie `lc_demo`; guard thật nằm ở `Shell` + API (`can()` từng request).
2. **Cache Components** (`use cache`, `cacheLife`, config `cacheComponents`) — mô hình cache *opt-in* thay cho `dynamic`/`revalidate` route segment config của Next 15. Khi bật, có thêm route segment config `instant` để validate "navigation tức thì".
   - Đã đọc: `node_modules/next/dist/docs/app/guides/migrating-to-cache-components.md`; `node_modules/next/dist/docs/app/api-reference/file-conventions/route-segment-config/instant.md` ("`instant` only works when `cacheComponents` is enabled").
   - Repo hiện **chưa bật** `cacheComponents` (next.config.ts chỉ có transpilePackages + turbopack aliases) — chưa cần vội; bật khi tối ưu navigation.
3. **Route Handlers**: Web `Request`/`Response` chuẩn; đọc body bằng `request.json()`/`request.formData()`; type params bằng `RouteContext`; khuyến nghị `zod-form-data` để validate FormData; `runtime = 'nodejs'` vẫn hợp lệ ở route handler (tiền lệ `app/api/ai/trich-xuat/route.ts`).
   - Đã đọc: `node_modules/next/dist/docs/app/api-reference/file-conventions/route.md` (mục Request Body L511, FormData L527-549, Webhooks L585).
4. **Forms & mutation**: Server Actions + Zod (`schema.safeParse`) + `useActionState` cho lỗi validation; `bind` để truyền thêm đối số.
   - Đã đọc: `node_modules/next/dist/docs/app/guides/forms.md` (L129-194).
5. **PWA & Web Push có hướng dẫn chính thức**: `app/manifest.ts`, service worker đặt tại `lib/service-worker.js` (không nhất thiết `public/`), VAPID qua thư viện `web-push`, Server Actions để đăng ký/gửi subscription, dev cần HTTPS (`next dev --experimental-https`). Xác nhận ràng buộc iOS 16.4+ cần add-to-homescreen ngay trong docs.
   - Đã đọc: `node_modules/next/dist/docs/app/guides/progressive-web-apps.md` (toàn bộ, đặc biệt mục 2 L84-93, mục 3 L405, mục 7 L596-605).
6. **Environment variables**: chỉ biến có tiền tố `NEXT_PUBLIC_` mới vào được bundle trình duyệt; `.env*` phải nằm trong `.gitignore`.
   - Đã đọc: `node_modules/next/dist/docs/app/guides/environment-variables.md`.
7. **Next 16 tổng thể**: Turbopack mặc định, async Request APIs (`cookies()`, `params`… trả Promise), React Compiler support, nhiều thay đổi `next/image`, `images.domains` deprecated.
   - Đã đọc: `node_modules/next/dist/docs/app/guides/upgrading/version-16.md`.
8. **Offline/connectivity**: `experimental.useOffline` + hook `useOffline` (chưa dùng trong repo) — hữu ích cho phòng khám video khi mạng chập chờn.
   - Đã đọc: `node_modules/next/dist/docs/app/guides/offline-support.md`.

### 2.3. Ràng buộc kiến trúc hiện tại

- **Toàn bộ trang hiện là Client Component** (`'use client'`), data qua `useQuery` của `@liver-care/ui` gọi `@liver-care/core/api.ts` — mock in-memory có ghi chú rõ: `"swap for a real HTTP client when the API exists"` (`packages/core/src/api.ts` L45).
- **Permission mọi nơi**: mỗi hàm API đều có `guard(perm, pid)` — quy tắc bất di bất dịch khi thêm endpoint mới (`packages/core/src/api.ts` L138-150).
- **Upload hiện tại** (`apps/web/components/intake/Intake.tsx`): đã có kéo-thả + dán Ctrl+V + chọn file, preview ảnh bằng object URL (`<img src={p.uri}>`), accept `image/jpeg,image/png,image/webp,application/pdf`, giới hạn 20 MB, pipeline trạng thái AI (uploading → reading → extracted/approved/rejected). File hiện chỉ gửi tới mock, chưa có storage thật.
- **Video demo** (`apps/web/app/doctor/appointments/[aid]/page.tsx`): `getUserMedia` hiển thị camera bác sĩ, bên kia là trạng thái chờ; comment trong code: *"no media server yet… Plug in a WebRTC provider (e.g. Stream, Agora, Twilio) that offers a data-processing agreement for health data"*.
- **Design tokens** (`packages/ui/src/config.ts`): palette y tế (brand `#2563EB`, danger `#B42318`…), light theme duy nhất, font Plus Jakarta Sans qua `next/font` (`app/layout.tsx`), icon `lucide-react-native`. Component mới phải dùng token Tamagui, không hardcode màu.
- **Pháp lý VN (quan trọng, cập nhật 2026)**: Nghị định 13/2023/NĐ-CP đã **hết hiệu lực từ 01/01/2026** — thay thế bằng Luật Bảo vệ dữ liệu cá nhân **91/2025/QH15** và **Nghị định 356/2025/NĐ-CP (hiệu lực từ 01/01/2026)**; song song là **Luật Dữ liệu 60/2024/QH15 (hiệu lực 01/07/2025)** với khái niệm dữ liệu quan trọng/cốt lõi. Dữ liệu sức khỏe là *dữ liệu cá nhân nhạy cảm* → cần căn cứ xử lý rõ ràng, hồ sơ đánh giá tác động, và ưu tiên lưu trữ nội địa cho dữ liệu quan trọng. Mọi lựa chọn vendor nước ngoài (S3 region, LiveKit Cloud, FCM…) phải kèm đánh giá chuyển dữ liệu xuyên biên giới. **AI trích xuất dùng dịch vụ nội bộ ai-extractor (OCR tự train, tự host) — không có egress AI ra nước ngoài** (Delta AI 2026-12-20).

---

## 3. Notification (cảnh báo "Nguy hiểm" cho bác sĩ)

### 3.1. Bài toán

Bác sĩ/quản trị ngồi trên web dashboard cần nhận cảnh báo khi AI phân loại bệnh nhân "Nguy hiểm" (đã có pipeline triage/severity ở `@liver-care/core`). Hai kênh bổ trợ nhau:

- **Kênh in-app** (bắt buộc có trước): chuông/badge trong `Shell` — hạ tầng badge đã tồn tại (`refreshCounts()`).
- **Web Push** (kênh leo thang): khi tab đang đóng/ẩn — trả về đúng đối tượng nghiên cứu này.

### 3.2. So sánh phương án (số liệu kiểm chứng 2026)

| Tiêu chí | Web Push tự host (web-push + VAPID) | FCM (Firebase Cloud Messaging web) | OneSignal |
| --- | --- | --- | --- |
| Chi phí | ~0 (chỉ tốn server gửi) | Miễn phí ở quy mô nhỏ | Free: web push không giới hạn subscriber nhưng **giới hạn 10.000/send**; Growth từ $19/tháng + **$0.004/subscriber**; từ 9/2026 mobile push/in-app bị giới hạn 1.000 MAU |
| Hạ tầng VN | Không cần vendor; bản thân push vẫn đi qua push service của Apple/Google/Mozilla (APNs/FCM/Mozilla autopush) — VN không chặn, hoạt động ổn | Google reachable từ VN (khác Trung Quốc) | Máy chủ OneSignal ở Mỹ |
| Dữ liệu & tuân thủ | Payload do mình kiểm soát; chỉ browser push service chạm tới | Toàn bộ payload đi qua Google → cần DPA/đánh giá xuyên biên giới | Data qua vendor Mỹ, cần đánh giá xuyên biên giới |
| iOS Safari | **Chỉ khi PWA đã cài lên màn hình chính** (iOS 16.4+). Ràng buộc này là của hệ điều hành — đúng với MỌI vendor (kể cả FCM/OneSignal) | Giống hệt (ràng buộc OS) | Giống hệt; OneSignal có hướng dẫn riêng cho iOS |
| Công nghệ | VAPID (RFC 8292) + aes128gcm (RFC 8291). **Lưu ý: Apple/Safari từ chối thuật toán aesgcm draft cũ** — phải dùng aes128gcm (các lib hiện đại đã chuyển) | HTTP v1 API **duy nhất** (legacy API đã gỡ từ 6/2024), cần Firebase project + service account; web vẫn cần key VAPID | SDK vendor, ít code hơn |
| Trạng thái 2026 | Lib `web-push` vẫn được maintain (commit mới ~11/2026); xuất hiện lib portable (@portable/web-push, @block65/webcrypto-web-push) | Ổn định, nhưng là phần phụ thuộc Google lớn | Thay đổi giá 9-10/2026 theo hướng bất lợi cho quy mô nhỏ |
| Điểm mạnh | Rẻ, kiểm soát hoàn toàn, docs chính thức của Next 16 hướng dẫn sẵn | Đồng bộ token với app native (nếu mobile dùng FCM), topic/subscription quản lý sẵn | Ít công sức nhất, analytics sẵn |

Cập nhật 2026 đáng chú ý về iOS:

- **iOS 26 / iPadOS 26**: trang đã thêm vào màn hình chính **mặc định mở như web app** (công tắc "Open as Web App" bật sẵn) — giảm rào cản cài đặt so với iOS 16.4–18 (khi đó bắt buộc có manifest `display: standalone`). Vẫn nên giữ manifest.
- **Declarative Web Push** (Safari 18.4+/iOS 18.4+): push là JSON thuần, **hệ điều hành tự hiển thị**, không cần service worker thức dậy → đáng tin cậy và tiết kiệm pin hơn; Safari tự fallback về luồng cũ, Chrome chưa hỗ trợ.

### 3.3. Khuyến nghị cụ thể

**Giai đoạn 1 (nên làm ngay):**

1. **Kênh in-app**: bảng thông báo + badge theo thời gian thực (SSE/WebSocket qua `apps/api`, hoặc poll 30 giây — phù hợp mô hình mock hiện tại). Đây là kênh duy nhất hoạt động được trên mọi môi trường, kể cả khi chưa cài PWA.
2. **Web Push tự host** theo đúng guide chính thức của Next 16 (`progressive-web-apps.md`):
   - `app/manifest.ts` (có sẵn `icon.svg`/`apple-icon.png` trong `app/` để dùng).
   - Service worker `lib/service-worker.js`: xử lý `push` (payload JSON `{title, body, url, tag}`) + `notificationclick` mở đúng route (`/doctor/patients/{id}`…).
   - Sinh VAPID keys (`web-push generate-vapid-keys`), public key để `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (chỉ public key mới được đặt tiền tố NEXT_PUBLIC), private key chỉ ở server.
   - Client: `navigator.serviceWorker.register` + `pushManager.subscribe({userVisibleOnly: true, applicationServerKey})` — chỉ gọi sau hành động người dùng (nút bật thông báo trong Shell).
   - Server (`apps/api`, vì cần kiểm tra `can()` + lưu DB): endpoint `POST /push/subscriptions` (lưu `{userId, endpoint, keys, deviceLabel}`), và job gửi cảnh báo "Nguy hiểm" gọi `webpush.sendNotification(sub, JSON.stringify(payload))` với `headers: { Urgency: 'high' }` cho cảnh báo nguy hiểm.
3. **Fallback cho môi trường không có push** (iOS tab Safari, trình duyệt chặn quyền): cảnh báo "Nguy hiểm" nhất thiết phải có kênh dự phòng — email nội bộ hoặc Zalo ZNS/SMS (cân nhắc theo ngân sách, Zalo ZNS phổ biến với y tế VN).

**Giai đoạn 2 (khi cần):** chuyển sang FCM **chỉ nếu** app mobile đã dùng FCM và muốn hợp nhất hạ tầng; hoặc OneSignal nếu muốn giảm công vận hành — đều phải kèm đánh giá chuyển dữ liệu xuyên biên giới theo LPDP 2024.

**Quyết định: không dùng FCM/OneSignal ở MVP.** Web push tự host đủ tốt, rẻ, và tránh được một vendor nước ngoài xử lý dữ liệu sức khỏe. Chi phí duy nhất là lưu subscription trong DB (bảng vài KB/user) và job gửi.

---

## 4. Upload file (kết quả xét nghiệm ảnh/PDF — tab Kết quả)

### 4.1. Hai kiến trúc

| | Direct-to-S3 presigned (khuyến nghị) | Qua server (proxy upload) |
| --- | --- | --- |
| Luồng | Client xin presigned PUT → upload thẳng S3 → báo server hoàn tất | Client gửi multipart tới server → server đẩy tiếp lên S3 |
| Tải server | Gần như không có (chỉ cấp chữ ký) | Cao: mỗi file 20 MB đi qua app server (bộ nhớ/CPU, giới hạn body) |
| Bảo mật | Server vẫn là nơi **duy nhất** kiểm tra quyền + MIME + kích thước trước khi ký; URL hết hạn 60 giây, bị giới hạn đúng key/ContentType | Đơn giản hơn về logic, dễ áp scanner chống virus trên file |
| Khớp nhu cầu | Khớp: người nhà tải nhiều trang ảnh/PDF cùng lúc, server không phải ôm file | Chỉ hợp khi file nhỏ hoặc bắt buộc quét malware trước khi vào S3 |

### 4.2. Luồng đề xuất (điều chỉnh từ `Intake.tsx` hiện có)

```
1. Chọn/kéo/dán file (UI hiện có, giữ nguyên) — lọc client: MIME allowlist + ≤20 MB
2. Ảnh: nén trước khi tải bằng browser-image-compression (canvas, tự sửa xoay EXIF từ ảnh điện thoại)
3. POST /uploads/presign (apps/api): guard(document:upload, patientId)
   → validate: phần mở rộng allowlist, kích thước, ContentType khai báo
   → sinh key: uploads/{patientId}/{uuid}.{ext} (server tự đặt tên, không tin tên client)
   → getSignedUrl(s3, PutObjectCommand, { expiresIn: 60 }) — ContentType bị khoá theo MIME đã duyệt
4. Client PUT thẳng lên S3 bằng URL presigned (không cần AWS credentials ở browser)
5. POST /uploads/confirm { key, patientId, kind, title } → server verify object tồn tại
   → ghi MedicalDocument → AI pipeline (trich-xuat) → thông báo cho bác sĩ (mục 3)
6. Xem lại: S3 bucket **private**, không mở public — xem bằng presigned GET ngắn hạn
   hoặc qua route /uploads/{key} có kiểm tra quyền (server stream/xả redirect)
```

### 4.3. Thư viện

- **Server (`apps/api`)**: `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (AWS SDK v3). Sinh presigned PUT với `PutObjectCommand` + `expiresIn: 60`. Thêm `file-type` (đọc magic bytes) để kiểm tra MIME thật trước khi xác nhận — không tin `Content-Type` từ client.
- **Client nén ảnh**: `browser-image-compression` (MIT, canvas, hỗ trợ sửa EXIF) hoặc `compressorjs` (nhẹ hơn). Mục tiêu: ảnh chụp điện thoại 5–10 MB → ~300–800 KB/trang trước khi upload.
- **Uppy (phương án B)**: Uppy 6.0 (2026) đã viết lại `@uppy/aws-s3` để hỗ trợ presigned upload tốt hơn; `@uppy/react` 6.x. Chỉ cần nếu muốn thay toàn bộ UI kéo-thả bằng widget có sẵn (resumable, retry, progress). Với UI Tamagui hiện tại đã hoàn thiện (kéo-thả, dán, preview, trạng thái AI), **giữ UI tự viết, không kéo thêm Uppy** — tránh phình bundle và đấu style với Tamagui.

### 4.4. Bảo mật (theo OWASP File Upload Cheat Sheet)

1. **Allowlist phần mở rộng** ngắn: `.jpg .jpeg .png .webp .pdf` (đúng nhu cầu xét nghiệm). Chặn đuôi kép (`x.jpg.php`), dấu cách/điểm đầu-cuối, null byte; luôn giải mã tên file trước khi kiểm tra.
2. **Không tin Content-Type client**: kiểm tra magic bytes server-side (`file-type`) khi confirm.
3. **Server tự sinh tên file** (UUID) + đặt path theo patientId — chống path traversal và ghi đè; tên gốc chỉ lưu làm metadata.
4. **Giới hạn kích thước 2 lớp**: client (UX) và server (chính thức — 20 MB/file, tổng mỗi đợt).
5. **Bucket private, không public-read**; không trả key/path thật về client nếu không cần; presigned URL ngắn hạn và scoped.
6. **PDF**: preview trong `<iframe>`/`<object>` có `sandbox` (không cho script); xem xét quét malware server-side khi triển khai thật (ClamAV, hoặc chức năng bucket scan của provider).
7. **Quyền + audit**: mọi bước presign/confirm đều qua `guard('document:upload', patientId)` và ghi audit — nối tiếp convention `packages/core/src/api.ts`.
8. **Ảnh riêng tư y tế**: không dùng `next/image` cho ảnh từ bucket private (loader mặc định không ký URL); dùng `<img>` với presigned GET có thời hạn, hoặc route trung gian có kiểm tra quyền.

### 4.5. Đối chiếu nhu cầu hiện tại

Tab Kết quả (`ResultsTab.tsx`) đã có toàn bộ luồng hiển thị/duyệt; thiếu đúng 3 mảnh: **storage thật (S3)**, **presign endpoint**, **nén ảnh trước khi tải**. Không cần thay đổi UX. Route handler AI hiện tại (`app/api/ai/trich-xuat/route.ts`) tiếp tục nhận file qua multipart ở giai đoạn demo; khi có S3 thật, đổi nó nhận `key` + presigned GET nội bộ để tránh upload 2 lần.

---

## 5. Video call (phòng khám video 1:1 → hội chẩn)

### 5.1. Bối cảnh

Hiện tại `app/doctor/appointments/[aid]/page.tsx` chỉ hiển thị camera bác sĩ (demo). Nhu cầu thật: **1:1 bác sĩ ↔ người bệnh/gia đình**, sau đó có thể mở rộng **hội chẩn nhiều bác sĩ** (3–8 người). Ràng buộc: dữ liệu sức khỏe (LPDP 2024/NĐ 356/2026, Luật Dữ liệu 2024), ngân sách startup y tế VN, độ trễ từ VN.

### 5.2. Bảng so sánh chi tiết (khảo sát 10/2026 — cột giá đã gỡ ở audit vòng 2)

| Giải pháp | Độ trễ từ VN | E2EE | Host nội địa | Ghi chú 2026 |
| --- | --- | --- | --- | --- |
| **LiveKit (OSS, self-host)** — **đã chọn cho V1** | Tốt khi đặt máy chủ tại VN | **Có sẵn** (media + data channel; thiết kế phân phối khóa — OQ-029) | **Có** — self-host trong nước từ V1 (VM cloud VN hoặc DMZ on-prem) | React SDK chính thức `@livekit/components-react` 2.9.x; token chỉ do `apps/api` cấp |
| **Agora** | Tốt (mạng lưới toàn cầu, có node Đông Nam Á) | Không E2EE mặc định (mã hóa tới server, có SDK mật mã riêng) | Không — đám mây vendor; dữ liệu ngoài VN | Codebase đóng; chỉ là phương án dự phòng lịch sử |
| **Twilio Video** | Tốt | Không E2EE mặc định | Không | **Đã tuyên bố EOL 12/2023, đảo ngược 10/2024** — rủi ro chiến lược cao; không khuyến nghị |
| **Daily** | Tốt | E2EE tùy chọn | Không | Mạnh về telehealth; ít linh hoạt khi tự host |
| **Zoom SDK** | Tốt | Có (tùy plan) | Không | Không thiết kế cho UX nhúng tùy biến; khóa vendor |
| **Jitsi Meet (self-host)** | Tốt nếu đặt máy chủ VN | E2EE hạn chế/phức tạp | **Có** | Bộ conferencing hoàn chỉnh; tùy biến sâu theo design hệ thống khó |
| **mediasoup** | Tùy hạ tầng | Tự cài (Encoded Transform/SFrame) | Có | SFU mức thấp, team phải tự xây signaling/room/token — không hợp MVP |
| **Janus** | Tùy hạ tầng | Tự cài | Có | Gateway plugin C; hoạt động cộng đồng chậm lại |
| **WebRTC mesh trực tiếp (không SFU)** | Tốt nhất cho 2 người | DTLS-SRTP giữa 2 đầu | Có | Không scale quá 3–4 người; không record/relay |

### 5.3. Về mã hóa E2EE (điểm mấu chốt với dữ liệu y tế)

- WebRTC mặc định mã hóa **từng chặng** (DTLS-SRTP): an toàn trên đường truyền, nhưng **SFU nhìn thấy media thô** khi relay nhiều người — với cuộc gọi 1:1 đi qua SFU, nội dung không "end-to-end" theo nghĩa chặt.
- Giải pháp chuẩn 2026: **WebRTC Encoded Transform API** (`RTCRtpScriptTransform`, kế nhiệm Insertable Streams) — đạt cross-browser Baseline năm 2025 (Safari tiên phong từ 2022, sau đó Firefox/Chrome); chuẩn khung hình **SFrame (RFC 9605, 8/2024)** dùng cho khóa nhiều bên. LiveKit đã **đóng gói sẵn E2EE** trên cả hai (media + data channel).
- Hệ quả: chọn vendor có E2EE built-in (LiveKit) hoặc tự cài (mediasoup/Jitsi) — tránh các SDK managed không E2EE mặc định (Twilio, Agora) nếu coi trọng "server không bao giờ thấy nội dung khám bệnh".

### 5.4. Tuân thủ pháp lý VN

- Nghị định 13/2023/NĐ-CP đã **hết hiệu lực từ 01/01/2026**: thay thế bằng **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP**; **Luật Dữ liệu 60/2024/QH15** (01/07/2025) phân loại dữ liệu quan trọng/cốt lõi. Dữ liệu sức khỏe thuộc dữ liệu cá nhân **nhạy cảm** → xử lý phải có căn cứ (đồng ý, cấp cứu…), hồ sơ đánh giá tác động xử lý và chuyển dữ liệu xuyên biên giới.
- Luồng video trực tiếp (không ghi hình) là dữ liệu **quá cảnh**, rủi ro lưu trữ thấp — chấp nhận được ở Cloud ngoài VN **nếu** có DPA + E2EE *(đã thay thế: V1 self-host trong nước, không dùng cloud video ngoài VN)*. **Ghi hình/ghi chép** là "xử lý lưu trữ" → cần đồng ý riêng và nên lưu về storage do mình kiểm soát (S3 region được chọn, hoặc VN).
- Lộ trình an toàn nhất về lâu dài: **self-host LiveKit trên hạ tầng VN** (VNG Cloud/Viettel/FPT HCM hoặc Hà Nội) — lúc đó toàn bộ media nằm nội địa, đóng cửa mọi câu hỏi tuân thủ.

### 5.5. Khuyến nghị

**Chọn LiveKit** cho cả MVP lẫn dài hạn, vì là phương án duy nhất cùng lúc thỏa: mã nguồn mở self-hostable (lộ trình nội địa thật sự), E2EE built-in, self-host được trên hạ tầng nội địa ngay từ V1, SDK React chính thức + ví dụ Next.js token endpoint, và sẵn sàng mở rộng hội chẩn nhiều người mà không đổi API.

Kiến trúc tích hợp:

```
app/doctor/appointments/[aid]/page.tsx (Client Component)
  └─ <LiveKitRoom token serverUrl="wss://…" connect> từ @livekit/components-react
       ├─ RoomVideoTrack / custom Tile theo design token Tamagui
       └─ phòng 1:1: roomName = "appt-{aid}", chỉ người có can('video:join', patient) được cấp token
apps/api: POST /v1/appointments/{aid}/video-token (guard video:join + scope + audit)
  └─ livekit-server-sdk: AccessToken(apiKey, secret, { identity, room, ttl: "2h" })
  (cập nhật 2026-12-22: KHÔNG dùng route handler Next.js cấp token — chỉ apps/api)
E2EE: bật built-in; key chia qua kênh bảo mật riêng (mã E2EE trong metadata phòng/qua data channel)
```

### 5.6. Lộ trình

| Giai đoạn | Nội dung | Ghi chú |
| --- | --- | --- |
| **P0 – Demo hiện tại** | Giữ nguyên camera local; thêm mock bên kia (ảnh/avatar) | Không đổi gì |
| **P1 – MVP (1:1) = V1** | LiveKit **self-host trong nước** + TURN tự host (VM cloud VN hoặc DMZ on-prem); token do `apps/api` cấp; phòng 1:1 theo lịch hẹn; E2EE; chuông gọi (Web Push mục 3 + in-app); trạng thái chờ/kết thúc; **không ghi hình** | Chi phí VM + băng thông media — cần báo giá chính thức (OQ-005, OQ-028) |
| **P2 – Hội chẩn** | Room nhiều người (bác sĩ mời thêm); chia sẻ màn hình/xem chung kết quả xét nghiệm; ghi hình **có đồng ý** → LiveKit Egress self-host, lưu MinIO/vStorage nội địa, kèm hồ sơ xử lý dữ liệu | Năng lực máy chủ xác định bằng kiểm thử tải (OQ-028) |
| ~~P3 – Nội địa hoá~~ | Không còn — đã self-host trong nước từ V1 (TECH-STACK mục 6.3) | — |

---

## 6. Boilerplate web đề xuất (Next.js 16)

### 6.1. Cây thư mục khuyến nghị (bổ sung dần vào cấu trúc hiện có)

```
apps/web/
├── proxy.ts                      # CHỈ chặn cửa/redirect (giữ mỏng; Node runtime — không phải middleware)
├── next.config.ts                # thêm khi cần: cacheComponents, experimental.useOffline, headers CSP
├── app/
│   ├── manifest.ts               # PWA manifest (web push cần cho iOS < 26)
│   ├── layout.tsx                # root layout: font, Providers (hiện có)
│   ├── error.tsx                 # global error boundary (chưa có — nên thêm)
│   ├── loading.tsx               # optional, dùng Suspense cục bộ là chính
│   ├── (auth)/login|activate...
│   ├── (doctor)/doctor/...       # route group theo vai trò (refactor dần, không bắt buộc)
│   ├── (admin)/admin/...
│   ├── patients/...             # khu người bệnh/người nhà
│   └── api/                      # route handlers = ranh giới HTTP (BFF/webhook)
│       ├── ai/trich-xuat/route.ts        # (hiện có)
│       ├── (bỏ video/token/route.ts — token chỉ do apps/api cấp, cập nhật 2026-12-22)
│       └── push/subscribe/route.ts       # web push subscription (nếu đặt ở web)
├── components/
│   ├── Shell.tsx, Providers.tsx …        # (hiện có) app shell, providers
│   ├── ui/                               # component chung của riêng web (tách dần)
│   ├── notifications/
│   │   ├── NotificationBell.tsx          # 'use client': badge + panel
│   │   └── PushPrompt.tsx                # nút bật web push + hướng dẫn iOS add-to-homescreen
│   ├── upload/
│   │   ├── Dropzone.tsx                  # tách từ Intake (tái dùng nơi khác)
│   │   └── usePresignedUpload.ts         # hook: xin presign → PUT → confirm, progress/retry
│   └── call/
│       ├── VideoRoom.tsx                 # 'use client': bọc LiveKitRoom
│       ├── ControlBar.tsx, WaitingRoom.tsx
│       └── useVideoToken.ts
├── lib/
│   ├── service-worker.js         # SW ở lib/ (theo guide chính thức), scope '/'
│   ├── sw-register.ts            # đăng ký SW + pushManager.subscribe (chỉ client)
│   ├── push.ts                   # urlBase64ToUint8Array, serialize subscription
│   ├── server/                   # code CHỈ chạy server
│   │   ├── guard.ts              # wrapper session/can() dùng chung cho route handler/action
│   │   ├── s3.ts                 # presign PUT/GET (nếu đặt ở web thay vì apps/api)
│   │   └── webpush.ts            # webpush.setVapidDetails + send (nếu đặt ở web)
│   ├── validation/               # zod schemas: upload.ts, push.ts, video.ts
│   └── demoSession.ts            # (hiện có)
└── public/
```

### 6.2. Convention chính

1. **Server Component mặc định; `'use client'` là lá**: trang mới nên bắt đầu là Server Component (metadata, fetch server-side, Suspense), chỉ các lá tương tác mới `'use client'`. Trang hiện tại toàn client vì phụ thuộc mock `useQuery` — khi có API thật, chuyển dần phần đọc sang Server Components + `use cache` (nếu bật `cacheComponents`).
2. **Data fetching**:
   - *Đọc dữ liệu trang* → Server Components (`fetch` + Suspense) hoặc Client `useQuery` (mô hình hiện tại) cho dữ liệu cần realtime/poll.
   - *Mutation* → **Server Actions** (zod + `useActionState`) khi form gắn với UI.
   - *API cho bên thứ ba/webhook/client thuần/upload lớn/token streaming* → **Route Handler** (`Request`/`Response` Web API, `request.formData()`, validate bằng `zod-form-data`; `RouteContext` để type params).
   - Quy tắc chọn: *"mutation từ chính UI → Server Action; mọi thứ khác → Route Handler"*.
3. **Kiểm tra quyền ở server, mọi lần gọi** — không bao giờ tin client: mỗi action/route handler gọi lại guard tương ứng (`can()`, scope patientId) như convention `packages/core/src/api.ts`; docs Next nhắc thẳng điều này trong forms.md ("Always verify authentication and authorization inside each Server Action").
4. **Validation**: zod tập trung trong `lib/validation/` (web) / `packages/core` (schema dùng chung với mobile); parse ở biên giới server, không ở client.
5. **Env**: chỉ `NEXT_PUBLIC_*` xuống client (VD: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_LIVEKIT_URL`); secret (VAPID private, LiveKit API secret, S3 keys) chỉ server; `.env*` trong `.gitignore`.
6. **Error/Loading**: `error.tsx` toàn cục + Suspense cục bộ; với `cacheComponents` dùng `instant` để kiểm soát navigation tức thì. Loading route-level chỉ khi cần thiết.
7. **Proxy rất hạn chế**: giữ đúng vai "chặn cửa" (redirect khi chưa đăng nhập như hiện tại); không đặt business logic/DB vào proxy. Runtime Node.js, không khai `runtime`.
8. **PWA**: `manifest.ts` + SW tại `lib/service-worker.js`; dev test push cần `next dev --experimental-https`.
9. **Tamagui/react-native-web**: component mới dùng primitives `@liver-care/ui` + tokens; chỉ thẻ HTML thuần (video, img, iframe PDF) khi web-only; icon `lucide-react-native`.
10. **Mobile dùng chung**: hook/logic dùng chung đặt ở `packages/core` (Expo + web); file `.web.tsx`/`.web.ts` cho nhánh web-only (Turbopack đã cấu hình `resolveExtensions` hỗ trợ).

---

## 7. Danh sách thư viện & phiên bản cần thêm

| Thư viện | Nơi dùng | Phiên bản tham khảo (12/2026) | Mục đích |
| --- | --- | --- | --- |
| `web-push` | apps/api (hoặc apps/web server) | 3.x (đang maintain; dùng bản mới nhất hỗ trợ aes128gcm) | Gửi Web Push VAPID |
| `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` | apps/api | v3 mới nhất | Presigned PUT/GET lên S3 |
| `file-type` | apps/api | ^19/20 (ESM) | Kiểm tra magic bytes MIME thật |
| `browser-image-compression` (hoặc `compressorjs`) | apps/web client | ^2 | Nén ảnh trước upload, sửa EXIF |
| `livekit-client` | apps/web | ^2.17 | WebRTC client |
| `@livekit/components-react` | apps/web | ^2.9 (2.9.26, 11/2026) | React components phòng họp |
| `livekit-server-sdk` | apps/api (chỉ apps/api — cập nhật 2026-12-22) | ^2.20 | Cấp access token phòng |
| `zod-form-data` | apps/web route handlers | ^4 (tương thích zod 4) | Validate FormData trong route handler |
| `@serwist/next` (tùy chọn) | apps/web | ^9/10 | Build/type service worker khi SW phình to; MVP có thể viết SW thuần theo guide |
| `@uppy/core` + `@uppy/aws-s3` + `@uppy/react` (phương án B) | apps/web | ^6 (Uppy 6.0, 2026) | Chỉ khi thay UI upload tự viết |
| `firebase` + `firebase-admin` (phương án B) | apps/web + api | ^13 (modular) | Chỉ nếu đổi sang FCM ở giai đoạn 2 |

Đã có sẵn, tận dụng: `zod@4.6.7` (validation), Tamagui 3.3.3. **AI trích xuất:** prototype tạm dùng SDK trích xuất ngoài — sẽ bỏ khi tích hợp adapter; bản đích dùng `ai-extractor` (container adapter riêng) gọi **server OCR nội bộ BV** (OQ-009, OQ-023).

Không cần thêm: SDK OneSignal (chỉ khi chọn vendor), `next-pwa` (lỗi thời — Next 16 có guide chính thức + serwist).

---

## 8. Nguồn tham khảo

### 8.1. Docs Next.js cục bộ (đã đọc, theo version cài đặt 16.5.1)

- `node_modules/next/dist/docs/messages/middleware-to-proxy.md` — đổi tên middleware → proxy, runtime Node.js
- `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` — Proxy API, Runtime, Matcher
- `node_modules/next/dist/docs/app/api-reference/file-conventions/route.md` — Route Handlers (body, FormData, zod-form-data, CORS, webhooks)
- `node_modules/next/dist/docs/app/guides/forms.md` — Server Actions + zod + useActionState
- `node_modules/next/dist/docs/app/guides/progressive-web-apps.md` — manifest, service worker, VAPID/web-push, iOS 16.4+, HTTPS dev
- `node_modules/next/dist/docs/app/guides/environment-variables.md` — NEXT_PUBLIC_
- `node_modules/next/dist/docs/app/guides/upgrading/version-16.md` — thay đổi Next 16 (Turbopack, async request APIs, next/image…)
- `node_modules/next/dist/docs/app/guides/migrating-to-cache-components.md` + `app/api-reference/directives/use-cache.md` — Cache Components
- `node_modules/next/dist/docs/app/api-reference/file-conventions/route-segment-config/instant.md` — instant navigation
- `node_modules/next/dist/docs/app/guides/offline-support.md` — experimental useOffline

### 8.2. Web (kiểm chứng 12/2026)

Notification:

- OneSignal pricing: https://onesignal.com/blog/understanding-onesignals-pricing/
- OneSignal iOS web push (iOS 26 mở web app mặc định): https://documentation.onesignal.com/docs/en/web-push-for-ios
- Apple hỗ trợ "Open as Web App" iOS 26: https://support.apple.com/guide/iphone/iphea86e5236/ios
- Trạng thái Declarative Web Push 2026: https://aimtell.com/blog/state-of-declarative-web-push-2026
- FCM web get started (VAPID, HTTPS-only): https://firebase.google.com/docs/cloud-messaging/web/get-started
- web-push repo (maintenance 2026): https://github.com/web-push-libs/web-push
- PWA trên iOS/Safari: https://openpwa.net/reference/platforms/ios-safari/

Upload:

- Uppy 6.0: https://uppy.io/blog/uppy-6.0/
- Presigned URL pattern (AWS Builder): https://builder.aws.com/content/3IpNmkNaZ1PH3iMrUK7ozlbfLna
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- browser-image-compression: https://github.com/Donaldcwl/browser-image-compression

Video call:

- LiveKit pricing: https://livekit.com/pricing
- LiveKit encryption (E2EE built-in): https://docs.livekit.io/transport/encryption/ và https://livekit.com/security
- LiveKit token endpoint Next.js (ví dụ chính thức): https://docs.livekit.io/frontends/build/authentication/endpoint
- Agora pricing: https://docs.agora.io/en/realtime-media/rtc/reference/pricing
- So sánh giá video API 2026: https://json2video.com/video-api/video-conferencing-api/
- Twilio Video EOL đảo ngược + so sánh 2026: https://www.forasoft.com/blog/article/twilio-video-migration-guide
- WebRTC E2EE 2026 (Encoded Transform, SFrame RFC 9605): https://www.forasoft.com/blog/article/webrtc-security-in-plain-language-495
- So sánh SFU (LiveKit/mediasoup/Janus/Jitsi/pion): https://www.forasoft.com/learn/video-streaming/articles-streaming/sfu-comparison-mediasoup-janus-livekit-jitsi-pion
- LiveKit region Singapore / media routing: https://community.livekit.io/t/livekit-nearest-available-region-selection/2656/2

Pháp lý VN:

- Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (toàn văn, Bộ Công an): https://vanban.bocongan.gov.vn/co-so-du-lieu-van-ban/luat-bao-ve-du-lieu-ca-nhan-1753688803
- LPDP 2024 + Nghị định 356/2025 hiệu lực 01/01/2026 (thay thế NĐ 13): https://www.lexology.com/library/detail.aspx?g=ef2b1219-87dc-481f-97c5-7be23e131226 và https://www.frasersvn.com/vi/legal-updates-and-publications/the-next-chapter-in-data-protection-new-decree-guiding-the-personal-data-protection-law
- Luật Dữ liệu 60/2024/QH15: https://xaydungchinhsach.chinhphu.vn/toan-van-luat-du-lieu-119250226145839949.htm

Next.js 16:

- Blog Next.js 16: https://nextjs.org/blog/next-16
- Tổng hợp Next 16 (đối chiếu thứ cấp): https://appwrite.io/blog/post/everything-new-in-nextjs16

---

*Ghi chú: giá và tính năng vendor kiểm chứng tại thời điểm 12/2026, có thể thay đổi; trước khi ký hợp đồng cần xác nhận lại và làm đánh giá tác động chuyển dữ liệu xuyên biên giới theo LPDP 2024.*

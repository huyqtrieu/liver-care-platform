# Sơ đồ kiến trúc — Bản đối chiếu (diagrams summary)

Thư mục: `docs/02-architecture/diagrams/` — 4 sơ đồ kiến trúc Archify (type `architecture`, locale `vi`) + ảnh PNG cùng tên + tài liệu này.

> **Cập nhật 2026-12-22 (vẽ lại toàn bộ — audit vòng 2: F8/F9/F10, EA-01…EA-05, OPS-04)** — 4 sơ đồ được **vẽ lại cấu trúc** (không chỉ sửa nhãn) từ ARCHITECTURE.md 1.7 và DEPLOYMENT.md 1.2: server OCR nội bộ BV là hệ thống ngoài (VPN cloud↔BV ở phương án A); LiveKit + TURN self-host nằm **trong** nền tảng (DMZ ở phương án B); ai-extractor là container riêng; FCM/APNs và push service trình duyệt là node riêng; proxy egress, ClamAV, KMS/secret manager có trên D3/D4; upload dùng presigned **POST policy**. Nguồn chân lý: 4 candidate JSON trong `.archify/architecture-hld-20261220-173000/`. Cả 4 sơ đồ qua `finalize` (validate → deliver → check → browser-check, quality `showcase`); PNG được xuất lại từ chính HTML mới (SVG theme sáng → Chrome headless, tỉ lệ 1,5×).

## Bảng tổng quan 4 sơ đồ

| Sơ đồ | Tệp HTML / PNG | Tài liệu nhúng | Đếm (node · quan hệ · boundary · card) | Trạng thái finalize |
|---|---|---|---|---|
| D1 · Ngữ cảnh hệ thống (C4 L1) | `docs/02-architecture/diagrams/01-system-context.html` / `.png` | `docs/02-architecture/ARCHITECTURE.md` | 22 · 24 · 3 · 3 | PASS 2026-12-22 (4 gate, showcase) |
| D2 · Kiến trúc container (C4 L2) | `docs/02-architecture/diagrams/02-containers.html` / `.png` | `docs/02-architecture/ARCHITECTURE.md` | 16 · 21 · 3 · 4 | PASS 2026-12-22 (4 gate, showcase) |
| D3 · Triển khai Cloud — Phương án A | `docs/02-architecture/diagrams/03-deploy-cloud.html` / `.png` | `docs/02-architecture/DEPLOYMENT.md` | 23 · 30 · 5 · 3 | PASS 2026-12-22 (4 gate, showcase) |
| D4 · Triển khai On-prem — Phương án B | `docs/02-architecture/diagrams/04-deploy-onprem.html` / `.png` | `docs/02-architecture/DEPLOYMENT.md` | 29 · 36 · 5 · 3 | PASS 2026-12-22 (4 gate, showcase) |

**Inventory chốt dùng chung cho văn bản:**

- **D1 — 6 actor, 5 thành phần chạy trong nền tảng** (web + BFF, mobile, API + worker, ai-extractor, LiveKit + TURN self-host), **11 hệ thống ngoài**: PostgreSQL, Valkey, S3, Server OCR nội bộ BV, Expo Push, FCM/APNs, push service trình duyệt, SMS/Zalo ZNS, EAS Build/Update, Observability, HIS/EMR (tương lai). LiveKit **không** còn là hệ thống ngoài.
- **D2 — 9 container nền tảng** (apps/web, apps/mobile, apps/api, worker BullMQ, ai-extractor, LiveKit SFU + TURN, PostgreSQL, Valkey, S3) + **7 hệ thống ngoài** (Server OCR nội bộ BV, Expo Push, FCM/APNs, push service trình duyệt, SMS/Zalo ZNS, EAS, HIS/EMR).
- **D3 (phương án A)** — trong VNG Cloud: WAF/vLB, web BFF ×2, API ×2, worker ×1–2, ai-extractor, ClamAV, vDB HA, Valkey, vStorage, KMS/secret manager, Observability, proxy egress + NAT, LiveKit SFU + TURN, VPN site-to-site; ngoài: Server OCR nội bộ BV, DR trong nước, 5 đích egress (Expo Push, FCM/APNs, push service trình duyệt, SMS/Zalo, build/ops: GitHub · npm · registry · Expo CDN), EAS.
- **D4 (phương án B)** — DMZ: Firewall/WAF, nginx, LiveKit SFU + TURN, VPN vận hành, proxy egress; Zone ứng dụng: web BFF ×2, API ×2, worker, ai-extractor, upload gateway, ClamAV, Observability; Zone dữ liệu: Patroni ×3, etcd ×3, Valkey, MinIO ×3, KMS/Vault, backup; mạng BV: Server OCR, DR site; 5 đích egress; UPS; EAS. Không còn node "LiveKit Cloud (SG)".

## D1 · Ngữ cảnh hệ thống (C4 L1) — Liver Care Platform — Ngữ cảnh hệ thống (C4 L1)

Tệp: `docs/02-architecture/diagrams/01-system-context.html` (+ `01-system-context.png`) · Nhúng trong `docs/02-architecture/ARCHITECTURE.md` · Candidate: `.archify/architecture-hld-20261220-173000/d1-system-context.json` · Trạng thái: **PASS 2026-12-22**

### Bảng nodes (22)

| ID | Nhãn | Phụ chú (sublabel) | Tag | Loại |
|---|---|---|---|---|
| `caregiver` | Người chăm sóc (caregiver) | app mobile |  | external |
| `nurse` | Điều dưỡng (nurse) | web + app đi buồng |  | external |
| `doctor` | Bác sĩ (doctor) | web + app đi buồng |  | external |
| `head` | Trưởng khoa (head) | web — rà soát break-glass · xuất CSV |  | external |
| `admin` | Quản trị viên (admin) | web — người dùng · nhóm (head duyệt) |  | external |
| `itops` | Vận hành IT của BV | hạ tầng · backup · giám sát |  | external |
| `web` | Ứng dụng web + BFF | Next.js 16 · :3100 · cookie httpOnly |  | frontend |
| `mobile` | Ứng dụng mobile | Expo SDK 58 · bearer SecureStore |  | frontend |
| `api` | API NestJS 11 + worker | :3200 /v1 · can()/PERMS · outbox |  | backend |
| `ai-extractor` | ai-extractor | adapter → server OCR nội bộ BV | container riêng · aiReading | backend |
| `livekit` | LiveKit + TURN self-host | video E2EE · VN · nền tảng vận hành | không phải hệ thống ngoài | backend |
| `postgres` | PostgreSQL 18 nội địa | VNG vDB / FPT / self-host | PHI | database |
| `valkey` | Redis / Valkey 8 | BullMQ 6.9 · bộ đếm auth |  | database |
| `s3` | S3-compatible | vStorage (prod) · MinIO (dev) | presigned POST policy | cloud |
| `ocr` | Server OCR nội bộ BV | CNTT BV sở hữu · SLA chờ chốt | PHI · VPN cloud↔BV (A) | external |
| `expopush` | Expo Push Service | push mobile — không PHI | nước ngoài | external |
| `fcmapns` | FCM / APNs | Google · Apple | nước ngoài | external |
| `browserpush` | Push service trình duyệt | FCM (Chrome) · Apple · Mozilla | nước ngoài | external |
| `sms` | SMS / Zalo ZNS | OTP + dự phòng cảnh báo Nguy hiểm | vendor CHƯA CHỌN | external |
| `eas` | EAS Build / Update | CI/CD + OTA mobile (Expo) | nước ngoài | external |
| `observability` | Observability | Prometheus/Grafana/Loki · alert | tự host · không PHI | external |
| `his` | HIS/EMR bệnh viện | FHIR R4 — tương lai | NGOÀI phạm vi V1 | external |

### Bảng boundaries (3)

| Boundary | Loại | Thành phần |
|---|---|---|
| Liver Care Platform | region | `web`, `mobile`, `api`, `ai-extractor`, `livekit` |
| Dịch vụ nước ngoài — đánh giá xuyên biên giới | region | `expopush`, `fcmapns`, `browserpush` |
| Mạng BV — CNTT BV | region | `ocr`, `his` |

### Bảng connections (24)

| ID | Từ → Đến | Nhãn | Kiểu |
|---|---|---|---|
| `c-caregiver` | Người chăm sóc (caregiver) → Ứng dụng mobile | báo cáo · khám video | solid |
| `c-nurse` | Điều dưỡng (nurse) → Ứng dụng web + BFF | đi buồng · chăm sóc | solid |
| `c-doctor` | Bác sĩ (doctor) → Ứng dụng web + BFF | duyệt AI · khám video 1:1 | solid |
| `c-head` | Trưởng khoa (head) → Ứng dụng web + BFF | rà soát break-glass · xuất CSV | solid |
| `c-admin` | Quản trị viên (admin) → Ứng dụng web + BFF | người dùng · nhóm | solid |
| `c-itops` | Vận hành IT của BV → Observability | giám sát · cảnh báo hạ tầng | solid |
| `c-web-api` | Ứng dụng web + BFF → API NestJS 11 + worker | BFF proxy REST /v1 | emphasis |
| `c-mobile-api` | Ứng dụng mobile → API NestJS 11 + worker | REST /v1 · bearer | emphasis |
| `c-pg` | API NestJS 11 + worker → PostgreSQL 18 nội địa | SQL · nghiệp vụ + outbox | security |
| `c-valkey` | API NestJS 11 + worker → Redis / Valkey 8 | BullMQ | dashed |
| `c-s3-url` | API NestJS 11 + worker → S3-compatible | cấp presigned POST policy | solid |
| `c-s3-mobile` | Ứng dụng mobile → S3-compatible | upload POST policy | solid |
| `c-lk-token` | API NestJS 11 + worker → LiveKit + TURN self-host | token ≤ 2h | security |
| `c-lk-web` | Ứng dụng web + BFF → LiveKit + TURN self-host | media E2EE | solid |
| `c-lk-mobile` | Ứng dụng mobile → LiveKit + TURN self-host | media E2EE | solid |
| `c-ai` | API NestJS 11 + worker → ai-extractor | job AI (worker) · aiReading | security |
| `c-ocr` | ai-extractor → Server OCR nội bộ BV | OCR ảnh/PDF (PHI) · VPN/mạng BV | security |
| `c-expo` | API NestJS 11 + worker → Expo Push Service | push mobile (worker) — không PHI | dashed |
| `c-fcm` | Expo Push Service → FCM / APNs | chuyển tiếp push | dashed |
| `c-webpush` | API NestJS 11 + worker → Push service trình duyệt | Web Push VAPID (worker) | dashed |
| `c-sms` | API NestJS 11 + worker → SMS / Zalo ZNS | OTP · dự phòng Nguy hiểm | dashed |
| `c-eas` | EAS Build / Update → Ứng dụng mobile | build + OTA | dashed |
| `c-obs` | API NestJS 11 + worker → Observability | log/metrics — không PHI | dashed |
| `c-his` | HIS/EMR bệnh viện → API NestJS 11 + worker | FHIR — tương lai, ngoài V1 | dashed |

### Cards (3)

**Người dùng & vai trò**

- 6 actor: caregiver (app mobile), nurse/doctor (web + app đi buồng), head, admin (web), vận hành IT của BV (ngoài app)
- head: cấp cuối chuỗi leo thang cảnh báo, rà soát break-glass (72 giờ — đề xuất), phê duyệt thao tác nhạy cảm của admin, xuất CSV
- admin không bao giờ truy cập dữ liệu người bệnh; mời tài khoản lâm sàng / gán team / reset MFA cần head phê duyệt (hai người)

**Nền tảng (do dự án vận hành)**

- Thành phần chạy: web (Next.js + BFF giữ token trong cookie httpOnly) · mobile (Expo) · API NestJS + worker BullMQ · ai-extractor (container riêng) · LiveKit + TURN self-host trong nước
- LiveKit + TURN do nền tảng tự vận hành (VM cloud VN ở phương án A, DMZ on-prem ở phương án B) — không phải hệ thống ngoài, không xuyên biên giới
- PostgreSQL/Valkey/S3 là hạ tầng nền tảng sở hữu — vẽ ngoài boundary L1 để làm rõ phụ thuộc; tại L2 là container trong boundary runtime V1
- 3 gói mã dùng chung (ui/core/contracts) là mã nguồn được import — không vẽ trên C4 L1

**11 hệ thống ngoài & pháp lý**

- 11 hệ thống ngoài: PostgreSQL, Valkey, S3, Server OCR nội bộ BV, Expo Push, FCM/APNs, push service trình duyệt, SMS/Zalo ZNS, EAS, Observability, HIS/EMR (tương lai)
- Server OCR nội bộ BV: CNTT BV sở hữu, nhận PHI qua VPN site-to-site cloud ↔ BV (A) hoặc mạng BV (B); hợp đồng API/SLA chờ CNTT BV — không có AI nước ngoài
- Đánh giá chuyển dữ liệu xuyên biên giới: Expo Push + FCM/APNs, push service trình duyệt, EAS (+ SMS/Zalo nếu vendor ngoài); payload push không chứa dữ liệu sức khỏe
- Push/SMS/AI/scan chạy qua worker BullMQ, sự kiện ghi transactional outbox (ARC-08) — L1 vẽ gọn với API là điểm khởi tạo

## D2 · Kiến trúc container (C4 L2) — Liver Care Platform — Kiến trúc container (C4 L2)

Tệp: `docs/02-architecture/diagrams/02-containers.html` (+ `02-containers.png`) · Nhúng trong `docs/02-architecture/ARCHITECTURE.md` · Candidate: `.archify/architecture-hld-20261220-173000/d2-containers.json` · Trạng thái: **PASS 2026-12-22**

### Bảng nodes (16)

| ID | Nhãn | Phụ chú (sublabel) | Tag | Loại |
|---|---|---|---|---|
| `web` | apps/web (Next.js + BFF) | route handlers · cookie httpOnly | cổng 3100 | frontend |
| `mobile` | apps/mobile | Expo SDK 58 · bearer SecureStore |  | frontend |
| `api` | apps/api | NestJS 11 · :3200 /v1 · can()/PERMS | error envelope có code | backend |
| `worker` | Worker BullMQ | outbox.relay · push · alerts · AI · scan | entrypoint thứ 2 của apps/api | backend |
| `ai-extractor` | ai-extractor | adapter → server OCR nội bộ BV | container riêng · chỉ nhận từ worker | backend |
| `livekit` | LiveKit SFU + TURN | self-host trong nước · E2EE | nền tảng vận hành | backend |
| `postgres` | PostgreSQL 18 | nghiệp vụ · LabResult · outbox · audit | PHI | database |
| `valkey` | Valkey 8 | BullMQ 6.9 · bộ đếm auth | AOF · noeviction | database |
| `s3` | S3 bucket | vStorage (prod) · MinIO (dev) | presigned POST policy | cloud |
| `ocr` | Server OCR nội bộ BV | CNTT BV sở hữu · SLA chờ chốt | PHI | external |
| `expopush` | Expo Push Service | push mobile — không PHI | nước ngoài | external |
| `fcmapns` | FCM / APNs | Google · Apple | nước ngoài | external |
| `browserpush` | Push service trình duyệt | FCM (Chrome) · Apple · Mozilla | nước ngoài | external |
| `sms` | SMS / Zalo ZNS | OTP + dự phòng Nguy hiểm | vendor CHƯA CHỌN | external |
| `eas` | EAS Build / Update | CI/CD + OTA mobile | nước ngoài | external |
| `his` | HIS/EMR bệnh viện | FHIR R4 — tương lai | NGOÀI phạm vi V1 | external |

### Bảng boundaries (3)

| Boundary | Loại | Thành phần |
|---|---|---|
| Liver Care Platform — runtime V1 | region | `web`, `mobile`, `api`, `worker`, `ai-extractor`, `livekit`, `postgres`, `valkey`, `s3` |
| Dịch vụ nước ngoài — đánh giá xuyên biên giới | region | `expopush`, `fcmapns`, `browserpush` |
| Mạng BV — CNTT BV | region | `ocr`, `his` |

### Bảng connections (21)

| ID | Từ → Đến | Nhãn | Kiểu |
|---|---|---|---|
| `c-web-api` | apps/web (Next.js + BFF) → apps/api | BFF proxy REST /v1 | emphasis |
| `c-mobile-api` | apps/mobile → apps/api | REST /v1 · bearer | emphasis |
| `c-pg` | apps/api → PostgreSQL 18 | SQL · outbox | security |
| `c-api-vk` | apps/api → Valkey 8 | bộ đếm auth · rate limit | dashed |
| `c-relay` | Worker BullMQ → PostgreSQL 18 | outbox.relay | dashed |
| `c-consume` | Worker BullMQ → Valkey 8 | BullMQ | dashed |
| `c-s3-url` | apps/api → S3 bucket | presigned POST | solid |
| `c-s3-web` | apps/web (Next.js + BFF) → S3 bucket | upload POST | solid |
| `c-s3-mobile` | apps/mobile → S3 bucket | upload POST policy | solid |
| `c-scan` | Worker BullMQ → S3 bucket | scan ClamAV · magic bytes | dashed |
| `c-lk-token` | apps/api → LiveKit SFU + TURN | token ≤ 2h | security |
| `c-lk-web` | apps/web (Next.js + BFF) → LiveKit SFU + TURN | media E2EE (WebRTC) | solid |
| `c-lk-mobile` | apps/mobile → LiveKit SFU + TURN | media E2EE (WebRTC) | solid |
| `c-ai` | Worker BullMQ → ai-extractor | HTTP/gRPC nội bộ | security |
| `c-ocr` | ai-extractor → Server OCR nội bộ BV | OCR (PHI) · VPN / mạng BV | security |
| `c-expo` | Worker BullMQ → Expo Push Service | Expo Push — không PHI | dashed |
| `c-fcm` | Expo Push Service → FCM / APNs | chuyển tiếp | dashed |
| `c-webpush` | Worker BullMQ → Push service trình duyệt | Web Push VAPID | dashed |
| `c-sms` | Worker BullMQ → SMS / Zalo ZNS | OTP · dự phòng Nguy hiểm | dashed |
| `c-eas` | EAS Build / Update → apps/mobile | build + OTA | dashed |
| `c-his` | HIS/EMR bệnh viện → apps/api | FHIR — tương lai | dashed |

### Cards (4)

**Giao thức**

- Web: trình duyệt → BFF Next.js (cookie httpOnly; Secure; SameSite=Strict) → REST /v1; mobile: bearer trong SecureStore → REST /v1
- Sự kiện cảnh báo/thông báo ghi transactional outbox cùng transaction nghiệp vụ; worker outbox.relay enqueue BullMQ với jobId idempotent (NFR-035)
- Upload: API cấp presigned POST policy 60 giây (content-length-range ≤ 20 MB) → client POST thẳng S3 → worker scan ClamAV + kiểm magic bytes; chưa scanStatus=clean thì không xem/tải được
- Push: worker gửi Expo Push (→ FCM/APNs) và Web Push VAPID (→ push service trình duyệt); SMS/Zalo cho OTP và dự phòng cảnh báo

**Bảo mật & quyền**

- MFA TOTP + lockout 5 lần sai/15 phút; idle 15 phút thực thi ở server (bản ghi phiên lastActivityAt); phiên nhân viên tối đa 12 giờ
- PermissionsGuard can()/PERMS, scope teamId trong SQL; danh mục quyền chuẩn theo SRS Phụ lục 6.7
- Break-glass (AccessGrant 4 giờ) không gồm consent:manage/link:manage; head rà soát; audit append-only ≥ 10 năm (đề xuất)
- Không PHI trong payload push và log

**Luồng AI**

- Chuỗi cổng: khóa dịch vụ → ai-extractor hoạt động (cờ vận hành) → phiên → scope → đồng ý aiReading
- ai-extractor là container riêng, chỉ nhận job từ worker, chỉ gọi ra server OCR nội bộ BV — không có egress AI ra nước ngoài
- Kết quả vào LabResult chờ duyệt; nhân viên lâm sàng duyệt từng giá trị; confidence < 0,8 đánh dấu; FR-408 nhập tay khi OCR lỗi
- Hợp đồng API, độ chính xác, đơn vị, SLA của server OCR: chờ CNTT BV (spike M1)

**Gói mã dùng chung — không phải container**

- @liver-care/ui — Tamagui tokens/components
- @liver-care/core — PELD · MELD 3.0 · triage · access (build tsup → dist/)
- @liver-care/contracts — zod schema + openapi.json (contract-first)

## D3 · Triển khai Cloud — Phương án A — Triển khai Cloud nội địa — Phương án A (VNG Cloud chính / FPT Cloud thay thế)

Tệp: `docs/02-architecture/diagrams/03-deploy-cloud.html` (+ `03-deploy-cloud.png`) · Nhúng trong `docs/02-architecture/DEPLOYMENT.md` · Candidate: `.archify/architecture-hld-20261220-173000/d3-deploy-cloud.json` · Trạng thái: **PASS 2026-12-22**

### Bảng nodes (23)

| ID | Nhãn | Phụ chú (sublabel) | Tag | Loại |
|---|---|---|---|---|
| `users` | Người dùng / Internet | web + mobile |  | external |
| `waf` | WAF / vLB | HTTPS · TLS · lưu lượng vào |  | security |
| `web` | Web BFF ×2 | Next.js standalone (container) |  | frontend |
| `api` | API ×2 | NestJS 11 · /v1 · Docker Compose |  | backend |
| `worker` | Worker BullMQ ×1–2 | outbox · push · AI · scan |  | backend |
| `ai-extractor` | ai-extractor | adapter OCR · không IP công khai |  | backend |
| `clamav` | ClamAV (clamd ×1–2) | scan virus · freshclam mirror |  | security |
| `vdb` | PostgreSQL 18 HA (vDB) | PITR · outbox · PHI |  | database |
| `valkey` | Valkey 8 | BullMQ · AOF · noeviction |  | database |
| `vstorage` | vStorage S3 | endpoint public · presigned POST |  | cloud |
| `kms` | KMS / secret manager | khóa AES · JWT · VAPID · LiveKit |  | security |
| `monitoring` | Observability | Prometheus · Grafana · Loki |  | backend |
| `egress` | Proxy egress + NAT | allowlist · HTTPS 443 |  | security |
| `livekit` | LiveKit SFU + TURN | vServer VN · IP công khai | UDP 3478 · 50000–60000 | backend |
| `vpn` | VPN site-to-site | cloud ↔ BV · mTLS đề xuất |  | security |
| `ocr` | Server OCR nội bộ BV | CNTT BV sở hữu | PHI | external |
| `dr` | DR — NCC / vùng thứ hai | backup mã hóa · trong nước | khuyến nghị — chờ BGĐ | database |
| `expopush` | Expo Push Service | push mobile — không PHI |  | external |
| `fcmapns` | FCM / APNs | Google · Apple |  | external |
| `browserpush` | Push service trình duyệt | FCM · Apple · Mozilla |  | external |
| `sms` | SMS / Zalo ZNS | vendor CHƯA CHỌN |  | external |
| `ops` | Egress build/ops | GitHub · npm · registry · Expo CDN |  | external |
| `eas` | EAS Build / Update | CI/CD mobile (Expo) |  | external |

### Bảng boundaries (5)

| Boundary | Loại | Thành phần |
|---|---|---|
| VNG Cloud — vùng chính (FPT Cloud thay thế) | region | `waf`, `web`, `api`, `worker`, `ai-extractor`, `clamav`, `vdb`, `valkey`, `vstorage`, `kms`, `monitoring`, `egress`, `livekit`, `vpn` |
| Mạng riêng (private network) | security-group | `api`, `worker`, `clamav`, `vdb`, `valkey`, `ai-extractor` |
| Mạng BV — CNTT BV | region | `ocr` |
| DR trong nước | region | `dr` |
| Đích egress — allowlist, đánh giá xuyên biên giới | region | `expopush`, `fcmapns`, `browserpush`, `sms`, `ops` |

### Bảng connections (30)

| ID | Từ → Đến | Nhãn | Kiểu |
|---|---|---|---|
| `c-in` | Người dùng / Internet → WAF / vLB | HTTPS | emphasis |
| `c-waf-web` | WAF / vLB → Web BFF ×2 | route web | solid |
| `c-waf-api` | WAF / vLB → API ×2 | /v1 mobile | solid |
| `c-web-api` | Web BFF ×2 → API ×2 | BFF proxy /v1 | emphasis |
| `c-api-db` | API ×2 → PostgreSQL 18 HA (vDB) | SQL · outbox | security |
| `c-api-vk` | API ×2 → Valkey 8 | bộ đếm auth | dashed |
| `c-wk-vk` | Worker BullMQ ×1–2 → Valkey 8 | BullMQ | dashed |
| `c-wk-db` | Worker BullMQ ×1–2 → PostgreSQL 18 HA (vDB) | outbox.relay | dashed |
| `c-url` | API ×2 → vStorage S3 | presigned POST policy | solid |
| `c-post` | Người dùng / Internet → vStorage S3 | upload POST ≤ 20 MB | dashed |
| `c-wk-s3` | Worker BullMQ ×1–2 → vStorage S3 | magic bytes | dashed |
| `c-scan` | Worker BullMQ ×1–2 → ClamAV (clamd ×1–2) | scan virus | dashed |
| `c-media` | Người dùng / Internet → LiveKit SFU + TURN | media WebRTC / TURN | solid |
| `c-token` | API ×2 → LiveKit SFU + TURN | token ≤ 2h | security |
| `c-ai` | Worker BullMQ ×1–2 → ai-extractor | HTTP/gRPC nội bộ | security |
| `c-ai-vpn` | ai-extractor → VPN site-to-site | OCR (PHI) | security |
| `c-vpn-ocr` | VPN site-to-site → Server OCR nội bộ BV | tunnel cloud ↔ BV | security |
| `c-kms-api` | API ×2 → KMS / secret manager | bí mật | security |
| `c-kms-wk` | Worker BullMQ ×1–2 → KMS / secret manager | bí mật | security |
| `c-mon-api` | API ×2 → Observability | log · metrics | dashed |
| `c-mon-wk` | Worker BullMQ ×1–2 → Observability | metrics | dashed |
| `c-egress` | Worker BullMQ ×1–2 → Proxy egress + NAT | push · SMS (443) | dashed |
| `c-eg-expo` | Proxy egress + NAT → Expo Push Service | — | dashed |
| `c-eg-bp` | Proxy egress + NAT → Push service trình duyệt | — | dashed |
| `c-eg-sms` | Proxy egress + NAT → SMS / Zalo ZNS | — | dashed |
| `c-eg-ops` | Proxy egress + NAT → Egress build/ops | — | dashed |
| `c-fcm` | Expo Push Service → FCM / APNs | chuyển tiếp | dashed |
| `c-repl` | PostgreSQL 18 HA (vDB) → DR — NCC / vùng thứ hai | backup mã hóa + PITR | security |
| `c-bk` | vStorage S3 → DR — NCC / vùng thứ hai | đồng bộ object | dashed |
| `c-eas` | EAS Build / Update → Người dùng / Internet | build + OTA | dashed |

### Cards (3)

**Đường dữ liệu chính**

- Internet → WAF/vLB → web BFF ×2 + API ×2 (Docker Compose trên vServer) → vDB PostgreSQL HA + Valkey + worker ×1–2
- Upload: API cấp presigned POST policy (content-length-range ≤ 20 MB, 60 giây) → client POST thẳng endpoint public vStorage → worker scan ClamAV + magic bytes (ngoại lệ có kiểm soát của mô hình 3 vùng)
- AI: worker → ai-extractor (private network, chỉ nhận từ worker) → VPN site-to-site → server OCR nội bộ BV (CNTT BV) — không egress AI ra nước ngoài
- Video: LiveKit SFU + TURN trên vServer VN có IP công khai (443/TCP, 7881/TCP, 3478/UDP, 50000–60000/UDP); chỉ chấp nhận token do API cấp

**Egress & bí mật**

- Mọi đường ra Internet từ private network đi qua proxy egress allowlist (HTTPS 443); WAF/vLB chỉ cho lưu lượng vào
- Runtime: Expo Push (→ FCM/APNs), push service trình duyệt, SMS/Zalo ZNS (vendor chưa chọn) — đánh giá xuyên biên giới
- Build/ops: GitHub, npm registry, container registry, Expo/EAS update CDN, freshclam, vá OS, NTP, OCSP
- KMS/secret manager giữ khóa AES-256-GCM, JWT, VAPID, LiveKit, mTLS OCR; khóa backup tách khỏi nhà cung cấp DR

**HA & DR**

- Web ×2, API ×2, vDB HA (1 writer + 1 reader), Valkey (vCache hoặc sentinel), worker ×1–2 — trần đề xuất, right-sizing theo số liệu thật
- Backup hằng ngày + PITR (RPO ≤ 1 giờ đề xuất — chờ CNTT BV); bản sao mã hóa
- DR nhà cung cấp/vùng thứ hai trong nước: khuyến nghị — chờ BGĐ; staging cùng topology dùng OCR thử nghiệm hoặc stub

## D4 · Triển khai On-prem — Phương án B — Triển khai On-prem — Phương án B (3 vùng mạng)

Tệp: `docs/02-architecture/diagrams/04-deploy-onprem.html` (+ `04-deploy-onprem.png`) · Nhúng trong `docs/02-architecture/DEPLOYMENT.md` · Candidate: `.archify/architecture-hld-20261220-173000/d4-deploy-onprem.json` · Trạng thái: **PASS 2026-12-22**

### Bảng nodes (29)

| ID | Nhãn | Phụ chú (sublabel) | Tag | Loại |
|---|---|---|---|---|
| `internet` | Người dùng / Internet | web + mobile |  | external |
| `itops` | Vận hành IT của BV | quản trị từ xa |  | external |
| `firewall` | Firewall / WAF | biên mạng BV |  | security |
| `nginx` | Reverse proxy nginx | TLS terminate · DMZ |  | security |
| `livekit` | LiveKit SFU + TURN | DMZ · IP công khai | UDP 3478 · 50000–60000 | backend |
| `egress` | Proxy egress | allowlist · HTTPS 443 |  | security |
| `vpn` | VPN vận hành | quản trị từ xa |  | security |
| `web` | Web BFF ×2 | Next.js standalone |  | frontend |
| `api` | API ×2 | NestJS 11 · /v1 |  | backend |
| `worker` | Worker BullMQ ×1–2 | outbox · push · AI · scan |  | backend |
| `ai-extractor` | ai-extractor | adapter OCR · chỉ nhận từ worker |  | backend |
| `gateway` | Upload gateway | nhận presigned POST policy |  | backend |
| `clamav` | ClamAV (clamd ×1–2) | scan virus · freshclam mirror |  | security |
| `monitoring` | Observability | Prometheus · Grafana · Loki |  | backend |
| `patroni` | PostgreSQL 18 | Patroni ×3 · outbox · PHI |  | database |
| `etcd` | etcd ×3 | DCS Patroni (hoặc RAFT) |  | database |
| `valkey` | Valkey 8 | sentinel ×3 · AOF |  | database |
| `minio` | MinIO ×3 | S3-compatible · tài liệu |  | cloud |
| `kms` | KMS / Vault nội bộ | khóa AES · JWT · VAPID · LiveKit |  | security |
| `backup` | Backup NAS / tape | 3-2-1 · mã hóa |  | database |
| `ocr` | Server OCR nội bộ BV | CNTT BV sở hữu | PHI | external |
| `drsite` | DR site — phòng máy 2 | replication + WAL |  | database |
| `ups` | UPS + máy phát | điện dự phòng |  | external |
| `expopush` | Expo Push Service | push mobile — không PHI |  | external |
| `fcmapns` | FCM / APNs | Google · Apple |  | external |
| `browserpush` | Push service trình duyệt | FCM · Apple · Mozilla |  | external |
| `sms` | SMS / Zalo ZNS | vendor CHƯA CHỌN |  | external |
| `ops` | Egress build/ops | GitHub · npm · registry · Expo CDN |  | external |
| `eas` | EAS Build / Update | CI/CD mobile (Expo) |  | external |

### Bảng boundaries (5)

| Boundary | Loại | Thành phần |
|---|---|---|
| Vùng 1 · DMZ | security-group | `nginx`, `firewall`, `livekit`, `vpn`, `egress` |
| Vùng 2 · Zone ứng dụng | region | `web`, `api`, `worker`, `ai-extractor`, `gateway`, `clamav`, `monitoring` |
| Vùng 3 · Zone dữ liệu | region | `patroni`, `etcd`, `valkey`, `minio`, `kms`, `backup` |
| Mạng BV (ngoài nền tảng) | region | `ocr`, `drsite` |
| Đích egress — allowlist, đánh giá xuyên biên giới | region | `expopush`, `fcmapns`, `browserpush`, `sms`, `ops` |

### Bảng connections (36)

| ID | Từ → Đến | Nhãn | Kiểu |
|---|---|---|---|
| `c-in` | Người dùng / Internet → Firewall / WAF | HTTPS · media | emphasis |
| `c-fw-ngx` | Firewall / WAF → Reverse proxy nginx | HTTPS 443 | solid |
| `c-fw-lk` | Firewall / WAF → LiveKit SFU + TURN | WebRTC / TURN | solid |
| `c-ngx-web` | Reverse proxy nginx → Web BFF ×2 | route web | solid |
| `c-ngx-api` | Reverse proxy nginx → API ×2 | /v1 mobile | solid |
| `c-web-api` | Web BFF ×2 → API ×2 | BFF proxy /v1 | emphasis |
| `c-token` | API ×2 → LiveKit SFU + TURN | token ≤ 2h | security |
| `c-api-db` | API ×2 → PostgreSQL 18 | SQL · outbox | security |
| `c-etcd` | PostgreSQL 18 → etcd ×3 | bầu leader | dashed |
| `c-api-vk` | API ×2 → Valkey 8 | bộ đếm auth | dashed |
| `c-wk-vk` | Worker BullMQ ×1–2 → Valkey 8 | BullMQ | dashed |
| `c-wk-db` | Worker BullMQ ×1–2 → PostgreSQL 18 | outbox.relay | dashed |
| `c-ngx-gw` | Reverse proxy nginx → Upload gateway | upload POST ≤ 20 MB | dashed |
| `c-api-gw` | API ×2 → Upload gateway | presigned POST | solid |
| `c-gw-minio` | Upload gateway → MinIO ×3 | cổng hẹp | dashed |
| `c-scan` | Worker BullMQ ×1–2 → ClamAV (clamd ×1–2) | scan virus | dashed |
| `c-wk-minio` | Worker BullMQ ×1–2 → MinIO ×3 | magic bytes | dashed |
| `c-ai` | Worker BullMQ ×1–2 → ai-extractor | HTTP/gRPC nội bộ | security |
| `c-ocr` | ai-extractor → Server OCR nội bộ BV | OCR (PHI) | security |
| `c-kms-api` | API ×2 → KMS / Vault nội bộ | bí mật | security |
| `c-kms-wk` | Worker BullMQ ×1–2 → KMS / Vault nội bộ | bí mật | security |
| `c-mon-api` | API ×2 → Observability | log · metrics | dashed |
| `c-mon-wk` | Worker BullMQ ×1–2 → Observability | metrics | dashed |
| `c-egress` | Worker BullMQ ×1–2 → Proxy egress | push · SMS (443) | dashed |
| `c-eg-expo` | Proxy egress → Expo Push Service | — | dashed |
| `c-eg-bp` | Proxy egress → Push service trình duyệt | — | dashed |
| `c-eg-sms` | Proxy egress → SMS / Zalo ZNS | — | dashed |
| `c-eg-ops` | Proxy egress → Egress build/ops | — | dashed |
| `c-fcm` | Expo Push Service → FCM / APNs | chuyển tiếp | dashed |
| `c-bk-db` | PostgreSQL 18 → Backup NAS / tape | 3-2-1 | security |
| `c-bk-s3` | MinIO ×3 → Backup NAS / tape | 3-2-1 | dashed |
| `c-dr` | PostgreSQL 18 → DR site — phòng máy 2 | replication + WAL | security |
| `c-ops` | Vận hành IT của BV → VPN vận hành | quản trị | security |
| `c-vpn-mon` | VPN vận hành → Observability | truy cập quản trị (TLS) | security |
| `c-ups` | UPS + máy phát → PostgreSQL 18 | điện dự phòng | dashed |
| `c-eas` | EAS Build / Update → Người dùng / Internet | build + OTA | dashed |

### Cards (3)

**3 vùng mạng**

- Vùng 1 · DMZ: Firewall/WAF, reverse proxy nginx, LiveKit SFU + TURN (cổng media công khai: 443/TCP, 7881/TCP, 3478/UDP, 50000–60000/UDP), proxy egress
- Vùng 2 · Zone ứng dụng: web BFF ×2, API ×2, worker ×1–2, ai-extractor, upload gateway, ClamAV, monitoring
- Vùng 3 · Zone dữ liệu: Patroni ×3 + etcd ×3, Valkey sentinel ×3, MinIO ×3, KMS/Vault, backup — không kết nối trực tiếp ra Internet
- Upload: presigned POST policy qua nginx → upload gateway → MinIO (MinIO không nhận kết nối từ DMZ/Internet)

**Egress & phụ thuộc ngoài**

- Mọi đường ra Internet của Zone ứng dụng đi qua proxy egress allowlist (HTTPS 443)
- Runtime: Expo Push (→ FCM/APNs), push service trình duyệt, SMS/Zalo ZNS (vendor chưa chọn) — đánh giá xuyên biên giới
- Build/ops: GitHub, npm registry, container registry, Expo/EAS update CDN, freshclam mirror, vá OS
- ai-extractor chỉ gọi server OCR nội bộ BV trong mạng BV — không egress AI; không dùng LiveKit Cloud

**Độ sẵn sàng**

- Patroni ×3 + etcd ×3, Valkey sentinel ×3, MinIO ×3; web ×2 + API ×2 (vẽ 1 node đại diện cho mỗi tầng)
- Backup NAS + tape 3-2-1 mã hóa bằng khóa backup riêng; DR site phòng máy thứ hai (RPO 24 h / RTO 4 h đề xuất; RPO ≤ 1 giờ — chờ CNTT BV)
- UPS + máy phát; VPN cho vận hành từ xa; khóa và bí mật trong KMS/Vault nội bộ

## Luồng chính — vị trí thể hiện trên sơ đồ

| Luồng | D1 | D2 | D3 (A) | D4 (B) |
|---|---|---|---|---|
| Auth MFA / phiên | web+BFF → API; mobile → API (bearer) | apps/web (BFF) → apps/api; apps/mobile → apps/api; card "Bảo mật & quyền" | Internet → WAF/vLB → Web BFF ×2 → API ×2; mobile: WAF → API | Internet → Firewall → nginx → Web BFF → API; mobile: nginx → API |
| Báo cáo triệu chứng → cảnh báo Nguy hiểm | caregiver → mobile → API → PostgreSQL (outbox) → Expo Push/FCM-APNs, push trình duyệt, SMS | apps/api → PostgreSQL (SQL · outbox) → worker outbox.relay → Expo Push → FCM/APNs; Web Push VAPID; SMS | API → vDB; worker → proxy egress → Expo Push / push trình duyệt / SMS | API → Patroni; worker → proxy egress (DMZ) → Expo Push / push trình duyệt / SMS |
| Upload tài liệu (presigned POST policy) | API cấp POST policy → S3; mobile → S3 | API → S3 (presigned POST); web/mobile → S3 (upload POST); worker → S3 (scan ClamAV · magic bytes) | API → vStorage; người dùng → vStorage (endpoint public); worker → ClamAV + vStorage | nginx → upload gateway → MinIO; API → gateway; worker → ClamAV + MinIO |
| AI trích xuất (OCR nội bộ BV) | API (worker) → ai-extractor → Server OCR nội bộ BV | worker → ai-extractor → Server OCR nội bộ BV | worker → ai-extractor → VPN site-to-site → Server OCR nội bộ BV | worker → ai-extractor → Server OCR nội bộ BV (mạng BV) |
| Khám video 1:1 | API → LiveKit + TURN (token ≤ 2h); web/mobile → LiveKit (media E2EE) | apps/api → LiveKit SFU + TURN; web/mobile → LiveKit | Người dùng → LiveKit SFU + TURN (vServer VN, IP công khai); API → LiveKit | Internet → Firewall → LiveKit SFU + TURN (DMZ); API → LiveKit |
| Xuất CSV / rà soát break-glass | head → web ("rà soát break-glass · xuất CSV") → API → PostgreSQL | apps/web → apps/api → PostgreSQL | như Auth → vDB | như Auth → Patroni |
| Build/OTA mobile | EAS → mobile | EAS → apps/mobile | EAS → người dùng; build/ops egress qua proxy | EAS → Internet; build/ops egress qua proxy |
| Vận hành / giám sát / bí mật | vận hành IT → Observability; API → Observability | — | API/worker → Observability, KMS; vDB/vStorage → DR | vận hành IT → VPN → Observability; API/worker → KMS/Vault; Patroni/MinIO → backup; Patroni → DR site; UPS |

## Ghi chú lịch sử

- **(a) 2026-12-20 — Vẽ lại chuẩn C4 + tách HLD/Deployment**: 4 sơ đồ được sửa lại đúng chuẩn C4 (Simon Brown) — bỏ package mã nguồn khỏi C4 L1/L2, D3/D4 thuần vật lý triển khai. Ánh xạ tài liệu: **01 + 02 → `docs/02-architecture/ARCHITECTURE.md` (HLD phần mềm)**; **03 + 04 → `docs/02-architecture/DEPLOYMENT.md` (kiến trúc triển khai)**. Receipt PASS: D1 (review-4), D2 (review-7/d2-containers), D3 (review-7/d3-deploy-cloud).
- **(b) 2026-12-21 — Vòng fix split-c4 (F-001/F-004/F-006/F-007/F-011)**: thêm EAS ở D4 + quan hệ HA (api2→vstorage ở D3; api2→gateway ở D4) + sms sublabel "CHƯA CHỌN vendor" + monitoring type backend. D4 sửa layout tới PASS với quality `showcase` (receipt cuối: review-11, 4 gate validate→deliver→check→browser-check, 0 diagnostics; sha HTML == sha artifact receipt): không dùng via (gây proper-crossing cascade), chỉ fromSide/toSide + labelAt + dịch hàng dịch vụ ngoài lên 12px. Ghi chú "vẽ gọn 1 instance đại diện cho tầng — HA thực tế web×2 + api×2; mobile gọi /v1 qua nginx" đã thêm vào card 3 vùng mạng.
- **(c) 2026-12-22 — Áp dụng review tài liệu 2026-12-22 (A13/A14/B21/B22, D12/D13/D25)**: sửa nhãn trong HTML bằng thay chuỗi (không đổi bố cục): D1 `head→web` "rà soát break-glass · CSV", `doctor→web` "duyệt AI · khám video 1:1", `api→webpush` "push web · VAPID (worker)", thẻ Push "worker gửi qua BullMQ"; D2/D3/D4 thẻ Web Push "worker gửi qua BullMQ"; D4 `livekit→minio` "ghi hình (P3+, có đồng ý)" + ghi chú egress ghi hình P2 trên Cloud; "bác sĩ duyệt" → "nhân viên lâm sàng (document:approve) duyệt". Luồng 9/10 trong bảng trên viết lại theo ARCHITECTURE 5.2 (i)/(j). **PNG 01–04 chưa render lại — đã cũ so với HTML.** Nhãn dài hơn trong HTML được nén theo `textLength` sẵn có; receipt PASS cũ không còn khớp sha HTML.
- **(d) 2026-12-22 — Áp dụng audit đa vai trò vòng 1 (E1/E2/E12/E16)**: sửa nhãn bằng thay chuỗi trong 4 JSON nguồn + 4 HTML (không đổi bố cục): ai-extractor = **adapter gọi server OCR nội bộ của BV** (bỏ "OCR tự train", bỏ GPU riêng); LiveKit = **self-host nội địa từ V1** kèm TURN tự host (D1/D2/D3 nhãn "LiveKit self-host (VN)"; D4 "LiveKit self-host (V1)", node `livekit-cloud` đổi nhãn "LiveKit Cloud (SG) — không dùng"); vùng dịch vụ ngoài D2/D3 đổi nhãn "Dịch vụ ngoài runtime — Expo/EAS: xuyên biên giới; LiveKit: tự host VN"; Expo Push ghi "qua FCM/APNs", Web Push giao qua push service trình duyệt (đánh giá xuyên biên giới); token video "TTL ≤ 2h" (= min(2 giờ, hết cửa sổ vào phòng + 60 phút)); RPO đề xuất ≤ 1h (chờ CNTT BV). **Giới hạn**: LiveKit ở D2/D3 vẫn nằm trong vùng dịch vụ ngoài và node `livekit-cloud` ở D4 vẫn còn — cần vẽ lại (Archify) để chuyển LiveKit vào boundary nền tảng/vùng VNG và gỡ node Cloud. **PNG 01–04 cũ so với HTML.**
- **(e) 2026-12-22 — Vẽ lại cấu trúc 4 sơ đồ (audit vòng 2: F8, F9, F10, E1, E2, E12, E13; EA-01…EA-05, EA-24; OPS-04)**: viết lại 4 candidate JSON (bố cục mới, đặt vị trí thủ công) và chạy lại `finalize` — cả 4 PASS (validate → deliver → check → browser-check, quality `showcase`; còn cảnh báo i18n renderer và gợi ý rà soát giao cắt đường nối — không phải lỗi gate). **D1** 22 node · 24 quan hệ · 3 boundary: thêm Server OCR nội bộ BV, FCM/APNs, push service trình duyệt thành node riêng (11 hệ thống ngoài); LiveKit + TURN chuyển vào boundary nền tảng; head "rà soát break-glass · xuất CSV"; web là BFF. **D2** 16 · 21 · 3: 9 container (thêm LiveKit SFU + TURN; ai-extractor container riêng → Server OCR nội bộ BV), worker gửi Expo Push/Web Push/SMS, outbox.relay, upload presigned POST policy; bỏ câu "không còn DPA — model tự host" và "dữ liệu huấn luyện". **D3** 23 · 30 · 5: thêm proxy egress + NAT (allowlist runtime + build/ops), VPN site-to-site → Server OCR nội bộ BV, ClamAV, KMS/secret manager, LiveKit SFU + TURN trong VNG Cloud, ai-extractor trong mạng riêng; DR "khuyến nghị — chờ BGĐ". **D4** 29 · 36 · 5: LiveKit SFU + TURN ở DMZ, **xóa node "LiveKit Cloud (SG)"** và 2 quan hệ của nó, thêm proxy egress, ClamAV, KMS/Vault, Server OCR + DR site trong mạng BV. PNG 01–04 **đã xuất lại** từ HTML mới (thay bản cũ). Receipt finalize lưu ngoài repo (scratchpad phiên làm việc). Ghi chú (c)/(d) về PNG cũ và LiveKit nằm ngoài boundary không còn hiệu lực.

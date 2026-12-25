# Tài liệu Kiến trúc mức cao phần mềm (HLD) — Liver Care Platform

**Dự án:** Nền tảng quản lý người bệnh suy gan giai đoạn cuối và ghép gan
**Đơn vị:** Khoa Gan mật tụy & Ghép gan — Bệnh viện Nhi Đồng 2 (Việt Nam)
**Đối tượng:** trẻ em < 12 tuổi (PELD) và người bệnh ≥ 12 tuổi (MELD 3.0)

> Tài liệu này mô tả **kiến trúc mức cao phần mềm (High-Level Design)** của sản phẩm đích V1 — khớp tuyệt đối với [`docs/01-requirements/BRD.md`](../01-requirements/BRD.md) (bản 2.9), [`docs/01-requirements/SRS.md`](../01-requirements/SRS.md) (bản 2.9) và [`docs/02-architecture/TECH-STACK.md`](./TECH-STACK.md) (bản 1.7). Kiến trúc triển khai (hạ tầng vật lý, phương án A/B/C, sizing, TCO, bảo mật hạ tầng) được tách riêng tại [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md) (bản 1.6). Mọi mâu thuẫn (nếu có) lấy BRD/SRS/TECH-STACK làm chuẩn và phải báo cáo lại để sửa tài liệu này. **SRS là đặc tả đích V1; mã nguồn hiện tại là prototype, không phải chuẩn** — sai lệch giữa prototype và đặc tả ghi vào [`docs/04-quality/PROTOTYPE-GAPS.md`](../04-quality/PROTOTYPE-GAPS.md). Câu hỏi mở chỉ quản lý tại [`docs/decisions/OPEN-QUESTIONS.md`](../decisions/OPEN-QUESTIONS.md) (OQ-xxx).
>
> Tài liệu đi kèm **2 sơ đồ kiến trúc phần mềm** (định dạng HTML explorable, đặt tại [`docs/02-architecture/diagrams/`](./diagrams/)): `01-system-context.html` (C4 L1), `02-containers.html` (C4 L2). 2 sơ đồ triển khai `03-deploy-cloud.html` / `04-deploy-onprem.html` đi kèm [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md). Sơ đồ và tài liệu dùng **cùng một inventory** (actor, hệ thống ngoài, container, luồng, phương án triển khai) — mọi khác biệt giữa hai bên là lỗi phải sửa.

---

## 0. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| Tên tài liệu | Tài liệu Kiến trúc mức cao phần mềm (HLD) — Liver Care Platform |
| Phiên bản | 1.46 |
| Ngày | 2026-12-24 |
| Người soạn | Nhóm kiến trúc |
| Trạng thái | Chờ phê duyệt |
| Chuẩn tham chiếu | C4 model (Context/Container); NIST CSF 2.0; OWASP ASVS 4.0.3; ISO/IEC 25010:2023 |

### 0.1 Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0-chuẩn hóa | 2026-12-20 | Nhóm kiến trúc | Lập HLD chuẩn hóa cho sản phẩm đích V1: ngữ cảnh hệ thống (C4 L1), kiến trúc container (C4 L2), 8 luồng dữ liệu chính, 2 phương án triển khai (cloud nội địa / on-prem) + lộ trình hybrid khuyến nghị, bảo mật & quyền riêng tư, chuẩn & tuân thủ (có URL kiểm chứng), NFR kiến trúc, ADR-001…ADR-010, RK-01…RK-08, câu hỏi mở. Khớp BRD/SRS bản 2.0-chuẩn hóa và TECH-STACK. |
| 1.1 | 2026-12-20 | Nhóm kiến trúc | Áp dụng fix-list vòng review 1 (biên bản review kiến trúc vòng 1 — đã lưu trữ, không còn trong repo, F-001…F-030): cập nhật chuẩn pháp lý EMR (**TT 13/2025/TT-BYT** thay TT 46/2018/TT-BYT — đã hết hiệu lực từ 21/7/2025 — F-001); đồng bộ inventory container 15 + vị trí Web Push (F-003); bổ sung luồng (i) ghép gan — BR-64 và luồng (j) đăng ký/liên kết/đồng ý — BR-66/67/68, bảng ánh xạ luồng ↔ BR/FR (F-004); egress vendor cho cả 2 phương án triển khai + upload gateway on-prem (F-002/F-006); capacity 2 kịch bản + mô hình tải (F-005); mục mới 6.5 bàn giao & năng lực vận hành (F-007); TCO 3 năm, ma trận nhân sự, trọng số tiêu chí, kích hoạt C2/C3 (F-008); ADR-003/ADR-009 về trạng thái "Đề xuất — chờ hội đồng" (F-009); SMS cho OTP đăng nhập (F-010); dự phòng AI/video/queue (F-011/F-016/F-017); sửa nguồn hằng số bảo mật (F-014); chuẩn hóa tuyên bố dữ liệu nội địa (F-019); uptime + câu hỏi mở mới + đối chiếu BRD mục 14 (F-020/F-021/F-024); bảng rủi ro thêm cột + RK-09 (F-022); mục mới 8.5 checklist trước go-live (F-023); sửa định nghĩa SaMD IMDRF N10 (F-025); sửa health check endpoint (F-029); tiêu chí 13 gắn NFR-033 (F-030). Đồng bộ 4 sơ đồ HTML + `diagrams-summary.md`. |
| 1.2 | 2026-12-20 | Nhóm kiến trúc | **Nhúng 4 sơ đồ dạng hình ảnh PNG vào tài liệu** (C4 L1 ở mục 3, C4 L2 ở mục 5, triển khai Phương án A/B ở mục 6.1/6.2) — bản tương tác HTML vẫn giữ tại `docs/02-architecture/diagrams/*.html`; sửa URL Luật KBCB 15/2023 (verify-standards F-01: nguồn cũ trỏ tệp dự thảo → thay bằng Cổng Chính phủ). |
| 1.3 | 2026-12-20 | Nhóm kiến trúc | Delta AI: thay API trích xuất AI của vendor nước ngoài bằng dịch vụ AI trích xuất nội bộ — OCR tự train, tự host nội địa (ai-extractor) — theo chỉ đạo người dùng. |
| 1.4 | 2026-12-20 | Nhóm kiến trúc | Áp dụng fix-list review Delta AI (biên bản review — đã lưu trữ, không còn trong repo, F-003/F-005/F-008/F-010/F-014): tách ai-extractor khỏi bảng hệ thống ngoài 3.2 (còn 10 mục) thành bảng "Dịch vụ nội bộ" riêng và sửa số đếm ở 3.1/13.1; thống nhất danh sách vendor nước ngoài cần đánh giá xuyên biên giới thành "LiveKit / Expo Push / EAS" kèm ghi chú pháp chế (S3/AWS là phương án đổi provider — NFR-064); bổ sung năng lực AI/ML vào 6.4 (nhân sự, M3/M6) và 6.5 (ma trận kỹ năng + runbook model OCR); bổ sung bus factor + phương án GPU hỏng vào RK-10; bỏ tham số "(effort medium)" ở 9.1; cập nhật phong cách kiến trúc 4.1 (ai-extractor là dịch vụ nội bộ riêng). |
| 1.5 | 2026-12-20 | Nhóm kiến trúc | **Tách HLD/Deployment + sửa sơ đồ đúng chuẩn C4 (chỉ đạo người dùng 2026-12-20)**: tách nội dung triển khai vật lý sang [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md) mới (mục 6 → DEPLOYMENT mục 4–7/8/9; mục 9 → DEPLOYMENT mục 8/9; phần bảo mật hạ tầng vật lý của 7.1/7.4/7.5 → DEPLOYMENT mục 10; câu hỏi mở triển khai của mục 12 → DEPLOYMENT mục 11; phụ lục 13.2 → DEPLOYMENT mục 12); sửa sơ đồ đúng chuẩn C4 của Simon Brown — D1: platform = 4 thành phần chạy (web, mobile, api, ai-extractor) + 6 actor + 10 hệ thống ngoài (bỏ vẽ 3 package mã như thành phần hệ thống); D2: 8 container nền tảng + 5 hệ thống ngoài (bỏ boundary "monorepo" → "Liver Care Platform — runtime V1"; Web Push thành ghi chú quan hệ "API gửi, service worker ở trình duyệt"); D3/D4 thuần vật lý (zones, hosts, managed services, mạng). Cập nhật tham chiếu tại BRD/SRS/README. Số ARC/ADR/RK giữ nguyên. |
| 1.6 | 2026-12-22 | Nhóm kiến trúc | Áp dụng review tài liệu 2026-12-22: Web Push do worker (BullMQ) gửi; Observability là công cụ vận hành ngoài container L2; `head` chỉ rà soát break-glass; chuỗi kích hoạt AI sau scan sạch (`scanStatus`, service identity) + duyệt bởi nhân viên có `document:approve`; NFR-013 tách mã hóa/hash; pagination page-based + cursor; RFC 8030; Twilio Video (EOL đã rút lại); ghi hình P2 trên LiveKit Cloud vào đánh giá xuyên biên giới; uptime → NFR-034; SMS/Zalo dự phòng = Should; thuật ngữ nhóm tuổi PELD/MELD; video token TTL theo cửa sổ vào phòng. |
| 1.7 | 2026-12-22 | Nhóm kiến trúc | Áp dụng audit đa vai trò vòng 1 (2026-12-22): **LiveKit self-host trong nước từ V1** + TURN tự host (ADR-005, 3.2, 5.1, luồng (e), 7.6, RK-01, RK-11 mới — bỏ video khỏi danh sách xuyên biên giới); `ai-extractor` = **adapter gọi server OCR nội bộ của BV** (bỏ "OCR tự train"; RK-10, câu hỏi #12/#13); route AI prototype gọi `OCR_SERVICE_URL`, không egress; SaMD → **chưa kết luận — cần pháp chế xác minh** + Clinical Safety Officer + hazard log (8.3); định vị **công cụ hỗ trợ, không thay thế EMR/HIS**, TT 13/2025 là tham chiếu khi tích hợp EMR, roadmap V1.1 ưu tiên LIS; bảo mật: Expo Push qua FCM/APNs + push service trình duyệt vào danh sách xuyên biên giới, break-glass không gồm `consent:manage`/`link:manage` + rà soát 72 giờ, `admin` thao tác nhạy cảm cần `head` duyệt, presigned POST `content-length-range` + magic bytes, tài liệu chưa scan sạch không xem được, audit hash chain (đề xuất); backend: `packages/core` build tsup, error envelope có `code` (ADR-010), BFF cho web, idle 15 phút thực thi ở server (ARC-07 sửa), guard xác định BN từ tài nguyên, `can()` từ chối khi thiếu patient, transactional outbox (NFR-035), FR-1205 = chuyển thủ công theo runbook + spike M1, một định nghĩa TTL token video, CI + staging; máy trạng thái upload (E14); triage server là chuẩn + bộ luật có phiên bản (FR-209); ack/leo thang cảnh báo (FR-1207, luồng (f)); bảng `LabResult` (E7); FR-109/FR-408/FR-409/FR-1208; RPO đề xuất ≤ 1 giờ; tham chiếu BRD/SRS 2.6, đối chiếu đủ 18 câu hỏi BRD mục 14. **Sơ đồ: chỉ sửa nhãn — PNG 01–04 cũ, bố cục LiveKit cần vẽ lại.** |
| 1.8 | 2026-12-22 | Nhóm kiến trúc | Áp dụng audit đa vai trò vòng 2 (2026-12-22): **ADR-011…ADR-016 mới** (BFF web; transactional outbox + leo thang bền vững; bộ luật triage phiên bản hóa, server là chuẩn; `LabResult` chuẩn hóa; adapter OCR nội bộ `ai-extractor` container riêng; quản trị OTA) theo khung bối cảnh/quyết định/phương án khác/hệ quả, trạng thái "Đề xuất"; ADR-005/006/008 → "Chốt có điều kiện — chờ …"; câu trạng thái ADR khớp TECH-STACK 1.3 (mọi quyết định công nghệ chờ hội đồng xác nhận); inventory C4 khớp sơ đồ vẽ lại: **server OCR nội bộ BV + VPN cloud↔BV là hệ thống ngoài** (L1: 11 hệ thống ngoài — tách FCM/APNs và push service trình duyệt thành mục riêng; LiveKit + TURN chuyển thành thành phần do nền tảng vận hành, on-prem đặt ở **DMZ**; L2: 9 container + 7 hệ thống ngoài); kênh SMS/ZNS kích hoạt khi push không khả dụng **hoặc** cảnh báo Nguy hiểm chưa ack sau T phút (FR-1206); leo thang bền vững `DangerAlert.escalateAt` + bộ quét mỗi phút, job BullMQ chỉ tăng tốc; quyền tạm thời `onCall` (đề xuất — OQ-033); thực thể `DangerAlert`/`AlertEscalation`/`EscalationPolicy`/`TriageRuleset`; idle 15 phút: header `X-Activity: passive` không gia hạn, app nhân viên mobile có idle lock; triage offline fail-safe (bộ luật đã ký cache, không có → hướng dẫn an toàn tĩnh); RPO ≤ 1 giờ (PITR) là mục tiêu đề xuất, RTO 4 h xung đột ngân sách downtime (OQ-014/OQ-015); uptime 24/7 vs nhân sự (OQ-048); vận hành: runtime V1 Docker Compose trên VM (không K8s, bỏ "auto-scale"), Valkey AOF + `noeviction`, log runtime 90 ngày, quan sát tự host (Prometheus/Grafana/Loki + GlitchTip), sổ bí mật/KMS, egress build/ops; **33 quyền `PERMS`** (thêm `patient:create`, `alert:ack`, `ruleset:approve`, `staff:approve`, `access:review`); SRS 6.7 là chuẩn đích, `access.ts` là prototype (`docs/04-quality/PROTOTYPE-GAPS.md`); 12 mã lỗi ADR-010; bảng đối chiếu câu hỏi BRD thay bằng sổ OQ; tham chiếu BRD/SRS 2.7, DEPLOYMENT/TECH-STACK 1.3. |
| 1.9 | 2026-12-22 | Nhóm kiến trúc | Audit sẵn sàng phát triển (2026-12-22): bỏ tham chiếu TRD (chi tiết kỹ thuật chốt trong PR triển khai contract-first, review bởi Tech lead; quyết định cần người → OQ tương ứng, ví dụ E2EE → OQ-029, mTLS VPN → OQ-023), research → `docs/archive` (lịch sử; căn cứ quyết định là ADR mục 10/10.1), bỏ bảng hằng số chép lại (nguồn duy nhất SRS 6.8 — mục 7.7 chỉ còn dẫn chiếu; RPO/RTO trỏ NFR-017), envelope lỗi `code` bắt buộc + 4 mã mới (`NOT_FOUND`, `VERSION_CONFLICT`, `INVALID_TRANSITION`, `INTERNAL_ERROR` — 16 mã, ADR-010); tham chiếu DEPLOYMENT/TECH-STACK 1.4. |
| 1.10 | 2026-12-22 | Nhóm kiến trúc | Quyết định người dùng 2026-12-22 (OQ-064 đóng): ADR-015 chốt vị trí/pattern — `apps/ai-extractor` là ứng dụng độc lập (package, Dockerfile, container riêng), chỉ phụ thuộc `@liver-care/contracts`; port `OcrProvider` + `BvOcrAdapter`/`MockOcrAdapter`; TypeScript (Node). Hợp đồng API OCR vẫn mở (OQ-009/OQ-023). |
| 1.11 | 2026-12-22 | Nhóm kiến trúc | Quyết định người dùng 2026-12-22: thiết kế lại theo hướng **event-driven trong modular monolith** — **ADR-017** (module sở hữu dữ liệu riêng, chỉ lộ facade + domain event; domain event có phiên bản trong `packages/contracts/src/events/`, phát qua transactional outbox ADR-012 → BullMQ, consumer idempotent; lộ trình tách service khi có số đo, không làm ở V1); thêm nguyên tắc **ARC-11**; đoạn phong cách kiến trúc mục 4.1 cập nhật. Không đổi hạ tầng (DEPLOYMENT giữ nguyên). |
| 1.12 | 2026-12-22 | Nhóm kiến trúc | Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22): **ADR-017 viết lại** — ngoại lệ "lệnh an toàn đồng bộ" (người dùng quyết 2026-12-22: `DangerAlert` tạo cùng transaction với `SymptomReport` qua `alerts.raise(tx)`, chỉ thông báo đi `alert.raised.v1`; đề xuất, chờ CSO + khoa), hạ tầng `apps/api/src/platform/` (`db`, `outbox.publish(tx)`, `audit.record(tx)`; audit `denied` ghi transaction riêng), view SQL chỉ đọc do module sở hữu công bố + `access.scopeFilter(me)` + `Me` đọc từ DB, bảng sở hữu module ↔ bảng (§5.1 khớp), bảng chế độ nhất quán theo FR, ngữ nghĩa giao event (`aggregateVersion`, `processed_events`, `jobId` `<consumer>__<eventId>`, `publishedAt` sau enqueue, `FOR UPDATE SKIP LOCKED`, kiểm lại đồng ý/grant lúc chạy, audit actor `system`, validate schema hai đầu, entrypoint worker), phân loại dữ liệu queue = dữ liệu cá nhân liên quan sức khỏe, event export qua `@liver-care/contracts/events`, trạng thái "Chốt hướng"; ARC-03/05/08/11, luồng (a)(b)(f)(h)(i)(j), mục 7 (Valkey AUTH/TLS, guard fail-closed `@RequirePerm`, filter không log params, refresh opaque lưu hash, rủi ro chấp nhận idle, TOTP/lockout → OQ-077/OQ-078), ADR-003 sửa lập luận drizzle-zod, ADR-008/012 khớp; RK-13…RK-17 (HZ-48…HZ-53, OQ-077…OQ-082); tham chiếu BRD/SRS 2.9, DEPLOYMENT 1.6, TECH-STACK 1.7. |
| 1.13 | 2026-12-22 | Nhóm kiến trúc | Áp dụng code review M1 (2026-12-22): ADR-010 thêm mã `BAD_REQUEST` (4xx khác — 413/415…), 17 mã; khớp SRS 2.10. |
| 1.14 | 2026-12-23 | Nhóm kiến trúc | M1-L15 (spike S2): ADR-008 ghi kết quả spike BullMQ 6.9.0 trên Valkey 8 và PostgreSQL 18 (mục 10.2 mới: phiên bản, kịch bản restart broker/worker, số đo, runbook chuyển thủ công) và **đề xuất kết luận** giữ BullMQ — Valkey là backend chính, backend PostgreSQL của BullMQ là đích chuyển thủ công; chờ Nhóm dự án chấp nhận (OQ-010, gate G-S2). |
| 1.15 | 2026-12-23 | Nhóm kiến trúc | M1-L16b: ADR-015 ghi kết luận spike S1 — **chờ spec** API OCR của BV (OQ-009/OQ-023); M1 có `apps/ai-extractor` với port `OcrProvider` + `MockOcrAdapter` và schema kết quả trích xuất trong contracts (M1-L14); đề xuất giao thức gọi (OQ-008) ghi ở sổ OQ. |
| 1.16 | 2026-12-23 | Nhóm kiến trúc | Mục 10.2: tìm ra nguyên nhân số đo 32 s trên Valkey — `lockDuration` có áp dụng; lượt kiểm job stalled trên Valkey bị điều tiết chung cho cả queue theo `stalledInterval` của worker chạy kiểm lần cuối (worker bị kill dùng mặc định 30 s). Đặt `stalledInterval` giống nhau cho mọi worker thì Valkey hồi phục 4,1 s như PostgreSQL; `apps/api` đặt `WORKER_OPTIONS` chung cho mọi worker. Backend queue chọn qua `QUEUE_BACKEND` (runbook #4). |
| 1.17 | 2026-12-23 | Nhóm kiến trúc | M2-L4a: ARC-03 ghi ngoại lệ của quy ước fail-closed — route có `@Authenticated()` (chỉ `GET /v1/me`, `POST /v1/auth/logout`) cần access token hợp lệ nhưng không cần quyền vai trò; test quét route khóa danh sách này (OQ-085, chủ dự án chốt ở gate `approve-trd` 2026-12-23). |
| 1.18 | 2026-12-23 | Nhóm kiến trúc | M2-L1: bảng sở hữu module ↔ bảng — `identity` có `patient_users` (migration `0006_caregiver_links`); `access` tạo `patient_links` và `consents` đã liệt kê sẵn, công bố facade chỉ đọc `access.linksOf(userId)`, `access.consentsOf(userId, patientId)`. |
| 1.19 | 2026-12-23 | Nhóm kiến trúc | M2-L3: ARC-03 thêm `POST /v1/auth/reauth` vào danh sách `@Authenticated()`; decorator `@Reauth()` chỉ trên route này miễn kiểm hạn access và idle (OQ-087 — quyết định tạm của người dùng, chờ Tech lead + CSO). |
| 1.20 | 2026-12-23 | Nhóm kiến trúc | M2-L4: ADR-011 hiện thực trên web — route handler BFF `apps/web/app/api/{auth/*,me,v1/[...path]}`, cookie `lc_at`/`lc_rt` `httpOnly; SameSite=Strict` (`Secure` ở production), refresh single-flight trong `packages/core/src/session-tokens.ts` (giữ trong bộ nhớ một tiến trình web — đủ cho một container V1; nhiều bản web cần sticky session). Bật khi có `API_BASE_URL`; trạng thái ADR-011 vẫn "Đề xuất" chờ hội đồng. |
| 1.21 | 2026-12-23 | Nhóm kiến trúc | M2-L12: module `audit` thêm đường đọc `GET /v1/audit-events` (`audit:read`); tên người thực hiện và mã hồ sơ lấy qua facade chỉ đọc mới `identity.accountNames`, `patients.patientCodes` (không join bảng của module khác — ADR-017). |
| 1.22 | 2026-12-23 | M2-L11: module `patients` thêm `PATCH /v1/patients/:id/team` (`patient:assign`) và `GET /v1/reports/{team-coverage,uncovered-patients}`; dữ liệu nhóm và trạng thái nhân viên lấy qua facade chỉ đọc mới `access.teamRoster`, `access.teamExists`, `identity.activeClinicalStaff` (ADR-017). |
| 1.23 | 2026-12-23 | M2-L16: module `patients` thêm `POST /v1/patients`, `POST /v1/patients/import` (`patient:create`), cột `hospital_code` và sequence `patient_code_seq` (migration `0008_patient_create`); module `access` có Nest module đầu tiên (`AccessModule`) với `GET /v1/care-teams` cho ô chọn nhóm. |
| 1.24 | 2026-12-23 | M2-L13: module `access` thêm `GrantsService` và `/v1/access-grants` (tạo break-glass, người tạo thu hồi sớm, danh sách rà soát, head ghi nhận rà soát) trên bảng `access_grants` của chính module; tên người và mã hồ sơ qua facade `identity.accountNames`, `patients.patientCodes`; người bệnh không tồn tại nhận ra qua khóa ngoại (không đọc bảng `patients` — ADR-017). Hiệu lực ngay ở request kế tiếp vì `loadMe` đọc grant từ DB mỗi request (HZ-51). |
| 1.25 | 2026-12-23 | M2-L8a: module `identity` thêm bảng `patient_sessions`, `patient_refresh_tokens` (migration `0009_caregiver_sessions`; refresh hash, xoay vòng, dùng lại thu hồi cả họ, 30 ngày, không idle, không trần 12 giờ); access JWT có `kind=patient` (`sub` = `patient_users.id`), guard dựng `Me` người chăm sóc với liên kết `active` qua facade mới `access.loadLinks`; `scopeFilter` có nhánh `caregiver` đọc `patient_links` của chính module `access`; `GET /v1/me/records` ở module `access`, tên/ngày sinh qua facade mới `patients.patientCards`. Phát hành phiên chỉ qua OTP (M2-L8b). |
| 1.26 | 2026-12-23 | M2-L8b: module `identity` thêm `POST /v1/auth/patient/otp{,/verify}` (công khai); trạng thái mã (hash có pepper, thời điểm cấp, số lần thử) và cửa sổ gửi lưu trong Valkey theo blind index số điện thoại, quyết định theo `platform/clock`; `platform` thêm interface `SmsSender` (`SMS_PROVIDER`, chỉ có provider giả cho tới khi chốt vendor — OQ-006, nên chưa có egress SMS); xác minh đúng → phiên M2-L8a. |
| 1.27 | 2026-12-23 | M2-L14: module `identity` thêm bảng `staff_invites` (token hash, 72 giờ, dùng 1 lần, khóa TOTP sinh khi gửi) và `staff_approvals` (nơi lưu đề nghị chờ head duyệt — FR-901; CHECK người quyết định khác người đề nghị) — migration `0010_staff_invites`; `POST /v1/staff/invites`, `GET /v1/staff/approvals`, `POST /v1/staff/approvals/:id/{approve,reject}`, `GET|POST /v1/auth/activation/:token` (công khai); liên kết gửi qua `SmsSender` (`WEB_PUBLIC_URL`). Gán nhóm không thuộc lời mời: đề nghị gán nhóm có duyệt ở M2-L15a. |
| 1.28 | 2026-12-23 | M2-L15a: sự kiện miền đầu tiên `identity.staffTeamsApproved.v1` (identity phát trong transaction duyệt; consumer `access.applyStaffTeams` trong worker ghi `team_members`, bảng `staff_team_versions` giữ phiên bản đã áp dụng để bỏ qua sự kiện cũ tới muộn) — đúng ADR-017 (lệnh liên module qua outbox). `staff_approvals` thêm loại `teams`, `mfaReset`; `staff_invites.purpose` (`activate`/`mfaReset`) — migration `0011`. `GET /v1/staff` (`user:read`) cho trang admin. |
| 1.29 | 2026-12-23 | M2-L15b: module `identity` thêm `PATCH /v1/staff/:id/role` và `POST /v1/staff/:id/status` (`user:manage`, khóa dòng `staff_users` trong transaction, khóa/ngừng gọi `revokeSessions`); web `/admin/staff` có thao tác trực tiếp của admin và mở khóa đăng nhập (endpoint M2-L2). |
| 1.30 | 2026-12-23 | M2-L17: module `access` thêm `POST /v1/me/records/:patientId/consents` (ghi `consents` của chính module, kênh `app`, `CONSENT_NOTICE_VERSION`) và `consentNeeded` trong `GET /v1/me/records`; `packages/core` thêm `consentGate` (khẩn cấp và gửi triệu chứng không bị chặn) dùng chung cho mobile. |
| 1.31 | 2026-12-23 | M2-L5: `apps/mobile/src/lib/api/` — client gọi API bằng Bearer (không qua BFF), token trong `expo-secure-store` (Expo web: chỉ trong bộ nhớ), refresh single-flight bằng `session-tokens.ts`, `X-Activity` theo loại request; chế độ thật bật khi build có `EXPO_PUBLIC_API_BASE_URL`; sau đăng nhập thật app chạy bằng tài khoản mock cùng vai trò kèm banner (cầu nối GAP-28 như web). Stack test cho phép CORS từ Expo web (8081/8082). |
| 1.32 | 2026-12-24 | M2-L5: `apps/mobile/src/lib/api/` — client gọi API bằng Bearer (không qua BFF), token trong `expo-secure-store` (Expo web: chỉ trong bộ nhớ), refresh single-flight bằng `session-tokens.ts`, `X-Activity` theo loại request; chế độ thật bật khi build có `EXPO_PUBLIC_API_BASE_URL`; sau đăng nhập thật app chạy bằng tài khoản mock cùng vai trò kèm banner (cầu nối GAP-28 như web). Stack test cho phép CORS từ Expo web (8081/8082). | Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 1.33 | 2026-12-24 | Nhóm kiến trúc | M3.12b (GAP-20 đóng): gỡ route OCR tầng web `apps/web/app/api/ai/trich-xuat` và `OCR_SERVICE_URL` của `apps/web`; web đọc phiếu chỉ qua `POST /v1/documents/:id/extract` + `GET /v1/documents/:id/extraction` của `apps/api` (container 1, cổng FR-407 bước 1, ghi chú mục 3 và căn cứ hiện trạng cập nhật). |
| 1.34 | 2026-12-23 | Nhóm kiến trúc | M4-BRD 1.0 (C-01): luồng (e) bước 2 bỏ số TTL token và cửa sổ vào phòng đã chép, trỏ SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090) theo quy tắc "nguồn duy nhất" của SRS 6.8 và mục 0.2. |
| 1.35 | 2026-12-24 | Nhóm kiến trúc | M4-L12: thêm ADR-018 (mục 10 + hồ sơ mục 10.1) — đề xuất phân phối khóa E2EE video theo M4-BRD D-18: `apps/api` sinh khóa 256 bit cho mỗi lịch hẹn, lưu mã hóa qua `platform/crypto`, giao trong trường `e2ee.key` của response token (không trong JWT LiveKit, metadata phòng, log, audit), không xoay trong một lịch hẹn, hủy sau khi hết hạn token; phương án khác (ECDH giữa client; khóa suy ra từ bí mật server), mô hình đe dọa, tồn dư (người vận hành `apps/api` đọc được khóa) và cách kiểm "server không giải mã được". Trạng thái: Đề xuất — chờ OQ-029 (nhóm dự án); OQ-029 vẫn Mở. Luồng (e) bước 3 trỏ ADR-018. Tên API LiveKit kiểm theo tài liệu `livekit-client` và `@livekit/react-native` (Context7, 2026-12-24). |
| 1.36 | 2026-12-24 | Nhóm kiến trúc | M4-L13: ADR-018 ghi chi tiết đã hiện thực sau cờ — bảng `video_e2ee_keys` (module `appointments`, một dòng mỗi lịch hẹn, `expires_at` = hạn token mới nhất); cách dọn: xóa khi `huy`/`hoanTat`, job worker mỗi giờ xóa khóa quá hạn, khóa quá hạn chưa kịp xóa được thay khóa mới ở lần cấp sau (không giao lại); client đưa chuỗi base64url vào key provider như passphrase (PBKDF2 — dạng `livekit-client` khuyến nghị dùng chung giữa các SDK) thay cho `ArrayBuffer`/HKDF. Trạng thái ADR-018 và OQ-029 không đổi. |
| 1.37 | 2026-12-24 | Nhóm kiến trúc | M4-L14: ADR-018 bước 4 ghi kết quả đối chiếu suy khóa web ↔ mobile đọc từ mã SDK đã cài (`livekit-client` 2.26.3, `@livekit/react-native` 3.1.0, `@livekit/react-native-webrtc` 150.2.0): cùng passphrase UTF-8, salt `LKFrameEncryptionKey`, PBKDF2, AES-GCM — giữ dạng passphrase; số vòng PBKDF2/độ dài khóa phía native (libwebrtc nhị phân) chưa xác minh, chưa kiểm trên máy thật. Mục kiểm bước 1 ghi mobile đã có code. Trạng thái ADR-018 và OQ-029 không đổi. |
| 1.38 | 2026-12-24 | Nhóm kiến trúc | Audit code M4: ADR-018 bước 2 ghi `expires_at` của khóa phòng theo hạn muộn nhất của mọi token, không theo token mới nhất. |
| 1.39 | 2026-12-24 | Nhóm phát triển | M5-L6a: ADR-017 mục 7 thêm bảng `symptom_reviews` của module `triage`. |
| 1.40 | 2026-12-24 | Nhóm phát triển | M5-L11: ADR-017 mục 7 thêm bảng `worker_heartbeats` của hạ tầng `platform`. |
| 1.41 | 2026-12-24 | Nhóm kiến trúc | **ADR-019 mới**: dịch vụ ngoài đi qua port, không có nhà cung cấp mặc định; thay ADR-005 (quyết định chủ dự án 2026-12-24). ADR-018 ghi chú xem lại khi chọn nhà cung cấp video. Kiểm tra tự động `scripts/check-vendors.mjs` trong `pnpm lint`. |
| 1.42 | 2026-12-24 | Nhóm kiến trúc | ADR-019: cập nhật hiện trạng OCR, lưu trữ, Redis/hàng đợi sau khi `identity` và `labs` chuyển sang port `KeyStore`; mẫu quét có thêm `redis`. ADR-015: adapter OCR chọn bằng `OCR_PROVIDER`. |
| 1.43 | 2026-12-24 | Nhóm kiến trúc | ADR-019: cập nhật hiện trạng video sau khi tách LiveKit ra adapter ở API, web và app; hệ thống chạy được khi không có video (`VIDEO_PROVIDER`). Danh sách vi phạm của `check-vendors.mjs` về 0. |
| 1.44 | 2026-12-25 | Nhóm kiến trúc | ADR-019: SMS và Zalo ZNS đi chung port `MessageSender`; nghiệp vụ không biết tin đi bằng kênh nào. Bản SMS giả từ chối gửi ở production. Mẫu quét có thêm `zalo`, `zns`. |
| 1.45 | 2026-12-25 | Nhóm phát triển | M5-L15: ADR-017 mục 7 thêm `notifications`, `notification_deliveries`, chuyển `push_tokens` sang `identity`; mục 8 ghi ngoại lệ của consumer thông báo cảnh báo. SMS cảnh báo đi qua port `MessageSender` với loại tin `alert` và không bao giờ đi Zalo ZNS. |
| 1.46 | 2026-12-25 | Nhóm kiến trúc | ADR-019: push dùng mã lỗi của nền tảng, adapter tự kiểm token và tự cho biết khi nào hỏi biên nhận. |

### 0.2 Quy ước ID

| Tiền tố | Ý nghĩa | Nguồn quản lý |
|---|---|---|
| ARC-xx | Yêu cầu kiến trúc (mục 4 của tài liệu này) | ARCHITECTURE.md |
| ADR-xx | Quyết định kiến trúc (mục 10 của tài liệu này) | ARCHITECTURE.md |
| RK-xx | Rủi ro kiến trúc (mục 11 của tài liệu này; rủi ro triển khai cụ thể có thể ghi ở DEPLOYMENT.md kèm tham chiếu RK) | ARCHITECTURE.md |
| DP-xx | Yêu cầu triển khai (mục 3 của DEPLOYMENT.md) | DEPLOYMENT.md |
| BR-xx / FR-xx / NFR-xx | Yêu cầu nghiệp vụ / chức năng / phi chức năng | BRD.md / SRS.md |
| — | Hằng số bảo mật/thời gian dùng chung (OTP, lockout, JWT/refresh, idle, MFA challenge, break-glass, lời mời, presigned, giới hạn upload, rate limit, cửa sổ/TTL token video, chu kỳ quét leo thang, lưu log) | SRS.md Phụ lục 6.8 — **nguồn duy nhất**; tài liệu kiến trúc chỉ dẫn chiếu, không chép giá trị |

### 0.3 Mục đích & phạm vi

- Cung cấp cho hội đồng phê duyệt **bức tranh tổng thể về kiến trúc phần mềm** trước khi review BRD, và làm đầu vào cho thiết kế chi tiết — chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead.
- Mô tả: kiến trúc logic (C4 L1/L2), nguyên tắc kiến trúc, luồng dữ liệu, bảo mật & quyền riêng tư ở mức phần mềm, chuẩn & tuân thủ, quyết định và rủi ro kiến trúc. **Kiến trúc triển khai (hạ tầng vật lý, phương án A/B/C, sizing, TCO, bảo mật hạ tầng, bàn giao vận hành): xem [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md).**
- Không đặc tả: chi tiết endpoint (tên endpoint mới chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead), chi tiết schema DB, chi tiết UI.
- Căn cứ hiện trạng (2026-12-20): web + mobile chạy mock `packages/core/src/api.ts` (79 phương thức async); `apps/api` chỉ có `GET /health`, `GET /patients`, `GET /patients/:id`; `packages/contracts` đã có (contract đầu tiên `POST /v1/patients/{id}/symptoms` + pagination page-based `{data, pagination}` / cursor `{data, nextCursor}` limit 50); chưa có DB thật, auth thật, LiveKit thật, push thật; `app.json` thiếu `android.package`/`ios.bundleIdentifier`/`extra.eas.projectId` + `expo-dev-client` (roadmap); route AI prototype `apps/web/app/api/ai/trich-xuat` gọi server OCR nội bộ của BV qua `OCR_SERVICE_URL` (không cấu hình → **503**; không còn egress AI ra nước ngoài — route và biến này đã gỡ 2026-12-24, M3.12b); cookie demo của web là cơ chế prototype — **không dùng cho production**; scaffold `apps/api` còn CORS mở và `GET /patients` chưa xác thực. Mọi sai lệch prototype ↔ đặc tả V1 (gồm các điểm trên) theo dõi tại [`docs/04-quality/PROTOTYPE-GAPS.md`](../04-quality/PROTOTYPE-GAPS.md) — tài liệu này mô tả bản đích, không mô tả prototype.

---

## 1. Tóm tắt quản lý

Liver Care Platform là nền tảng **một monorepo pnpm, một ngôn ngữ TypeScript**, gồm **3 app + 3 package**: `apps/web` (Next.js 16.5.1 + React 19.3 + Tamagui 3.3.3, cổng 3100) cho điều dưỡng/bác sĩ/trưởng khoa/quản trị; `apps/mobile` (Expo SDK 58, RN 0.88.2 New Architecture, Expo Router) cho người chăm sóc và nhân viên đi buồng; `apps/api` (NestJS 11 + TS 5.7.3 + Express, cổng 3200, prefix `/v1` trừ `/health`) là điểm hội tụ logic nghiệp vụ; `packages/contracts` (zod schema — hợp đồng API), `packages/core` (PELD/MELD, triage, `can()`/`PERMS`, format, mock), `packages/ui` (Tamagui tokens/components). Ngoài ra có **dịch vụ AI trích xuất nội bộ `ai-extractor`** — **adapter gọi server OCR nội bộ sẵn có của BV** (trong mạng BV/nội địa), **container riêng** trong nền tảng — ứng dụng độc lập `apps/ai-extractor` (TypeScript, adapter pattern; deployable tách khỏi tiến trình worker — ADR-015), worker BullMQ gọi qua HTTP/gRPC nội bộ; worker là entrypoint thứ hai của `apps/api`. Video chạy **LiveKit + TURN self-host** do nền tảng vận hành.

**Định vị sản phẩm:** công cụ **hỗ trợ theo dõi ngoại trú**, **không thay thế EMR/HIS** — đơn thuốc chính thức nằm trên HIS, app chỉ ghi nhận để nhắc/theo dõi; HIS/LIS/PACS ngoài V1 (roadmap V1.1 ưu tiên tích hợp LIS).

**Năm điểm kiến trúc cốt lõi:**

1. **Contract-first**: `@liver-care/contracts` là nguồn chân lý duy nhất của hợp đồng API; `diff openapi.json` là điểm hội tụ review của cả 3 team; backend validate bằng `ZodValidationPipe` (nestjs-zod ^5.6.0), sinh OpenAPI bằng `@asteasolutions/zod-to-openapi` ^9.3.0 + `@nestjs/swagger` ^11.4.8 (không dùng 12.x).
2. **Thin client + mọi logic nhạy cảm về `apps/api`**: web/mobile chỉ hiển thị và thao tác qua API; presign upload, cấp token video, gửi push, xuất CSV đều do API quyết định sau khi kiểm tra `can()` + scope `teamId` + audit; web dùng **BFF** (Next.js route handlers giữ token trong cookie `httpOnly; Secure; SameSite=Strict`, proxy tới API), mobile dùng bearer trong SecureStore.
3. **Hạ tầng nội địa ưu tiên (domestic-first)**: PostgreSQL 18 nội địa (VNG vDB / FPT Cloud / self-host) + Drizzle 0.45; Redis/Valkey 8 + BullMQ 6.9 (fallback PostgreSQL = chuyển thủ công theo runbook); S3-compatible (VNG vStorage prod / MinIO dev); AI trích xuất chạy **ai-extractor — adapter gọi server OCR nội bộ của BV** — không có egress AI ra nước ngoài; video **LiveKit self-host trong nước** (kèm TURN tự host) ngay từ V1; mọi vendor nước ngoài (Expo Push → FCM/APNs, push service trình duyệt, EAS) phải có đánh giá chuyển dữ liệu xuyên biên giới theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP.
4. **Bảo mật theo chiều sâu**: JWT access ngắn hạn + refresh rotation, argon2id, MFA TOTP, lockout, reauth khi idle (thực thi ở server), break-glass có thời hạn và rà soát, presigned POST ngắn hạn (`content-length-range`) — giá trị theo SRS Phụ lục 6.8 + magic bytes + scan virus (chưa sạch → không xem/tải), video E2EE (phân phối khóa — OQ-029), không PHI trong push/log/audit, audit hash chain (đề xuất).
5. **Hai phương án triển khai + lộ trình khuyến nghị** (chi tiết tại [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md)):
   - **Phương án A — Cloud nội địa VN** (VNG Cloud chính / FPT Cloud thay thế): triển khai nhanh, chi phí opex, phụ thuộc quy trình chứng nhận của nhà cung cấp.
   - **Phương án B — On-prem tại BV**: kiểm soát tuyệt đối, phù hợp dữ liệu nhạy cảm, cần đội vận hành 24/7 và capex lớn.
   - **Phương án C — Hybrid (khuyến nghị)**: MVP trên cloud nội địa → self-host dịch vụ nhạy cảm (LiveKit đã self-host từ V1; lưu trữ lâu dài) → dần chuyển on-prem theo chủ trương BV.

**Kiến trúc đạt chuẩn**: dữ liệu lâm sàng **lưu trữ nội địa**; dữ liệu gửi ra nước ngoài chỉ qua vendor **đã đánh giá chuyển dữ liệu xuyên biên giới + DPA + đồng ý** (push qua Expo/FCM/APNs và push service trình duyệt, EAS — video chạy LiveKit self-host trong nước, không xuyên biên giới); **AI xử lý nội bộ tại VN (ai-extractor gọi server OCR nội bộ của BV — không có egress AI ra nước ngoài)**, phân quyền 33 quyền `PERMS` (danh mục chuẩn: SRS Phụ lục 6.7) với scope đẩy xuống SQL, audit ≥ 10 năm (đề xuất cần duyệt), RPO/RTO theo NFR-017 (PITR/WAL; chờ CNTT BV/BGĐ — OQ-014, OQ-015; xem DEPLOYMENT.md mục 3), WCAG 2.2 AA, giao diện tiếng Việt đầy đủ dấu.

---

## 2. Mục tiêu & ràng buộc kiến trúc

### 2.1 Mục tiêu kiến trúc

1. Thay mock trong bộ nhớ bằng nền tảng thật (DB, auth, upload, video, push) mà **không viết lại UI** — backend tái hiện đúng ngữ nghĩa 79 phương thức async của mock (BR-45, BR-80…BR-83).
2. Phục vụ **2 mặt sử dụng, 5 vai trò** (`caregiver`/`nurse`/`doctor`/`head`/`admin`) trên cùng một mô hình dữ liệu và phân quyền (BR-02).
3. Tuân thủ pháp lý dữ liệu sức khỏe tại VN ngay từ thiết kế (NFR-070…NFR-075): dữ liệu nội địa, đồng ý người bệnh, tích hợp server OCR nội bộ của BV, DPIA (NFR-076), đánh giá xuyên biên giới từng vendor.
4. Vận hành được trong điều kiện hạ tầng bệnh viện hạn chế: dev tự chủ offline (Docker Compose), queue có fallback PostgreSQL, optimistic UI + hoạt động cục bộ (NFR-060…NFR-064, BR-75).
5. Sẵn sàng tích hợp HIS/EMR tương lai (FHIR R4) — ngoài phạm vi V1 (BRD mục 4.2) vì V1 là công cụ hỗ trợ theo dõi ngoại trú, không thay thế EMR/HIS; roadmap **V1.1 ưu tiên tích hợp LIS** (kết quả xét nghiệm) để giảm nhập tay/OCR.

### 2.2 Bảng driver kiến trúc (nghiệp vụ × NFR × pháp lý × chuẩn)

| Nhóm | ID | Driver | Ảnh hưởng lên kiến trúc | ARC |
|---|---|---|---|---|
| Nghiệp vụ (BRD) | BR-01, BR-50 | Một nền tảng toàn hành trình; phân loại triệu chứng `danger/caution/stable` lên đầu hàng chờ | Modular monolith tập trung dữ liệu; triage tính ở **server là chuẩn** với bộ luật **có phiên bản** (FR-209), lưu `severity` + `rulesetVersion` | ARC-04 |
| Nghiệp vụ (BRD) | BR-02 | 2 mặt sử dụng, 5 vai trò, nhân viên đi buồng | Một API cho cả web + mobile; `@liver-care/ui` dùng chung; mobile lưu token `expo-secure-store` | ARC-01, ARC-07 |
| Nghiệp vụ (BRD) | BR-03, BR-52 | PELD (< 12 tuổi, UNOS 2002 cổ điển) / MELD 3.0 (≥ 12 tuổi, OPTN 2023) | Hàm tính thuần trong `@liver-care/core`, kiểm thử ca tính sẵn; ghép xét nghiệm theo **ngày lấy mẫu** từ bảng `LabResult`; quy tắc tuổi cấu hình | ARC-04 |
| Nghiệp vụ (BRD) | BR-04, BR-53 | AI trích xuất có duyệt từng giá trị, confidence < 0,8 đánh dấu | Chuỗi cổng (khóa dịch vụ + ai-extractor hoạt động → phiên → scope → `aiReading`); job bất đồng bộ qua queue → worker gọi ai-extractor (adapter server OCR nội bộ BV); dự phòng nhập tay FR-408 + chuẩn hóa đơn vị FR-409 | ARC-08 |
| Nghiệp vụ (BRD) | BR-55, BR-59 | Video 1:1 E2EE theo lịch hẹn; push thật; upload presigned | LiveKit self-host trong nước + TURN tự host (token do API cấp, TTL theo SRS Phụ lục 6.8); push qua outbox + BullMQ (NFR-035); presigned S3 POST ngắn hạn (`content-length-range`) | ARC-02, ARC-08 |
| Nghiệp vụ (BRD) | BR-58, BR-69 | Quản trị, audit, xuất CSV (chỉ `head` — quyền `report:export`) | Module admin tách biệt; `admin` không có quyền dữ liệu người bệnh; audit append-only | ARC-03 |
| NFR (SRS) | NFR-001…NFR-008 | p95 < 300 ms, p99 < 1 s (đề xuất cần duyệt); LCP < 2,5 s; AI < 30 s/trang; giới hạn tệp upload và rate limit AI (SRS Phụ lục 6.8); quy mô 2.000 BN / 100 nhân viên (đề xuất cần duyệt) | Stateless API scale ngang; queue cho AI; presigned upload không đi qua API; optimistic UI; rate limit server-side Redis (fallback PostgreSQL — NFR-002) | ARC-06, ARC-07, ARC-08 |
| NFR (SRS) | NFR-010…NFR-017 | Bảo mật: argon2id, JWT ngắn hạn, MFA TOTP, lockout (SRS Phụ lục 6.8), TLS 1.2+, mã hóa nghỉ, RPO/RTO theo NFR-017 (chờ CNTT BV — OQ-014) | Auth module tập trung; key ngoài DB; backup 3-2-1; vùng mạng phân tách | ARC-02, ARC-03 |
| NFR (SRS) | NFR-020, NFR-021, NFR-040 | WCAG 2.2 AA; chạm ≥ 44×44; chữ ≥ 13px; tiếng Việt đầy đủ dấu; số bảng tabular-nums | Token thiết kế tập trung `@liver-care/ui`; `Intl` vi-VN trong `fmt` | ARC-04 |
| NFR (SRS) | NFR-030…NFR-033 | Optimistic rollback; idempotency (`Idempotency-Key`, 24 giờ); ghi offline & đồng bộ (đề xuất cần duyệt) | Client state layer thống nhất; DB unique constraint; local queue trên thiết bị | ARC-06 |
| NFR (SRS) | NFR-060…NFR-064 | Log request-id + redact, không log dữ liệu lâm sàng; env zod fail-fast; Docker Compose dev; CI/CD gate; S3-compatible đổi provider không đổi code | nestjs-pino; `config/env.schema.ts`; monorepo CI; SDK S3 v3 | ARC-09, ARC-10 |
| NFR (SRS) | NFR-018, NFR-019, NFR-035, NFR-076 | Ứng phó sự cố & thông báo vi phạm; bảo mật di động OWASP MASVS; không mất sự kiện; DPIA trước go-live | Runbook sự cố (căn cứ/thời hạn cần pháp chế xác minh); SecureStore + khóa app ở nền > 5 phút + ẩn nội dung thông báo màn hình khóa; transactional outbox + consumer idempotent (`processed_events`, ADR-017); DPIA + phân vai bên kiểm soát/bên xử lý | ARC-05, ARC-08 |
| NFR (SRS) | NFR-034, NFR-066 | Uptime ≥ 99,5%/tháng (đề xuất — phụ thuộc quyết định 24/7 hay giờ hành chính, OQ-048); quản trị phát hành mobile & OTA | Runtime V1 Docker Compose trên VM, giám sát tự host; OTA ký mã + `runtimeVersion` + phát hành theo giai đoạn/rollback, logic triage không nằm trong OTA (ADR-016) | ARC-09, ARC-10 |
| Pháp lý | NFR-070…NFR-075 | Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP; Luật Dữ liệu 60/2024/QH15; tích hợp server OCR nội bộ; đánh giá xuyên biên giới từng vendor; quyền chủ thể dữ liệu; thời hạn lưu hồ sơ bệnh án | Domestic-first; hồ sơ Consent (`care`/`aiReading`; `research` dành cho sau V1); cổng vận hành ai-extractor; audit lưu ≥ 10 năm (đề xuất cần duyệt) | ARC-04, ARC-05 |
| Chuẩn y tế | Luật KBCB 15/2023/QH15 (Điều 69), NĐ 96/2023, TT 13/2025/TT-BYT (thay TT 46/2018/TT-BYT — đã hết hiệu lực từ 21/7/2025) | Hồ sơ bệnh án điện tử có giá trị pháp lý như hồ sơ giấy | **Tham chiếu khi tích hợp EMR** — V1 là công cụ hỗ trợ, không phải EMR (đơn thuốc chính thức trên HIS); lưu trữ dài hạn, FHIR sẵn sàng | ARC-04 |
| Chuẩn ATTT VN | NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT (thay thế TT 03/2017/TT-BTTTT) | An toàn HTTT theo cấp độ | Đề xuất **cấp độ 3** (phương án cấp độ 4 kèm theo) — BV chốt (xem DEPLOYMENT.md mục 3) | ARC-02 |
| Chuẩn quốc tế | ISO 27001:2022, ISO 27701, ISO 25010, NIST CSF 2.0, OWASP ASVS 4.0.3, WCAG 2.2, HL7 FHIR R4 | Khung chất lượng/bảo mật/khả năng tương tác | Áp dụng theo trạng thái (mục 8): Tuân thủ từ đầu / Mục tiêu / Đánh giá | ARC-02, ARC-10 |

### 2.3 Ràng buộc kỹ thuật chốt (theo TECH-STACK mục 2–3)

- **Không đổi ngôn ngữ, không tách repo**: monorepo pnpm, toàn bộ TypeScript (api 5.7.3; web/mobile ~6.0.3).
- **Không moment/lodash**; giữ `Intl` native; utility dồn về `@liver-care/core`.
- `apps/api` (CommonJS, resolution node10) **không import TS thô xuyên package** → `@liver-care/contracts` build bằng tsup (ESM+CJS+d.ts, giữ `main`/`types` top-level; zod là peer dep — đúng 1 instance cho 3 app); `packages/core` cũng có **bước build tsup → `dist/`** để `apps/api` import các hàm thuần.
- Mobile **giữ Expo** (không Kotlin); **ORM giữ Drizzle 0.45** (Prisma 7 là phương án dự phòng) — đã chốt kỹ thuật trong TECH-STACK, chờ hội đồng xác nhận (ADR-003/ADR-009).
- Endpoint mới **không tự đặt tên**: ra đời qua quy trình contract-first (zod schema → `openapi.json` → review → merge). Tên endpoint AI đích và giao thức gọi ai-extractor (HTTP/gRPC nội bộ) chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead; hợp đồng API của server OCR nội bộ BV chờ CNTT BV.
- **CI + staging**: GitHub Actions (typecheck, test, lint, OpenAPI diff) cho mọi PR; môi trường **staging** trước production (chi tiết DEPLOYMENT.md mục 9.5).
- **Runtime V1 = Docker Compose trên VM** (đề xuất, chờ CNTT BV): không dùng Kubernetes ở V1; scale bằng thêm bản sao container/VM theo số liệu đo, **không** tuyên bố auto-scale (chi tiết DEPLOYMENT.md).

---

## 3. Ngữ cảnh hệ thống (C4 L1)

> Sơ đồ: [`docs/02-architecture/diagrams/01-system-context.html`](./diagrams/01-system-context.html). Hệ thống trung tâm là **[Liver Care Platform]** gồm **5 thành phần chạy**: `apps/web` (web + BFF), `apps/mobile` (mobile), `apps/api` (api + worker BullMQ), **ai-extractor** (container riêng — adapter tới server OCR nội bộ của BV), **LiveKit + TURN self-host** (do nền tảng vận hành; on-prem đặt ở DMZ). 3 package mã dùng chung (`@liver-care/ui`, `@liver-care/core`, `@liver-care/contracts`) là **mã nguồn được import** — không phải thành phần hệ thống, trong sơ đồ chỉ ghi chú trong card (chuẩn C4: không vẽ package như thành phần chạy). Xung quanh là **6 actor**, **11 hệ thống ngoài** dưới đây.

### 3.1 Actor

| # | Actor | Mặt sử dụng | Trách nhiệm chính | Quyền tiêu biểu (chi tiết: SRS Phụ lục 6.7) |
|---|---|---|---|---|
| 1 | `caregiver` — người bệnh/cha mẹ/người chăm sóc | App di động | Ghi triệu chứng, cân nặng, uống thuốc; xem kết quả/hướng điều trị; trao đổi; theo dõi tiến độ ghép; quản lý liên kết & đồng ý | `record:read`, `profile:edit`, `symptom:report`, `med:log`, `document:upload`, `appointment:request`, `message:send`, `video:join`, `consult:request`, `link:manage`, `consent:manage` (chỉ trên hồ sơ có `PatientLink` hoạt động) |
| 2 | `nurse` — điều dưỡng | Web (chính) + app đi buồng | Tạo hồ sơ người bệnh / nhập danh sách CSV (FR-109), tiếp nhận & phân loại triệu chứng, xác nhận cảnh báo (FR-1207), cập nhật điều trị, theo dõi liều thuốc, trao đổi với gia đình | Kế thừa `caregiver` (trừ nhóm ghi nhận của người bệnh) + `patient:create`, `alert:ack`, `note:read`, `record:edit`, `symptom:review`, `document:approve`, `transplant:edit`, `appointment:manage`, `access:breakGlass` |
| 3 | `doctor` — bác sĩ | Web (chính) + app đi buồng | Chẩn đoán, kế hoạch điều trị, đơn thuốc, đánh giá PELD/MELD, duyệt kết quả AI, quyết định quy trình ghép | Quyền của `nurse` + `med:prescribe`, `assessment:write` |
| 4 | `head` — trưởng khoa | Web | Giám sát cảnh báo (cấp cuối chuỗi leo thang FR-1207), rà soát break-glass (thời hạn theo SRS Phụ lục 6.8), phê duyệt thao tác nhạy cảm của `admin` (hai người), báo cáo & xuất CSV; phê duyệt ngưỡng/nội dung là **quy trình ngoài hệ thống** (BRD) | Quyền của `doctor` trừ `access:breakGlass` + `patient:assign`, `access:review`, `ruleset:approve`, `staff:approve`, `report:view`, `report:export`, `audit:read`, `user:read` |
| 5 | `admin` — quản trị | Web | Quản lý nhân sự, nhóm điều trị, vai trò, nhật ký audit, tổng quan khoa | `user:read`, `user:manage`, `account:manage`, `team:manage`, `report:view`, `audit:read` — **không bao giờ** truy cập dữ liệu người bệnh, không xuất CSV; mời tài khoản lâm sàng / gán team / reset MFA cần `head` phê duyệt (hai người) |
| 6 | Quản trị vận hành IT của BV | Ngoài app (hạ tầng, SSH/VPN, monitoring) | Vận hành hạ tầng, backup/DR, chứng chỉ, giám sát; không có tài khoản nghiệp vụ | Quyền hệ thống (DB admin, OS, network) — tách khỏi quyền ứng dụng; mọi thao tác khai báo & giám sát |

### 3.2 Hệ thống ngoài (External Systems — 11 mục) + dịch vụ do nền tảng vận hành (ai-extractor, LiveKit + TURN)

| # | Hệ thống ngoài | Vai trò | Giao thức/tích hợp | Dữ liệu trao đổi | PHI? | Vùng lưu trữ | Pháp lý liên quan |
|---|---|---|---|---|---|---|---|
| 1 | **PostgreSQL 18 nội địa** (VNG vDB / FPT Cloud / self-host) | DB chính | SQL qua driver `pg` (Drizzle 0.45) | Toàn bộ dữ liệu nghiệp vụ: hồ sơ, triệu chứng, thuốc, lịch hẹn, tin nhắn, đồng ý, audit | **Có** (lâm sàng + hành chính) | VN | Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP (dữ liệu sức khỏe = dữ liệu cá nhân nhạy cảm, ưu tiên nội địa); Luật KBCB 15/2023/QH15 (thời hạn lưu hồ sơ bệnh án) |
| 2 | **Redis/Valkey 8 + BullMQ 6.9** | Queue (push, AI, scan virus); bộ đếm auth; cache ngắn | RESP (ioredis); fallback PostgreSQL = **chuyển thủ công theo runbook** (FR-1205, ADR-008; spike xác minh BullMQ PG backend ở M1) | Job/event payload tối thiểu (id + trạng thái); challenge MFA, bộ đếm lockout, OTP (dạng **hash**) | Không lưu giá trị lâm sàng, **nhưng** job/event/DLQ mang `patientId` + loại sự kiện = **dữ liệu cá nhân liên quan sức khỏe** (ADR-017 mục 9); AUTH (cả dev), TLS ở prod; thời hạn lưu DLQ — OQ-080 | VN | Như trên (hạ tầng nội địa); NFR-060 (fallback PG) |
| 3 | **S3-compatible** (VNG vStorage prod / MinIO dev) | Lưu tài liệu y khoa (ảnh/PDF) | S3 API: presigned **POST policy** (`content-length-range`) / GET ngắn hạn — SRS Phụ lục 6.8 (`@aws-sdk/client-s3` + `s3-presigned-post` / `s3-request-presigner`) | Tệp tài liệu lâm sàng (bucket private, tên UUID) | **Có** (nội dung tài liệu) | VN | Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP; DPA với nhà cung cấp cloud VN; mã hóa nghỉ SSE |
| 4 | **Server OCR nội bộ sẵn có của BV** + **VPN site-to-site cloud ↔ BV** (phương án A; phương án B: mạng nội bộ BV) — do **CNTT BV sở hữu và vận hành** | Nhận dạng ký tự/trích xuất phiếu xét nghiệm cho `ai-extractor` | HTTP/gRPC trong mạng BV qua VPN (mTLS đề xuất — CNTT BV xác nhận, OQ-023); chỉ `ai-extractor` được gọi | Ảnh/PDF tài liệu lâm sàng → kết quả trích xuất (giá trị, đơn vị, confidence) | **Có** (nội dung tài liệu, đi qua VPN) | VN (mạng BV) | Hợp đồng API, độ chính xác, đơn vị trả về, SLA, giờ bảo trì, đường mạng/VPN **chờ CNTT BV** (OQ-009, OQ-023; spike M1); không có egress AI ra nước ngoài; VPN sự cố → AI tạm ngừng, nhập tay FR-408 |
| 5 | **Expo Push Service** | Push mobile (chuyển tiếp) | HTTPS (`expo-server-sdk` 8; lô ≤ 100; xử lý tickets/receipts, `DeviceNotRegistered`) | Thông báo tiêu đề/nội dung **chung, không PHI** + data chỉ mang **id thông báo mờ** (không `patientId` thật — app gọi API có xác thực để lấy nội dung); push token thiết bị | **Không** PHI trong payload | Ngoài VN | Đánh giá chuyển dữ liệu xuyên biên giới (NFR-073, OQ-031); không SLA (600 msg/s/project) |
| 6 | **FCM (Google) / APNs (Apple)** | Kênh giao push tới thiết bị (Expo Push chuyển tiếp qua đây) | Giao thức của hệ điều hành; chứng chỉ APNs + tài khoản FCM **đứng tên BV** (ghi sổ bí mật — ADR-016) | Payload không PHI; push token + metadata thiết bị | **Không** | Ngoài VN | Đánh giá xuyên biên giới cùng Expo (NFR-073) |
| 7 | **Push service của trình duyệt** (FCM cho Chrome, Apple, Mozilla) | Giao Web Push; máy chủ gửi VAPID tự host trong worker (không phải hệ thống ngoài) | Web Push Protocol (RFC 8030; mã hóa payload RFC 8291, VAPID RFC 8292; `web-push` 4, Urgency high cho cảnh báo) | Payload **data-only, không PHI**; subscription `{userId, endpoint, keys}` lưu DB | **Không** | Ngoài VN | Thuộc danh sách đánh giá xuyên biên giới; iOS Safari chỉ nhận push khi PWA cài màn hình chính → cần kênh dự phòng (mục 7) |
| 8 | **SMS / Zalo ZNS** | **2 mục đích**: (a) OTP đăng nhập người bệnh (FR-1005, BR-66 — Must); (b) kênh dự phòng cảnh báo "Nguy hiểm" (FR-1206) — kích hoạt khi **push không khả dụng HOẶC cảnh báo Nguy hiểm chưa ack sau T phút** (không dựa vào biên nhận giao push) | API nhà cung cấp qua interface `Notifier` | Nội dung tối thiểu đã duyệt (không PHI ngoài mức cần) | Không PHI lâm sàng | VN — **nhà cung cấp CHƯA CHỌN** (OQ-006; đăng ký brandname cần trước M2 cho OTP) | BR-59, BR-66, FR-1005, FR-1206; kênh dự phòng cảnh báo ưu tiên **Should — nâng thành Must khi chốt nhà cung cấp**; trước khi chốt vendor: điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo "Nguy hiểm" (cho cảnh báo) / xác minh trực tiếp qua nhân viên tại khoa (cho OTP — đề xuất cần duyệt) |
| 9 | **EAS Build / Update** | CI/CD mobile + OTA | Expo Application Services (`eas.json` 3 profile; secrets); OTA **ký mã (code signing)** bằng khóa do BV giữ, chính sách `runtimeVersion`, phát hành theo giai đoạn + rollback (ADR-016, NFR-066) | Mã nguồn/build artifact; OTA update (JS bundle, **không PHI**); thay đổi nội dung an toàn (thông điệp cảnh báo, hướng dẫn khẩn cấp) cần khoa ký; logic triage không nằm trong OTA | **Không** | Ngoài VN | Đánh giá xuyên biên giới (chỉ metadata build); `extra.eas.projectId` bắt buộc; khóa ký store + tài khoản đứng tên BV |
| 10 | **Observability** (công cụ vận hành ngoài nền tảng — ops tooling, không phải container L2): nestjs-pino → **Prometheus + Grafana + Loki tự host**; crash reporting **GlitchTip tự host** (tương thích Sentry SDK) — đề xuất, chờ CNTT BV | Giám sát & cảnh báo vận hành | Prometheus endpoint; pino JSON log → Loki; alert qua kênh nội bộ — **công cụ paging chưa chọn** (OQ-049) | Metrics + log có redact (request-id, actorId, action) — **không log dữ liệu lâm sàng**; log runtime lưu theo SRS Phụ lục 6.8 — chỉ audit lưu ≥ 10 năm | **Không** | VN (tự host) | NFR-012, NFR-060, NFR-034 (mục tiêu uptime phụ thuộc OQ-048); lưu trữ log trong nước |
| 11 | **HIS/EMR bệnh viện** | Tích hợp dữ liệu viện (HIS/LIS/PACS) — **tương lai, NGOÀI phạm vi V1** (V1 là công cụ hỗ trợ, không thay thế EMR/HIS); roadmap **V1.1 ưu tiên LIS** | Đề xuất HL7 FHIR R4 (sẵn sàng từ thiết kế mô hình dữ liệu); HL7 v2/DICOM khi HIS cụ thể yêu cầu | Nhân khẩu, kết quả xét nghiệm, hồ sơ bệnh án | **Có** | Theo hạ tầng BV | Cần khoa/BV xác nhận phạm vi (OQ-057); phải đánh giá lại tác động lên mô hình dữ liệu + contract-first |

**Dịch vụ do nền tảng vận hành (nằm trong nền tảng — không phải hệ thống ngoài):**

| # | Dịch vụ | Vai trò | Giao thức/tích hợp | Dữ liệu trao đổi | PHI? | Vùng lưu trữ | Pháp lý liên quan |
|---|---|---|---|---|---|---|---|
| 1 | **Dịch vụ AI trích xuất nội bộ (ai-extractor — adapter gọi server OCR nội bộ sẵn có của BV)** — **container riêng** (ADR-015) | AI trích xuất tài liệu; chuẩn hóa kết quả về `LabResult` chờ duyệt (FR-409) | HTTP/gRPC nội bộ (giao thức chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead); chỉ nhận job từ worker BullMQ sau chuỗi cổng; chỉ gọi ra hệ thống ngoài #4 (server OCR BV, qua VPN ở phương án A) | Ảnh/PDF tài liệu lâm sàng → `labs[]` (giá trị + confidence + `sourceText`), `findings`… | **Có** (nội dung tài liệu) | VN (hạ tầng nền tảng → mạng BV) | Chuỗi cổng bắt buộc: khóa dịch vụ → ai-extractor hoạt động (cờ vận hành) → phiên → scope → đồng ý `aiReading` (NFR-071); **KHÔNG có egress AI ra nước ngoài** — không cần đánh giá xuyên biên giới/DPA cho AI |
| 2 | **LiveKit self-host trong nước + TURN tự host** — do nền tảng vận hành (VM cloud VN — phương án A; **DMZ** on-prem — phương án B, cổng media công khai; chỉ đường signalling/webhook vào vùng ứng dụng) | Video call E2EE | WebRTC/SDK (`livekit-server-sdk`, `@livekit/components-react`, `@livekit/react-native` 3.1.0) | Media video/audio **E2EE**; metadata phòng (`roomName = appt-{aid}`); phân phối khóa E2EE chờ thiết kế (OQ-029) — **chưa chứng minh** "server chỉ thấy ciphertext" | Không ghi hình ở V1 (ghi hình P2: lưu MinIO/vStorage nội địa, cần đồng ý); token do `apps/api` cấp (TTL theo SRS Phụ lục 6.8) | VN (tự host) | Không chuyển dữ liệu xuyên biên giới (ADR-005); dự phòng sự cố: khám trực tiếp / gọi điện; hạ tầng VM/cổng/domain chờ CNTT BV (OQ-028) |

> **Ghi chú chuẩn C4:** PostgreSQL / Valkey / S3 là hạ tầng dữ liệu **do nền tảng sở hữu** — vẽ ngoài boundary ở sơ đồ L1 để làm rõ quan hệ phụ thuộc; tại sơ đồ L2 chúng là **container nền tảng** trong boundary "Liver Care Platform — runtime V1" (mục 5.1). **Observability** là công cụ vận hành (ops tooling) bên ngoài — chỉ vẽ ở L1 như hệ thống phụ trợ, **không** phải container L2; chi tiết triển khai xem DEPLOYMENT.md. **Server OCR nội bộ BV** là hệ thống ngoài vì do CNTT BV sở hữu, có hợp đồng API/SLA riêng và nhận PHI qua VPN — luồng PHI cloud → mạng BV phải có trong DPIA (OQ-053).

---

![Sơ đồ C4 L1 — Ngữ cảnh hệ thống (bản tương tác: architecture/01-system-context.html)](diagrams/01-system-context.png)

## 4. Nguyên tắc & tổng quan kiến trúc

### 4.1 Monorepo pnpm — 3 app + 3 package + dịch vụ nội bộ `apps/ai-extractor` (container riêng)

| Thành phần | Công nghệ | Trách nhiệm | Ranh giới (KHÔNG vượt) |
|---|---|---|---|
| `apps/web` | Next.js 16.5.1 (App Router) + React 19.3 + Tamagui 3.3.3, cổng 3100 | Dashboard nurse/doctor/head/admin; PWA + service worker web push; **BFF** (route handlers giữ token trong cookie `httpOnly; Secure; SameSite=Strict`, proxy tới `apps/api`) | Token không vào JS phía trình duyệt; không cấp token video, không presign upload, không gửi push trực tiếp — mọi việc nhạy cảm gọi `apps/api` |
| `apps/mobile` | Expo SDK 58 (RN 0.88.2, New Architecture) + Expo Router + Tamagui | App caregiver + nhân viên đi buồng; local notification nhắc thuốc/lịch; upload đa trang; app nhân viên có **idle lock** (SRS Phụ lục 6.8) như web; cache bộ luật triage đã duyệt (có chữ ký/phiên bản) cho kết quả tạm tính offline (ADR-013) | Token lưu `expo-secure-store`; native lib isolate trong `src/features/*`; không chứa secret (chỉ `EXPO_PUBLIC_*`) |
| `apps/api` | NestJS 11 + TS 5.7.3 + Express, cổng 3200, prefix `/v1` (trừ `/health`) | Điểm hội tụ: auth, phân quyền `can()`/`PERMS` + scope `teamId` trong SQL, nghiệp vụ, presign, token video, push, xuất CSV, audit; **worker BullMQ + bộ quét leo thang là entrypoint thứ hai** của cùng mã nguồn | Là nơi duy nhất kiểm tra quyền + ghi audit; không chứa UI |
| `packages/contracts` | zod (peer ^4.0.0, dev pin ^4.6.7) + tsup ^9.0.0 | Zod schema + `z.infer` types — **nguồn chân lý duy nhất** của hợp đồng API; sinh `openapi.json` | Package **zero-logic**: chỉ import zod; không import core/ui; `apps/api` đọc qua `main` (CJS) |
| `packages/core` | TS thuần (không DOM) | PELD/MELD 3.0, triage, format `Intl`, `can()`/`PERMS`/`authPolicy`, mock `api.ts` | Có **bước build (tsup → `dist/`)** để `apps/api` (CommonJS) import các hàm thuần (meld/peld/labs/identity/access), **không** import mock; triage chính thức chạy ở server theo **bộ luật có phiên bản** (FR-209) — app không tự tính kết quả chính thức; về lâu dài `types.ts` re-export dần từ contracts |
| `packages/ui` | Tamagui 3.3.3 | Thư viện thành phần **duy nhất** cho web + mobile (tokens theo DESIGN.md) | Không chứa logic nghiệp vụ; không phụ thuộc app |
| `apps/ai-extractor` | TypeScript (Node), port `OcrProvider` + `BvOcrAdapter` gọi **server OCR nội bộ sẵn có của BV** / `MockOcrAdapter` (dev/CI) (hợp đồng API/độ chính xác/đơn vị/SLA chờ CNTT BV — OQ-009/OQ-023; spike tích hợp M1) | Trích xuất lab từ ảnh/PDF — chỉ đọc, không chẩn đoán | **Container riêng** trong nền tảng (ứng dụng độc lập: package + Dockerfile riêng; không import/không bị import bởi module khác ngoài `@liver-care/contracts` — ADR-015); chỉ nhận job từ worker qua HTTP/gRPC nội bộ; chỉ gọi ra server OCR BV; không có egress AI ra nước ngoài |

**Phong cách kiến trúc:** **modular monolith** (NestJS feature modules) — không microservices. Lý do: quy mô 2.000 BN / 100 nhân viên đồng thời (đề xuất cần duyệt), đội vận hành BV hạn chế, cần transaction + audit cùng lúc ghi; scale ngang bằng cách nhân bản container `apps/api` + `worker` (stateless, scope trong SQL) trên Docker Compose/VM — không auto-scale ở V1. Tác vụ nền (push/AI/scan) tách qua **queue BullMQ**; ngoài **ai-extractor nội bộ** (container riêng — worker gọi qua HTTP/gRPC nội bộ), queue BullMQ là ranh giới còn lại có thể tách service. **Bên trong monolith, module giao tiếp lỏng qua domain event** (ADR-017, ARC-11): mỗi module sở hữu bảng của mình, chỉ lộ facade + event (+ view SQL chỉ đọc đã công bố); thay đổi trạng thái phát event qua outbox (ADR-012) → BullMQ, **trừ lệnh an toàn đồng bộ** (tạo `DangerAlert` cùng transaction với báo cáo — ADR-017 mục 5) — khi có số đo cần scale, một module tách ra service bằng cách đổi đích relay sang broker, không viết lại producer/consumer.

### 4.2 Nguyên tắc kiến trúc ARC-01…ARC-11

| ID | Nguyên tắc | Mô tả & hệ quả |
|---|---|---|
| ARC-01 | **Contract-first** | Mọi endpoint sinh ra từ zod schema trong `@liver-care/contracts`; `diff openapi.json` là điểm hội tụ review; backend validate bằng `ZodValidationPipe`; contract test parse response bằng đúng schema (FR-1401…FR-1406); CI GitHub Actions (typecheck, test, lint, OpenAPI diff) + môi trường staging |
| ARC-02 | **Thin client — logic nhạy cảm về `apps/api`** | Web/mobile không tự presign upload, không cấp token video, không gửi push, không đọc dữ liệu vượt scope; Next.js đóng vai **BFF** (giữ token trong cookie `httpOnly; Secure; SameSite=Strict`, proxy tới API) |
| ARC-03 | **Server-side authorization trên mọi request** | AuthGuard → PermissionsGuard (`can()` từ `@liver-care/core`) → repository áp scope ngay trong `WHERE`; phòng thủ 3 lớp; guard **fail-closed**: handler không `@Public()` mà cũng không khai quyền (`@RequirePerm`) → 403 (có test); ngoại lệ duy nhất là route tự phục vụ có `@Authenticated()` (`GET /v1/me`, `POST /v1/auth/logout`, `POST /v1/auth/reauth`): cần access token hợp lệ, không cần quyền vai trò, danh sách khóa cứng trong test quét route (OQ-085); riêng `POST /v1/auth/reauth` (`@Reauth()`) nhận access token đã hết hạn/idle của chính phiên, vẫn kiểm chữ ký, phiên, trạng thái tài khoản, trần phiên và bắt buộc mật khẩu + TOTP (OQ-087, M2-L3); `Me` (vai trò, team, grant còn hiệu lực, liên kết) đọc lại từ DB mỗi request; list phân trang lọc bằng `access.scopeFilter(me)` (điều kiện SQL, join view chỉ đọc do `access` công bố — vd. `access_patient_scope_v`), `can()` cho kiểm tra một tài nguyên (ADR-017 mục 3); guard xác định phạm vi BN **từ tài nguyên** (document/appointment/message → `patientId`), không chỉ `req.params.id`; `can()` trả **false** cho quyền gắn BN khi thiếu patient; `admin` không bao giờ đọc dữ liệu người bệnh |
| ARC-04 | **Domestic-first + dữ liệu chuẩn theo luật VN** | Dữ liệu lưu trong nước; vendor nước ngoài chỉ dùng khi bắt buộc, kèm đánh giá xuyên biên giới + DPA + đồng ý; PELD/MELD theo đúng công thức khoa chốt; tiếng Việt đầy đủ dấu |
| ARC-05 | **PHI minimization** | Payload push không PHI (tiêu đề chung + id thông báo mờ để điều hướng — deep link **không** chứa `patientId` thật; push đi qua FCM/APNs/push service trình duyệt), log/audit không chứa giá trị lâm sàng/nội dung tin nhắn (chỉ tên trường/số lượng); `detail` audit tối giản. Dữ liệu trong `outbox`/BullMQ/Valkey/DLQ (`patientId` + loại sự kiện) là **dữ liệu cá nhân liên quan sức khỏe** — payload event tối thiểu, validate schema, Valkey AUTH/TLS, thời hạn lưu theo OQ-080 (ADR-017 mục 9) |
| ARC-06 | **Optimistic UI + hoạt động cục bộ** | Ghi áp dụng trước, cuộn lại khi lỗi kèm thông báo hoàn tác (`useOptimistic`); nhắc thuốc/lịch chạy local notification offline; ghi offline & đồng bộ (NFR-033 — đề xuất cần duyệt); idempotency `Idempotency-Key` 24 giờ |
| ARC-07 | **API stateless cho request + trạng thái phiên tối thiểu trong DB** | Request không phụ thuộc bộ nhớ instance; trạng thái phiên tối thiểu lưu DB (bản ghi phiên/refresh-token family có `lastActivityAt`) để **thực thi idle timeout (SRS Phụ lục 6.8) ở server** (FR-1009) — chỉ request do người dùng tương tác cập nhật `lastActivityAt`; polling/tác vụ nền (đếm cảnh báo, hàng chờ, refresh của BFF) gửi header `X-Activity: passive` và **không** gia hạn; JWT access TTL tuyệt đối (SRS Phụ lục 6.8) + refresh rotation (phát hiện tái sử dụng; refresh là chuỗi ngẫu nhiên opaque, chỉ lưu hash, theo family); phiên nhân viên tối đa `staffMaxHours`, refresh người bệnh theo SRS Phụ lục 6.8; payload JWT chỉ `sub`/`kind`/`jti` — quyền/phạm vi đọc lại từ DB mỗi request |
| ARC-08 | **Queue cho mọi tác vụ nền** | Push, AI extract, scan virus chạy qua BullMQ (retry + backoff); luồng chính không bị chặn. Sự kiện thông báo ghi **transactional outbox** cùng transaction nghiệp vụ, relay enqueue (`jobId` `<consumer>__<eventId>` chỉ giảm trùng; idempotency thật là `processed_events` — ADR-017 mục 8; NFR-035). Bản ghi `DangerAlert` **không** đi qua queue: tạo đồng bộ cùng transaction với `SymptomReport` (ADR-017 mục 5) — Valkey/worker sự cố chỉ dừng việc bất đồng bộ (thông báo, AI, scan). **Leo thang cảnh báo bền vững** (ADR-012): `DangerAlert.escalateAt` lưu DB + bộ quét định kỳ (chu kỳ theo SRS Phụ lục 6.8) là nguồn chuẩn; job BullMQ trễ chỉ để tăng tốc — mất job trong Redis không làm mất leo thang. Ngữ nghĩa fallback (FR-1205): **chuyển thủ công theo runbook** — config lại backend + chạy lại queue từ outbox (runbook DEPLOYMENT.md mục 9.2), không failover tự động; BullMQ PG backend chưa kiểm chứng → **spike M1**; diễn tập chuyển đổi trên staging |
| ARC-09 | **Cấu hình qua env validated bằng zod** | `config/env.schema.ts` — app từ chối khởi động khi env thiếu/sai (fail-fast); secret chỉ ở server/EAS secrets, không bao giờ vào bundle client |
| ARC-10 | **Chuẩn hóa log/audit không PHI** | nestjs-pino (request-id, redact token/mật khẩu/OTP); audit append-only đủ nhóm hành động (`category`: `auth/view/edit/document/export/admin/alert/access`) với kết quả `ok/denied`; chuỗi hash (hash chain) chống sửa — đề xuất; lưu ≥ 10 năm (đề xuất cần duyệt) |
| ARC-11 | **Ranh giới module + domain event (ADR-017)** | Module NestJS = bounded context, sở hữu bảng riêng theo bảng sở hữu ADR-017 mục 7 (FK chéo được phép); module khác chỉ dùng **facade** (`modules/<m>/index.ts`), **view SQL chỉ đọc đã công bố** (`<module>_<tên>_v`) và **domain event** — không import file nội bộ, không ghi/join bảng của module khác (chặn bằng test kiến trúc trong Vitest quét import; `src/platform/*`, `src/db/*` được import `modules/*/schema.ts`); hạ tầng chung `apps/api/src/platform/` (`db`, `outbox.publish(tx)`, `audit.record(tx)`), lệnh facade nhận `tx` tùy chọn; việc nhất quán sau đi qua event (outbox, at-least-once, consumer idempotent, kiểm lại đồng ý/grant lúc chạy); việc **đồng bộ** theo bảng chế độ nhất quán ADR-017 mục 6 — tính triage + tạo `DangerAlert` (lệnh an toàn đồng bộ), ack, thu hồi quyền/đồng ý/liên kết, kiểm tra quyền/phạm vi, xác thực, audit (`ok` cùng transaction nghiệp vụ; `denied`/lỗi transaction riêng) |

---

## 5. Kiến trúc container (C4 L2)

> Sơ đồ: [`docs/02-architecture/diagrams/02-containers.html`](./diagrams/02-containers.html). Đúng chuẩn C4: **container = đơn vị chạy** (tiến trình/cửa hàng dữ liệu) — **9 container nền tảng** (runtime V1) + **7 hệ thống ngoài**. 3 package mã nguồn không phải container → card ghi chú cuối bảng; Web Push do worker (BullMQ) gửi → không vẽ như container riêng (ghi chú quan hệ). Observability là công cụ vận hành ngoài, không nằm trong 9 container. ClamAV (clamd) chạy kèm worker để scan virus — chi tiết triển khai DEPLOYMENT.md.

### 5.1 Bảng container

**Container nền tảng (9 — runtime V1):**

| # | Container | Công nghệ | Trách nhiệm | Dữ liệu nắm giữ |
|---|---|---|---|---|
| 1 | `apps/web` | Next.js 16.5.1 (App Router, thin client) | UI dashboard nhân viên; PWA manifest + service worker (web push); **BFF** (route handlers proxy tới `apps/api`; không gọi OCR — đọc phiếu qua `POST /v1/documents/:id/extract` của `apps/api`, GAP-20) | Không lưu dữ liệu nghiệp vụ; token giữ phía server BFF trong cookie `httpOnly; Secure; SameSite=Strict`; khóa VAPID public |
| 2 | `apps/mobile` | Expo SDK 58 + Expo Router (New Architecture) | UI caregiver + nhân viên đi buồng; local notification nhắc thuốc/lịch; upload đa trang qua presigned | Token auth trong `expo-secure-store`; dữ liệu chờ đồng bộ offline (NFR-033) |
| 3 | `apps/api` | NestJS 11 + Express (modules theo ADR-017 mục 7: `identity`, `access`, `patients`, `triage`, `alerts`, `labs`, `medications`, `appointments`, `messaging`, `notifications`, `audit`, `reports`; hạ tầng chung `src/platform/` — không phải module); `ZodValidationPipe`; `PermissionsGuard` `can()`/`PERMS` (fail-closed); scope đẩy xuống SQL qua `access.scopeFilter(me)` | Toàn bộ nghiệp vụ + auth + phân quyền + presign + token video + xuất CSV + audit; một error envelope duy nhất có `code` (ADR-010) | Không lưu file; state nghiệp vụ trong PostgreSQL; bộ đếm/challenge trong Redis/Valkey |
| 4 | Worker BullMQ | BullMQ 6.9 processors: `outbox.relay`, `notifications.push`, `alerts.escalate` (FR-1207), `ai.extract`, `virus.scan`, `audit.archive`; **bộ quét leo thang** (scheduler định kỳ — chu kỳ theo SRS Phụ lục 6.8 — trên `DangerAlert.escalateAt` — nguồn chuẩn, ADR-012) | Chạy job nền (push Expo/Web, SMS/ZNS dự phòng, AI trích xuất qua ai-extractor nội bộ, scan virus ClamAV + magic bytes); retry + backoff, hết lượt → DLQ; consumer idempotent (`processed_events`), kiểm lại đồng ý/grant lúc chạy, audit actor `system`; entrypoint thứ hai của mã `apps/api` (chế độ worker, không HTTP — ADR-017 mục 1, 8) | Job payload tối thiểu trong queue (`patientId` + loại sự kiện = dữ liệu cá nhân liên quan sức khỏe); kết quả ghi về PostgreSQL |
| 5 | PostgreSQL 18 | VNG vDB / FPT Cloud / self-host; Drizzle 0.45 (+ drizzle-zod); bảng nghiệp vụ + `audit_events` append-only (chỉ INSERT/SELECT, hash chain — đề xuất); xét nghiệm lưu bảng chuẩn hóa **`LabResult`** (patientId, code, value, unit chuẩn, sampledAt, source `ocr`/`manual`, documentId?, approvedBy, version — optimistic concurrency); bảng `outbox` + `processed_events` (hạ tầng `platform`), view SQL chỉ đọc do module công bố (`<module>_<tên>_v`), phiên/refresh-token family (refresh lưu hash); cảnh báo **`DangerAlert`** (status, `escalateAt`), **`AlertEscalation`** (mỗi lượt thông báo/kênh), **`EscalationPolicy`** (có phiên bản), **`TriageRuleset`** (có phiên bản, trạng thái duyệt — ADR-013); JSONB chỉ cho cấu trúc phụ ở P1 | Nguồn chân lý dữ liệu lâm sàng + hành chính + audit | Toàn bộ dữ liệu nghiệp vụ (PHI) |
| 6 | Valkey 8 (Redis) | Cache/queue backend cho BullMQ; bộ đếm lockout/rate limit/OTP (hash); fallback queue PostgreSQL; **AOF bật + `maxmemory-policy noeviction`** cho queue (đề xuất); **AUTH bật (cả dev), TLS ở prod** | Cấu trúc hỗ trợ vận hành | Không lưu giá trị lâm sàng; job/DLQ mang `patientId` + loại sự kiện = **dữ liệu cá nhân liên quan sức khỏe** (thời hạn lưu — OQ-080) |
| 7 | S3 bucket | VNG vStorage (prod) / MinIO (dev); presigned POST policy (`content-length-range`) / GET ngắn hạn (SRS Phụ lục 6.8); bucket private; tên UUID; SSE | Lưu tài liệu y khoa (ảnh/PDF, giới hạn kích thước theo SRS Phụ lục 6.8) | Tệp tài liệu lâm sàng (PHI) |
| 8 | ai-extractor | `apps/ai-extractor` (TypeScript, port `OcrProvider`): `BvOcrAdapter` gọi server OCR nội bộ sẵn có của BV, `MockOcrAdapter` cho dev/CI (container riêng trong platform, đặt sau `apps/api`; server OCR nằm trong mạng BV/nội địa) | Trích xuất lab từ ảnh/PDF — chỉ đọc, không chẩn đoán | Nhận tài liệu qua job từ worker (HTTP/gRPC nội bộ; cần cờ vận hành + đồng ý `aiReading`) |
| 9 | LiveKit SFU + TURN tự host | LiveKit OSS trên VM cloud VN (A) / **DMZ** on-prem (B — cổng media UDP/TURN công khai, chỉ signalling/webhook vào vùng ứng dụng), E2EE | SFU chuyển tiếp media video/audio mã hóa đầu cuối (phân phối khóa — OQ-029) | Media trong nước; không ghi hình V1; do nền tảng tự vận hành |

**Hệ thống ngoài (7 — bên ngoài runtime V1):**

| # | Hệ thống ngoài | Công nghệ | Trách nhiệm | Dữ liệu trao đổi |
|---|---|---|---|---|
| 10 | Server OCR nội bộ BV (qua VPN site-to-site cloud ↔ BV ở phương án A) | Do CNTT BV sở hữu; hợp đồng API/SLA chờ CNTT BV (OQ-009, OQ-023) | Nhận dạng/trích xuất phiếu xét nghiệm cho ai-extractor | Ảnh/PDF tài liệu (PHI) → kết quả trích xuất; chỉ ai-extractor gọi |
| 11 | Expo Push Service | `expo-server-sdk` 8 | Push mobile (chuyển tiếp qua FCM/APNs) | Payload không PHI; push token — đánh giá xuyên biên giới |
| 12 | FCM / APNs | Kênh push của hệ điều hành; tài khoản/chứng chỉ đứng tên BV | Giao push tới thiết bị | Payload không PHI; push token — đánh giá xuyên biên giới |
| 13 | Push service trình duyệt (FCM/Apple/Mozilla) | Web Push Protocol (RFC 8030), VAPID do worker gửi | Giao Web Push tới trình duyệt | Payload data-only không PHI — đánh giá xuyên biên giới |
| 14 | SMS / Zalo ZNS | Provider chưa chọn (interface `Notifier`) | OTP đăng nhập người bệnh (FR-1005) + kênh dự phòng cảnh báo "Nguy hiểm" khi push không khả dụng **hoặc** chưa ack sau T phút (FR-1206) | Nội dung tối thiểu đã duyệt; OTP hash |
| 15 | EAS Build / Update | Expo Application Services (`eas.json` 3 profile; secrets); OTA ký mã (ADR-016) | CI/CD mobile: build artifact + OTA update (JS bundle, không PHI) | Mã nguồn/build artifact — không PHI; đánh giá xuyên biên giới (chỉ metadata build) |
| 13 | HIS/EMR bệnh viện | Đề xuất HL7 FHIR R4; HL7 v2/DICOM khi HIS cụ thể yêu cầu | Tích hợp dữ liệu viện — **tương lai, NGOÀI phạm vi V1** | Nhân khẩu, kết quả xét nghiệm, hồ sơ bệnh án (PHI) — theo hạ tầng BV |

> **Gói mã dùng chung (import — không phải đơn vị chạy, không vẽ như container trong D2):** `@liver-care/ui` (Tamagui tokens/components), `@liver-care/core` (PELD/MELD, triage, `can()`/`PERMS`, fmt, mock `api.ts`), `@liver-care/contracts` (zod schema + `openapi.json`).
>
> **Web Push VAPID:** worker BullMQ đảm nhiệm gửi (`apps/api` chỉ enqueue — ARC-08; `web-push` 4, service worker chạy ở trình duyệt) — **không vẽ như container riêng**; thông báo giao tới trình duyệt qua push service của nhà cung cấp trình duyệt (ngoài VN); thẻ ghi chú trong sơ đồ ghi 'Web Push VAPID (worker gửi qua BullMQ, service worker ở trình duyệt)'.
>
> **Boundary D2:** **"Liver Care Platform — runtime V1"** (bỏ boundary "monorepo"). Inventory D2: **9 container nền tảng + 7 hệ thống ngoài** — khớp sơ đồ [`02-containers.html`](./diagrams/02-containers.html).

### 5.2 Mười luồng dữ liệu chính

> Mỗi luồng ghi đủ: bước → container/hệ thống ngoài tham gia → ràng buộc an toàn. Ánh xạ luồng ↔ yêu cầu (thay cho tuyên bố vết truy rộng "BR-60…BR-69"):
>
> | Luồng | Ánh xạ BR/FR |
> |---|---|
> | (a) Đăng nhập MFA | BR-59, FR-1001…FR-1009 |
> | (b) Triệu chứng → phân loại | BR-60, FR-201…FR-206, FR-209 |
> | (c) Presigned upload | FR-1101…FR-1105 |
> | (d) AI trích xuất | BR-61, FR-401…FR-409 |
> | (e) Video call | BR-62 |
> | (f) Push thông báo + ack/leo thang | BR-59, BR-63, FR-1201…FR-1208 |
> | (g) Break-glass | BR-65 |
> | (h) Xuất CSV | BR-69 |
> | (i) Quy trình ghép gan & sau ghép | BR-64 (FR-801…FR-805) |
> | (j) Tạo hồ sơ → đăng ký → liên kết hồ sơ → đồng ý | BR-66, BR-67, BR-68 (FR-109, FR-1005, FR-1501…FR-1506, FR-1601…FR-1604) |

#### (a) Đăng nhập nhân viên có MFA — FR-1001…FR-1004, FR-1009

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Gửi `{username, password}` | web/mobile → `apps/api` (module `identity`) | argon2id (`@node-rs/argon2`); sai/unknown/khóa trả **cùng một lỗi** (chống liệt kê) |
| 2 | Kiểm tra lockout | `apps/api` ↔ Valkey (bộ đếm `login:fail:{username}` + theo IP) | `authPolicy`: ngưỡng sai / thời gian khóa / khóa cứng theo SRS Phụ lục 6.8 — khóa cứng chỉ admin mở; rủi ro kẻ ngoài lạm dụng khóa theo username để khóa nhân viên trực (đứt chuỗi ack) — HZ-53, OQ-078 (chờ PO + CNTT BV) |
| 3 | Tạo challenge MFA | `apps/api` ↔ Valkey | Challenge TTL theo SRS Phụ lục 6.8 (FR-1001) |
| 4 | Xác thực TOTP | `apps/api` (otplib, RFC 6238) | TOTP secret mã hóa AES-256-GCM (khóa ngoài DB); giới hạn số lần thử theo challenge — OQ-077 (đề xuất 5 lần rồi hủy challenge, 429 `RATE_LIMITED`); chưa trả 403 `ACCOUNT_LOCKED` ở bước này tới khi đóng OQ-070 |
| 5 | Cấp token | `apps/api` → client | Access JWT **TTL tuyệt đối** (SRS Phụ lục 6.8) + refresh **rotation** (chuỗi ngẫu nhiên opaque, chỉ lưu hash, theo family; phát hiện tái sử dụng → thu hồi toàn bộ phiên); payload chỉ `sub`/`kind`/`jti`; web: BFF đặt cookie `httpOnly; Secure; SameSite=Strict` (token không vào JS); mobile: bearer trong SecureStore; phiên nhân viên tối đa 12 giờ |
| 6 | Ghi audit | `apps/api` → PostgreSQL (`audit_events`) | `auth.login` kết quả `ok/denied` (`denied` ghi transaction riêng — ADR-017 mục 2); không log mật khẩu/mã OTP |
| 7 | Reauth khi idle | `apps/api` (mọi request) ↔ PostgreSQL (bản ghi phiên `lastActivityAt`) | Server kiểm `lastActivityAt` — không hoạt động quá idle timeout (SRS Phụ lục 6.8) → chặn thao tác mới, yêu cầu lại mật khẩu + TOTP (`POST /v1/auth/reauth`); chỉ request do người dùng tương tác cập nhật `lastActivityAt` — polling/nền (đếm cảnh báo, hàng chờ, refresh token của BFF) gửi `X-Activity: passive`, không gia hạn; app nhân viên mobile áp dụng cùng idle lock |

#### (b) Báo cáo triệu chứng → phân loại → hàng chờ — BR-60, FR-201…FR-206, FR-209

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Caregiver gửi báo cáo (17 khóa `SymptomKey`, nhiệt độ, thẻ màu phân trẻ em…) | mobile → `apps/api` `POST /v1/patients/{id}/symptoms` | `ZodValidationPipe` theo contract (luật `noSymptoms` ↔ `symptoms`; `noSymptoms` chỉ cho nhóm không phải trẻ em — `isChild`, trẻ em dùng thẻ màu phân; chấp nhận báo cáo chỉ có thẻ phân/nước tiểu; từ chối `noSymptoms:true` kèm dấu hiệu khác); guard `symptom:report` + `PatientLink` hoạt động |
| 2 | Phân loại triage — **server là chuẩn** (FR-209) | `apps/api` đọc **bộ luật triage có phiên bản** (cấu hình; đổi ngưỡng không cần phát hành app) | Ngưỡng là giá trị tạm — **khoa ký duyệt trước khi dùng thật** (BR-33, BR-71); kết quả chỉ hỗ trợ ưu tiên xử lý, không phải chẩn đoán; app **không** tính kết quả chính thức — loại bỏ rủi ro lệch luật giữa app và server. **Offline (fail-safe, ADR-013):** app dùng bộ luật đã duyệt mới nhất tải từ server (có chữ ký + phiên bản); kết quả ghi "tạm tính theo bộ luật vX — chờ xác nhận"; dấu hiệu nhóm nguy hiểm luôn hiện hướng dẫn 115/gọi khoa bất kể phiên bản; **không có bộ luật cache → chỉ hiển thị hướng dẫn an toàn tĩnh** (dấu hiệu gọi 115 + gọi khoa); khi đồng bộ, kết quả server ghi đè và push nếu mức tăng |
| 3 | Lưu `SymptomReport` kèm `severity` + `rulesetVersion` | `apps/api` → PostgreSQL | Severity lưu tại thời điểm nộp, không tính lại khi đọc; `noSymptoms` lưu ổn định nhưng **không** vào hàng chờ; `danger` → module `triage` gọi `alerts.raise(tx, …)` (facade) tạo `DangerAlert(open, escalateAt)` **cùng transaction** với `SymptomReport` + `outbox.publish(tx, alert.raised.v1)` — lệnh an toàn đồng bộ (ADR-017 mục 5; đề xuất, chờ khoa): Valkey/worker sự cố không làm mất bản ghi cảnh báo |
| 4 | Xếp hàng chờ `/doctor` | web (doctor/nurse/head) | Thứ tự `danger < caution < stable`; đếm "Nguy hiểm" chưa xử lý trên thanh điều hướng |
| 5 | Hướng dẫn khẩn | mobile (màn "Khi khẩn cấp" tự mở khi `danger`) | Dấu hiệu nhóm 115 (xuất huyết tiêu hóa, lơ mơ, lú lẫn, khó thở) → gọi 115; còn lại (phân bạc màu 1–3, sốt ≥ 38,5 °C, gần như không tiểu, quên thuốc chống thải) → gọi khoa ngay (số trực thật phải cấu hình trước go-live — hiện là placeholder) |
| 6 | Thông báo cảnh báo tới nhân viên | outbox (`alert.raised.v1`) → relay → worker BullMQ (consumer `notifications`) → Web Push / Expo Push | Chỉ **thông báo** đi qua event (nhất quán sau); consumer kiểm cảnh báo còn `open` trước khi gửi; payload **không PHI**, deep link chỉ id thông báo mờ; Urgency high; kênh dự phòng SMS/Zalo (FR-1206); ack + leo thang theo luồng (f) bước 7 (FR-1207) |

#### (c) Presigned upload — FR-1101…FR-1105

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Xin URL upload `{patientId, kind, mime, size}` | web/mobile → `apps/api` | Guard `document:upload` + scope (**không** cần consent `aiReading` — consent chỉ là cổng cho bước AI); MIME allowlist (jpeg/png/webp/pdf; **GIF loại**); giới hạn kích thước tệp theo SRS Phụ lục 6.8 |
| 2 | Cấp `{documentId, uploadUrl, expiresAt}` | `apps/api` → S3 (`getSignedUrl`) | Presigned **POST policy** (thời hạn theo SRS Phụ lục 6.8) có `content-length-range` (giới hạn upload SRS Phụ lục 6.8) + `Content-Type` cố định; tên object UUID do server đặt; bucket private |
| 3 | Client POST thẳng lên storage | web/mobile → S3 bucket | Server không chịu tải tệp; storage từ chối tệp vượt `content-length-range` hoặc sai `Content-Type` |
| 4 | Báo hoàn tất `{objectKey}` | client → `apps/api` | Tạo `MedicalDocument` (`scanStatus: 'pending'`, `ai: 'none'`); server kiểm tra **magic bytes** khớp MIME khai báo (sai → từ chối, xóa object); idempotency `Idempotency-Key` |
| 5 | Scan virus | worker BullMQ → ClamAV | `scanStatus`: `pending` → `clean` / `infected` / `failed` (timeout); chỉ tài liệu `clean` vào hàng đợi AI (khi có consent `aiReading`) |
| 6 | Xem tài liệu | `apps/api` → presigned GET | Guard `record:read` + scope (phạm vi BN xác định từ `documentId` → `patientId`); chỉ tài liệu `scanStatus = clean` mới cấp GET — chưa scan sạch **không xem/tải được**; GET ngắn hạn (SRS Phụ lục 6.8); không bao giờ URL công khai |
| 7 | Máy trạng thái AI | `apps/api` / worker | `ai`: `none` → `reading` → `extracted` → `approved` / `rejected` / `failed`; `ai` chỉ rời `none` khi `scanStatus = clean`; duyệt từng phần được phép (giá trị chưa duyệt giữ `extracted`) |

#### (d) AI trích xuất → chờ duyệt từng giá trị → vào hồ sơ — BR-61, FR-401…FR-409

| # | Bước | Tham gia | Ràng buộc an toàn (các cổng theo đúng thứ tự) |
|---|---|---|---|
| 1 | Kiểm tra khóa dịch vụ + ai-extractor hoạt động | `apps/api` | Thiếu khóa dịch vụ hoặc ai-extractor chưa sẵn sàng (cờ vận hành) → **503** — `@AiGate()` của `POST /v1/documents/:id/extract` (M3.8; route OCR tầng web đã gỡ ở M3.12b); **V1: trả 503 + thông báo "dịch vụ đọc tài liệu tạm ngừng", không có demo reader** (FR-406) |
| 2 | Dự phòng nghiệp vụ (khi ai-extractor chưa sẵn sàng/sự cố) | web (`/doctor/review`) | Quy trình về **nhập xét nghiệm thủ công (FR-408, Must)** — chỉ số, giá trị, đơn vị, ngày lấy mẫu, ảnh phiếu đối chiếu (tùy chọn); chuẩn hóa đơn vị + kiểm tra miền hợp lý (FR-409); ghi `LabResult` `source: manual` (RK-01) |
| 3 | Kiểm tra phiên nhân viên **hoặc** job hệ thống | `apps/api` / worker | Phiên nhân viên (gọi trực tiếp route) — chưa đăng nhập → **401**; **hoặc** job hệ thống do worker tự tạo sau khi tài liệu (caregiver hoặc nhân viên tải) scan sạch (`scanStatus = clean`) và consent `aiReading` hợp lệ, chạy dưới danh tính dịch vụ (service identity), ghi audit. Tài liệu nhiễm → `scanStatus: infected`, `ai` giữ `none` |
| 4 | Kiểm tra phạm vi người bệnh | `apps/api` | Nhân viên không phụ trách hồ sơ → **403** (`scope`) |
| 5 | Kiểm tra đồng ý `aiReading` | `apps/api` → PostgreSQL (`Consent`) | Chưa đồng ý → **403** (`consent`); rút đồng ý khi đang chờ → job bị hủy, `ai` về `none` (FR-1604) |
| 6 | Trích xuất (job) | worker BullMQ → ai-extractor (HTTP/gRPC nội bộ) → server OCR nội bộ của BV | Rate limit theo SRS Phụ lục 6.8 (đếm Redis per-user, fallback PostgreSQL — NFR-002); giới hạn tệp theo SRS Phụ lục 6.8; **chỉ đọc/trích xuất, không chẩn đoán, không suy đoán giá trị thiếu**; mỗi giá trị kèm `sourceText` nguyên văn |
| 7 | Chờ duyệt | web (`/doctor/review`, tab Kết quả) | 100% giá trị ở trạng thái chờ; **confidence < 0,8 đánh dấu đối chiếu nguồn** |
| 8 | Duyệt từng giá trị | doctor/nurse (quyền `document:approve`) | 0 giá trị vào hồ sơ khi chưa duyệt; giá trị duyệt ghi `LabResult` (`source: ocr`, `documentId`, `approvedBy`, `version`) sau chuẩn hóa đơn vị (FR-409); duyệt từng phần được phép; audit ghi người duyệt |

#### (e) Video call — BR-62, FR-1301…FR-1304

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Đặt/xác nhận lịch hẹn video | mobile/web → `apps/api` | Trạng thái `choXacNhan → daXacNhan → hoanTat/huy`; nhắc lịch push/cục bộ |
| 2 | Xin token phòng | web/mobile → `apps/api` (`POST /v1/appointments/:aid/video-token`) | Guard `video:join` + lịch đúng bệnh nhân (phạm vi xác định từ `aid` → `patientId`) + audit; Next.js **không** tự cấp token; TTL token và cửa sổ vào phòng theo SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090); reconnect trong cửa sổ được cấp token mới |
| 3 | Kết nối phòng | web (`@livekit/components-react`) / mobile (`@livekit/react-native` 3.1.0) → LiveKit self-host trong nước (+ TURN tự host) | `roomName = "appt-{aid}"`; **E2EE bật** — thiết kế phân phối khóa (ai sinh, kênh phân phối, xoay khóa) chờ OQ-029 (đề xuất: ADR-018); **chưa chứng minh** "server chỉ thấy ciphertext" |
| 4 | Khám 1:1 | cả hai đầu | V1 chỉ **khám video 1:1**, không ghi hình (ghi hình/hội chẩn = P2, có đồng ý riêng; bản ghi lưu MinIO/vStorage nội địa) |
| 5 | Kết thúc | `apps/api` | Ghi nhận `hoanTat`/`huy`; lộ trình P0 (demo) → P1 (V1: 1:1 E2EE trên LiveKit self-host trong nước) → P2 (hội chẩn/ghi hình có đồng ý) |
| 6 | Dự phòng khi video không khả dụng | nhân viên / caregiver | Khi LiveKit self-host sự cố: khám trực tiếp (`trucTiep`) hoặc gọi điện thoại — đề xuất cần duyệt (RK-01); không có dịch vụ video thuê ngoài làm dự phòng vì mọi nền tảng video phải self-host trong nước (ADR-019) |

#### (f) Push thông báo + ack/leo thang cảnh báo — BR-59, BR-63, FR-1201…FR-1208

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Sự kiện nghiệp vụ (lịch hẹn, kết quả duyệt, tin nhắn, `alert.raised.v1` — bản ghi `DangerAlert` đã tạo đồng bộ ở luồng (b) bước 3) | `apps/api` → bảng `outbox` (cùng transaction) → relay (`FOR UPDATE SKIP LOCKED`, `publishedAt` sau khi enqueue thành công) → BullMQ | Gửi bất đồng bộ; không mất sự kiện khi crash giữa commit và enqueue (NFR-035); `jobId` `<consumer>__<eventId>` + `processed_events` (idempotency thật); retry/backoff → DLQ; Valkey mất dữ liệu sau khi đã đánh dấu phát → runbook đối soát/phát lại outbox (DEPLOYMENT.md mục 9.2) |
| 2 | Dựng payload | worker BullMQ | Tiêu đề/nội dung **chung** (cảnh báo Nguy hiểm cho nhân viên là thông báo **hiển thị**, không silent) + id thông báo mờ để điều hướng (không `patientId` thật) — **không chứa PHI** (FR-1204; consumer kiểm lại liên kết/đồng ý lúc chạy và trạng thái cảnh báo theo `aggregateVersion` — ADR-017 mục 8; không tên thuốc/chẩn đoán trên màn hình khóa — NFR-019) |
| 3 | Gửi mobile | worker → Expo Push Service (`expo-server-sdk`, lô ≤ 100) → **FCM (Android) / APNs (iOS)** | Xử lý tickets/receipts; `DeviceNotRegistered` → xóa token; Expo + FCM/APNs thuộc danh sách đánh giá xuyên biên giới |
| 4 | Gửi web | worker (VAPID, `web-push`) → push service của trình duyệt (FCM/Apple/Mozilla — ngoài VN) | Urgency high cho cảnh báo; iOS Safari cần PWA cài màn hình chính |
| 5 | Kênh dự phòng | worker → SMS/Zalo ZNS (interface `Notifier`) | Chỉ cảnh báo "Nguy hiểm"; kích hoạt khi **push không khả dụng HOẶC cảnh báo chưa ack sau T phút** (FR-1206 — không dựa vào biên nhận giao push vì biên nhận không chứng minh có người đã xem); mỗi lượt ghi `AlertEscalation` (`channel = sms`); người nhận: nurse/doctor nhóm điều trị (bắt buộc) + caregiver (xác nhận đã gửi) (FR-1206); nội dung tối thiểu đã duyệt; ưu tiên **Should — nâng thành Must khi chốt nhà cung cấp** (CHƯA CHỌN); trước khi chốt: điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo "Nguy hiểm" |
| 6 | Nhắc cục bộ | mobile local notification | Nhắc thuốc/lịch hẹn chạy đúng giờ **kể cả offline** (FR-1203) |
| 7 | Ack + leo thang cảnh báo Nguy hiểm (FR-1207) | nhân viên (web / app `/staff` — FR-1702) → `apps/api`; worker `alerts.escalate` | Người phụ trách xác nhận (ack, quyền `alert:ack`) → audit; quá **T phút** chưa ack → leo thang theo `EscalationPolicy`: người phụ trách → bác sĩ trực → trưởng khoa, kèm SMS/ZNS (bước 5), mỗi bước ghi `AlertEscalation` + audit; **bền vững** (ADR-012): `DangerAlert.escalateAt` lưu DB, bộ quét định kỳ (SRS Phụ lục 6.8) là nguồn chuẩn, job BullMQ chỉ tăng tốc — sự cố Redis/chuyển queue không hủy leo thang; bác sĩ trực khác nhóm nhận **quyền tạm thời `onCall`** giới hạn đúng BN bị cảnh báo, hết hiệu lực khi cảnh báo đóng, có audit (đề xuất, chờ khoa — OQ-033); hành vi khi hết chuỗi (lặp ở cấp cuối + SMS — đề xuất, chờ khoa); T, lịch trực, chủ sở hữu ngoài giờ **chờ khoa + BGĐ chốt** (OQ-032); cảnh báo chưa xử lý đi chuỗi lâm sàng, **không** gửi kênh IT; đóng cảnh báo theo máy trạng thái SRS 4.1e (`open` → `acknowledged` → `resolved`) |
| 8 | Thông báo gia đình (FR-1208, Should) | worker → caregiver (Expo Push) | Khi đổi/ngừng thuốc và khi khoa đã xem báo cáo; payload không PHI |

#### (g) Break-glass — truy cập khẩn cấp ngoài nhóm — BR-65, FR-903, FR-1007

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Nurse/doctor xin quyền | web/mobile → `apps/api` (`POST /v1/patients/:id/access-grant`) | Quyền `access:breakGlass`; lý do **≥ 15 ký tự**; giới hạn số lần/ngày (đề xuất, chờ khoa) |
| 2 | Cấp `AccessGrant` | `apps/api` → PostgreSQL | Thời hạn theo SRS Phụ lục 6.8; phạm vi **không** gồm `consent:manage`/`link:manage`; grant tính động mỗi request → tự hết hiệu lực; grant đã thu hồi (`revokedAt`) hoặc hết hạn không có hiệu lực |
| 3 | Sử dụng | nurse/doctor | Kiểm tra quyền mọi request (AuthGuard → PermissionsGuard → scope SQL) |
| 4 | Ghi audit | `apps/api` | `access.breakGlass` với actor, hồ sơ, lý do, thời hạn |
| 5 | Rà soát sau | `head` (web) | Quyền `access:review`; `reviewedBy` + `reviewNote` từng lượt, rà soát trong thời hạn theo SRS Phụ lục 6.8 (đề xuất — OQ-045); `head` không dùng break-glass (chỉ rà soát · xuất CSV) |

#### (h) Xuất CSV — BR-69, FR-904, FR-905

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Mở tổng quan khoa | `head`/`admin` (web `/admin`) | `admin` chỉ xem tổng quan (không dữ liệu người bệnh) |
| 2 | Xuất CSV | `apps/api` (module `reports` — chỉ đọc view đã công bố) | Chỉ `head` (quyền `report:export`); `admin` gọi xuất → **403** |
| 3 | Cảnh báo quyền riêng tư | web | Khi chọn xuất số điện thoại → cảnh báo hiển thị trước khi xuất |
| 4 | Ghi audit | `apps/api` → PostgreSQL | Nhóm `export`, kết quả `ok/denied`; `detail` không chứa giá trị lâm sàng |

#### (i) Quy trình ghép gan & sau ghép — BR-64, FR-801…FR-805

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 1 | Đăng ký/đánh giá người nhận – người hiến | web → `apps/api` (module `patients` — bản ghi lâm sàng nhúng của hồ sơ, cho tới khi tách lát cắt; ADR-017 mục 7) | Quyền `transplant:edit` (doctor/nurse/head); người hiến theo trạng thái `dangDanhGia`/`phuHop`/`khongPhuHop` (FR-802); biến chứng thời gian chờ ghi nhận (FR-803) |
| 2 | Tư vấn ghép | mobile → `apps/api` (`consultRequest`, FR-804) | Gia đình đăng ký từ app; khoa phân công và sắp lịch tư vấn (`tuVanGhep`, hình thức `trucTiep`/`video`) |
| 3 | Quyết định ghép | `apps/api` → PostgreSQL | Ghi `transplantedAt` (FR-805) → hồ sơ chuyển sang theo dõi sau ghép ("Sau ghép · ngày thứ N": xét nghiệm, biến chứng, tái khám) |
| 4 | Theo dõi sau ghép + push tiến độ | `apps/api` → worker BullMQ → Web Push / Expo Push | Gia đình xem tiến độ trên app (FR-804), không cần hỏi lại khoa; payload push **không PHI** |

#### (j) Tạo hồ sơ → đăng ký → xác minh liên kết hồ sơ → đồng ý — BR-66/BR-67/BR-68, FR-109, FR-1005, FR-1501…FR-1506, FR-1601…FR-1604

| # | Bước | Tham gia | Ràng buộc an toàn |
|---|---|---|---|
| 0 | Tạo hồ sơ người bệnh / nhập CSV danh sách BN hiện có (FR-109) | nurse/doctor/head (web, quyền `patient:create`) → `apps/api` | Sinh **mã hồ sơ** cấp cho gia đình để dùng ở FR-1501; audit |
| 1 | Đăng ký caregiver bằng OTP | mobile → `apps/api` (module `identity`) | FR-1005: OTP SMS — độ dài/TTL/resend/giới hạn gửi/số lần sai theo SRS Phụ lục 6.8, mã lưu **hash**; phản hồi không lộ số đã đăng ký; **phụ thuộc nhà cung cấp SMS chưa chọn** (OQ-006) |
| 2 | Yêu cầu liên kết hồ sơ | mobile → `apps/api` | Tạo `PatientLink` trạng thái chờ xác minh (FR-1501); không tạo trùng cho cùng cặp người dùng–bệnh nhân |
| 3 | Xác minh liên kết | nurse/doctor/head đối chiếu giấy tờ → `apps/api` | Ghi căn cứ `self`/`guardian`/`legalRep`/`authorised` + `verifiedBy` (FR-1502); trẻ dưới 18 tuổi dùng căn cứ `guardian` (quy tắc tuổi — đề xuất cần khoa chốt, OQ-018); mức `full`/`view` quyết định quyền (FR-1504); liên kết `guardian` tự chuyển `reconfirm` khi trẻ đủ 18 tuổi; `childAgreed` bắt buộc hay không — chờ pháp chế |
| 4 | Đồng ý `care`/`aiReading` (`research` dành cho sau V1) | chủ thể dữ liệu trên app → `apps/api` | Ghi `Consent` kèm `noticeVersion` + căn cứ (FR-1601); căn cứ xử lý cho khám chữa bệnh ≠ đồng ý `care` (cần pháp chế xác minh căn cứ); trẻ em do cha mẹ/người giám hộ thực hiện thay (FR-1603); kênh giấy ghi nhận căn cứ `staff` + `verifiedBy` (FR-1602) |
| 5 | Rút đồng ý | chủ thể dữ liệu | Hiệu lực ngay (FR-1601) — lệnh đồng bộ, không qua event (ADR-017 mục 6); consumer AI kiểm lại đồng ý lúc chạy; rút `aiReading` chặn cả tài liệu đang chờ trong hàng đợi AI (FR-1604); liên kết căn cứ `authorised` không tự quản lý được (FR-1503) |

---

![Sơ đồ C4 L2 — Kiến trúc container (bản tương tác: architecture/02-containers.html)](diagrams/02-containers.png)

## 6/9. Dẫn chiếu DEPLOYMENT.md (nội dung đã chuyển)

> Toàn bộ nội dung triển khai vật lý của bản 1.4 đã **chuyển nguyên vẹn** sang [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md) — tài liệu Kiến trúc triển khai (chỉ đạo người dùng 2026-12-20):
>
> - **6.1 Phương án A — Cloud nội địa VN** → đã chuyển sang DEPLOYMENT.md mục 4.
> - **6.2 Phương án B — On-prem tại BV** → đã chuyển sang DEPLOYMENT.md mục 5.
> - **6.3 Phương án C — Hybrid** → đã chuyển sang DEPLOYMENT.md mục 6 (khuyến nghị chốt tại mục 7.6).
> - **6.4 Ma trận so sánh A/B/C + trọng số + TCO + nhân sự + độ nhạy** → đã chuyển sang DEPLOYMENT.md mục 7 (so sánh) và mục 8 (TCO/nhân sự/nguồn lực).
> - **6.5 Bàn giao & năng lực vận hành** → đã chuyển sang DEPLOYMENT.md mục 9.
> - Sơ đồ triển khai `03-deploy-cloud.html` / `04-deploy-onprem.html` (và ảnh PNG nhúng) thuộc DEPLOYMENT.md.

---

## 7. Kiến trúc bảo mật & quyền riêng tư (mức phần mềm)

> Kiến trúc triển khai (hạ tầng): **vùng mạng/firewall/VPN, mã hóa nghỉ hạ tầng, backup 3-2-1, egress policy, lưu trữ audit** — xem [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md) mục 10. Mục này giữ các cơ chế bảo mật ở mức phần mềm.

### 7.1 Truyền tải & cấu hình ứng dụng

- **TLS 1.2+** cho mọi kênh truyền tải (NFR-016); HSTS; CORS allowlist (không `*`); helmet; presigned URL hạn chế theo key + `Content-Type` + `content-length-range` (POST policy) + thời hạn.
- **Valkey**: bật AUTH ở mọi môi trường (kể cả dev — code đọc mật khẩu từ env ngay từ đầu), TLS ở prod, chỉ nghe trên mạng private — vì queue chứa dữ liệu cá nhân liên quan sức khỏe (ADR-017 mục 9; chi tiết DEPLOYMENT.md mục 10.1).
- Phân vùng mạng (DMZ → vùng ứng dụng → vùng dữ liệu), cổng mở tối thiểu, VPN, upload gateway on-prem — đã chuyển sang DEPLOYMENT.md mục 10.1.

### 7.2 Xác thực (NFR-013…NFR-015, FR-1001…FR-1009)

| Cơ chế | Giá trị chốt |
|---|---|
| Hash mật khẩu | **argon2id** (`@node-rs/argon2`), mật khẩu nhân viên ≥ 12 ký tự |
| MFA nhân viên | **TOTP** (otplib, RFC 6238), bắt buộc; challenge TTL theo SRS Phụ lục 6.8; giới hạn số lần thử TOTP theo challenge — OQ-077 (đề xuất 5 lần rồi hủy challenge, 429 `RATE_LIMITED`; chờ PO); `/auth/staff/mfa` không trả 403 `ACCOUNT_LOCKED` tới khi đóng OQ-070 |
| JWT access | **TTL tuyệt đối** (SRS Phụ lục 6.8) + refresh **rotation** (reuse detection → thu hồi toàn bộ phiên) |
| Refresh token | Chuỗi ngẫu nhiên **opaque** (không phải JWT), chỉ lưu **hash**, quản lý theo family; trần phiên nhân viên theo SRS Phụ lục 6.8 |
| Lockout | Ngưỡng và thời gian khóa theo SRS Phụ lục 6.8; khóa cứng chỉ admin mở, kèm lý do; khóa theo username có thể bị lạm dụng để khóa nhân viên trực → đứt chuỗi ack cảnh báo — HZ-53, **OQ-078** (đề xuất, chờ PO + CNTT BV) |
| Idle reauth | Nhân viên không hoạt động quá idle timeout (SRS Phụ lục 6.8) → reauth (mật khẩu + TOTP); thực thi **ở server** qua bản ghi phiên/refresh-token family có `lastActivityAt`; chỉ request tương tác gia hạn — polling/nền gửi `X-Activity: passive` (header khai trong contract); web và app nhân viên mobile đều có idle lock. **Rủi ro chấp nhận** (giữ thiết kế FR-1009): client quên header → request nền vẫn gia hạn phiên; kiểm soát: helper fetch nền mặc định gửi `X-Activity: passive` + test |
| Phiên nhân viên | Tối đa `staffMaxHours` (SRS Phụ lục 6.8), hết hạn → đăng nhập lại đủ MFA |
| Token phía web / mobile | Web: **BFF** giữ token trong cookie `httpOnly; Secure; SameSite=Strict` (token không vào JS); mobile: bearer trong SecureStore |
| Bảo mật di động (NFR-019) | OWASP MASVS L1 tối thiểu (L2 cho dữ liệu sức khỏe — đề xuất); khóa app khi ở nền > 5 phút; ẩn nội dung nhạy cảm trên thông báo màn hình khóa; chặn screenshot màn hình nhạy cảm (đề xuất) |
| Lỗi API | Một error envelope duy nhất, `code` máy đọc được **bắt buộc** — 17 mã (ADR-010; danh mục chuẩn: SRS, `packages/contracts/src/common/error.ts`) |
| Người bệnh | OTP SMS (độ dài, TTL, resend, giới hạn gửi, số lần sai theo SRS Phụ lục 6.8; mã lưu hash); refresh token theo SRS Phụ lục 6.8; **phụ thuộc nhà cung cấp SMS chưa chọn** (OQ-006) |
| Lời mời nhân viên | Token dùng một lần, TTL theo SRS Phụ lục 6.8; kích hoạt đặt mật khẩu + TOTP + `pledgeVersion` |
| Chống liệt kê | Mọi trường hợp sai (sai mật khẩu/unknown/khóa) trả **cùng một lỗi** |

### 7.3 Ủy quyền (NFR-011, FR-1006, FR-1007)

- **33 quyền `PERMS`** + `grants` theo vai trò — **SRS Phụ lục 6.7 là chuẩn của bản đích**; `packages/core/src/access.ts` là prototype, sai lệch ghi `docs/04-quality/PROTOTYPE-GAPS.md`. Quyền bổ sung: `patient:create` (FR-109; nurse, doctor, head), `alert:ack` (FR-1207/FR-1702; nurse, doctor, head), `ruleset:approve` (duyệt bộ luật triage FR-209; head), `staff:approve` (head phê duyệt thao tác admin trên tài khoản lâm sàng), `access:review` (head rà soát break-glass); kiểm tra trên **mọi request** (AuthGuard → PermissionsGuard → scope trong SQL — 3 lớp). PermissionsGuard **fail-closed**: handler không có `@Public()` mà cũng không khai quyền bằng `@RequirePerm` → 403, có test liệt kê route.
- **Scope `teamId`**: list phân trang lọc trong SQL bằng `access.scopeFilter(me)` (join view chỉ đọc `access` công bố), `can()` cho một tài nguyên; `Me` đọc lại từ DB mỗi request; thu hồi grant/đồng ý/liên kết và đổi nhóm là đồng bộ — hiệu lực ở request kế tiếp (ADR-017 mục 3, 6); nhân viên chỉ truy cập hồ sơ nhóm điều trị; `head` toàn khoa; **`admin` không bao giờ đọc dữ liệu người bệnh**; caregiver qua `PatientLink` hoạt động (mức `view` chỉ `record:read` + `video:join`).
- **Break-glass**: chỉ nurse/doctor (`access:breakGlass`), lý do ≥ 15 ký tự, thời hạn theo SRS Phụ lục 6.8, phạm vi **không** gồm `consent:manage`/`link:manage`, giới hạn số lần/ngày (đề xuất, chờ khoa), tự hết hiệu lực mỗi request, grant đã thu hồi/hết hạn không có hiệu lực; `head` rà soát từng lượt (`access:review`) trong thời hạn rà soát (SRS Phụ lục 6.8).
- **Hai người cho thao tác quản trị nhạy cảm**: `admin` mời tài khoản lâm sàng / gán team / reset MFA cần `head` phê duyệt (`staff:approve`).
- **Quyền tạm thời `onCall`** (đề xuất, chờ khoa — OQ-033): bác sĩ trực khác nhóm nhận cảnh báo leo thang được cấp quyền giới hạn đúng BN bị cảnh báo, hết hiệu lực khi cảnh báo đóng, audit nhóm `alert` — tránh biến mỗi lượt leo thang ban đêm thành break-glass.
- **Phạm vi xác định từ tài nguyên**: guard tra `patientId` từ tài nguyên (document/appointment/message/medication), không chỉ `req.params.id`; `can()` trả `false` cho quyền gắn BN khi thiếu patient (`PATIENT_SCOPED`).
- **Mô hình `link:manage`/`consent:manage`**: quyết định thuộc chủ thể dữ liệu (bệnh nhân thành niên/giám hộ/đại diện pháp lý); nhân viên chỉ **ghi nhận** với căn cứ `staff` + `verifiedBy` (NFR-072).
- **Idempotency**: `Idempotency-Key` (UUID do client sinh) cho thao tác ghi quan trọng, lưu key + kết quả 24 giờ + unique constraint DB (NFR-032).

### 7.4 Bảo vệ dữ liệu (NFR-016, NFR-017, NFR-064)

- **Tài liệu**: presigned **POST policy** (`content-length-range`) / GET — thời hạn và giới hạn upload theo SRS Phụ lục 6.8; MIME allowlist (jpeg/png/webp/pdf; GIF loại); server kiểm **magic bytes** sau upload; tên **UUID** do server đặt; bucket **private**; **scan virus ClamAV** qua queue; tài liệu chưa `clean` **không xem/tải được** và không vào hàng đợi AI.
- **Video**: LiveKit **self-host trong nước** + TURN tự host; **E2EE** (LiveKit built-in) — thiết kế phân phối khóa chờ OQ-029, **chưa chứng minh** "server chỉ thấy ciphertext"; không ghi hình ở V1 (P2: lưu MinIO/vStorage nội địa, cần đồng ý); token phòng TTL theo SRS Phụ lục 6.8, gắn lịch hẹn + quyền `video:join`.
- **Mã hóa nghỉ**: SSE trên volume/bucket + mã hóa app-level **AES-256-GCM** cho cột nhạy cảm (`insuranceNo`, `phone` + blind index HMAC-SHA256 `phoneHmac` để tra cứu đăng nhập, `address`, TOTP secret — giải mã được để verify) với khóa ngoài DB; **OTP và refresh token lưu hash** (SHA-256 + pepper hoặc argon2), không mã hóa AES (NFR-013) — chi tiết hạ tầng (SSE, KMS/secret manager) xem DEPLOYMENT.md mục 10.2.
- **Backup 3-2-1 mã hóa + RPO/RTO**: mục tiêu RPO/RTO theo NFR-017 (PITR/WAL; uptime NFR-034) — chờ CNTT BV/BGĐ (OQ-014), xác minh PITR của VNG vDB (OQ-015); khóa backup tách khỏi nhà cung cấp DR; chi tiết DEPLOYMENT.md mục 10.2 (NFR-017).
- **Bí mật & khóa** (đề xuất, chờ CNTT BV — OQ-016): sổ đăng ký bí mật (khóa DB, AES-256-GCM, pepper HMAC, khóa ký JWT, VAPID, LiveKit API key, chứng chỉ OCR/VPN, khóa S3, API key SMS, khóa ký store/OTA, APNs/FCM) có chủ sở hữu + chu kỳ xoay; KMS của nhà cung cấp nếu có, nếu không dùng HashiCorp Vault/SOPS; runbook lộ bí mật (DEPLOYMENT.md).
- **Dữ liệu trong queue**: `outbox`, job BullMQ, Valkey, DLQ chứa `patientId` + loại sự kiện = **dữ liệu cá nhân liên quan sức khỏe** (đưa vào DPIA — OQ-053); payload event tối thiểu + validate schema khi publish và khi consume; thời hạn lưu outbox đã phát / `processed_events` / DLQ — **OQ-080** (đề xuất 30/30/14 ngày, chờ pháp chế + CNTT BV) (ADR-017 mục 9).
- **S3-compatible**: đổi provider (vStorage ↔ MinIO ↔ AWS S3) không đổi code (NFR-064).

### 7.5 Audit (NFR-012, NFR-017, FR-904)

- Bảng `audit_events` **append-only** (chỉ INSERT/SELECT ở cấp role DB); nhóm hành động `auth/view/edit/document/export/admin/alert/access`, kết quả `ok/denied`; đủ cho mọi hành động đọc/ghi/xuất/khẩn cấp (gồm ack/leo thang cảnh báo FR-1207). Ghi qua `audit.record(tx, entry)` (hạ tầng `platform`): kết quả `ok` cùng transaction nghiệp vụ; `denied`/lỗi ghi **transaction riêng** để không mất khi rollback (FR-1008). Consumer xử lý dữ liệu người bệnh ghi audit với actor `system` (định danh consumer) + `correlationId` (ADR-017 mục 8).
- **Chống sửa**: chuỗi hash (mỗi bản ghi chứa hash bản ghi trước — hash chain) để phát hiện sửa/xóa kể cả bởi quản trị DB — đề xuất; job `audit.archive` giữ nguyên chuỗi hash.
- `detail` chỉ chứa **tên trường/số lượng** — không giá trị lâm sàng, không nội dung tin nhắn.
- Thời gian lưu **≥ 10 năm** (đề xuất cần duyệt — khoa/pháp chế chốt theo Luật KBCB 15/2023/QH15 + Luật BVDPCN 91/2025/QH15) — phương án lưu trữ hạ tầng xem DEPLOYMENT.md mục 10.4.
- Rà soát định kỳ bởi `head` (`audit:read`); log runtime (nestjs-pino) redact token/mật khẩu/OTP, **không PHI** (NFR-060); exception filter chỉ log tên lỗi + mã + `requestId` — **không** log message/params/SQL của lỗi DB (params có thể chứa PHI); log runtime lưu theo SRS Phụ lục 6.8 (pháp chế xác nhận), **chỉ audit** lưu ≥ 10 năm.

### 7.6 Quyền riêng tư & vendor nước ngoài (NFR-070…NFR-075)

- **Không PHI trong push**: tiêu đề/nội dung chung + id thông báo mờ (deep link không chứa `patientId` thật); app nhận push rồi mới gọi API có xác thực để lấy nội dung. "Không PHI" chỉ áp cho payload push — dữ liệu trong outbox/queue/DLQ là dữ liệu cá nhân liên quan sức khỏe (mục 7.4). Push mobile đi qua Expo **→ FCM/APNs**, push web qua push service của trình duyệt — payload không PHI nhưng push token/metadata thiết bị vẫn ra nước ngoài.
- **AI**: ai-extractor là adapter gọi server OCR nội bộ của BV — không gửi dữ liệu ra nước ngoài (route prototype cũng đã bỏ vendor AI nước ngoài); chỉ xử lý dữ liệu thật khi **ai-extractor hoạt động (cờ vận hành)** + **đồng ý `aiReading`**; chuỗi cổng cố định (mục 5.2-d).
- **Đánh giá chuyển dữ liệu xuyên biên giới** bắt buộc cho mọi vendor nước ngoài trước khi dùng thật: Expo Push Service, **FCM (Google) / APNs (Apple)** (Expo Push chuyển tiếp qua đây), **push service của trình duyệt** (Web Push), EAS Build/Update — theo Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP; AI trích xuất (server OCR nội bộ BV) và video (LiveKit self-host trong nước) không thuộc danh sách này; ưu tiên hạ tầng nội địa mọi nơi có thể. Ghi chú cho pháp chế: S3/AWS chỉ là phương án đổi provider dự phòng (NFR-064) — không phải vendor nước ngoài hiện hành; SMS/Zalo ZNS được bổ sung vào danh sách khi chọn vendor ngoài. **Egress build/vận hành** (không mang PHI nhưng phải vào allowlist và đánh giá phạm vi): GitHub, npm registry, container registry, Expo/EAS update CDN (thiết bị tải OTA trực tiếp). **Chính sách egress mạng (proxy kiểm soát allowlist) thực thi theo từng phương án triển khai — xem DEPLOYMENT.md mục 10.3.**
- **DPIA (NFR-076)** hoàn tất trước go-live, phân vai bên kiểm soát / bên xử lý (BV / nhà thầu / nhà cung cấp hạ tầng); **ứng phó sự cố & thông báo vi phạm dữ liệu (NFR-018)** — căn cứ, đầu mối, thời hạn **cần pháp chế xác minh**.
- **Quyền chủ thể dữ liệu**: luồng tiếp nhận yêu cầu sửa/xóa/ẩn danh hóa kèm hạn trả lời + audit (NFR-074); thời hạn lưu hồ sơ bệnh án theo Luật KBCB — giá trị cụ thể **đề xuất cần duyệt** (pháp chế chốt).
- **Lưu ý pháp lý 01/01/2026**: Nghị định 13/2023/NĐ-CP **đã hết hiệu lực** — mọi trích dẫn dùng Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP; TUYỆT ĐỐI không trích NĐ 13/2023 như văn bản còn hiệu lực (NFR-070); nghiệm thu định kỳ `grep '13/2023'` và `grep '46/2018'` (TT 46/2018/TT-BYT **đã hết hiệu lực** — thay bởi TT 13/2025/TT-BYT từ 21/7/2025, xem 8.4): cả hai cụm chỉ được xuất hiện kèm "đã hết hiệu lực".

### 7.7 Hằng số bảo mật dùng chung

Mọi hằng số bảo mật/thời gian (OTP, lockout, JWT/refresh, idle timeout, MFA challenge, phiên nhân viên tối đa, break-glass và thời hạn rà soát, lời mời, presigned URL, giới hạn upload, rate limit, cửa sổ vào phòng/TTL token video, chu kỳ quét leo thang, thời gian lưu log) lấy **duy nhất** từ **SRS Phụ lục 6.8** — tài liệu này không chép lại giá trị; mã nguồn đọc từ một module cấu hình duy nhất ánh xạ 1-1 với SRS 6.8.

---

## 8. Chuẩn & tuân thủ (y tế — trọng tâm)

> Mọi URL dưới đây đã kiểm chứng bằng web_search ngày 2026-12-20. Trạng thái: **Tuân thủ từ đầu** (ràng buộc thiết kế V1) / **Mục tiêu** (lộ trình) / **Đánh giá** (khuyến nghị, BV quyết định). Không tìm được nguồn chính thức thì ghi "cần pháp chế xác nhận".

### 8.1 Nhóm chuẩn & pháp luật Việt Nam

| Chuẩn / văn bản | Mức áp dụng | Trạng thái | URL kiểm chứng | Căn cứ (điểm chính) | Hành động cụ thể cho dự án |
|---|---|---|---|---|---|
| **Luật Khám bệnh, chữa bệnh 15/2023/QH15** (Điều 69) | Bắt buộc | Tuân thủ từ đầu | [Cổng Chính phủ — toàn văn Luật 15/2023/QH15](https://xaydungchinhsach.chinhphu.vn/toan-van-luat-15-2023-qh15-kham-benh-chua-benh-119231127164453959.htm); [quyết định triển khai Hồ sơ bệnh án điện tử (dẫn Điều 69)](https://benhandientu.moh.gov.vn/storage/uploads/2025/09/1005-qd-yhb-trien-khai-su-dung-badt-1756953212.pdf) | Hồ sơ bệnh án điện tử có giá trị pháp lý như hồ sơ giấy; lưu trữ theo quy định pháp luật về lưu trữ | Thiết kế lưu trữ dài hạn; thời hạn lưu hồ sơ bệnh án **đề xuất cần duyệt** (pháp chế chốt, NFR-075); sẵn sàng chữ ký điện tử khi BV yêu cầu đối chiếu pháp lý |
| **Nghị định 96/2023/NĐ-CP** (quy định chi tiết Luật KBCB) | Bắt buộc | Tuân thủ từ đầu | [Cổng Chính phủ — toàn văn NĐ 96/2023/NĐ-CP](https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-dinh-quy-dinh-chi-tiet-mot-so-dieu-cua-luat-kham-benh-chua-benh-119240115115947657.htm) | Quy định chi tiết hồ sơ bệnh án, kê đơn điện tử… | Đối chiếu quy định kê đơn/ghi chú lâm sàng khi pháp chế rà soát; mẫu biểu kế thừa quy định BV |
| **Thông tư 13/2025/TT-BYT** (hướng dẫn triển khai hồ sơ bệnh án điện tử; 06/6/2025, hiệu lực 21/7/2025 — thay thế TT 46/2018/TT-BYT **đã hết hiệu lực** + một phần TT 54/2017/TT-BYT) | Tham chiếu khi tích hợp EMR | Đánh giá | [VBPL — toàn văn TT 13/2025/TT-BYT](https://vbpl.vn/van-ban/chi-tiet/thong-tu-so-thong-tu-13-2025-tt-byt-huong-dan-trien-khai-ho-so-benh-an-dien-tu-do-bo-truong-bo-y-te-ban-hanh--178219) (URL chính thức cần pháp chế BV xác nhận trước khi finalize) | Hướng dẫn triển khai hồ sơ bệnh án điện tử (thay TT 46/2018; bổ sung yêu cầu mới: chữ ký số, lộ trình EMR bắt buộc của Bộ Y tế) | V1 **không** tuyên bố tuân thủ EMR: nền tảng là công cụ hỗ trợ theo dõi ngoại trú, không thay thế EMR/HIS (đơn thuốc chính thức trên HIS); dùng TT 13/2025 làm **tham chiếu khi tích hợp EMR** (V1.1+); audit truy cập đầy đủ |
| **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** | Bắt buộc (hiệu lực 01/01/2026) | Tuân thủ từ đầu | [Bộ Công an — toàn văn Luật 91/2025/QH15](https://vanban.bocongan.gov.vn/co-so-du-lieu-van-ban/luat-bao-ve-du-lieu-ca-nhan-1753688803) | Dữ liệu sức khỏe = dữ liệu cá nhân nhạy cảm; căn cứ xử lý, đồng ý, chuyển dữ liệu xuyên biên giới | Hồ sơ `Consent` (`care`/`aiReading`; `research` sau V1) + `noticeVersion`; đồng ý `aiReading` cho xử lý dữ liệu sức khỏe bằng phương tiện tự động (AI) + tích hợp server OCR nội bộ (NFR-071); DPIA (NFR-076); đánh giá xuyên biên giới từng vendor (NFR-070…NFR-073) |
| **Nghị định 356/2025/NĐ-CP** (quy định chi tiết Luật BVDPCN, thay thế NĐ 13/2023) | Bắt buộc | Tuân thủ từ đầu | [VBPL — NĐ 356/2025/NĐ-CP (NĐ 13/2023 hết hiệu lực)](https://vbpl.vn/van-ban/chi-tiet/--187276) | Quy định chi tiết; NĐ 13/2023/NĐ-CP **hết hiệu lực** kể từ khi NĐ này có hiệu lực | Tuyệt đối không trích NĐ 13/2023 như còn hiệu lực; nghiệm thu định kỳ `grep '13/2023'` + `grep '46/2018'` (xem 8.4) |
| **Luật Dữ liệu 60/2024/QH15** | Bắt buộc (hiệu lực 01/07/2025) | Tuân thủ từ đầu | [VBPL — Luật Dữ liệu 60/2024/QH15](https://vbpl.vn/van-ban/chi-tiet/174877) | Dữ liệu quan trọng/cốt lõi; hạ tầng dữ liệu quốc gia | Ưu tiên hạ tầng nội địa; phân loại dữ liệu khoa; báo cáo khi cơ quan yêu cầu |
| **Nghị định 85/2016/NĐ-CP** (ATTT theo cấp độ) + **Thông tư 12/2022/TT-BTTTT** (thay thế TT 03/2017/TT-BTTTT) | Bắt buộc (khi xác định cấp độ) | Đánh giá | [Báo Chính phủ — NĐ 85/2016 (5 cấp độ)](https://baochinhphu.vn/print/5-cap-do-bao-dam-an-toan-he-thong-thong-tin-102206135.htm); [Báo Chính phủ — TT 12/2022/TT-BTTTT](https://baochinhphu.vn/print/tao-thuan-loi-cho-cac-bo-tinh-trong-bao-dam-an-toan-he-thong-thong-tin-theo-cap-do-102220823160543115.htm); [VBPL — lịch sử hiệu lực TT 03/2017 (hết hiệu lực 01/10/2022)](https://vbpl.vn/bothongtin/Pages/vbpq-lichsu.aspx?dvid=322&ItemID=123279) | Hệ thống thông tin y tế chứa dữ liệu sức khỏe → **đề xuất cấp độ 3** (kèm phương án cấp độ 4) — BV chốt | Lập hồ sơ đề xuất cấp độ + phương án bảo đảm theo TT 12/2022; kiểm tra, đánh giá định kỳ (hồ sơ triển khai: DEPLOYMENT.md mục 3) |

### 8.2 Nhóm chuẩn quốc tế

| Chuẩn | Mức áp dụng | Trạng thái | URL kiểm chứng | Căn cứ (điểm chính) | Hành động cụ thể cho dự án |
|---|---|---|---|---|---|
| **ISO/IEC 27001:2022** (ISMS) | Tham chiếu | Mục tiêu | [ANSI Webstore — ISO/IEC 27001:2022/Amd 1:2024](https://webstore.ansi.org/standards/ds/dsisoiec270012022amd2024) | Khung ISMS: yêu cầu thiết lập–triển khai–duy trì–cải tiến liên tục | Xây dựng ISMS theo cấu trúc 27001 ngay từ V1; chứng nhận khi BV yêu cầu |
| **ISO/IEC 27701:2019** (PIMS) | Tham chiếu | Mục tiêu | [ANSI Webstore — ISO/IEC 27701:2019 (R2025)](https://webstore.ansi.org/standards/incits/incitsisoiec277012019r2025) | Mở rộng 27001 cho quản lý thông tin riêng tư (PII controller/processor) | Áp dụng yêu cầu controller/processor cho hồ sơ `Consent`, DPA, quyền chủ thể dữ liệu |
| **ISO/IEC 25010:2023** (SQuaRE) | Tham chiếu | Đánh giá | [SIS — SS-ISO/IEC 25010:2026 (chấp nhận ISO 25010:2023)](https://www.sis.se/en/produkter/information-technology-office-machines/software-development-and-system-documentation/ss-isoiec250102026) | Mô hình chất lượng sản phẩm phần mềm (9 đặc tính) | Dùng làm khung đo chất lượng; NFR mục tiêu số ánh xạ theo đặc tính (DEPLOYMENT.md mục 8.1) |
| **NIST CSF 2.0** | Tham chiếu | Mục tiêu | [NIST — CSF 2.0 (phát hành 2024)](https://www.nist.gov/nist-work/improved-cybersecurity) | Khung quản trị rủi ro an ninh mạng (Govern/Identify/Protect/Detect/Respond/Recover) | Lập hồ sơ rủi ro theo CSF 2.0; RK-01…RK-17 (mục 11) là đầu vào |
| **OWASP ASVS 4.0.3** | Tham chiếu | Tuân thủ từ đầu | [ASVS 4.0.3 — mapping kiểm chứng](https://asvs.dev/mapping_v4.0.3.html); [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) | Yêu cầu kiểm thử bảo mật ứng dụng theo mức | Áp dụng ASVS **Level 2** cho mọi endpoint (**đề xuất cần duyệt — hội đồng chốt mức ASVS, khuyến nghị Level 2**); upload theo File Upload Cheat Sheet (allowlist, UUID, magic bytes, bucket private); app di động theo **OWASP MASVS** (NFR-019) |
| **HL7 FHIR R4** | Tương lai (HIS/EMR) | Đánh giá | [HL7 — FHIR R4 (v4.0.1)](https://hl7.org/fhir/R4/) | Chuẩn trao đổi dữ liệu y tế (resource-based) | Thiết kế mô hình dữ liệu "FHIR-sẵn sàng" (định danh, thuật ngữ); chỉ hiện thực adapter khi HIS được xác nhận (ngoài V1) |
| **HL7 v2** | Tương lai | Đánh giá | [HL7 — HL7 Version 2 (V2.9.1)](https://www.hl7.org/implement/standards/product_brief.cfm?product_id=649) | Chuẩn nhắn tin phổ biến nhất trong hệ thống y tế hiện hữu | Dùng cho tích hợp HIS cũ (nếu HIS dùng HL7 v2) — quyết định khi tích hợp thật |
| **DICOM** | Tương lai | Đánh giá | [NEMA — DICOM PS3.10 (2024d)](https://dicom.nema.org/MEDICAL/Dicom/2024d/output/docx/part10.docx) | Chuẩn ảnh y khoa | Chỉ cần khi BV yêu cầu lưu/đọc DICOM từ PACS (ngoài V1) |
| **WCAG 2.2 AA** | Bắt buộc (NFR-020) | Tuân thủ từ đầu | [W3C — WCAG 2.2 (Recommendation 05/10/2023)](https://www.w3.org/TR/2023/REC-WCAG22-20231005/) | Độ tương phản, focus, giảm chuyển động | Token `ink*`/`danger` đạt AA; vòng focus rõ; skeleton ngừng nhấp nháy khi prefers-reduced-motion |
| **IEC 62304:2006+AMD1:2015** | Đánh giá tự nguyện | Đánh giá | [ILNAS — giới thiệu IEC 62304 (phạm vi: phần mềm thiết bị y tế)](https://ilnas.services-publics.lu/ecnor/downloadPreview.action?documentReference=122900) | Vòng đời phần mềm thiết bị y tế | Chỉ áp dụng nếu BV chốt nền tảng thuộc phạm vi thiết bị y tế (xem 8.3) |
| **ISO 14971:2019** | Đánh giá tự nguyện | Đánh giá | [ISO — ISO/TS 24971-1 (hướng dẫn kèm ISO 14971:2019)](https://www.iso.org/standard/94297.html) | Quản lý rủi ro thiết bị y tế | Khung cho **hazard log** (`docs/04-quality/HAZARD-LOG.md`) do Trưởng khoa quản lý — áp dụng từ V1 bất kể kết quả phân loại (xem 8.3) |

### 8.3 Phân loại thiết bị y tế (SaMD) — chưa kết luận, cần pháp chế xác minh

- **Định nghĩa SaMD (IMDRF N10 — "Software as a Medical Device: Key Definitions", 2013-12-18)**: phần mềm có mục đích y khoa chạy trên nền tảng điện toán đa dụng ([IMDRF N10 — toàn văn Key Definitions](https://www.imdrf.org/sites/default/files/docs/imdrf/final/technical/imdrf-tech-131209-samd-key-definitions-140901.pdf)); hướng dẫn đánh giá lâm sàng (Clinical Evaluation) là tài liệu [IMDRF N41 — SaMD Clinical Evaluation](https://www.imdrf.org/sites/default/files/2021-09/imdrf-cons-samd-ce.pdf). Tại VN, phân loại trang thiết bị y tế theo [Nghị định 98/2021/NĐ-CP (văn bản hợp nhất 08/VBHN-BYT, 06/3/2026 — đã gồm NĐ 07/2023, 96/2023, 85/2024 sửa đổi)](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/08-vbhn-byt.pdf) (kiểm chứng web_search 2026-12-20; URL chính thức cần pháp chế xác nhận).
- **Lập luận dự án**: Liver Care Platform là **công cụ hỗ trợ theo dõi ngoại trú, không thay thế EMR/HIS, không chẩn đoán, không điều trị**: triage chỉ xếp ưu tiên xử lý ("không phải chẩn đoán, không thay thế đánh giá lâm sàng" — FR-202); PELD/MELD là tính toán tham khảo ("không phải quy tắc phân bổ tạng" — BR-52); AI chỉ trích xuất, mọi giá trị do nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị và bác sĩ giữ quyền quyết định cuối (BR-53). **Kết luận: chưa kết luận — cần pháp chế xác minh.** Lập luận trên chỉ là quan điểm của nhóm kiến trúc; triage phía người bệnh tự động hiển thị chỉ dẫn hành động khẩn cấp ("gọi 115" / "gọi khoa ngay") có thể đưa phần mềm vào phạm vi trang thiết bị y tế — pháp chế BV (có tư vấn pháp lý y tế) phân loại theo NĐ 98/2021/NĐ-CP trước go-live (checklist 8.5).
- **Ràng buộc bắt buộc bất kể kết quả phân loại**: (1) nhãn hiển thị rõ "công cụ hỗ trợ — bác sĩ quyết định cuối cùng" tại các màn chấm điểm/triage/kết quả AI (UI hiện **chưa có** — phải bổ sung); (2) không trình bày ngưỡng điểm như quy tắc phân bổ tạng (FR-304); (3) mọi ngưỡng lâm sàng phải được khoa ký duyệt trước khi dùng thật (BR-71); (4) Trưởng khoa quản lý **hazard log** (`docs/04-quality/HAZARD-LOG.md`) cho triage, PELD/MELD, AI, cảnh báo.
- **Khuyến nghị**: nếu BV muốn chắc chắn, thuê đơn vị tư vấn pháp lý y tế đánh giá ranh giới SaMD theo NĐ 98/2021/NĐ-CP và áp dụng khung **IEC 62304 + ISO 14971** cho phần quy trình phát triển — chi phí và phạm vi **cần báo giá chính thức**.

### 8.4 Ghi chú pháp lý chốt

- Từ 01/01/2026: áp dụng **Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP** (NĐ 13/2023 đã hết hiệu lực) song song **Luật Dữ liệu 60/2024/QH15**.
- Thông tư 03/2017/TT-BTTTT **đã hết hiệu lực toàn bộ từ 01/10/2022** — tham chiếu đúng là **NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT**.
- Thông tư 46/2018/TT-BYT **đã hết hiệu lực** (thay bởi TT 13/2025/TT-BYT từ 21/7/2025) — tham chiếu đúng cho hồ sơ bệnh án điện tử là **TT 13/2025/TT-BYT** (8.1).

### 8.5 Checklist trước khi dùng dữ liệu thật (nối BRD 13.2 "Điều kiện tiên quyết trước khi dùng dữ liệu thật")

> Thí điểm **M8 dùng dữ liệu thật** → mọi điều kiện dữ liệu thật phải xong **trước M8**, không phải M9.

| # | Hạng mục bắt buộc | Chủ thể chốt | Trạng thái hiện tại | Mốc |
|---|---|---|---|---|
| 1 | Khoa ký duyệt ngưỡng triage / công thức PELD / thẻ phân / số điện thoại liên hệ / mẫu `noSymptoms` (BR-33, BR-71) + số trực thật thay placeholder "Gọi khoa ngay" | Khoa | Chưa hoàn tất | M6 (BRD 13.2) |
| 2 | **Tích hợp server OCR nội bộ của BV** (hợp đồng API, độ chính xác, đơn vị trả về, SLA — spike M1; NFR-071) + đồng ý `aiReading` của người bệnh (BRD 13.2) | Khoa + CNTT BV + pháp chế BV | Chưa hoàn tất | M6 |
| 3 | Đánh giá chuyển dữ liệu xuyên biên giới: Expo Push + FCM/APNs / push service trình duyệt / EAS (7.6, BR-70) — LiveKit self-host trong nước nên không thuộc danh sách (OQ-031) | Pháp chế BV | Chưa hoàn tất | Trước khi bắt đầu M5 |
| 4 | Mẫu đồng ý `care`/`aiReading` (`research` sau V1) + quy trình thu thập (BRD 13.2, luồng (j)) | Pháp chế BV + khoa | Chưa hoàn tất | M6 |
| 5 | Cấp độ ATTT theo NĐ 85/2016 + TT 12/2022/TT-BTTTT được chốt (OQ-013) | CNTT BV + cơ quan chủ quản | Chưa chốt (đề xuất cấp độ 3) | Chốt cấp độ trước M2; hồ sơ được duyệt trước M8 |
| 6 | Phân loại SaMD (8.3, OQ-052) | Pháp chế BV | Chưa kết luận | Trước M8 |
| 7 | Hazard log ký duyệt (8.3) | Khoa | Chưa có | Hazard log rà soát + ký trước UAT (vào M7); trước M8 |
| 8 | DPIA (NFR-076) + quy trình ứng phó sự cố / thông báo vi phạm (NFR-018) | Pháp chế BV + CNTT BV | Chưa có | Trước M8 (OQ-053) |
| 9 | Chuỗi ack/leo thang cảnh báo Nguy hiểm (FR-1207): T phút, lịch trực, chủ sở hữu ngoài giờ | Khoa + BGĐ | Chưa chốt | Giá trị tạm có cấu hình trước khi bắt đầu M5 (build); giá trị + lịch trực thật + quyền `onCall` trước M8 (OQ-032, OQ-033) |
| 10 | RPO/RTO theo NFR-017 (PITR/WAL); xác minh PITR của nhà cung cấp; RTO vs ngân sách downtime | CNTT BV + BGĐ | Chưa chốt | Trước M8 (OQ-014, OQ-015) |
| 11 | Quản trị OTA: ký mã EAS Update bằng khóa BV giữ, `runtimeVersion`, phát hành theo giai đoạn + rollback; khóa ký store, chứng chỉ APNs/FCM đứng tên BV, ghi sổ bí mật (ADR-016, NFR-066) | CNTT BV (nội dung an toàn) | Chưa có | Trước M8 |
| 12 | Mục tiêu khả dụng 24/7 hay giờ hành chính + công cụ paging (NFR-034) | BGĐ + CNTT BV | Chưa chốt | Trước M8 (OQ-048, OQ-049) |

> Checklist go-live đầy đủ (đấu thầu/hợp đồng, hồ sơ ATTT, pentest, tài khoản App Store/Google Play đứng tên BV, SMS brandname + Zalo OA, đào tạo, helpdesk gia đình, bên nhận bàn giao vận hành): DEPLOYMENT.md mục 8.5.

---

## 9/6. Dẫn chiếu DEPLOYMENT.md (nội dung đã chuyển)

> Toàn bộ nội dung mục 9 của bản 1.4 đã **chuyển nguyên vẹn** sang [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md):
>
> - **9.1 Bảng mục tiêu số** → đã chuyển sang DEPLOYMENT.md mục 8.1.
> - **9.2 Capacity planning** → đã chuyển sang DEPLOYMENT.md mục 8.2.
> - **9.3 Quan sát & cảnh báo** → đã chuyển sang DEPLOYMENT.md mục 9.6.
> - **9.4 Vận hành (CI/CD, migration, rollback, môi trường dev)** → đã chuyển sang DEPLOYMENT.md mục 9.5.
>
> Nguồn chân lý các chỉ tiêu phần mềm vẫn là SRS mục 3.3–3.6 (NFR-001…NFR-075); tóm tắt tại mục 2.2 và mục 7.7 của tài liệu này.

---

## 10. Quyết định kiến trúc (ADR)

> **Sổ ADR này là nguồn trạng thái duy nhất** (TECH-STACK mục 2 trỏ về đây). Từ vựng trạng thái: **"Chốt"** = đã chốt kỹ thuật tại Q&A của TECH-STACK (mục 2); **"Chốt có điều kiện — chờ …"** = chốt kỹ thuật nhưng phụ thuộc spike/xác minh nêu tên (điều kiện thoát); **"Đề xuất"** = khuyến nghị của nhóm kiến trúc; **"Đã duyệt (ai, ngày)"** = sau biên bản hội đồng. Khớp TECH-STACK 1.3: **mọi quyết định công nghệ (ADR-001…ADR-017) đều chờ hội đồng xác nhận** cho đến khi có biên bản — không riêng ADR-003/ADR-009 (OQ-007). ADR-011…ADR-016 ghi đủ bối cảnh / quyết định / phương án khác / hệ quả tại mục 10.1.

| ID | Quyết định | Lý do ngắn | Trạng thái | Nguồn (TECH-STACK) |
|---|---|---|---|---|
| ADR-001 | **Giữ monorepo pnpm, một ngôn ngữ TypeScript** — không tách repo, không đổi ngôn ngữ | Dùng chung `@liver-care/ui` + contracts cho 3 app; bảo toàn công sức prototype | Chốt | Mục 1, 2 (Q&A) |
| ADR-002 | **Contract-first với `@liver-care/contracts`** (zod là nguồn chân lý; diff `openapi.json` là điểm hội tụ review) | Một nguồn sự thật cho fe/be/mobile; 3 team chạy song song; chống drift | Chốt | Mục 2 (Q&A), 4 |
| ADR-003 | **Drizzle ORM 0.45** (drizzle-zod); Prisma 7 là phương án dự phòng | Migration SQL sinh ra duyệt được trong PR; type-safety tốt; `drizzle-zod` sinh zod **từ** bảng Drizzle (dùng trong `apps/api` để validate insert) — **không** sinh DB từ zod; contract (`packages/contracts`) và bảng Drizzle liên kết bằng test/ánh xạ (contract test parse response), không tự động | Đã chốt kỹ thuật (TECH-STACK) — chờ hội đồng xác nhận (dự phòng Prisma theo đội nhận bàn giao) | Mục 2 (Q&A), 3 |
| ADR-004 | **NestJS 11 + Express** (modular monolith); lộ trình Nest 12 khi contract zod ổn định | Khớp repo; Standard Schema native ở Nest 12; không microservices ở quy mô này | Chốt | Mục 3; backend-architecture §1 |
| ADR-005 | **LiveKit self-host trong nước ngay từ V1** (VM cloud VN ở phương án A, on-prem ở phương án B) kèm **TURN tự host**; **không dùng LiveKit Cloud Singapore**; loại Twilio Video (rủi ro chiến lược — EOL công bố 12/2023, đã rút lại 10/2024), Jitsi RN; **Agora giữ làm phương án dự phòng (không chọn mặc định)** — khớp TECH-STACK 6.3 | Mã nguồn mở, E2EE built-in, self-host không đổi API; media ở trong nước → video không thuộc danh sách chuyển dữ liệu xuyên biên giới; phân phối khóa E2EE chờ OQ-029 (chưa chứng minh "server chỉ thấy ciphertext"); dự phòng sự cố: khám trực tiếp / gọi điện; ghi hình P2 lưu MinIO/vStorage nội địa, cần đồng ý | **Thay bằng ADR-019 (2026-12-24)**; nội dung cũ giữ để truy vết. Trước đó: chốt có điều kiện — chờ spike video + TURN trên mạng di động, hạ tầng VM/cổng/domain (OQ-028) và thiết kế phân phối khóa E2EE (OQ-029); thay quyết định cũ LiveKit Cloud SG (2026-12-22) | Mục 2 (Q&A), 6.3 |
| ADR-006 | **Presigned S3 POST policy ngắn hạn** (SRS Phụ lục 6.8; `content-length-range`) cho mọi upload (VNG vStorage prod / MinIO dev) | Server không chịu tải tệp; guard + MIME allowlist + magic bytes sau upload + UUID; tài liệu chưa scan sạch không xem/tải được; S3-compatible đổi provider không đổi code | Chốt có điều kiện — chờ xác minh VNG vStorage hỗ trợ POST policy `content-length-range` (nếu không: PUT 60 giây + kiểm kích thước/magic bytes trong job scan — DEPLOYMENT.md mục 10) | Mục 2 (Q&A), 6.2 |
| ADR-007 | **Domestic-first**: PostgreSQL 18 nội địa, storage VN, ưu tiên self-host dịch vụ nhạy cảm | Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP; dữ liệu sức khỏe nhạy cảm | Chốt | Mục 8 |
| ADR-008 | **BullMQ 6.9 + Redis/Valkey 8** cho push/AI/scan; fallback queue PostgreSQL | Job nền bắt buộc; fallback cho hạ tầng BV không có Redis. Ngữ nghĩa fallback đã chốt: **chuyển thủ công theo runbook** (config lại backend + chạy lại queue từ outbox — DEPLOYMENT.md mục 9.2), không phải failover tự động (khớp FR-1205); BullMQ PG backend **đã chạy spike M1 (2026-12-23) — bằng chứng mục 10.2**; diễn tập chuyển đổi trên staging; transactional outbox (NFR-035) + consumer idempotent qua `processed_events` (`jobId` chỉ giảm trùng — ADR-017 mục 8) | Chốt có điều kiện — spike M1 xong, **đề xuất kết luận** (mục 10.2): giữ BullMQ, Valkey là backend chính, backend PostgreSQL của BullMQ là đích chuyển thủ công; chờ Nhóm dự án chấp nhận (OQ-010, gate G-S2); không đạt → chọn thư viện queue trên PostgreSQL khác, giữ interface; outbox theo dõi trạng thái đã gửi/hoàn tất để phát lại | Mục 3; backend-architecture §7.2 |
| ADR-009 | **Giữ Expo/React Native cho mobile** (không Kotlin/KMP) | 1 codebase Android+iOS, dùng chung Tamagui + contracts; module native sâu → Expo Modules API | Đã chốt kỹ thuật (TECH-STACK) — chờ hội đồng xác nhận | Mục 2 (Q&A) |
| ADR-010 | **Chuẩn hóa `/v1`**: prefix `/v1` (trừ `/health`), **một** envelope lỗi duy nhất `{statusCode, code, message, error, details?}` — `code` máy đọc được, **bắt buộc** — **17 mã**: `AUTH_REQUIRED`, `MFA_REQUIRED`, `SCOPE_DENIED`, `CONSENT_REQUIRED`, `RATE_LIMITED`, `VALIDATION_FAILED`, `SERVICE_UNAVAILABLE`, `ACCOUNT_LOCKED`, `VIDEO_WINDOW_CLOSED`, `DOCUMENT_NOT_CLEAN`, `OTP_EXPIRED`, `LINK_RECONFIRM_REQUIRED`, `NOT_FOUND`, `VERSION_CONFLICT`, `INVALID_TRANSITION`, `INTERNAL_ERROR`, `BAD_REQUEST` (enum tại `packages/contracts/src/common/error.ts`; danh mục chuẩn: SRS), pagination page-based (`pageSize` mặc định 20, tối đa 100) → `{data, pagination}`; cursor (`limit` 50) → `{data, nextCursor}` cho feed; ISO 8601, camelCase | Bảo toàn tương thích client mobile (chu kỳ phát hành ngoài tầm kiểm soát); thống nhất 3 team | Chốt | Mục 4.3 (lịch sử: `git show 7f3a3bd:docs/archive/api-contracts.md` §7) |
| ADR-011 | **BFF cho web**: Next.js route handlers giữ token trong cookie `httpOnly; Secure; SameSite=Strict`, proxy tới `apps/api` | Token không vào JS trình duyệt; giảm bề mặt XSS | Đề xuất | Mục 2 (Q&A) |
| ADR-012 | **Transactional outbox + leo thang bền vững**: `DangerAlert` tạo đồng bộ cùng transaction với báo cáo (ADR-017 mục 5); `DangerAlert.escalateAt` trong DB + bộ quét định kỳ (SRS Phụ lục 6.8) là nguồn chuẩn; thông báo qua outbox, BullMQ chỉ tăng tốc | Không mất sự kiện/leo thang khi Redis sự cố (NFR-035, FR-1207) | Đề xuất | Mục 3 |
| ADR-013 | **Bộ luật triage phiên bản hóa, server là chuẩn** (`TriageRuleset`, duyệt bởi `ruleset:approve`); app chỉ tạm tính offline, fail-safe | Đổi ngưỡng không cần phát hành app; loại lệch luật app/server (FR-209) | Đề xuất | — (SRS FR-209) |
| ADR-014 | **`LabResult` chuẩn hóa** thay JSONB `labs` | Ghép theo ngày lấy mẫu, đơn vị chuẩn, nguồn `ocr`/`manual`, khóa lạc quan (E7) | Đề xuất | — (SRS mục 4) |
| ADR-015 | **Adapter OCR nội bộ `ai-extractor` — container riêng** (`apps/ai-extractor`, port `OcrProvider` + adapter) gọi server OCR của BV | Không egress AI; cô lập mạng tới BV; thay "OCR tự train"; đổi OCR chỉ thay adapter | Chốt 2026-12-22 (vị trí/pattern); hợp đồng API OCR: OQ-009/OQ-023 | Mục 3 |
| ADR-016 | **Quản trị OTA (EAS Update)**: ký mã, `runtimeVersion`, phát hành theo giai đoạn + rollback; khóa/chứng chỉ đứng tên BV | OTA không qua review store; nội dung an toàn cần khoa ký (NFR-066) | Đề xuất | Mục 3 |
| ADR-017 | **Event-driven trong modular monolith**: module sở hữu bảng (bảng sở hữu), chỉ lộ facade + view SQL chỉ đọc đã công bố + domain event có phiên bản (`@liver-care/contracts/events`), phát qua outbox → BullMQ, consumer idempotent; ngoại lệ lệnh an toàn đồng bộ (tạo `DangerAlert`); bảng chế độ nhất quán theo FR | Liên kết lỏng để tách service sau này khi có số đo, không thêm hạ tầng ở V1 | Chốt hướng (người dùng 2026-12-22); chi tiết phụ thuộc ADR-012 (Đề xuất) và kết luận spike S2 (ADR-008) — chờ hội đồng xác nhận | Mục 4.1, ARC-11 |
| ADR-018 | **Phân phối khóa E2EE video do `apps/api` giữ**: khóa ngẫu nhiên 256 bit cho mỗi lịch hẹn, sinh khi cấp token đầu tiên trong cửa sổ, lưu mã hóa qua `platform/crypto`, giao trong `e2ee.key` của response `POST /v1/appointments/:aid/video-token` (không trong JWT LiveKit, metadata phòng, log, audit); client dùng khóa chung (web `ExternalE2EEKeyProvider`, mobile `useRNE2EEManager`); không xoay khóa trong một lịch hẹn; hủy sau khi hết hạn token | Đường giao khóa đi qua kênh đã xác thực có sẵn (API + kiểm quyền `video:join`), không qua LiveKit; SFU chỉ chuyển tiếp media đã mã hóa. Tồn dư: người vận hành `apps/api` đọc được khóa — chưa chứng minh "server chỉ thấy ciphertext" | Đề xuất — chờ OQ-029 (nhóm dự án) | — (SRS FR-1303; M4-BRD D-18) |
| ADR-019 | **Dịch vụ ngoài đi qua port, không có nhà cung cấp mặc định** (video, push, SMS, Zalo ZNS, OCR, lưu trữ, Redis/hàng đợi): tên, kiểu, mã lỗi và mốc thời gian của nhà cung cấp chỉ nằm trong adapter. Mọi nền tảng video phải **self-host trong nước** | Chưa chốt được nhà cung cấp nào; đổi nhà cung cấp chỉ thêm adapter và cấu hình, không sửa nghiệp vụ, hợp đồng API hay dữ liệu | Chốt 2026-12-24 (chủ dự án) — thay ADR-005; nhà cung cấp video chính thức chờ OQ-107 | — (SRS FR-1201, FR-1205, FR-1301…FR-1304; NFR-064) |

### 10.1 Hồ sơ ADR-011…ADR-019 (trạng thái theo từng ADR — chờ hội đồng)

#### ADR-011 — BFF cho web

- **Bối cảnh:** web dashboard chứa PHI, chạy trên máy dùng chung tại khoa; lưu token trong JS trình duyệt làm XSS lộ phiên.
- **Quyết định:** Next.js route handlers là BFF — giữ access/refresh token trong cookie `httpOnly; Secure; SameSite=Strict`, proxy mọi lời gọi tới `apps/api`; trình duyệt chỉ nói chuyện với Next.js. Polling/refresh do BFF gửi mang `X-Activity: passive` (không gia hạn idle).
- **Phương án khác:** SPA giữ bearer trong bộ nhớ/`localStorage` (rủi ro XSS); cookie phiên do `apps/api` đặt trực tiếp (cần CORS có credentials, phức tạp CSRF).
- **Hệ quả:** thêm một bước mạng; Next.js phải chạy phía server (không xuất tĩnh); CORS của API chỉ cho BFF; route AI prototype gọi OCR từ tầng web bị gỡ ở V1.
- **Trạng thái:** Đề xuất.

#### ADR-012 — Transactional outbox + leo thang bền vững

- **Bối cảnh:** cảnh báo Nguy hiểm là đường an toàn người bệnh chính (FR-1207, HZ-01); job trễ trong Redis có thể mất khi sự cố hoặc khi chuyển queue thủ công (FR-1205).
- **Quyết định:** bản ghi `DangerAlert(open, escalateAt)` tạo **đồng bộ cùng transaction** với `SymptomReport` qua facade `alerts.raise(tx)` (ngoại lệ lệnh an toàn đồng bộ — ADR-017 mục 5; người dùng quyết 2026-12-22, đề xuất chờ khoa); chỉ thông báo (`alert.raised.v1`) ghi bảng `outbox` cùng transaction, relay enqueue (`jobId` `<consumer>__<eventId>`, idempotency thật `processed_events` — ADR-017 mục 8; NFR-035); `DangerAlert.escalateAt` lưu DB, **bộ quét định kỳ (chu kỳ theo SRS Phụ lục 6.8) là nguồn chuẩn** cho leo thang và SMS/ZNS khi chưa ack sau T phút (FR-1206); job BullMQ chỉ để tăng tốc. Bác sĩ trực khác nhóm nhận quyền tạm thời `onCall` giới hạn đúng BN (đề xuất, chờ khoa — OQ-033).
- **Phương án khác:** chỉ dùng job trễ BullMQ (mất khi Redis sự cố); cron ngoài ứng dụng (khó kiểm thử, khó audit).
- **Hệ quả:** thêm bảng `DangerAlert`/`AlertEscalation`/`EscalationPolicy`; độ trễ leo thang tối đa ≈ chu kỳ quét; cần ca kiểm thử (1) tắt Valkey **khi gửi báo cáo Nguy hiểm** → `DangerAlert` vẫn được tạo, bộ quét vẫn leo thang, và (2) tắt Valkey khi cảnh báo đang mở; consumer bỏ event cũ theo `aggregateVersion` — không leo thang/gửi thông báo sau khi đã ack; bộ quét chạy trong tiến trình worker nên worker chết = dừng cả đồng hồ lẫn đường giao → dead-man switch/giám sát ngoài tiến trình (OQ-081, HZ-52); ngân sách độ trễ "báo cáo Nguy hiểm → thông báo đầu tiên" — OQ-079; hành vi khi hết chuỗi chờ khoa.
- **Trạng thái:** Đề xuất.

#### ADR-013 — Bộ luật triage phiên bản hóa, server là chuẩn

- **Bối cảnh:** ngưỡng triage là giá trị tạm chờ khoa ký (BR-33/BR-71); tính ở app làm lệch luật giữa các phiên bản app (HZ-13).
- **Quyết định:** `TriageRuleset` có phiên bản, kích hoạt khi `head` duyệt (`ruleset:approve`); server tính kết quả chính thức, lưu `severity` + `rulesetVersion`. App lưu bộ luật đã duyệt mới nhất (có chữ ký/phiên bản) để **tạm tính offline**, ghi "tạm tính theo bộ luật vX — chờ xác nhận"; không có bộ luật cache → chỉ hướng dẫn an toàn tĩnh (dấu hiệu gọi 115 + gọi khoa). Logic triage không đi qua OTA (ADR-016).
- **Phương án khác:** triage chỉ ở app (không đổi ngưỡng được khi chưa phát hành); chỉ ở server, offline không hiển thị gì (mất hướng dẫn khẩn cấp khi mất mạng).
- **Hệ quả:** cần cơ chế phân phối + ký bộ luật; kết quả server ghi đè khi đồng bộ, push nếu mức tăng; ghi hazard log.
- **Trạng thái:** Đề xuất.

#### ADR-014 — `LabResult` chuẩn hóa

- **Bối cảnh:** PELD/MELD ghép chỉ số theo ngày lấy mẫu; JSONB `labs` trên `patients` không truy vấn/kiểm soát đồng thời tốt.
- **Quyết định:** bảng `LabResult` (patientId, code, value, unit chuẩn, sampledAt, source `ocr`/`manual`, documentId?, approvedBy, version); OCR và nhập tay (FR-408) cùng đích, chuẩn hóa đơn vị + miền hợp lý (FR-409).
- **Phương án khác:** JSONB `labs` (nghiên cứu backend ban đầu); bảng theo từng chỉ số (cứng nhắc).
- **Hệ quả:** migration rõ ràng; chỉ số lấy theo `sampledAt`; optimistic concurrency bằng `version`.
- **Trạng thái:** Đề xuất.

#### ADR-015 — Adapter OCR nội bộ `ai-extractor` (container riêng)

- **Bối cảnh:** BV có server OCR nội bộ (CNTT BV sở hữu); không được gửi tài liệu ra nước ngoài; phương án "OCR tự train" đã bỏ.
- **Quyết định:** `ai-extractor` là **container riêng** (deployable tách khỏi worker), chỉ nhận job từ worker, chỉ gọi ra server OCR BV (qua VPN site-to-site ở phương án A), trả kết quả chuẩn hóa chờ duyệt; server OCR + VPN là hệ thống ngoài trong C4. **Chốt 2026-12-22 (OQ-064):**
  - Vị trí: `apps/ai-extractor` — ứng dụng **độc lập** (package, Dockerfile, container riêng); không import và không bị import bởi module khác, ngoại trừ `@liver-care/contracts`.
  - **Adapter pattern:** một port `OcrProvider` (interface `extract(file, kind)` → kết quả theo schema trong `@liver-care/contracts`); adapter `BvOcrAdapter` (server OCR nội bộ BV) và `MockOcrAdapter` (dev/CI). Đổi server OCR chỉ thay adapter.
  - Ngôn ngữ: TypeScript (Node, cùng toolchain monorepo).
- **Phương án khác:** module trong tiến trình worker (đơn giản hơn nhưng trộn quy tắc mạng tới BV vào worker); gọi trực tiếp từ web (vi phạm ARC-02).
- **Hệ quả:** thêm một container + quy tắc mạng riêng; hợp đồng API/SLA phụ thuộc CNTT BV (OQ-009, OQ-023); VPN sự cố → AI tạm ngừng, nhập tay; dev/CI chạy được bằng `MockOcrAdapter` khi chưa có hợp đồng API OCR.
- **Chọn adapter (2026-12-24, ADR-019):** biến `OCR_PROVIDER` của `ai-extractor`. Không đặt: `/health` báo tắt và `/extract` trả 503, khoa nhập tay (FR-408). `mock` không khởi động được khi `NODE_ENV=production`, vì mock trả số xét nghiệm giả. Có spec thì thêm một adapter và một giá trị, `apps/api` không đổi.
- **Trạng thái:** Chốt 2026-12-22 (vị trí/pattern); hợp đồng API OCR còn mở (OQ-009/OQ-023).
- **Kết luận spike S1 (M1-L14/L16b, 2026-12-23): chờ spec.** CNTT BV chưa cấp spec API OCR nên không có `BvOcrAdapter`; M1 có `apps/ai-extractor` (port `OcrProvider`, `MockOcrAdapter` với phiếu tổng hợp, không gọi mạng, không ngưỡng độ tin cậy) và `extractionResultSchema` trong `@liver-care/contracts` (giá trị + đơn vị như trên phiếu + `sourceText` + độ tin cậy; thiếu → `null`; không trường chẩn đoán). Phần đầu ra FR-402 còn lại (`findings`, `identity`, `sheetDate`, `quality`, dải tham chiếu/cờ) và spike với server OCR thật đề xuất dời M3 — chờ CNTT BV. Giao thức gọi: đề xuất HTTP nội bộ (OQ-008).

#### ADR-016 — Quản trị OTA (EAS Update)

- **Bối cảnh:** OTA đổi JS bundle không qua review store; nội dung an toàn (cảnh báo, hướng dẫn khẩn cấp) có thể bị đổi ngoài quy trình.
- **Quyết định:** EAS Update **ký mã** bằng khóa BV giữ; chính sách `runtimeVersion`; phát hành theo giai đoạn + rollback (đăng lại bản trước); OTA qua cùng cổng CI như bản phát hành; thay đổi nội dung an toàn cần khoa ký; logic triage không nằm trong OTA. Khóa ký store, chứng chỉ APNs/FCM thuộc tài khoản đứng tên BV, ghi sổ bí mật (NFR-066).
- **Phương án khác:** tắt OTA (chậm sửa lỗi); OTA không ký, credential do Expo quản lý (rủi ro bàn giao và lưu giữ xuyên biên giới).
- **Hệ quả:** thêm runbook OTA rollback; cần quy trình Trưởng khoa ký; quản lý khóa thuộc sổ bí mật (OQ-016).
- **Trạng thái:** Đề xuất.

#### ADR-017 — Event-driven trong modular monolith (liên kết lỏng giữa module)

- **Bối cảnh:** cần các module liên kết lỏng để có thể scale/tách riêng trong tương lai; quy mô V1 nhỏ (2.000 BN / 100 nhân viên đồng thời — NFR-006), vận hành bởi 1 IT kiêm nhiệm trên Docker Compose/VM; audit phải ghi cùng transaction với dữ liệu (NFR-012). Microservices ngay từ V1 vượt năng lực vận hành (ADR-004). Review kiến trúc CP1 đa vai trò (2026-12-22) chỉ ra các điểm phải chốt trước T4/T9: đường tạo `DangerAlert` phụ thuộc Valkey, transaction xuyên module, đọc chéo cho list phân trang, sở hữu bảng, chế độ nhất quán theo FR, ngữ nghĩa giao event và phân loại dữ liệu trong queue — các mục dưới đây là kết quả.
- **Quyết định:**
  1. **Một deployable.** Giữ một mã nguồn `apps/api` với hai chế độ chạy: HTTP và **worker** (cùng mã, entrypoint worker là `apps/api` khởi động ở chế độ worker — không HTTP; chạy relay outbox, consumer, bộ quét leo thang). Mỗi module NestJS là một bounded context, **sở hữu bảng của mình** theo bảng sở hữu ở mục 7 (schema Drizzle đặt trong `modules/<m>/schema.ts`).
  2. **Facade + hạ tầng chung.** Module khác chỉ dùng **facade** (`modules/<m>/index.ts`: service truy vấn/lệnh công khai + kiểu event). Cấm import file nội bộ và cấm ghi/join **bảng** của module khác. Hạ tầng dùng chung đặt ở `apps/api/src/platform/` — **không phải module nghiệp vụ**: `db` (kết nối, transaction Drizzle), `outbox.publish(tx, event)`, `audit.record(tx, entry)`. Lệnh facade nhận tham số `tx` (transaction Drizzle) **tùy chọn** để nhiều module cùng ghi trong một transaction khi nghiệp vụ đòi hỏi (vd. mục 5). Audit kết quả `ok` ghi **cùng `tx` nghiệp vụ**; audit `denied`/lỗi ghi bằng **transaction riêng** để không mất khi transaction nghiệp vụ rollback (FR-1008).
  3. **Đọc chéo module.** Module sở hữu có thể công bố **view SQL chỉ đọc** (tên `<module>_<tên>_v`, vd. `access_patient_scope_v`), khai báo trong migration; module khác chỉ được join **view đã công bố**, không join bảng. Phân quyền list phân trang dùng `access.scopeFilter(me)` — trả điều kiện SQL để module đọc đặt vào `WHERE` (ARC-03, FR-1006: không lọc sau khi phân trang); `can()` giữ cho kiểm tra **một** tài nguyên. `Me` (vai trò, team, grant còn hiệu lực, liên kết) **đọc lại từ DB mỗi request** (ARC-07, NFR-014). **Không** dựng projection nuôi bằng event cho dữ liệu dùng để cho phép truy cập (team, grant, đồng ý, liên kết).
  4. **Domain event.** Thay đổi trạng thái có ý nghĩa nghiệp vụ phát **domain event** thì quá khứ, có phiên bản, ví dụ `symptom.reported.v1`, `triage.assessed.v1`, `alert.raised.v1`, `alert.acknowledged.v1`, `document.scanned.v1`, `lab.extracted.v1`, `lab.approved.v1`, `appointment.booked.v1`. Schema zod đặt ở `packages/contracts/src/events/`, export qua subpath **`@liver-care/contracts/events`** (không export từ gốc gói). Envelope chung: `id`, `type`, `version`, `occurredAt`, `aggregateId`, **`aggregateVersion`** (số nguyên ≥ 1, tăng theo từng aggregate), `patientId?`, `actor`, `correlationId`, `payload`. Payload tối thiểu, chỉ id và trạng thái, không giá trị lâm sàng (ARC-05); consumer đọc chi tiết qua facade. Payload **validate bằng schema ở cả hai đầu**: khi `outbox.publish` và khi consumer nhận.
  5. **Ngoại lệ "lệnh an toàn đồng bộ" (người dùng quyết 2026-12-22).** Báo cáo triệu chứng được triage **đồng bộ** (server là chuẩn — FR-209, ADR-013); nếu `severity = danger`, module `triage` gọi `alerts.raise(tx, …)` qua facade để INSERT `DangerAlert(open, escalateAt)` **cùng transaction** với `SymptomReport`. Chỉ **thông báo** (push/in-app/SMS/ZNS) đi qua event `alert.raised.v1` (outbox). Hệ quả: Valkey/worker sự cố không làm mất bản ghi cảnh báo; bộ quét `escalateAt` (ADR-012) luôn có dữ liệu để leo thang. Ack cảnh báo cũng là lệnh đồng bộ qua API có `alert:ack`; trạng thái lâm sàng (ack/đóng) **không bao giờ** do consumer suy ra từ event. Ngoại lệ này là đường an toàn người bệnh — **đề xuất, chờ khoa xác nhận** qua hazard log (HZ-01, HZ-48…HZ-52).
  6. **Bảng chế độ nhất quán** (theo FR có tiêu chí "ngay / request kế tiếp"):

     | Chế độ | Phạm vi | FR/NFR |
     |---|---|---|
     | **Đồng bộ** (cùng request/transaction, qua facade) | Tính triage + tạo `DangerAlert` | FR-205, FR-209, FR-1207 |
     | Đồng bộ | Ack cảnh báo; chuyển trạng thái `DangerAlert` | FR-1207, SRS 4.1e |
     | Đồng bộ | Đổi nhóm điều trị; thu hồi/hết hạn grant (break-glass, `onCall`); rút đồng ý; thu hồi/`reconfirm` liên kết — hiệu lực ở request kế tiếp | FR-902, FR-1007, FR-1601, FR-1604, SRS 4.1b |
     | Đồng bộ | Audit | FR-1008, NFR-012 |
     | Đồng bộ | Kiểm tra quyền/phạm vi (`can()`, `scopeFilter`) | FR-1006, NFR-014 |
     | Đồng bộ | Xác thực, khóa/deactivate chấm dứt phiên | FR-1001…FR-1009 |
     | **Nhất quán sau** (event qua outbox) | Push/in-app/SMS/ZNS | FR-1204, FR-1205, FR-1206, FR-1208 |
     | Nhất quán sau | Scan virus; AI trích xuất (job tạo sau scan sạch + đồng ý `aiReading`) | FR-401…FR-409, FR-1103 |
     | Nhất quán sau | Bộ đếm/badge phụ, read model, thống kê | FR-905 — **trừ** bộ đếm "Nguy hiểm chưa xử lý" của FR-205 (đọc trực tiếp dữ liệu đồng bộ) |

  7. **Sở hữu bảng (module → bảng).** FK chéo module **được phép** (toàn vẹn dữ liệu); join/ghi chéo bảng thì không (dùng facade hoặc view đã công bố — mục 3).

     | Module | Bảng sở hữu |
     |---|---|
     | `identity` | `staff_users`, `staff_sessions`, `refresh_tokens`, `patient_users`, `push_tokens` (M5: token gắn với phiên, phải xóa cùng giao dịch với phiên) |
     | `access` | `care_teams`, `team_members`, `access_grants`, `consents`, `patient_links` |
     | `patients` | `patients` (+ bản ghi lâm sàng nhúng của hồ sơ: transplant, history, growth… cho tới khi tách lát cắt) |
     | `triage` | `symptom_reports`, `symptom_reviews`, `triage_rulesets` |
     | `alerts` | `danger_alerts`, `alert_escalations`, `escalation_policies` |
     | `labs` | `medical_documents`, `lab_results` |
     | `medications` | bảng thuốc (chốt trong PR lát cắt) |
     | `appointments` (+ video) | bảng lịch hẹn (chốt trong PR lát cắt) |
     | `messaging` | bảng tin nhắn (chốt trong PR lát cắt) |
     | `notifications` | `notifications`, `notification_deliveries` (tên cũ `notification_log`, theo SRS mục 4) |
     | `audit` | `audit_events` |
     | `reports` | không sở hữu bảng — chỉ đọc view đã công bố |
     | hạ tầng `platform` (không phải module) | `outbox`, `processed_events`, `worker_heartbeats` |

     Test kiến trúc (Vitest quét import của `apps/api`, không thêm dependency): `src/platform/*`, `src/db/*` và cấu hình drizzle **được** import `modules/*/schema.ts` (để gộp schema cho migration); code nghiệp vụ của module khác **không** được import schema/file nội bộ của module khác.
  8. **Ngữ nghĩa giao event (at-least-once).**
     - Relay chọn dòng outbox chưa phát bằng `SELECT … FOR UPDATE SKIP LOCKED` (nhiều bản sao relay chạy an toàn), enqueue sang BullMQ (mỗi consumer một queue — fan-out), và **chỉ đánh dấu `publishedAt` sau khi enqueue thành công**.
     - BullMQ `jobId` = `<consumer>__<eventId>` (BullMQ cấm `:` trong custom id). `jobId` chỉ chống trùng khi job còn được lưu — **idempotency thật** là bảng `processed_events(consumer, eventId)`, insert cùng transaction với hiệu ứng DB của handler; hiệu ứng ra ngoài (push/SMS) chỉ đạt at-least-once.
     - **Thứ tự:** consumer kiểm chuyển trạng thái hợp lệ theo SRS 4.1 và bỏ event có `aggregateVersion` cũ hơn trạng thái hiện tại (vd. không leo thang/không gửi thông báo cho cảnh báo đã `acknowledged`); không tin thứ tự giao. **Ngoại lệ (M5, D-25):** consumer thông báo cảnh báo chỉ kiểm "cảnh báo còn `open`", không so `aggregateVersion`: cảnh báo lên mức trong lúc Valkey tắt vẫn còn nợ thông báo đầu tiên. Bộ quét trong worker cũng tạo bù thông báo cho cảnh báo còn mở mà chưa ai được báo, dùng chung khóa chống trùng, nên thông báo cảnh báo không phụ thuộc hàng đợi.
     - **Kiểm lại tại lúc chạy:** trước khi xử lý dữ liệu người bệnh hoặc gửi ra ngoài, consumer đọc lại qua facade trạng thái hiện hành — đồng ý (`aiReading`…), grant, liên kết `active`, `scanStatus` — và bỏ qua (ghi lý do) nếu điều kiện không còn đúng (FR-1604, FR-1208). Lượt xử lý ghi audit với actor `system` (định danh consumer) kèm `correlationId`.
     - Retry + backoff; hết lượt → **hàng lỗi (DLQ)** kèm cảnh báo vận hành.
     - **Vận hành:** metric độ trễ outbox (outbox lag — sự kiện chưa phát quá ngưỡng) + độ dài DLQ + cảnh báo kênh IT; runbook xử lý/phát lại DLQ và **đối soát/phát lại outbox theo khoảng thời gian** khi Valkey mất dữ liệu sau khi relay đã đánh dấu phát (DEPLOYMENT.md mục 9.2). Giám sát sống còn worker + bộ quét (dead-man switch, giám sát ngoài tiến trình) — OQ-081.
  9. **Phân loại dữ liệu trong queue.** `outbox`, job BullMQ, Valkey, DLQ chứa `patientId` + loại sự kiện = **dữ liệu cá nhân liên quan sức khỏe** — không phân loại "không PHI". Kiểm soát: payload tối thiểu (mục 4); Valkey bật AUTH (cả dev), TLS ở prod (DEPLOYMENT.md mục 10.1); thời hạn lưu outbox đã phát / `processed_events` / DLQ = **OQ-080** (đề xuất 30/30/14 ngày, chờ pháp chế + CNTT BV). "Không PHI" chỉ áp cho **payload push** ra FCM/APNs/push service trình duyệt; deep link trong push không chứa `patientId` thật (dùng id thông báo mờ).
  10. **Lộ trình tách:** chỉ tách một module thành service khi có số đo (tải, nhịp phát hành, đội riêng). Khi tách, đổi đích relay sang broker (NATS JetStream/RabbitMQ — chọn lúc đó) mà producer/consumer giữ nguyên. Không làm ở V1.
- **Phương án khác:** microservices + broker ngay (loại: nhiều container, transaction phân tán/saga, audit khó nhất quán, vượt năng lực vận hành); lai 2–3 service (hoãn tới khi có số đo); event sourcing (loại: phức tạp, PITR + audit append-only đã đủ); EventEmitter trong tiến trình (loại: mất event khi crash, không qua được restart); tạo `DangerAlert` bằng consumer của event (loại: Valkey sự cố = không có cảnh báo để leo thang — mục 5); `AsyncLocalStorage`/CLS để truyền transaction (không chọn: thêm dependency ngoài TECH-STACK; tham số `tx` tường minh đủ dùng).
- **Hệ quả:**
  - Thêm bảng `outbox` + `processed_events` (hạ tầng `platform`); job dọn theo thời hạn OQ-080.
  - Giữa các module là **nhất quán sau**, trừ các mục đồng bộ ở bảng mục 6; độ trễ bằng chu kỳ relay; UI hiển thị trạng thái "đang xử lý" ở những chỗ phụ thuộc. Ngân sách độ trễ "báo cáo Nguy hiểm → thông báo đầu tiên" chưa có NFR — OQ-079.
  - Valkey/worker sự cố dừng mọi việc bất đồng bộ xuyên module (thông báo, AI, scan) nhưng **không** dừng tạo `DangerAlert`; leo thang chạy lại khi bộ quét hoạt động (ADR-012).
  - Log/trace mang `correlationId` xuyên qua event.
  - Đổi schema event theo kiểu phá vỡ thì ra phiên bản mới (`.v2`) chạy song song tới khi mọi consumer chuyển xong.
  - Có contract test cho schema event; có test kiến trúc chặn import chéo; test "403 vẫn có dòng audit `denied`"; test giao trùng/đảo thứ tự không đổi trạng thái sai.
  - Mối nguy mới (event mất/trùng/đảo thứ tự, DLQ, thu hồi chậm, worker chết) ghi HAZARD-LOG HZ-48…HZ-52 — đề xuất, chờ khoa.
  - M1 mở rộng task outbox (T9) và thêm task ranh giới module; T9 làm sau kết luận spike S2 (ADR-008).
- **Trạng thái:** Chốt hướng (người dùng 2026-12-22); chi tiết phụ thuộc ADR-012 (Đề xuất) và kết luận spike S2 (ADR-008) — chờ hội đồng xác nhận.

#### ADR-018 — Phân phối khóa E2EE video (LiveKit self-host)

- **Bối cảnh:**
  - SRS FR-1303 yêu cầu cuộc gọi dùng E2EE built-in của LiveKit; khóa media không được xuất hiện trong token, metadata phòng hay log của LiveKit server. Thiết kế sinh/phân phối/xoay khóa chốt theo OQ-029 (chủ: nhóm dự án); tới lúc đó tuyên bố "server chỉ thấy ciphertext" **chưa được chứng minh**.
  - E2EE của LiveKit mã hóa từng frame ở client (insertable streams/frame cryptor); SFU chỉ chuyển tiếp frame. LiveKit **không** phân phối khóa: ứng dụng tự đưa khóa vào client. Chế độ đơn giản nhất là **khóa chung** cho cả phòng: web `livekit-client` dùng `ExternalE2EEKeyProvider` (luôn `sharedKey: true`, không tự ratchet; `setKey(key: string | ArrayBuffer)` — chuỗi được coi là passphrase và suy khóa bằng PBKDF2, `ArrayBuffer` suy khóa bằng HKDF) cùng worker `livekit-client/e2ee-worker`, khai báo ở tùy chọn `encryption` của `Room` rồi gọi `room.setE2EEEnabled(true)`; mobile `@livekit/react-native` dùng hook `useRNE2EEManager({ sharedKey })` trả `{ e2eeManager, keyProvider }`, `e2eeManager` truyền vào tùy chọn `encryption` của `Room` (`RNKeyProvider.setSharedKey(key: string | Uint8Array)`). Tên API kiểm theo tài liệu hai SDK (Context7, 2026-12-24); E2EE trên React Native được coi là API thử nghiệm (M4-BRD D-18).
  - M4 giao E2EE sau cờ `VIDEO_E2EE_ENABLED` mặc định tắt (M4-BRD D-15, D-19; SRS deviation GAP-34); kiểm env từ chối `true` ở production cho tới khi OQ-029 đóng (HZ-65). Response token đã có trường tùy chọn `e2ee: { key }` (contract M4-L1, `packages/contracts/src/appointments/appointment.schema.ts`).
  - Người trong phòng theo SRS 6.7: mọi tài khoản có `video:join` trong phạm vi (nhóm, break-glass, `head`, người chăm sóc; `onCall` khi M5 thêm), có thể nhiều thiết bị (D-04, D-20, D-21, OQ-091, OQ-092) — phòng "1:1" có thể có hơn hai người tham gia.
- **Quyết định (đề xuất — M4-BRD D-18):**
  1. **Sinh khóa:** `apps/api` (module `appointments`) sinh khóa ngẫu nhiên 256 bit bằng CSPRNG (`crypto.randomBytes(32)`) cho mỗi lịch hẹn, **khi cấp token video đầu tiên trong cửa sổ vào phòng** (SRS 6.8), chỉ khi cờ bật. Các lần cấp token sau trong cùng lịch hẹn (vào lại, thiết bị khác, người tham gia khác) trả cùng khóa.
  2. **Lưu:** khóa lưu ở bảng do module `appointments` sở hữu (ADR-017; tên bảng chốt ở M4-L13), mã hóa bằng `encryptField` của `platform/crypto` (AES-256-GCM, khóa `AES_KEY_CURRENT`, `context` gắn `aid` để bản mã không dùng lại được cho lịch khác). M4-L13: bảng `video_e2ee_keys` (`appointment_id` khóa chính, `key_enc`, `expires_at` = thời điểm muộn nhất một token của lịch hẹn còn sống, nên TTL token ngắn không làm đổi khóa giữa cuộc gọi); một câu upsert nên hai người vào cùng lúc vẫn nhận một khóa.
  3. **Giao:** chỉ trong trường `e2ee.key` (chuỗi base64url của 32 byte) của response `POST /v1/appointments/:aid/video-token`, sau đủ các kiểm như khi cấp token (`video:join`, phạm vi theo `aid → patientId`, trạng thái `daXacNhan`, cửa sổ — ARCHITECTURE luồng (e)). **Không** đặt trong JWT LiveKit (grants, attributes, metadata), **không** metadata phòng, **không** ghi vào log hay audit `detail`, không vào sự kiện miền/outbox. Response có `Cache-Control: no-store`. Cờ tắt thì response không có trường `e2ee` (L13).
  4. **Dùng ở client:** client đưa nguyên chuỗi base64url vào key provider khóa chung như passphrase (PBKDF2 — dạng `livekit-client` khuyến nghị cho khóa dùng chung giữa các SDK; M4-L13 chọn thay cho `ArrayBuffer`/HKDF để mobile khớp): web `ExternalE2EEKeyProvider.setKey(string)`, mobile `useRNE2EEManager({ sharedKey })` cùng chuỗi; khóa chỉ giữ trong bộ nhớ của phiên gọi, không lưu đĩa/`expo-secure-store`/`localStorage`. Client theo trường `e2ee` của response, không có cờ riêng (D-15). M4-L14 — đối chiếu suy khóa web ↔ mobile (đọc mã trong `node_modules`, **chưa kiểm trên máy thật**): web `livekit-client` 2.26.3 `ExternalE2EEKeyProvider.setKey(string)` → `importKey('raw', UTF-8(chuỗi), 'PBKDF2')`, `deriveKey` PBKDF2 SHA-256 100000 vòng, salt UTF-8 `LKFrameEncryptionKey`, AES-GCM 128 bit (`keySize` mặc định 128), `ratchetWindowSize: 0`, `failureTolerance: -1`. Mobile `@livekit/react-native` 3.1.0 `useRNE2EEManager` → `RNKeyProvider.setSharedKey(string)` → `@livekit/react-native-webrtc` 150.2.0 với `keyIsBase64: false`: native lấy byte UTF-8 của chuỗi (Android `getBytes(UTF_8)`, iOS `NSUTF8StringEncoding`), salt mặc định `LKFrameEncryptionKey`, `keyDerivationAlgorithm` 0 = PBKDF2, `sharedKey: true`, AES-GCM (`kAesGcm`), `failureTolerance: -1`. Kết luận: cùng byte passphrase, cùng salt, cùng thuật toán suy khóa và mã hóa — giữ phương án passphrase, không cần đổi. Khác không ảnh hưởng: mobile `ratchetWindowSize` 16 (web 0) chỉ dùng khi giải mã lỗi, ADR không xoay khóa. Chưa xác minh được: số vòng PBKDF2 và độ dài khóa 128 bit phía native nằm trong libwebrtc dạng nhị phân (`io.github.webrtc-sdk:android-prefixed:150.7871.04`, pod WebRTC-SDK; `keySize` của RN không truyền xuống native) — kiểm bằng cuộc gọi web ↔ mobile trên máy thật (GAP-34).
  5. **Không xoay khóa** trong một lịch hẹn (khóa chung, `ExternalE2EEKeyProvider` không tự ratchet).
  6. **Hủy:** xóa bản mã khóa sau khi token cuối cùng có thể cấp cho lịch hẹn đã hết hạn (mốc tính theo TTL token SRS 6.8 — đề xuất cần duyệt, OQ-090), và khi lịch chuyển `huy`/`hoanTat`; M4-L13 chốt cách dọn: xóa trong transaction chuyển `huy`/`hoanTat`, job worker mỗi giờ xóa khóa có `expires_at` đã qua, và khóa quá hạn chưa kịp xóa bị thay bằng khóa mới ở lần cấp token sau (khóa có thể còn trong DB tới một giờ sau hạn, nhưng không được giao lại). Sau khi hủy, lịch đó không cấp lại khóa cũ.
- **Phương án khác:**
  - **(A) Trao đổi khóa ECDH giữa client:** mỗi thiết bị sinh cặp khóa, công bố khóa công khai (qua API hoặc data channel LiveKit), tự suy khóa phiên; server không giữ khóa nên giảm được tồn dư chính của đề xuất. Không chọn ở M4 vì: (1) server/SFU vẫn chuyển khóa công khai nên chống được người vận hành chỉ khi người dùng so mã xác minh (safety number) — gánh nặng cho gia đình và nhân viên, chưa có câu chữ được khoa/pháp chế duyệt; (2) phòng có thể có hơn hai người và nhiều thiết bị (D-20, D-21) → cần giao thức nhóm (khóa người gửi riêng, phân phối lại khi có người vào/rời, xoay khi có người bị gỡ — OQ-093), tức phải tự viết lớp mật mã trên `BaseKeyProvider` (`sharedKey: false`) cho cả web và mobile, trong khi E2EE trên React Native đã là API thử nghiệm; (3) chi phí kiểm thử/rà soát mật mã vượt phạm vi M4. Giữ làm hướng nâng cấp nếu OQ-029/DPIA (OQ-053) không chấp nhận tồn dư dưới đây.
  - **(B) Khóa suy ra từ bí mật server** (ví dụ HKDF(bí mật, `aid`)): không cần bảng lưu, nhưng không hủy được khóa của từng lịch hẹn (còn bí mật là suy lại được mọi khóa cũ, kể cả của cuộc gọi đã ghi lại ciphertext), đổi bí mật làm hỏng phòng đang mở, lộ một bí mật = lộ mọi cuộc gọi. Loại.
  - **(C) Khóa do một client sinh rồi gửi qua data channel LiveKit:** khóa đi qua SFU dưới dạng rõ trừ khi đã có kênh mã hóa riêng (quay về A); vi phạm FR-1303 "khóa không đi qua LiveKit". Loại.
- **Mô hình đe dọa và tồn dư:**

  | Đối tượng | Đề xuất bảo vệ được không | Ghi chú |
  |---|---|---|
  | Người vận hành / kẻ chiếm VM LiveKit (SFU, TURN — DMZ ở phương án B) | Có, nếu kiểm ở dưới đạt | Khóa không đi qua LiveKit; SFU chỉ có frame đã mã hóa. Chưa chứng minh cho tới khi có bằng chứng kiểm (GAP-34) |
  | Người nghe lén mạng | Có | TLS/DTLS-SRTP của WebRTC cộng thêm lớp E2EE |
  | Người vận hành `apps/api` / người có quyền DB + `AES_KEY_CURRENT` | **Không — tồn dư** | Đọc được khóa còn hạn; nếu đồng thời lấy được ciphertext từ SFU thì giải mã được media. Đề xuất giảm: khóa sống ngắn (hủy sau TTL), không log, truy cập DB/secret theo quy trình vận hành (OQ-016), ghi vào DPIA (OQ-053) |
  | Người tham gia bị thu hồi quyền giữa cuộc gọi | **Không — tồn dư** | Đã nhận khóa; không xoay khóa nên khóa vẫn đúng tới hết lịch hẹn. SFU ngừng chuyển media khi người đó bị gỡ khỏi phòng — việc gỡ chờ OQ-093 (HZ-51) |
  | Rò rỉ khóa qua log/audit/token/metadata | Có, nếu test L13 đạt | Test L13: JWT đã giải mã, metadata phòng, log (test bắt log) và audit `detail` không chứa khóa |
  | Client bị chiếm (máy người dùng) | Không | Ngoài phạm vi E2EE |

  Kết luận: đề xuất này chỉ nhắm "SFU/LiveKit không giải mã được media"; **không** đạt "không ai phía server đọc được media", vì `apps/api` sinh và giữ khóa. Mọi tài liệu, nhãn UI (L13, L14 — D-28) và DPIA không được nói hay ngụ ý server không đọc được media cho tới khi OQ-029 chốt chấp nhận tồn dư này hoặc chọn phương án A.
- **Cách kiểm "server không giải mã được" (điều kiện đóng GAP-34, sau OQ-029 — không thuộc M4):**
  1. Bật cờ trên môi trường kiểm, hai client (web + mobile) gọi nhau và thấy/nghe được nhau — đồng thời kiểm web và mobile dùng cùng chuỗi passphrase suy ra cùng khóa (M4-L13 đã kiểm hai trang web gọi nhau với E2EE; M4-L14 có code mobile và đối chiếu suy khóa từ mã SDK ở bước 4 của Quyết định; web ↔ mobile trên máy thật **chưa kiểm**).
  2. Một client thứ ba có token hợp lệ nhưng **không** có khóa (hoặc khóa sai) vào phòng: nhận được track nhưng không giải mã được (sự kiện `EncryptionError`/không có hình, tiếng) — chứng tỏ frame qua SFU đã mã hóa.
  3. Rà JWT đã giải mã, metadata phòng, attributes người tham gia, payload webhook LiveKit, log LiveKit server và log/audit `apps/api`: không chứa khóa (L13 tự động hóa phần `apps/api`).
  4. LiveKit không chạy egress/ghi hình (cấu hình M4-L4); V1 không ghi hình.
  5. Kết quả ghi vào HAZARD-LOG HZ-65 và PROTOTYPE-GAPS GAP-34; CSO + pháp chế xem trước khi bật cờ với dữ liệu thật (BR-45).
- **Hệ quả:** thêm bảng khóa trong module `appointments` và việc dọn khóa (M4-L13); `apps/api` trở thành nơi giữ khóa media → thuộc phạm vi DPIA (OQ-053) và quản lý bí mật (OQ-016); web cần build được worker E2EE với Next 16 (L13); mobile phụ thuộc E2EE thử nghiệm của `@livekit/react-native` (L14); đổi sang phương án A sau này chỉ đổi cách client nhận khóa, contract `e2ee` cần phiên bản mới.
- **Trạng thái:** Đề xuất — chờ OQ-029 (nhóm dự án). OQ-029 vẫn Mở; ADR này không đóng OQ-029 và không đóng GAP-34.
- **Ghi chú 2026-12-24 (ADR-019):** thiết kế trên viết theo SDK LiveKit. Phần sinh, lưu, giao và hủy khóa ở `apps/api` dùng lại được; cách client nạp khóa phải xem lại khi chọn nhà cung cấp video (OQ-107).

#### ADR-019 — Dịch vụ ngoài đi qua port, không có nhà cung cấp mặc định

- **Bối cảnh:** tới 2026-12-24 chưa chốt được nhà cung cấp nào cho video, push, SMS/Zalo ZNS và OCR. LiveKit và Expo đã lọt vào nghiệp vụ lịch hẹn, hợp đồng API, `packages/core` và câu chữ SRS; đổi nhà cung cấp khi đó phải sửa cả năm lớp.
- **Quyết định (chủ dự án, 2026-12-24):**
  1. LiveKit không còn là mặc định; ADR-005 bị thay. LiveKit là một adapter đang dùng để phát triển, chưa phải lựa chọn chính thức (OQ-107).
  2. Mọi nền tảng video phải **self-host trong nước**. Điều kiện này loại mọi dịch vụ thuê ngoài, gồm Agora (dự phòng cũ ở ADR-005).
  3. Nghiệp vụ, hợp đồng API, `packages/core` và DB không chứa tên, kiểu, mã lỗi hay mốc thời gian của nhà cung cấp; adapter dịch sang từ vựng của nền tảng.
  4. Chưa cấu hình nhà cung cấp thì báo không khả dụng, không giả vờ đã gửi hay đã kết nối.
  5. `scripts/check-vendors.mjs` (chạy trong `pnpm lint`, có trong CI) chặn tên nhà cung cấp ngoài adapter. Chỗ còn vi phạm nằm ở `scripts/vendor-baseline.json`, chỉ được giảm (rỗng từ 2026-12-24). Thêm nhà cung cấp mới phải thêm tên vào mẫu quét.
- **Năng lực bắt buộc của từng port** (để port không bị thiết kế theo một nhà cung cấp):

  | Dịch vụ | Năng lực | Hiện trạng 2026-12-24 |
  |---|---|---|
  | Video | Self-host trong nước; mở/đóng phòng, liệt kê và gỡ người; vé vào phòng ngắn hạn gắn danh tính do server ký; sự kiện vào/rời có chữ ký; E2EE với khóa do ứng dụng cấp; relay qua TURN; SDK web và React Native | Port `VideoProvider` (`apps/api/src/platform/video.ts`), chọn bằng `VIDEO_PROVIDER`; mới có adapter LiveKit. Không đặt thì video tắt: API vẫn chạy, xin vé và webhook trả 503, `GET /v1/me` báo `videoEnabled: false`, không đặt được lịch video. SDK phía client nằm ở `apps/web/components/video/` và `apps/mobile/src/lib/video/`; màn phòng chỉ đọc cuộc gọi qua `CallState` của `packages/core` |
  | Push | Kết quả từng tin; báo thiết bị không còn dùng; báo nên thử lại. Tùy chọn: biên nhận đã giao, adapter tự cho biết khi nào hỏi lại | Port `PushSender` (`apps/api/src/platform/push.ts`), chọn bằng `PUSH_PROVIDER`; adapter Expo và bản giả (mặc định, từ chối gửi ở production). Mã lỗi là của nền tảng: `gone`, `busy`, `noAnswer`, `refused`, `notConfigured`; mã gốc của nhà cung cấp chỉ ghi trong log. Adapter tự kiểm dạng token và tự cho biết khi nào hỏi biên nhận; không có biên nhận thì dừng ở "đã nhận". Phía app chỉ `apps/mobile/src/lib/pushToken.ts` gọi nhà cung cấp |
  | SMS | Gửi văn bản tới một số | Port `MessageSender` (`apps/api/src/platform/messages.ts`): nghiệp vụ đưa loại tin, câu chữ và tham số, không biết tin đi bằng kênh nào. `SMS_PROVIDER` chọn adapter; mới có bản giả (`fake`, từ chối gửi ở production) và `http` (máy nhận tin thử) |
  | Zalo ZNS | Gửi theo mẫu đã duyệt kèm tham số — cần xác nhận với nhà cung cấp (OQ-006) | Cùng port `MessageSender`, tắt khi không đặt `ZNS_PROVIDER`. Chỉ loại tin có mã mẫu trong `ZNS_TEMPLATES` mới đi ZNS; ZNS báo lỗi thì gửi SMS. Loại tin nào dùng ZNS và kênh nào đi trước: chờ OQ-006. Mới có adapter `http` để thử, chưa gửi Zalo thật |
  | OCR | Theo ADR-015 | Port `OcrProvider`, adapter chọn bằng `OCR_PROVIDER`. Mới có `mock` (dữ liệu tổng hợp), bị từ chối ở production; không đặt thì đọc AI trả 503 |
  | Lưu trữ | Presigned POST có giới hạn dung lượng, GET ngắn hạn, đọc, xóa (NFR-064) | Port `Storage`; luật tải lên có test chạy với kho giả trong bộ nhớ |
  | Redis, hàng đợi | Chỉ những thao tác nghiệp vụ đang dùng | Hàng đợi gói ở `platform/`, chạy trên Valkey hoặc PostgreSQL. Bộ đếm, mã dùng một lần và cửa sổ trượt qua port `KeyStore`; bản trong bộ nhớ chỉ dùng cho test, bị từ chối ở production |

- **Phương án khác:** giữ LiveKit làm mặc định và chỉ tách code (không chọn: nhà cung cấp chưa chốt); chấp nhận dịch vụ video thuê có máy chủ trong nước (không chọn: chủ dự án yêu cầu self-host).
- **Hệ quả:** đổi nhà cung cấp video hoặc push vẫn phải phát hành lại app mobile vì SDK nằm trong app; V1 chưa có nền tảng video chính thức; Jitsi đã bị loại ở TECH-STACK 6.3 vì xung đột phiên bản React Native nên số ứng viên self-host ít, cần khảo sát trước khi chốt port video.
- **Giới hạn của kiểm tra tự động:** chỉ bắt được tên. Các mốc thời gian hỏi biên nhận push phải gỡ bằng tay khi tách push. ZNS nhận tin nhưng không giao được (số không dùng Zalo) thì port chưa biết để gửi SMS; adapter thật phải báo lỗi ngay hoặc đọc trạng thái giao tin. Port video mới có một adapter nên có thể còn mang dáng LiveKit; xem lại khi chọn nền tảng (OQ-107).
- **Trạng thái:** Chốt 2026-12-24 (chủ dự án). Mở: OQ-107 (nhà cung cấp video), OQ-006 (SMS/ZNS), OQ-009 (OCR), OQ-029 (khóa E2EE), OQ-031 (đánh giá xuyên biên giới cho push).

### 10.2 Bằng chứng spike S2 cho ADR-008 — BullMQ trên PostgreSQL (M1-L15, 2026-12-23)

**Trạng thái: đề xuất kết luận, chờ Nhóm dự án chấp nhận (OQ-010, gate G-S2 của M1-BRD).** Code spike không nằm trong repo; chỉ giữ kết luận và số đo ở đây để người duyệt kiểm lại.

- **Phiên bản và môi trường:** BullMQ **6.9.0** (Node), backend PostgreSQL qua `createPostgresBackend` + `runMigrations` (schema riêng `bullmq`, migration chạy một lần ở bước triển khai, có advisory lock); `pg` 8, `ioredis` 5; PostgreSQL 18 và Valkey 8 (AOF bật) từ `docker-compose.yml`; Node 26.14; một máy dev (Docker trên macOS arm64). Payload tổng hợp, không phải bài đo tải.
- **Cách đo:** mỗi kịch bản chạy trên cả hai backend với cùng mã `Queue`/`Worker` (chỉ khác tham số backend). Restart broker bằng `docker restart`; crash worker bằng `SIGKILL` tiến trình con đang giữ job.

| Kịch bản | Valkey 8 | PostgreSQL 18 |
|---|---|---|
| `jobId` trùng (`<consumer>__<eventId>`, ADR-017 mục 8) | 1 job, giữ dữ liệu lần đầu | 1 job, giữ dữ liệu lần đầu |
| Retry `attempts: 3` + backoff → hết lượt | `failed` sau 3 lần, `attemptsMade=3` (DLQ = tập failed) | Như Valkey |
| Job hẹn giờ `delay: 1500 ms` | chạy sau ~1,6 s | chạy sau ~1,5 s |
| Thông lượng 2.000 job, `concurrency: 10` | ~13.800 job/s | ~3.650 job/s |
| Worker bị `SIGKILL` khi đang giữ job (`lockDuration` 4 s, `stalledInterval` 2 s) | job được nhận lại, hoàn tất sau **~32 s** khi worker bị kill dùng `stalledInterval` mặc định 30 s; **~4,1 s** khi mọi worker dùng `stalledInterval` 2 s (xem đo kiểm lại bên dưới) | job được nhận lại, hoàn tất sau **~4 s** (2 lần đo) |
| Restart broker khi 200 job đang xử lý (`concurrency: 2`) | xong toàn bộ **~3,7 s** sau restart, **0** job chạy trùng, 0 lỗi worker (3 lần đo) | xong toàn bộ **~18 s** sau restart, **2** job chạy lại (đúng các job đang chạy lúc restart), 7 sự kiện lỗi `57P01 terminating connection` trên worker (5 lần đo ổn định); bản đầu của script (tạo `Queue` kiểm tra sau restart) có 1 lần không xong trong 120 s, không tái hiện ở 5 lần sau |

- **Diễn giải:**
  - Backend PostgreSQL **dùng được** cho push/AI/scan và relay outbox: đủ ngữ nghĩa `jobId`, retry/failed, delay, nhận lại job stalled; không mất job khi restart broker.
  - Restart PostgreSQL gây **chạy lại job đang xử lý** và khoảng trống ~18 s: đúng giả định at-least-once của ADR-017 — consumer phải idempotent qua `processed_events` (M1-L11/L12), worker phải bắt sự kiện `error` (lỗi `57P01`) mà không thoát.
  - Không có đường an toàn lâm sàng nào phụ thuộc độ trễ này: `DangerAlert` tạo đồng bộ, bộ quét `escalateAt` đọc DB (ADR-012, ADR-017 mục 5).
  - Không cần chuyển sang pg-boss: BullMQ 6.9 có backend PostgreSQL chính thức, giữ nguyên API `Queue`/`Worker`.
- **Đề xuất kết luận (chờ Nhóm dự án — OQ-010):** giữ BullMQ 6.9; Valkey là backend chính; backend PostgreSQL của BullMQ là đích **chuyển thủ công theo runbook** khi hạ tầng không có Redis/Valkey (FR-1205). Không failover tự động.
- **Runbook chuyển thủ công Valkey → PostgreSQL (đề xuất; lệnh cụ thể có ở M1-L12/L13):**
  1. Chuẩn bị trước, ngoài sự cố: chạy `runMigrations` của BullMQ trên cụm PostgreSQL (role owner, schema `bullmq`); dữ liệu hàng đợi là dữ liệu cá nhân liên quan sức khỏe như trên Valkey (thời hạn lưu — OQ-080), nằm trong cùng chính sách sao lưu/PITR.
  2. Ghi mốc `t0` = thời điểm cuối cùng queue còn khỏe (theo số liệu hàng đợi, M1-L13).
  3. Dừng worker; đổi cấu hình backend queue của `apps/api` (HTTP + worker) sang PostgreSQL; khởi động lại.
  4. Chạy lệnh replay outbox cho khoảng thời gian từ `t0` (M1-L13); consumer bỏ qua event đã xử lý nhờ `processed_events`.
  5. Kiểm tra số liệu hàng đợi (outbox lag, độ dài DLQ, dòng cách ly) về mức bình thường; ghi sự cố.
  6. Chuyển ngược khi Valkey sẵn sàng: lặp bước 2–5 theo chiều ngược lại.
- **Đo kiểm lại job stalled trên Valkey (2026-12-23):** `lockDuration` có áp dụng (lock 60 s → hồi phục 60 s). Số 32 s đến từ khóa điều tiết lượt kiểm stalled dùng chung cho cả queue trên Valkey, có TTL bằng `stalledInterval` của worker đặt khóa — worker bị kill dùng mặc định 30 s. Số đo (lock / stalled của worker mới / stalled của worker bị kill → thời gian): 4 s / 2 s / 30 s → 32 s; 4 s / 10 s / 30 s → 40 s; 1 s / 0,5 s / 30 s → 30,7 s; 4 s / 2 s / 2 s → **4,1 s**; 4 s / 2 s / 5 s → 8,1 s. Backend PostgreSQL không có hiện tượng này (4,1 s). Hệ quả: mọi worker cùng queue phải có cùng `stalledInterval`; `apps/api` đặt `WORKER_OPTIONS` (mặc định BullMQ 30 s / 30 s) cho mọi worker; thời gian hồi phục ≈ `lockDuration` + tối đa 2 × `stalledInterval`. Giảm các giá trị này cho consumer đường cảnh báo (M5) là quyết định có ảnh hưởng an toàn — đề xuất, chờ Tech lead.
- **Việc còn lại cho M1-L11…L13 (cập nhật 2026-12-23):** ✅ backend queue chọn qua `QUEUE_BACKEND` + `ops:queue-migrate` (runbook #4); ✅ worker bắt lỗi kết nối (`57P01`); ✅ test idempotency + phát lại trên cả hai backend; ✅ kiểm lại `lockDuration` (trên). Còn: diễn tập runbook trên staging (ADR-008).

---

## 11. Rủi ro kiến trúc (RK)

| ID | Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu | Chủ thể xử lý | Ảnh hưởng tiến độ | Chỉ báo/mốc theo dõi |
|---|---|---|---|---|---|---|---|
| RK-01 | **Phụ thuộc vendor nước ngoài** (Expo Push Service → FCM/APNs, push service trình duyệt, EAS) | Trung | Cao | LiveKit self-host trong nước từ V1 (không còn vendor video nước ngoài); máy chủ Web Push tự host; kênh dự phòng SMS/Zalo; S3-compatible đổi provider không đổi code (NFR-064); đánh giá xuyên biên giới từng vendor (NFR-073); AI chạy server OCR nội bộ của BV qua ai-extractor nên không phụ thuộc vendor AI; phương án dự phòng AI: **nhập xét nghiệm thủ công (FR-408)** khi OCR lỗi/không chắc; phương án thủ công khi video không khả dụng: **gọi điện thoại / chuyển lịch trực tiếp (`trucTiep`) — đề xuất cần duyệt** | Pháp chế BV + CNTT BV + nhóm kỹ thuật | Chặn push khi chưa hoàn tất đánh giá; AI chậm → nhập tay | Hoàn tất đánh giá Expo/FCM/APNs/push trình duyệt/EAS trước M3–M5; spike tích hợp server OCR ở M1 |
| RK-02 | **Single region / điểm lỗi đơn** (một vùng cloud, một đường truyền, một nhà cung cấp) | Trung | Cao | Mức tối thiểu: 1 vùng + PITR + backup 3-2-1 mã hóa ngoài site (khóa backup tách nhà cung cấp); HA/nhân bản đầy đủ khi số liệu chứng minh cần; DR nhà cung cấp thứ hai = **khuyến nghị, chờ BGĐ** (OQ-056); RPO ≤ 1 h (PITR — mục tiêu đề xuất)/RTO 4 h (xung đột ngân sách downtime — OQ-014); health check + alert | CNTT BV + nhà cung cấp | Chặn đạt RPO/RTO khi sự cố vùng | Diễn tập DR định kỳ (DEPLOYMENT.md mục 9) |
| RK-03 | **Đội ngũ vận hành BV hạn chế** (Patroni/Valkey/MinIO, Docker Compose, backup; uptime 24/7 với 1 IT kiêm nhiệm — OQ-048) | Trung | Trung | Chọn cloud managed ở C1 (giảm tải vận hành); runtime V1 Docker Compose trên VM (không K8s); trình BGĐ 2 phương án: (a) 99,5% giờ hành chính + best-effort ngoài giờ, (b) thuê giám sát/trực 24/7 (OQ-048); runbook có chủ sở hữu, điều kiện kích hoạt, tần suất diễn tập; danh mục runbook + ma trận kỹ năng + chạy song song + điều kiện nghiệm thu bàn giao (**DEPLOYMENT.md mục 9**, BR-74); đào tạo + bàn giao; tự động hóa CI/CD + migration | Trưởng khoa + CNTT BV | Chặn tiến C3/bàn giao | Ma trận kỹ năng (DEPLOYMENT.md mục 9) đạt trước khi cắt chuyển C3 |
| RK-04 | **Quy mô tăng đột biến** (hơn 2.000 BN / tải AI tăng) | Thấp | Trung | API stateless scale ngang; queue co giãn theo độ sâu; rate limit AI (SRS Phụ lục 6.8); xét nghiệm đã ở bảng `LabResult`; JSONB còn lại tách bảng P2 khi truy vấn sâu | Nhóm kỹ thuật | Quá tải làm chậm p95/p99 | Theo dõi độ sâu queue + RPS (DEPLOYMENT.md mục 8.2) |
| RK-05 | **Tích hợp HIS/EMR phát sinh giữa chừng** | Trung | Trung | Đã khai báo ngoài phạm vi V1 (BRD 4.2); mô hình dữ liệu FHIR-sẵn sàng; nếu phát sinh phải đánh giá lại mô hình dữ liệu + contract-first trước khi làm | Trưởng khoa + nhóm kỹ thuật | Phát sinh phạm vi giữa lộ trình | Theo dõi yêu cầu HIS từ BV |
| RK-06 | **Đứt kết nối Internet** (mạng BV/thiết bị người bệnh không ổn định) | Cao | Trung | Nhắc thuốc/lịch local notification offline (FR-1203); ghi offline & đồng bộ (NFR-033 — đề xuất cần duyệt); optimistic UI + rollback; kênh dự phòng SMS/Zalo cho cảnh báo "Nguy hiểm"; dev tự chủ offline | Nhóm kỹ thuật + CNTT BV | Ảnh hưởng giai đoạn dùng thật nếu mạng yếu | Theo dõi chất lượng mạng BV trước go-live |
| RK-07 | **Lỗ hổng chuỗi cung ứng** (dependency npm, image nền, SDK ngoài) | Trung | Cao | Pin phiên bản (lockfile); CI GitHub Actions (typecheck, test, lint, OpenAPI diff) + staging; review migration & PR; quét lỗ hổng định kỳ (ASVS Level 2); Node LTS ≥ 22.12 (prod khuyến nghị 24) | Nhóm kỹ thuật | Chặn phát hành khi phát hiện lỗ hổng nghiêm trọng | Quét lỗ hổng định kỳ trong CI |
| RK-08 | **Thay đổi pháp lý** (hướng dẫn thi hành Luật BVDPCN/Luật Dữ liệu, quy định BYT về EMR/thiết bị y tế) | Trung | Cao | Kiến trúc domestic-first giảm rủi ro xuyên biên giới; hồ sơ đồng ý + audit sẵn sàng; bước nghiệm thu định kỳ trích dẫn pháp lý (`grep '13/2023'` — NĐ 13/2023 (đã hết hiệu lực) + `grep '46/2018'`); pháp chế tham gia buổi ký duyệt (BRD mục 12) | Pháp chế BV | Đổi thiết kế muộn nếu quy định mới ban hành | Grep pháp lý định kỳ; theo dõi văn bản BYT |
| RK-09 | **Chậm phê duyệt lâm sàng/pháp lý** (BR-70, BR-71 — chặn trực tiếp mốc dùng dữ liệu thật) | Cao | Cao | Khoa ký duyệt ngưỡng sớm (BR-33/BR-71); pháp chế tham gia từ đầu (BRD mục 12); checklist trước go-live (mục 8.5); mốc theo dõi gắn M1–M6 (BRD 13.2) | Khoa + pháp chế BV | Chặn M6/go-live (BRD 13.2) | Checklist 8.5 hoàn tất trước M6 |
| RK-10 | **Chất lượng & tích hợp server OCR nội bộ của BV** (độ chính xác, độ phủ loại tài liệu, đơn vị trả về, SLA — AI là rủi ro go-live) | Trung | Cao | Spike tích hợp server OCR ở M1; thống nhất hợp đồng API/đơn vị/SLA với CNTT BV (NFR-071); bộ dữ liệu đánh giá chuẩn; chuẩn hóa đơn vị + miền hợp lý (FR-409); nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị + confidence < 0,8 đánh dấu (BR-53); server OCR sự cố/kết quả không chắc → nhập xét nghiệm thủ công FR-408 (RK-01) | Khoa + CNTT BV + nhóm kỹ thuật | Chặn go-live phần AI nếu độ chính xác không đạt (nhập tay vẫn chạy) | Kết quả spike M1 + độ chính xác trên bộ đánh giá (OQ-009, OQ-023) |
| RK-11 | **Vận hành LiveKit self-host + TURN trong nước** (năng lực vận hành, NAT/mạng di động, phân phối khóa E2EE) | Trung | Cao | Spike video sớm; TURN tự host; giám sát chất lượng cuộc gọi; thiết kế phân phối khóa (OQ-029); dự phòng khám trực tiếp / gọi điện | Nhóm kỹ thuật + CNTT BV | Video chậm sẵn sàng cho go-live | Spike video + kiểm thử mạng di động (mốc chờ kế hoạch dự án) |
| RK-12 | **Mất hoặc trễ leo thang cảnh báo Nguy hiểm** (push đã giao nhưng không ai xem; job leo thang mất khi Redis sự cố/chuyển queue; bác sĩ trực khác nhóm không mở được hồ sơ) | Trung | Cao | `DangerAlert` tạo đồng bộ cùng transaction với báo cáo, không phụ thuộc Valkey (ADR-017 mục 5); leo thang bền vững `escalateAt` + bộ quét (ADR-012); SMS/ZNS khi chưa ack sau T phút (FR-1206); quyền tạm thời `onCall` (đề xuất — OQ-033); ca kiểm thử tắt Valkey khi cảnh báo mở; trước khi có vendor SMS: điều dưỡng trực gọi điện thủ công | Khoa + BGĐ + nhóm kỹ thuật | Chặn thí điểm M8 nếu chuỗi chưa chốt | OQ-032/OQ-033 chốt; kiểm thử leo thang trên staging |
| RK-13 | **Event mất / trùng / đảo thứ tự / kẹt DLQ** (Valkey mất dữ liệu sau khi relay đã đánh dấu phát; giao trùng hoặc sai thứ tự làm sai trạng thái — vd. gửi thông báo sau khi đã ack; poison message làm consumer dừng âm thầm) — HZ-48, HZ-49, HZ-50 | Trung | Cao | `publishedAt` chỉ đặt sau khi enqueue thành công; `processed_events` (idempotency thật); `aggregateVersion` + kiểm chuyển trạng thái SRS 4.1; DLQ + metric outbox lag/độ dài DLQ + cảnh báo vận hành; runbook phát lại DLQ và đối soát/phát lại outbox theo khoảng thời gian (DEPLOYMENT.md mục 9.2); Valkey AOF + `noeviction` (OQ-065) | Nhóm kỹ thuật + CNTT BV | Chặn T9/CP4 nếu thiếu ca kiểm thử trùng/đảo thứ tự/mất dữ liệu Valkey | Ca kiểm thử T9; diễn tập runbook trên staging trước M8 |
| RK-14 | **Worker/bộ quét chết → không kênh giao nào chạy, không ai biết** (push, SMS/ZNS, leo thang cùng một tiến trình; alert IT ngoài giờ không ai đọc) — HZ-52 | Trung | Cao | Dead-man switch/heartbeat worker + bộ quét, giám sát ngoài tiến trình — **OQ-081** (CNTT BV, trước M5); công cụ paging (OQ-049); ngân sách độ trễ "báo cáo Nguy hiểm → thông báo đầu tiên" — **OQ-079** (khoa; đề xuất NFR mới); quy trình thủ công khi hệ thống cảnh báo gián đoạn — đề xuất, chờ khoa + BGĐ (OQ-032, OQ-048) | CNTT BV + khoa + nhóm kỹ thuật | Chặn M5 (lát cắt cảnh báo) nếu chưa có giám sát sống còn | OQ-081, OQ-079 chốt trước M5 |
| RK-15 | **Nhất quán sau làm trễ thu hồi quyền/đồng ý/liên kết** (consumer hoặc read model dùng trạng thái cũ) — HZ-51 | Thấp | Cao | Thu hồi grant/đồng ý/liên kết và đổi nhóm là **đồng bộ** (ADR-017 mục 6); cấm projection nuôi bằng event cho dữ liệu phân quyền; `Me` đọc từ DB mỗi request; consumer kiểm lại đồng ý/grant/liên kết lúc chạy | Nhóm kỹ thuật | Thấp nếu tuân thủ bảng chế độ nhất quán | Ca kiểm thử "thu hồi → request kế tiếp bị từ chối"; "rút `aiReading` giữa enqueue và xử lý → không gọi OCR" |
| RK-16 | **Tài khoản nhân viên trực bị khóa có chủ đích / MFA bị dò** (lockout theo username bị lạm dụng → đứt chuỗi ack; TOTP không giới hạn thử theo challenge) — HZ-53 | Trung | Cao | Giới hạn thử TOTP theo challenge — **OQ-077** (đề xuất 5 lần rồi hủy challenge, 429 `RATE_LIMITED`); phạm vi/cách đếm lockout + quy trình mở khóa ngoài giờ — **OQ-078** (đề xuất, chờ PO + CNTT BV) | PO + CNTT BV + nhóm kỹ thuật | Chặn T6 phần TOTP nếu OQ-077 chưa có giá trị tạm | OQ-077, OQ-078 chốt |
| RK-17 | **Mất báo cáo Nguy hiểm trong cửa sổ RPO khi khôi phục PITR** + **dữ liệu queue lưu kéo dài** (outbox/`processed_events`/DLQ thành kho lịch sử sức khỏe thứ hai) | Thấp | Cao | Đối soát lâm sàng sau khôi phục PITR — **OQ-082** (CNTT BV); thời hạn lưu outbox đã phát / `processed_events` / DLQ — **OQ-080** (đề xuất 30/30/14 ngày, chờ pháp chế + CNTT BV) + job dọn; đưa vào DPIA (OQ-053) | CNTT BV + pháp chế | Ảnh hưởng điều kiện dùng dữ liệu thật nếu chưa có quy trình đối soát và thời hạn lưu | OQ-080, OQ-082 chốt (mốc theo sổ OQ) |

---

## 12. Câu hỏi mở cần phê duyệt

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Tài liệu này **không** giữ danh sách câu hỏi riêng và không đối chiếu riêng với BRD mục 14 — sổ OQ có bảng ánh xạ nguồn cũ (BRD §14 #1…#34, SRS O-xx, ARCH #n, DEPLOYMENT #n). Các câu liên quan kiến trúc: OQ-006, OQ-007, OQ-008, OQ-009, OQ-010, OQ-011, OQ-014, OQ-015, OQ-016, OQ-023, OQ-028, OQ-029, OQ-031, OQ-032, OQ-033, OQ-046, OQ-048, OQ-049, OQ-052, OQ-053, OQ-055, OQ-056, OQ-057, OQ-058, OQ-060, OQ-065, OQ-070, OQ-077, OQ-078, OQ-079, OQ-080, OQ-081, OQ-082.

---

## 13. Phụ lục

### 13.1 Liên kết sơ đồ kiến trúc (HTML explorable — cùng inventory với tài liệu này)

| Sơ đồ | Nội dung | Góc nhìn |
|---|---|---|
| [`docs/02-architecture/diagrams/01-system-context.html`](./diagrams/01-system-context.html) | Liver Care Platform — 5 thành phần chạy (web, mobile, api + worker, ai-extractor, LiveKit + TURN) + 6 actor + 11 hệ thống ngoài (gồm server OCR nội bộ BV + VPN) | C4 L1 |
| [`docs/02-architecture/diagrams/02-containers.html`](./diagrams/02-containers.html) | 9 container nền tảng (gồm ai-extractor, LiveKit + TURN) + 7 hệ thống ngoài (gồm server OCR nội bộ BV) + 10 luồng dữ liệu chính | C4 L2 |
| [`docs/02-architecture/diagrams/03-deploy-cloud.html`](./diagrams/03-deploy-cloud.html) | Phương án A — cloud nội địa VN (VNG chính / FPT thay thế) | Deployment — xem DEPLOYMENT.md mục 12.1 |
| [`docs/02-architecture/diagrams/04-deploy-onprem.html`](./diagrams/04-deploy-onprem.html) | Phương án B — on-prem 3 vùng mạng (DMZ/ứng dụng/dữ liệu) | Deployment — xem DEPLOYMENT.md mục 12.1 |

> **Ghi chú hiện trạng (cập nhật 2026-12-22, bản 1.8):** route prototype `POST /api/ai/trich-xuat` đã bỏ vendor AI nước ngoài, gọi server OCR nội bộ của BV qua `OCR_SERVICE_URL` (không cấu hình → 503) — đã gỡ ngày 2026-12-24 (M3.12b, GAP-20 đóng): `apps/web` không còn `OCR_SERVICE_URL`, intake web đọc phiếu qua `POST /v1/documents/:id/extract`. Sơ đồ 01/02 (và PNG nhúng ở mục 3, 5) đã vẽ lại theo inventory của tài liệu này: L1 = 5 thành phần chạy + 6 actor + 11 hệ thống ngoài; L2 = 9 container + 7 hệ thống ngoài. Sơ đồ 01/02 thuộc tài liệu này, 03/04 thuộc `docs/02-architecture/DEPLOYMENT.md`.

### 13.2 Bảng dịch vụ cloud chi tiết — đã chuyển sang docs/02-architecture/DEPLOYMENT.md

> Đã chuyển nguyên vẹn sang [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md) mục 12.2 (nguồn kiểm chứng 2026-12-20; giá dịch vụ: cần báo giá chính thức).

### 13.3 Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| PELD / MELD 3.0 | Thang điểm suy gan nhóm PELD (< 12 tuổi; công thức UNOS 2002 — đề xuất mặc định, chờ khoa chốt) / nhóm MELD (≥ 12 tuổi, OPTN 2023) |
| PHI | Thông tin sức khỏe được bảo vệ — không xuất hiện trong push/log/audit |
| Presigned URL | URL/POST policy ký trước cho phép client tải lên (POST, có `content-length-range`) / tải về (GET) thẳng với S3 trong thời hạn ngắn (SRS Phụ lục 6.8) |
| Break-glass | Cấp quyền khẩn cấp ngoài nhóm điều trị (`AccessGrant` — thời hạn theo SRS Phụ lục 6.8, có lý do, được rà soát) |
| E2EE | Mã hóa đầu cuối (video LiveKit self-host — thiết kế phân phối khóa chờ OQ-029) |
| DPA | Thỏa thuận xử lý dữ liệu (với vendor nước ngoài như Expo Push/FCM/APNs/EAS và nhà cung cấp hạ tầng; video LiveKit và AI chạy nội địa — không cần DPA vendor nước ngoài cho hai mục này) |
| Contract-first | Zod schema trong `@liver-care/contracts` là hợp đồng; diff `openapi.json` là điểm hội tụ review |
| Domestic-first | Ưu tiên hạ tầng/lưu trữ trong nước cho mọi dữ liệu nhạy cảm |
| SaMD | Software as a Medical Device (IMDRF N10 — Key Definitions) — phân loại **chưa kết luận, cần pháp chế xác minh** (mục 8.3) |
| RPO / RTO | Mục tiêu khôi phục dữ liệu/dịch vụ — giá trị theo NFR-017 (chờ CNTT BV — OQ-014; xem DEPLOYMENT.md mục 3) |
| P0→P2 | Lộ trình video: demo (P0) → 1:1 E2EE trên LiveKit self-host trong nước (P1 = V1) → hội chẩn/ghi hình có đồng ý, lưu nội địa (P2) |

---

> **Ghi chú cuối:** Tài liệu này mô tả kiến trúc phần mềm đích V1 và là căn cứ cho thiết kế chi tiết — chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead. Kiến trúc triển khai (hạ tầng) xem [`docs/02-architecture/DEPLOYMENT.md`](./DEPLOYMENT.md). Mọi con số mới ghi "đề xuất cần duyệt", mọi giá ghi "cần báo giá chính thức". Sau khi hội đồng phê duyệt, cập nhật trạng thái tài liệu thành "Đã phê duyệt" và chốt các câu hỏi mở liên quan ([OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md)) vào lịch sử chỉnh sửa.

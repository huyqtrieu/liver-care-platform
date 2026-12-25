# Tài liệu Kiến trúc triển khai — Liver Care Platform

**Dự án:** Nền tảng quản lý người bệnh suy gan giai đoạn cuối và ghép gan
**Đơn vị:** Khoa Gan mật tụy & Ghép gan — Bệnh viện Nhi Đồng 2 (Việt Nam)
**Đối tượng:** trẻ em < 12 tuổi (PELD) và người bệnh ≥ 12 tuổi (MELD 3.0)

> Tài liệu này mô tả **kiến trúc triển khai (deployment)** của sản phẩm đích V1 — tách từ [`docs/02-architecture/ARCHITECTURE.md`](./ARCHITECTURE.md) theo chỉ đạo người dùng 2026-12-20 (tách HLD/Deployment). Kiến trúc phần mềm (C4 L1/L2, luồng dữ liệu, ADR, rủi ro) xem [`docs/02-architecture/ARCHITECTURE.md`](./ARCHITECTURE.md). Khớp tuyệt đối với [`docs/01-requirements/BRD.md`](../01-requirements/BRD.md) (bản 2.9), [`docs/01-requirements/SRS.md`](../01-requirements/SRS.md) (bản 2.9) và [`docs/02-architecture/TECH-STACK.md`](./TECH-STACK.md) (bản 1.7); kiến trúc phần mềm theo ARCHITECTURE.md bản 1.12. Mọi mâu thuẫn (nếu có) lấy BRD/SRS/TECH-STACK làm chuẩn và phải báo cáo lại để sửa tài liệu này.
>
> Tài liệu đi kèm **2 sơ đồ triển khai** (định dạng HTML explorable, đặt tại [`docs/02-architecture/diagrams/`](./diagrams/)): `03-deploy-cloud.html` (Phương án A), `04-deploy-onprem.html` (Phương án B). Sơ đồ và tài liệu dùng **cùng một inventory** (phương án triển khai, thành phần hạ tầng, egress) — mọi khác biệt giữa hai bên là lỗi phải sửa.

---

## 0. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| Tên tài liệu | Tài liệu Kiến trúc triển khai — Liver Care Platform |
| Phiên bản | 1.27 |
| Ngày | 2026-12-24 |
| Người soạn | Nhóm kiến trúc |
| Trạng thái | Chờ phê duyệt |
| Chuẩn tham chiếu | C4 model (deployment diagram); NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT (ATTT theo cấp độ); ISO/IEC 25010:2023 |

### 0.1 Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 | 2026-12-20 | Nhóm kiến trúc | Tách từ `docs/02-architecture/ARCHITECTURE.md` (chỉ đạo người dùng 2026-12-20 — tách HLD/Deployment): chuyển nguyên vẹn mục 6 (Phương án A/B/C, ma trận so sánh, bàn giao & năng lực vận hành), mục 9 (bảng mục tiêu số, capacity planning, quan sát & cảnh báo, vận hành), phần bảo mật hạ tầng vật lý của mục 7 (vùng mạng, mã hóa nghỉ, backup 3-2-1, egress), câu hỏi mở triển khai của mục 12, phụ lục dịch vụ cloud của mục 13; bổ sung mục 2 (cơ sở quyết định), mục 3 (mục tiêu triển khai + DP-xx), khuyến nghị chốt tại mục 7.6. Số ARC/ADR/RK giữ ổn định tại `docs/02-architecture/ARCHITECTURE.md`. |
| 1.1 | 2026-12-22 | Nhóm kiến trúc | Áp dụng review tài liệu 2026-12-22: uptime DP-05 thống nhất ≥ 99,5%/tháng 24/7 (NFR-034, đề xuất cần duyệt); thêm proxy egress cho Phương án A, nêu ngoại lệ vùng mạng (vStorage presigned public, ai-extractor trong private network); tính lại dung lượng lưu trữ có hệ số sao chép 3-2-1; sizing GPU theo tải thực; sửa tham chiếu ADR/RK; video token/MFA chuyển "đề xuất — SRS Phụ lục 6.8"; tách mã hóa/băm theo NFR-013; SMS/Zalo dự phòng Should + gọi điện thủ công; fallback khi LiveKit không khả dụng. |
| 1.2 | 2026-12-22 | Nhóm kiến trúc | Áp dụng audit đa vai trò vòng 1 (2026-12-22): video **LiveKit self-host trong nước ngay từ V1** cho cả A và B (VM/năng lực/TURN/cổng; bỏ LiveKit Cloud SG khỏi danh sách xuyên biên giới, bảng vendor, TCO); ai-extractor = adapter gọi **server OCR nội bộ BV** (bỏ sizing GPU/tự train — năng lực do CNTT BV xác nhận); bổ sung FCM/APNs + push service trình duyệt vào danh sách xuyên biên giới; upload presigned POST policy `content-length-range` + magic bytes; mã hóa backup; đề xuất RPO ≤ 1 giờ (PITR) chờ CNTT BV; ghi chú right-sizing HA/DR; CI GitHub Actions + môi trường staging; FR-1205 = chuyển thủ công theo runbook + spike M1; checklist go-live (mục 8.5) + M7–M9; cảnh báo "Nguy hiểm" chưa xử lý đi chuỗi lâm sàng (FR-1207); runbook ứng phó sự cố (NFR-018); giám sát outbox (NFR-035); tham chiếu BRD/SRS 2.6. |
| 1.3 | 2026-12-22 | Nhóm kiến trúc | Áp dụng audit đa vai trò vòng 2 (2026-12-22): **RPO ≤ 1 giờ (PITR) là mục tiêu chính** ở mọi mục + ghi chú RTO 4 h vs ngân sách downtime (OQ-014, OQ-015); 2 phương án uptime trình BGĐ (OQ-048); DR nhà cung cấp/phòng máy thứ hai = khuyến nghị, chờ BGĐ (DP-03 khớp right-sizing, OQ-056); runtime V1 = Docker Compose trên VM (bỏ "auto-scale"); `ai-extractor` = container riêng; server OCR nội bộ BV + VPN = hệ thống ngoài ở cả A và B; LiveKit on-prem ở DMZ; clamd vào topology; quan sát Prometheus + Grafana + Loki + GlitchTip tự host; log runtime 90 ngày tách khỏi audit ≥ 10 năm; egress build/vận hành (GitHub, npm, container registry, EAS, Expo Update CDN); Valkey AOF + `noeviction`; sổ đăng ký bí mật + KMS/Vault (mục 10.5); quản trị phát hành mobile & OTA (NFR-066, mục 9.7) + khóa store/APNs/FCM thuộc tài khoản BV; runbook dạng bảng có chủ sở hữu/điều kiện kích hoạt/tần suất diễn tập + runbook mới; đội dự án từ M1 + Sprint 0, M1 thống nhất với BRD 13.2, SMS brandname trước M2; checklist go-live có cột "cần trước" (dữ liệu thật trước M8) + staging, DNS/TLS, store review/D-U-N-S, pentest, giám sát 24/7; TCO bổ sung hạng mục; mục môi trường dev trỏ tới `docker-compose.yml`/`.env.example`/`.nvmrc` ở gốc repo; tham chiếu BRD/SRS 2.7. |
| 1.4 | 2026-12-22 | Nhóm kiến trúc | Audit sẵn sàng phát triển (2026-12-22): bỏ tham chiếu TRD (chi tiết kỹ thuật/hạ tầng chốt trong PR triển khai, review bởi Tech lead; quyết định cần người → OQ: mTLS VPN → OQ-023, E2EE → OQ-029, sổ bí mật → OQ-016), research → `docs/archive` (lịch sử), bỏ bảng hằng số chép lại ở mục 8.1 và các giá trị presigned/upload/video token/MFA/lời mời/log runtime (nguồn duy nhất SRS 6.8); RPO/RTO/uptime chỉ nêu giá trị ở mục 3.1, nơi khác trỏ NFR-017/NFR-034; envelope lỗi `code` bắt buộc + 4 mã mới (ADR-010, ARCHITECTURE 1.9). |
| 1.5 | 2026-12-22 | Nhóm kiến trúc | Quyết định người dùng 2026-12-22: Git/CI hosting theo OQ-060 quyết định tạm (repo local, kiểm tra chạy local trước commit, workflow giữ sẵn chưa chạy; chọn remote trước khi thêm thành viên thứ hai; backup `git bundle` — đề xuất); test runner `apps/api` = Vitest (OQ-062). |
| 1.6 | 2026-12-22 | Nhóm kiến trúc | Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22), khớp ARCHITECTURE 1.12 (ADR-017): Valkey bật AUTH (dev + prod), TLS ở prod, chỉ mạng private — queue/outbox/DLQ chứa dữ liệu cá nhân liên quan sức khỏe (mục 10.1, 10.4); Valkey sự cố dừng việc bất đồng bộ xuyên module (thông báo, AI, scan) nhưng **không** dừng tạo `DangerAlert` (tạo đồng bộ cùng transaction với báo cáo — người dùng quyết 2026-12-22); runbook mới: xử lý/phát lại DLQ, đối soát/phát lại outbox sau khi Valkey mất dữ liệu, worker/bộ quét ngừng chạy (dead-man switch — OQ-081), đối soát lâm sàng sau PITR (OQ-082); metric outbox lag + độ dài DLQ; thời hạn lưu outbox/`processed_events`/DLQ (OQ-080); role DB `liver_care_owner`/`liver_care_app`; Git: repo có remote GitHub `origin` do chủ repo cấu hình (người dùng quyết 2026-12-22 — OQ-060 còn mở phần remote đích dài hạn và bật CI); tham chiếu BRD/SRS 2.9, TECH-STACK 1.7. |
| 1.7 | 2026-12-23 | Nhóm kiến trúc | M1-L2 (NFR-013, NFR-016): sổ đăng ký bí mật (mục 10.5) ghi tên biến `AES_KEY_CURRENT`, `PHONE_HMAC_KEY` và thêm `TOKEN_HASH_PEPPER`; runbook #16 thêm `TOKEN_HASH_PEPPER` và hệ quả xoay khóa trước khi có giải mã khóa cũ (HAZARD-LOG HZ-56) — đề xuất, chờ CNTT BV + Tech lead (OQ-016). |
| 1.8 | 2026-12-23 | Nhóm kiến trúc | M1-L13: runbook #5 và #19 ghi lệnh thật — `ops:queue-stats` (outbox lag, số dòng cách ly, độ dài DLQ theo consumer; chỉ số đếm, không payload) và `ops:replay --from --to` (phát lại outbox theo khoảng thời gian); dọn DLQ theo `DLQ_RETENTION_DAYS` trong worker (OQ-080 tạm). Cảnh báo vận hành tự động (NFR-061) đề xuất dời M5, chờ Tech lead + CNTT BV (paging OQ-049, trước M6). |
| 1.9 | 2026-12-23 | Nhóm kiến trúc | Runbook #4 ghi lệnh thật cho việc chuyển queue Valkey → PostgreSQL: `ops:queue-migrate` (chuẩn bị trước), biến `QUEUE_BACKEND=postgres`, `ops:replay` từ mốc `t0`, `ops:queue-stats`; cả hai backend có test tích hợp. Ghi rõ challenge MFA/mã TOTP đã dùng vẫn ở Valkey nên đăng nhập nhân viên vẫn cần Valkey. |
| 1.10 | 2026-12-24 | Nhóm kiến trúc | Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 1.11 | 2026-12-23 | Nhóm kiến trúc | M4-BRD 1.0 (C-18, quyết định chủ dự án 2026-12-23): dòng M4 của bảng phụ thuộc hạ tầng đổi "trước M4" thành "trước kiểm thoát staging (OQ-028)" — thoát M4 kiểm trên Docker Compose local/LAN, kiểm "media trong lãnh thổ VN" và TURN/TLS ở staging (D-24 của M4-BRD, đề xuất, chờ PO + CNTT BV). |
| 1.12 | 2026-12-24 | Nhóm kiến trúc | Sửa lỗi sau audit: mục 10.1 thêm quy tắc tự xóa `uploads/` sau 1 ngày và quyền bucket mà CopyObject cần (AF-03); runbook #5 và #19 ghi `ops:replay` xóa job đã lỗi để phát lại được, và cách xử lý tài liệu kẹt `ai: reading` (AF-07). |
| 1.13 | 2026-12-24 | Nhóm kiến trúc | Mục 9.6 thêm quy tắc access log của nginx/WAF không ghi query string: `GET /v1/patients?q=` chứa tên người bệnh (AF-04) |
| 1.14 | 2026-12-24 | Nhóm kiến trúc | Audit code M4, mục LiveKit self-host: bắt buộc `room.auto_create: false`; production từ chối secret LiveKit của môi trường dev và URL công khai không TLS (HZ-64, NFR-016) |
| 1.15 | 2026-12-24 | Nhóm kiến trúc | Mục 9.5: agent được push nhánh và `develop`, chủ repo tự push `main` (quyết định chủ dự án). |
| 1.16 | 2026-12-24 | Nhóm kiến trúc | Repo GitHub để public (quyết định chủ dự án), thay ghi chú "private" ở bảng milestone, mục 9.5 và danh sách egress build. |
| 1.17 | 2026-12-24 | Nhóm phát triển | M5-L4, M5-L5: runbook #20 ghi bộ quét leo thang và lệnh nạp T + lịch trực; worker trong Docker Compose không còn chờ Valkey khỏe. |
| 1.18 | 2026-12-24 | Nhóm phát triển | M5-L11: runbook #20 thêm nhịp tim worker, lệnh `ops:alert-health` và lệnh kiểm trước khi mở báo cáo `ops:alert-predeploy`. |
| 1.19 | 2026-12-24 | Nhóm kiến trúc | DP-09 và dòng M4 theo ADR-019: LiveKit đang dùng để phát triển, nền tảng video chính thức chờ OQ-107; điều kiện self-host trong nước giữ nguyên. Không đổi hướng dẫn vận hành. |
| 1.20 | 2026-12-24 | Nhóm kiến trúc | Căn cứ 9 và DP-09 theo SRS 2.17: video là Should, chưa quyết định có làm hay không (OQ-107). Không đổi hướng dẫn vận hành, sizing hay TCO. |
| 1.21 | 2026-12-24 | Nhóm kiến trúc | Mục đóng gói & runtime: biến `OCR_PROVIDER` (`ai-extractor`) và `KEY_STORE_BACKEND` (`api`) theo ADR-019. |
| 1.22 | 2026-12-24 | Nhóm phát triển | M5-R3, M5-R4: worker ×2 (đề xuất, chờ CNTT BV + BGĐ), runbook #20 thêm nhịp tim theo từng bản, `GET /health/alerts` và mục `familyWait`. |
| 1.23 | 2026-12-24 | Nhóm kiến trúc | Biến `VIDEO_PROVIDER` (`api`, ADR-019): không đặt thì video tắt, production khởi động được mà không cần `LIVEKIT_*`. Đường webhook video đổi thành `/v1/video/webhook`. |
| 1.24 | 2026-12-25 | Nhóm kiến trúc | Biến `ZNS_PROVIDER`, `ZNS_HTTP_URL`, `ZNS_TEMPLATES` (`api`, ADR-019). `SMS_PROVIDER=fake` ở production từ chối gửi, không còn báo đã gửi. |
| 1.25 | 2026-12-25 | Nhóm phát triển | M5-L17b: runbook #20 thêm vòng gửi thông báo, biến `PUSH_PROVIDER`, `PUSH_APPROVAL_REF`. |
| 1.26 | 2026-12-25 | Nhóm phát triển | Review M5-R6: runbook #20 ghi khi nào `notifications:failed` báo, giới hạn của nó và số điện thoại không giải mã được. |
| 1.27 | 2026-12-25 | Nhóm kiến trúc | ADR-019: mã lỗi push `gone`, `busy`, `refused`, `noAnswer`, `notConfigured` thay mã của nhà cung cấp; runbook #10 theo mã mới. |

### 0.2 Quy ước ID

| Tiền tố | Ý nghĩa | Nguồn quản lý |
|---|---|---|
| DP-xx | Yêu cầu triển khai (mục 3 của tài liệu này) | DEPLOYMENT.md |
| RK-xx | Rủi ro kiến trúc — dùng chung (rủi ro triển khai cụ thể ghi tại tài liệu này kèm tham chiếu RK) | ARCHITECTURE.md mục 11 |
| ADR-xx | Quyết định kiến trúc | ARCHITECTURE.md mục 10 |
| ARC-xx | Nguyên tắc kiến trúc | ARCHITECTURE.md mục 4 |
| BR-xx / FR-xx / NFR-xx | Yêu cầu nghiệp vụ / chức năng / phi chức năng | BRD.md / SRS.md |

### 0.3 Mục đích & phạm vi

- Cung cấp cho hội đồng phê duyệt **căn cứ chọn phương án triển khai** (Cloud nội địa VN / On-prem / Hybrid), khung sizing & TCO, yêu cầu bàn giao và bảo mật hạ tầng vật lý.
- Mô tả: mục tiêu triển khai (DP-xx), 3 phương án triển khai + ma trận so sánh, capacity/sizing/TCO, bàn giao & năng lực vận hành, bảo mật hạ tầng vật lý (vùng mạng, mã hóa nghỉ, backup 3-2-1, egress).
- Không mô tả: kiến trúc phần mềm (C4 L1/L2, luồng dữ liệu, xác thực/ủy quyền mức ứng dụng) — xem `docs/02-architecture/ARCHITECTURE.md`.

---

## 1. Tóm tắt

- **Ba phương án triển khai** cho nền tảng Liver Care Platform (quy mô 2.000 bệnh nhân / 100 nhân viên đồng thời — NFR-006, đề xuất cần duyệt): **A — Cloud nội địa VN** (VNG Cloud chính / FPT Cloud thay thế), **B — On-prem tại BV** (3 vùng mạng DMZ/ứng dụng/dữ liệu), **C — Hybrid** (khuyến nghị).
- **Mục tiêu triển khai**: RPO/RTO theo NFR-017 (PITR/WAL; chờ CNTT BV + BGĐ, OQ-014 — xung đột RTO với ngân sách downtime xem mục 3.1), uptime theo NFR-034 (đề xuất) — **2 phương án trình BGĐ** (24/7 có dịch vụ giám sát/trực thuê ngoài, hoặc giờ hành chính + best-effort ngoài giờ — OQ-048), cấp độ ATTT đề xuất **cấp độ 3** (kèm phương án cấp độ 4) theo NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT — BV chốt.
- **Domestic-first**: dữ liệu lâm sàng lưu trữ nội địa; AI trích xuất qua **ai-extractor = adapter gọi server OCR nội bộ của BV** (trong mạng BV/nội địa — không egress AI ra nước ngoài); video qua **LiveKit self-host trong nước ngay từ V1** (VM cloud VN ở A, on-prem ở B) kèm **TURN tự host** — video không nằm trong danh sách chuyển dữ liệu xuyên biên giới; egress nước ngoài chỉ **Expo Push Service (chuyển tiếp qua FCM/APNs) + push service của trình duyệt cho Web Push (FCM/Apple/Mozilla) + EAS** (+ SMS/Zalo ZNS nếu chọn vendor ngoài — **CHƯA CHỌN**), mọi đường ra đi qua proxy kiểm soát allowlist; egress build/vận hành (GitHub, npm registry, container registry, EAS, Expo Update CDN) liệt kê riêng ở mục 10.3.
- **Runtime V1**: container chạy bằng **Docker Compose trên VM** (không Kubernetes ở V1; mở rộng = thêm VM/node thủ công theo số liệu, không auto-scale); `ai-extractor` là **container riêng** (adapter).
- **Khuyến nghị**: chọn **Phương án C** — bắt đầu C1 (cloud nội địa, đã gồm LiveKit self-host trên VM VN), đánh giá C2 (đưa lưu trữ lâu dài/LiveKit về hạ tầng BV kiểm soát) theo chủ trương BV, chỉ tiến C3 khi BV có chủ trương + đội vận hành đạt ma trận kỹ năng (mục 9). Chi tiết: mục 7.6.
- **Right-sizing (đề xuất)**: mức HA/DR tương xứng quy mô thực của khoa — số liệu quy mô (NFR-006) chưa kiểm chứng, nên cấu hình HA mọi lớp + DR khác nhà cung cấp ở mục 4/5 là **trần đề xuất**, không phải mức tối thiểu; khoa cung cấp số liệu thật trước khi chốt (mục 8.2).
- **Bàn giao**: ma trận kỹ năng + danh mục runbook + dual-run + điều kiện nghiệm thu gắn BR-74 (mục 9).

---

## 2. Cơ sở quyết định

| # | Căn cứ | Nguồn |
|---|---|---|
| 1 | Dữ liệu sức khỏe = dữ liệu cá nhân nhạy cảm — ưu tiên hạ tầng nội địa; chuyển dữ liệu xuyên biên giới phải được đánh giá từng vendor | Luật BVDPCN 91/2025/QH15 + NĐ 356/2025/NĐ-CP; Luật Dữ liệu 60/2024/QH15; NFR-070, NFR-073; ARC-04, ADR-007 |
| 2 | An toàn HTTT theo cấp độ: đề xuất cấp độ 3 (kèm phương án cấp độ 4) — BV chốt | NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT; ARCHITECTURE.md mục 8.1 |
| 3 | Mục tiêu khôi phục RPO/RTO (PITR — mục 3.1) và lưu audit ≥ 10 năm (đều đề xuất cần duyệt — CNTT BV + BGĐ, OQ-014) | NFR-017 |
| 4 | Hạ tầng bệnh viện hạn chế: mạng không ổn định, ngân sách giới hạn, có thể không có Redis | BR-75 |
| 5 | Đội nhận bàn giao chưa quen stack; vận hành 3 cụm tự quản (Patroni/Valkey/MinIO) cần năng lực CNTT BV | BR-74, RK-03 |
| 6 | AI trích xuất qua **server OCR nội bộ BV đã có** — `ai-extractor` chỉ là adapter gọi server này trong mạng BV/nội địa; không phụ thuộc vendor AI nước ngoài, không egress AI; hợp đồng API, độ chính xác, đơn vị trả về, SLA do CNTT BV cung cấp; FR-408 nhập xét nghiệm thủ công là đường dự phòng | NFR-071; ADR-007 (domestic-first); RK-10; FR-402, FR-408 |
| 7 | Vendor nước ngoài (Expo Push Service + FCM/APNs mà Expo chuyển tiếp, push service của trình duyệt cho Web Push, EAS) phải có đánh giá chuyển dữ liệu xuyên biên giới trước khi dùng thật; payload push không chứa dữ liệu sức khỏe. Video **không** thuộc danh sách này (LiveKit self-host trong nước) | NFR-073; ARCHITECTURE.md mục 7.6 |
| 8 | Quy mô phục vụ 2.000 bệnh nhân / 100 nhân viên đồng thời (đề xuất cần duyệt) làm căn cứ sizing | NFR-006 |
| 9 | Video call là Should, chưa quyết định có làm hay không; nếu làm thì self-host trong nước + TURN tự host; fallback sự cố = khám trực tiếp / gọi điện | ADR-019; nhóm FR-13xx; OQ-107; quyết định chủ dự án 2026-12-24 |

---

## 3. Mục tiêu triển khai

### 3.1 Mục tiêu chính

- **RPO ≤ 1 giờ bằng PITR/WAL archiving** — mục tiêu đề xuất (NFR-017; chờ CNTT BV + BGĐ — OQ-014): mất 24 h báo cáo triệu chứng/ack cảnh báo là quá lớn; PITR có ở PostgreSQL managed (A — **cần xác minh VNG vDB/FPT hỗ trợ PITR**, OQ-015) hoặc Patroni + công cụ WAL archive (B). RPO 24 h chỉ là **mức dự phòng tối thiểu** nếu không đạt được PITR.
- **RTO 4 h** — đề xuất; **ghi chú xung đột**: 4 h lớn hơn toàn bộ ngân sách downtime tháng của 99,5% (~3,6 h) — CNTT BV + BGĐ chọn: ghi rõ sự cố DR nằm ngoài SLO, hoặc hạ RTO (OQ-014). Diễn tập khôi phục đo theo RTO (đề xuất hằng quý — CNTT BV chốt; RK-02).
- **DR site thứ hai** (vùng/nhà cung cấp thứ hai trong nước — A; phòng máy thứ hai — B): **khuyến nghị, chờ BGĐ** (OQ-056); mức tối thiểu V1 = PITR + backup mã hóa ngoài nhà cung cấp/ngoài tòa nhà.
- **Khả dụng (uptime)**: ≥ 99,5%/tháng (NFR-034, đề xuất cần duyệt) cho API + web + mobile backend; loại trừ bảo trì có báo trước ngoài giờ hành chính. **Chưa quyết — trình BGĐ 2 phương án (OQ-048)**: (a) 99,5% trong giờ hành chính + best-effort ngoài giờ, kèm quy trình thủ công khi sự cố (gọi điện/khám trực tiếp); (b) 99,5% 24/7 với **dịch vụ giám sát/trực 24/7 thuê ngoài** (tính vào TCO mục 8.3). NFR-034 phụ thuộc quyết định này.
- **Cấp độ ATTT**: đề xuất **cấp độ 3** (kèm phương án cấp độ 4) theo NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT — BV chốt (OQ-013).
- **Quy mô**: 2.000 bệnh nhân đang theo dõi, 100 nhân viên đồng thời — đề xuất cần duyệt (NFR-006).
- **Dữ liệu nội địa**: PostgreSQL/storage tại VN; egress chỉ qua vendor đã đánh giá xuyên biên giới (DP-01/DP-02).
- **Môi trường dev tự chủ offline** (Docker Compose — NFR-062; [`docker-compose.yml`](../../docker-compose.yml) ở gốc repo) cho mọi phương án; thêm môi trường **staging/UAT** (mục 9.5).
- **Right-sizing HA/DR (đề xuất)**: mức HA/DR tương xứng quy mô và rủi ro thực — V1 có thể chỉ cần một vùng managed + PITR + backup ngoài site; DR khác nhà cung cấp/vùng thứ hai và HA mọi lớp chỉ bật khi số liệu khoa (NFR-006) và CNTT BV chứng minh cần (chờ khoa + CNTT BV).

### 3.2 Yêu cầu triển khai (DP-xx)

| ID | Yêu cầu | Kế thừa / liên quan |
|---|---|---|
| DP-01 | Dữ liệu lâm sàng lưu trữ nội địa; không chuyển dữ liệu ra nước ngoài trừ vendor đã đánh giá xuyên biên giới (Expo Push + FCM/APNs; push service trình duyệt cho Web Push; EAS; SMS/Zalo ZNS nếu chọn vendor ngoài — CHƯA CHỌN); video LiveKit self-host trong nước — không xuyên biên giới | NFR-070, NFR-073; ARC-04; ADR-007 |
| DP-02 | Egress mạng hạn chế: mọi đường ra Internet đi qua proxy kiểm soát với allowlist đích đã đánh giá xuyên biên giới (HTTPS 443) + danh sách egress vận hành riêng (mục 10.3); ai-extractor chỉ gọi server OCR nội bộ BV — không có egress AI ra Internet | NFR-073; mục 10.3 |
| DP-03 | Backup 3-2-1 **mã hóa** + **PITR/WAL** đạt RPO/RTO theo NFR-017 (mục 3.1; OQ-014, OQ-015); bản sao ngoài nhà cung cấp/ngoài tòa nhà, khóa backup tách khỏi nhà cung cấp DR; **DR site thứ hai** (vùng/nhà cung cấp thứ hai — A; phòng máy thứ hai — B) là **khuyến nghị, chờ BGĐ** theo right-sizing (OQ-056); diễn tập khôi phục đo theo RTO (đề xuất hằng quý) | NFR-017; RK-02; mục 10.2 |
| DP-04 | Cấp độ ATTT đề xuất cấp độ 3 (kèm phương án cấp độ 4) theo NĐ 85/2016/NĐ-CP + TT 12/2022/TT-BTTTT — BV chốt | ARCHITECTURE.md mục 8.1; OQ-013 |
| DP-05 | Mục tiêu khả dụng uptime theo NFR-034 (đề xuất) cho API + web + mobile backend; loại trừ bảo trì có báo trước ngoài giờ hành chính; phạm vi giờ (24/7 có dịch vụ trực thuê ngoài, hay giờ hành chính + best-effort) **chờ BGĐ** | NFR-034; OQ-048 |
| DP-06 | Môi trường dev tự chủ offline: Docker Compose (postgres:18, minio, valkey 8, clamav) — [`docker-compose.yml`](../../docker-compose.yml) ở gốc repo (mục 9.5) | NFR-062 |
| DP-07 | Năng lực vận hành & bàn giao: ma trận kỹ năng + runbook + dual-run + điều kiện nghiệm thu gắn BR-74 — hoàn tất trước khi cắt chuyển C3 | BR-74; RK-03; mục 9 |
| DP-08 | Giám sát & cảnh báo hạ tầng: Prometheus + Grafana + Loki (log) + GlitchTip (crash reporting, tương thích Sentry SDK) **tự host** + uptime check + alert không chứa PHI (đề xuất — CNTT BV chốt; công cụ paging OQ-049); cảnh báo lâm sàng "Nguy hiểm" chưa xử lý đi chuỗi lâm sàng FR-1207, không đi kênh IT | NFR-061; FR-1207; mục 9.6 |
| DP-09 | Nếu làm video (Should — OQ-107): nền tảng video self-host trong nước ngay từ V1; LiveKit đang dùng để phát triển, chưa chốt chính thức (OQ-107) (VM cloud VN — A; on-prem — B) + TURN tự host; năng lực VM theo số cuộc gọi đồng thời (đề xuất cần duyệt, đo bằng kiểm thử tải) | ADR-019; mục 4.3, 5.1, 10.1 |
| DP-10 | Môi trường dev / CI / staging-UAT / prod tách biệt; dưới prod chỉ dùng **dữ liệu tổng hợp** (không PHI thật) | NFR-062, NFR-063; mục 9.5 |
| DP-11 | Ứng phó sự cố & thông báo vi phạm dữ liệu có runbook, đầu mối, sổ đăng ký sự cố (thời hạn thông báo — cần pháp chế xác minh) | NFR-018; mục 9.2 |
| DP-12 | Quản trị phát hành mobile & OTA: EAS Update có ký mã, chính sách `runtimeVersion`, phát hành theo giai đoạn + rollback; nội dung an toàn cần khoa ký; logic triage không nằm trong OTA; khóa ký store + APNs/FCM thuộc tài khoản đứng tên BV | NFR-066; FR-209; mục 9.7 |
| DP-13 | Quản lý bí mật & khóa: sổ đăng ký bí mật; KMS của nhà cung cấp nếu có, nếu không HashiCorp Vault/SOPS; khóa backup tách khỏi nhà cung cấp DR (đề xuất — CNTT BV chốt) | NFR-016; OQ-016; mục 10.5 |
| DP-14 | Runtime V1 = Docker Compose trên VM (restart policy, deploy cuốn chiếu 2 node sau LB có health gate); không Kubernetes, không auto-scale ở V1 | mục 4.3, 9.5 |

---

## 4. Phương án A — Cloud nội địa VN (VNG Cloud chính / FPT Cloud thay thế)

> Sơ đồ: [`docs/02-architecture/diagrams/03-deploy-cloud.html`](./diagrams/03-deploy-cloud.html).

### 4.1 Luồng mạng

Internet → **WAF/vLB** → `web` ×2 (Next.js standalone/container) + `api` ×2 (NestJS) → **vDB PostgreSQL HA** + **Redis/Valkey** + **vStorage S3** + **worker BullMQ** ×2 + **clamd** (quét virus); **AI qua `ai-extractor`** (**container riêng** — adapter trong private network, chỉ nhận kết nối từ worker) gọi **server OCR nội bộ BV** — **hệ thống ngoài** do CNTT BV vận hành — qua kênh riêng cloud ↔ BV (VPN site-to-site hoặc tương đương: chủ sở hữu, đường dự phòng, giám sát, mTLS — CNTT BV xác nhận, OQ-023; không có egress AI ra nước ngoài); mobile CI qua **EAS Build**; video qua **LiveKit self-host trên vServer VN** (SFU + TURN tích hợp, IP công khai, cổng mục 10.1; token do API cấp); push qua **Expo Push Service** (chuyển tiếp FCM/APNs) + **Web Push tự host** (worker gửi tới push service của trình duyệt); **SMS/Zalo ZNS** (egress, kênh dự phòng — nhà cung cấp CHƯA CHỌN); mọi egress từ private network (worker/api) ra Expo Push, push service trình duyệt, SMS/Zalo ZNS đi qua **proxy egress kiểm soát allowlist** (NAT gateway + proxy, HTTPS 443 — cấu hình chốt trong PR triển khai, review bởi Tech lead; WAF chỉ áp cho lưu lượng vào); DR: PITR + backup mã hóa ngoài nhà cung cấp; nhà cung cấp thứ hai / vùng thứ hai là khuyến nghị, chờ BGĐ (OQ-056). Mọi container chạy bằng **Docker Compose trên vServer** (DP-14).

### 4.2 Ánh xạ dịch vụ (chi tiết tại Phụ lục 12.2)

| Thành phần kiến trúc | VNG Cloud (chính) | FPT Cloud (thay thế tương đương) |
|---|---|---|
| Cân bằng tải + WAF | vLB + WAF/đối tác WAF tích hợp | FPT Cloud Load Balancer + WAF |
| Máy chủ web/api/worker | vServer (container/Docker) | FPT Cloud Server (VM/container) |
| AI trích xuất (ai-extractor) | **Container riêng** trên vServer (private network); gọi **server OCR nội bộ BV** (hệ thống ngoài) qua VPN site-to-site — **năng lực server OCR do CNTT BV xác nhận** (không thuê GPU) | Như VNG (VPN site-to-site FPT ↔ BV) |
| Quét virus | clamd (container) ×1 + mirror chữ ký freshclam (ưu tiên nội bộ) | Như VNG |
| Video (LiveKit self-host) | vServer có IP công khai cho LiveKit SFU + TURN (TURN/TLS 443, TURN/UDP 3478, ICE/TCP 7881, ICE/UDP 50000–60000) — **năng lực đề xuất cần duyệt** | FPT Cloud Server (cấu hình tương đương) |
| PostgreSQL 18 HA | vDB PostgreSQL (cluster 1 writer + N readers, HCM01/HAN01) | FPT Database Engine (PostgreSQL) |
| Redis/Valkey 8 | vCache (Redis) hoặc self-managed Valkey trên vServer | FPT Database Engine (Redis) |
| Lưu trữ tài liệu | vStorage (S3-compatible, presigned URL) | FPT Cloud Object Storage (S3-compatible) |
| Giám sát/cảnh báo | vMonitor + Prometheus/Grafana/Loki + GlitchTip tự host (đề xuất) | FPT Cloud Monitoring + Prometheus/Grafana/Loki + GlitchTip tự host |
| Bí mật/khóa | KMS của nhà cung cấp nếu có (cần xác minh), nếu không HashiCorp Vault/SOPS (mục 10.5) | Như VNG |
| CI/CD mobile | EAS Build/Update (Expo) | EAS Build/Update (giữ nguyên — cloud nước ngoài, đánh giá xuyên biên giới) |

### 4.3 Sizing đề xuất (đề xuất cần duyệt)

web ×2, api ×2 (stateless; thêm node thủ công khi số liệu chứng minh cần — không auto-scale ở V1), worker ×2 (hai máy khác nhau — đề xuất, chờ CNTT BV + BGĐ; HZ-52), `ai-extractor` ×1 (container riêng — không cần GPU phía cloud; năng lực OCR nằm ở **server OCR nội bộ BV, do CNTT BV xác nhận**), clamd ×1 (~1–2 GB RAM/tiến trình — đề xuất), **LiveKit server ×1 + TURN tích hợp** trên vServer IP công khai (năng lực theo số cuộc gọi 1:1 đồng thời và băng thông — **đề xuất cần duyệt**, xác định bằng kiểm thử tải; nhiều node thì cần Redis/Valkey cho LiveKit — chốt trong PR triển khai, review bởi Tech lead), PostgreSQL HA (1 writer + 1 reader dự phòng), Valkey 8 (1 node + replica; failover **vCache managed hoặc sentinel tự quản** — chốt trong PR triển khai, review bởi Tech lead; **bật AOF + `maxmemory-policy noeviction`** cho queue BullMQ — nếu dùng vCache managed phải xác minh cho cấu hình được), vStorage bucket private. Runtime: Docker Compose trên vServer, restart policy, deploy cuốn chiếu qua 2 node sau vLB có health gate (DP-14). Căn cứ quy mô 2.000 bệnh nhân / 100 nhân viên đồng thời (NFR-006 — đề xuất cần duyệt) và mô hình tải ở mục 8.2. Đây là **trần đề xuất**; right-sizing theo số liệu thật của khoa (mục 3.1).

### 4.4 Backup & DR

**PITR/WAL** của vDB cho RPO theo NFR-017 (xác minh VNG vDB/FPT hỗ trợ PITR, OQ-015) + backup tự động hằng ngày (vDB snapshot + vStorage versioning); bản sao logic/basebackup **mã hóa** (khóa riêng, mục 10.2) đẩy sang object storage nội địa **ngoài nhà cung cấp chính**; RTO theo NFR-017 (xem ghi chú xung đột mục 3.1). **Nhà cung cấp/vùng thứ hai làm DR site = khuyến nghị, chờ BGĐ** (OQ-056) — lưu ý dịch vụ managed thường không cho replication chéo nhà cung cấp, cần xác minh. Diễn tập khôi phục đo theo RTO (đề xuất hằng quý — CNTT BV chốt).

### 4.5 Chi phí — cần báo giá chính thức

Cấu phần tính phí (không nêu giá): vServer ×4-6 (+ `ai-extractor`, clamd, giám sát/log), vDB HA ×1, vCache ×1, vStorage dung lượng + request, vLB ×1, vMonitor, băng thông Internet; **môi trường staging**; KMS hoặc VM cho Vault; lưu trữ backup ngoài nhà cung cấp; **vServer cho LiveKit + TURN** (IP công khai, băng thông media — **cần báo giá**); **VPN site-to-site cloud ↔ BV** cho ai-extractor gọi server OCR nội bộ; EAS Build (gói Expo); SMS/Zalo ZNS (theo tin, nhà cung cấp chưa chọn).

![Sơ đồ triển khai — Phương án A Cloud nội địa VN (bản tương tác: architecture/03-deploy-cloud.html)](diagrams/03-deploy-cloud.png)

---

## 5. Phương án B — On-prem tại bệnh viện

> Sơ đồ: [`docs/02-architecture/diagrams/04-deploy-onprem.html`](./diagrams/04-deploy-onprem.html).

### 5.1 Topology 3 vùng mạng

| Vùng | Thành phần | Chức năng |
|---|---|---|
| **DMZ** | Firewall/WAF + reverse proxy nginx; **LiveKit SFU + TURN self-host (V1)** — IP công khai, cổng mục 10.1 | Cửa vào Internet; TLS terminate; lọc lưu lượng; media video chỉ chấp nhận token do API cấp |
| **Vùng ứng dụng** | web ×2, api ×2, worker ×2 (hai máy khác nhau — đề xuất, chờ CNTT BV + BGĐ; HZ-52), **`ai-extractor` (container riêng — adapter gọi server OCR nội bộ BV, năng lực server do CNTT BV xác nhận)**, clamd, Web Push tự host, **upload gateway** (nhận upload presigned POST policy), monitoring (Prometheus/Grafana/Loki + GlitchTip) — chạy Docker Compose trên VM | Chạy dịch vụ; ai-extractor giao tiếp nội bộ với worker và server OCR nội bộ BV (HTTP/gRPC); chỉ nói chuyện với vùng dữ liệu qua cổng hẹp |
| **Vùng dữ liệu** | PostgreSQL Patroni ×3 + **DCS etcd ×3** (hoặc Patroni 3.x RAFT — lựa chọn chốt trong PR triển khai, review bởi Tech lead), Valkey sentinel ×3 (AOF + `noeviction`), MinIO ×3 + **LB endpoint MinIO** (upload gateway ở vùng ứng dụng hoặc LB riêng trong vùng dữ liệu — chốt trong PR triển khai, review bởi Tech lead), backup NAS/tape | Dữ liệu lâm sàng; không lộ ra DMZ; chỉ nhận kết nối từ vùng ứng dụng qua cổng hẹp |
| **Hệ thống ngoài (mạng BV)** | **Server OCR nội bộ BV** — CNTT BV vận hành (hệ thống ngoài thứ 11 trong C4/deployment) | `ai-extractor` gọi trực tiếp trong mạng BV qua cổng hẹp (B); ở A đi qua VPN site-to-site cloud ↔ BV |

> Vị trí thành phần vận hành: **monitoring đặt ở vùng ứng dụng** (tránh mở thêm mặt tấn công vào vùng dữ liệu — khớp sơ đồ D4); **backup giữ ở vùng dữ liệu** vì kết nối trực tiếp nguồn dữ liệu (Patroni/MinIO) qua kênh quản trị hẹp. Prometheus ở vùng ứng dụng scrape exporter ở vùng dữ liệu → liệt kê cổng scrape trong ma trận luồng giữa vùng — chốt trong PR triển khai, review bởi Tech lead. **LiveKit SFU + TURN đặt ở DMZ** (cổng media công khai), chỉ đường signalling/webhook vào vùng ứng dụng.

### 5.2 Thành phần phụ trợ

Backup **NAS + tape 3-2-1**; UPS + máy phát điện; **VPN** cho vận hành từ xa; giám sát Prometheus/Grafana nội bộ.

### 5.3 Ghi chú quan trọng (egress Phương án B)

Expo Push Service vẫn là dịch vụ cloud nước ngoài (không self-host được) và chuyển tiếp qua **FCM (Google) / APNs (Apple)** — phải làm đánh giá chuyển dữ liệu xuyên biên giới ngay cả khi chọn on-prem; Web Push tự host nằm trong vùng ứng dụng nhưng thông báo được giao qua **push service của trình duyệt** (FCM/Apple/Mozilla) — cũng thuộc danh sách đánh giá; **LiveKit self-host on-prem ngay từ V1** (DMZ) — không dùng LiveKit Cloud. **Chính sách egress Phương án B:** mọi đường ra Internet của vùng ứng dụng (Expo Push, push service trình duyệt, SMS/Zalo ZNS; runner CI/CD nội bộ: GitHub, npm registry, container registry, EAS — mục 10.3) đi qua **proxy kiểm soát với allowlist đích đã đánh giá xuyên biên giới** — cổng/giao thức (HTTPS 443) chốt trong PR triển khai, review bởi Tech lead; ai-extractor nằm trong vùng ứng dụng, chỉ giao tiếp nội bộ với worker và server OCR nội bộ BV (HTTP/gRPC) — **không có egress AI ra Internet**; vùng dữ liệu không có kết nối trực tiếp ra Internet.

### 5.4 Yêu cầu đội ngũ vận hành

- Trực xử lý cảnh báo lâm sàng "Nguy hiểm" 24/7 = **nhân viên y tế trực** (web/app) — không phải IT; cảnh báo chưa ack quá T phút leo thang theo chuỗi lâm sàng FR-1207 (người phụ trách → bác sĩ trực → trưởng khoa; T, lịch trực, chủ sở hữu ngoài giờ chờ khoa + BGĐ chốt). IT chỉ nhận cảnh báo hạ tầng (queue/outbox nghẽn, service lỗi) — không nhận cảnh báo lâm sàng.
- Ứng phó sự cố an ninh / vi phạm dữ liệu (NFR-018): đầu mối CNTT BV + pháp chế + nhà cung cấp theo runbook mục 9.2; thời hạn thông báo — cần pháp chế xác minh.
- Hạ tầng 24/7 = mô hình **on-call luân phiên** của nhóm CNTT BV, tối thiểu **≥ 4–5 người** (đề xuất cần duyệt) hoặc thuê dịch vụ giám sát — phụ trách Patroni/Valkey/MinIO, backup/DR diễn tập, vá lỗ hổng. Đồng bộ với ma trận nhân sự vận hành (mục 8.4) và mục 9.

### 5.5 DR site

WAL archive cho PITR (RPO theo NFR-017 — OQ-014) + NAS/tape 3-2-1 là mức tối thiểu; **phòng máy thứ hai** (tòa nhà/vùng khác của BV) với bản sao PostgreSQL + object storage là **khuyến nghị, chờ BGĐ** (OQ-056); RTO theo NFR-017 (xem ghi chú xung đột mục 3.1).

![Sơ đồ triển khai — Phương án B On-prem tại bệnh viện (bản tương tác: architecture/04-deploy-onprem.html)](diagrams/04-deploy-onprem.png)

---

## 6. Phương án C — Hybrid (khuyến nghị lộ trình)

| Bước | Nội dung | Đánh đổi |
|---|---|---|
| **C1 — MVP trên cloud nội địa VN** | Triển khai Phương án A (VNG/FPT); dữ liệu + lưu trữ nội địa ngay từ đầu; LiveKit self-host + TURN trên vServer VN; ai-extractor (adapter) gọi server OCR nội bộ BV | Nhanh nhất, chi phí opex; vẫn phụ thuộc quy trình chứng nhận cloud của BV; thêm công vận hành SFU/TURN; push/EAS là vendor nước ngoài → làm trọn bộ đánh giá xuyên biên giới |
| **C2 — Đưa dịch vụ nhạy cảm về hạ tầng BV** | Chuyển LiveKit từ vServer về on-prem (nếu BV muốn); chuyển lưu trữ lâu dài về hạ tầng BV kiểm soát (MinIO hoặc vStorage giữ nhưng tăng kiểm soát khóa) | Tăng kiểm soát lưu trữ; thêm công vận hành storage |
| **C3 — Dần chuyển on-prem theo chủ trương BV** | Chạy song song rồi cắt chuyển PostgreSQL/queue/storage về hạ tầng BV (Patroni/Valkey/MinIO) | Kiểm soát tuyệt đối; capex + đội ngũ 24/7; thời điểm quyết định phụ thuộc chủ trương BV (không ấn định mốc) |

> Khuyến nghị chọn phương án: xem mục 7.6.

---

## 7. Ma trận so sánh A / B / C (14 tiêu chí)

### 7.1 Ma trận 14 tiêu chí

| # | Tiêu chí | A — Cloud nội địa VN | B — On-prem tại BV | C — Hybrid (khuyến nghị) |
|---|---|---|---|---|
| 1 | Tuân thủ dữ liệu nội địa | Tốt (DB/storage tại VN; cần DPA với nhà cung cấp cloud VN) | Tốt nhất (dữ liệu không rời BV) | Tốt ngay từ C1, tiến tới tốt nhất |
| 2 | Xuyên biên giới | Chỉ push (Expo + FCM/APNs, push service trình duyệt)/EAS — đánh giá từng vendor (AI nội bộ BV, video self-host — không egress) | Như A (Expo Push + FCM/APNs, push service trình duyệt, EAS Build/Update) | Như A |
| 3 | Kiểm soát | Trung bình (hợp đồng + SLA nhà cung cấp) | Tuyệt đối | Tăng dần theo bước |
| 4 | Bảo mật | Tốt (WAF/vLB, TLS, quản lý khóa nhà cung cấp) | Cao nhất (tự quản toàn tuyến) | Tốt, cải thiện theo bước |
| 5 | HA/DR | Tốt (HA managed + PITR; vùng/NCC thứ hai khuyến nghị, chờ BGĐ) | Tự xây (Patroni ×3, DR site riêng) | Kế thừa HA cloud ở C1, tự chủ ở C3 |
| 6 | Chi phí (capex/opex) | Chủ yếu opex (cần báo giá chính thức) | Capex lớn (máy chủ, mạng, UPS, phòng máy) + nhân sự | Opex ở C1, capex tăng dần ở C3 |
| 7 | Đội ngũ vận hành | Nhẹ (nhà cung cấp vận hành nền) | Nặng (24/7, Patroni/Valkey/MinIO/backup) | Tăng dần, đào tạo theo lộ trình |
| 8 | Tốc độ triển khai | Nhanh nhất (vài tuần - vài tháng, tùy phê duyệt) | Chậm nhất (đấu thầu hạ tầng, lắp đặt) | Nhanh ở C1, các bước sau theo kế hoạch |
| 9 | Co giãn | Tốt (thêm vServer/vDB reader nhanh khi số liệu chứng minh cần — V1 không auto-scale) | Hạn chế (phần cứng cố định) | Tốt ở C1; C3 theo quy mô phần cứng |
| 10 | Chuẩn y tế / audit | Phụ thuộc chứng chỉ nhà cung cấp (phải kiểm chứng) | Tự kiểm soát, dễ đáp ứng audit BV | Kết hợp, đánh giá theo từng giai đoạn |
| 11 | Rủi ro nhà cung cấp | Trung bình (khóa vào 1 NCC VN; giảm nhẹ bằng FPT thay thế + S3-compatible) | Thấp (tự chủ) | Thấp dần theo lộ trình |
| 12 | Lộ trình self-host | Giữ nguyên dịch vụ managed (video đã self-host trên vServer) | Đã self-host (trừ Expo Push/FCM/APNs, push service trình duyệt, EAS Build/Update) | Chính là mục tiêu của lộ trình |
| 13 | Khả năng hoạt động khi mất Internet | Web/admin phụ thuộc đường truyền; app vẫn ghi offline (**NFR-033 — đề xuất cần duyệt**) | Cục bộ mạng LAN vẫn chạy nội bộ | App offline (**NFR-033 — đề xuất cần duyệt**) + kênh dự phòng SMS/Zalo khi chốt nhà cung cấp (trước đó: điều dưỡng trực gọi điện thủ công) |
| 14 | Trách nhiệm pháp lý (DPA) | Ký DPA với NCC cloud VN + vendor nước ngoài | Chỉ còn vendor nước ngoài (Expo Push + FCM/APNs, push service trình duyệt, EAS Build/Update); AI dùng server OCR nội bộ BV — không cần DPA vendor AI | Như A ở C1, giảm dần |

### 7.2 Điều kiện chốt phương án

(1) BV xác nhận chủ trương dùng cloud nhà cung cấp VN; (2) ban pháp chế hoàn tất đánh giá xuyên biên giới cho Expo Push (+ FCM/APNs), push service trình duyệt, EAS; (3) ngân sách được phê duyệt (cần báo giá chính thức); (4) kế hoạch đội ngũ vận hành cho C2/C3 (mục 9).

### 7.3 Trọng số 14 tiêu chí (đề xuất cần duyệt — tổng 100%)

Tuân thủ dữ liệu nội địa 12% · Xuyên biên giới 8% · Kiểm soát 6% · Bảo mật 8% · HA/DR 8% · Chi phí 12% · Đội ngũ vận hành 10% · Tốc độ triển khai 6% · Co giãn 4% · Chuẩn y tế/audit 6% · Rủi ro nhà cung cấp 6% · Lộ trình self-host 6% · Hoạt động khi mất Internet 4% · Trách nhiệm pháp lý (DPA) 4%. Tiêu chí 13 phụ thuộc **NFR-033 (đề xuất cần duyệt)** — nếu khoa chốt "V1 không hỗ trợ ghi offline" thì đánh giá lại tiêu chí 13.

### 7.4 Tiêu chí kích hoạt C2/C3 (đề xuất cần duyệt)

(1) BV muốn chuyển LiveKit từ vServer VN về on-prem (BV chốt); (2) ban pháp chế chốt yêu cầu lưu trữ/kiểm soát khóa tại hạ tầng BV; (3) storage vượt mốc Y TB (đề xuất cần duyệt); (4) BV có đội vận hành đạt ma trận kỹ năng mục 9. Theo chủ trương BV (không ấn định mốc cứng).

### 7.5 Phân tích độ nhạy theo kịch bản pháp lý/ngân sách

Video đã self-host trong nước từ V1 nên không phụ thuộc kết luận xuyên biên giới; rủi ro chuyển sang **năng lực vận hành LiveKit/TURN** — nếu VM/kết nối không đạt chất lượng hoặc khi sự cố, **fallback = khám trực tiếp hoặc gọi điện thoại** (ARCHITECTURE.md mục 5.2 (e) — bước dự phòng #6); nếu BV **không có đội vận hành** đạt ma trận mục 9 → B không khả thi ở C3, khuyến nghị giữ C1 + thuê dịch vụ giám sát; nếu ngân sách capex bị giới hạn → B bị loại, ưu tiên A/C.

### 7.6 Khuyến nghị

Chọn **Phương án C** — bắt đầu bằng C1 (đã gồm LiveKit self-host trên vServer VN), đánh giá C2 theo tiêu chí mục 7.4, và chỉ tiến C3 khi BV có chủ trương + đội ngũ vận hành sẵn sàng.

---

## 8. Capacity, sizing & TCO

### 8.1 Bảng mục tiêu số (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 9.1 — giữ nguyên facts NFR — số mới ghi "đề xuất cần duyệt")

| Chỉ tiêu | Giá trị | Trạng thái |
|---|---|---|
| API thường | p95 < 300 ms, p99 < 1 s (trừ upload/AI) | đề xuất cần duyệt (NFR-003) |
| Web LCP | < 2,5 s (trang chính) | đề xuất cần duyệt (NFR-004) |
| AI trích xuất | SLA < 30 s/trang — chốt cùng SLA server OCR nội bộ BV (CNTT BV xác nhận; OQ-023) | đề xuất cần duyệt (NFR-005) |
| Hằng số bảo mật/thời gian | Giới hạn tệp upload, rate limit AI, thời hạn presigned URL, TTL token video, MFA challenge, lời mời nhân viên, thời gian lưu log runtime — **theo SRS Phụ lục 6.8** (nguồn duy nhất, không chép lại) | SRS Phụ lục 6.8 (NFR-002, NFR-007) |
| Presigned URL | Upload bằng **presigned POST policy** (`content-length-range` + `Content-Type`) / GET; magic bytes kiểm tra ở server sau upload; tài liệu chưa scan sạch không xem/tải được | POST policy theo audit vòng 1 (E12); thời hạn theo SRS 6.8 |
| Quy mô | 2.000 bệnh nhân, 100 nhân viên đồng thời | đề xuất cần duyệt (NFR-006) |
| RPO / RTO | Theo NFR-017 (PITR; giá trị và ghi chú xung đột RTO — mục 3.1) | đề xuất cần duyệt (NFR-017) — CNTT BV + BGĐ (OQ-014, OQ-015) |
| Lưu audit | ≥ 10 năm (chỉ `audit_events`) | đề xuất cần duyệt (NFR-017) |
| Khả dụng (uptime) | Theo NFR-034 — 24/7 có dịch vụ trực thuê ngoài, hoặc giờ hành chính + best-effort ngoài giờ (NFR-034) | chờ BGĐ (OQ-048) |
| Khả năng truy cập | WCAG 2.2 AA; chạm ≥ 44×44; chữ ≥ 13px | Chốt (NFR-020/021) |
| Trải nghiệm | Optimistic UI + rollback; tiếng Việt đầy đủ dấu; tabular-nums; dấu phẩy thập phân | Chốt (NFR-001/030/040) |
| Quyền riêng tư | Không PHI trong push/log/audit | Chốt (NFR-012/FR-1204) |

### 8.2 Capacity planning (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 9.2 — ước lượng — giả định cần khoa xác nhận)

**Mô hình tải giả định (cần khoa xác nhận):**

| Tham số | Giả định | Dẫn xuất |
|---|---|---|
| Tải API đỉnh | 100 nhân viên đồng thời (NFR-006 — đề xuất cần duyệt), RPS đỉnh **10–15 RPS** (đề xuất cần duyệt) | api ×2 stateless đủ dư địa; cảnh báo dung lượng khi CPU > 70% kéo dài → thêm node thủ công |
| Tài liệu/ngày | 2.000 BN × ~100 tài liệu/BN/năm ≈ 550 tài liệu/ngày | Queue scan virus + AI xử lý trong ngày |
| Job push/AI/giờ | Tải AI thực ≈ 550 tài liệu/ngày (dòng trên) × hệ số cao điểm (đề xuất cần duyệt); rate limit AI (SRS Phụ lục 6.8) × 100 nhân viên chỉ là **trần bảo vệ**, không dùng để sizing; push theo sự kiện | Worker ×1-2 co giãn theo độ sâu queue |
| Inference AI (OCR) | **Server OCR nội bộ BV — năng lực do CNTT BV xác nhận**; tải gửi tới server ≈ 550 tài liệu/ngày × số trang/tài liệu × hệ số cao điểm (giả định cần khoa/CNTT xác nhận), đối chiếu SLA < 30 s/trang (NFR-005); `ai-extractor` là container adapter riêng, không cần GPU | Chốt sau OQ-023 |
| Video LiveKit self-host | Số cuộc gọi 1:1 đồng thời giờ cao điểm + băng thông/cuộc gọi — giả định cần khoa xác nhận | VM LiveKit + TURN sizing bằng kiểm thử tải (đề xuất cần duyệt) |
| IOPS DB | Đọc/ghi chủ yếu theo request API + audit (audit chiếm phần lớn khối lượng ghi) | vDB HA (1 writer + 1 reader); Patroni ×3 (B) |

- **Số tệp/năm (giả định cần khoa xác nhận):** 2.000 BN × ~100 tài liệu/BN/năm (ảnh/PDF xét nghiệm, siêu âm, nội soi — con số giả định) ≈ 200.000 tệp/năm.
- **Dung lượng — 2 kịch bản (đề xuất cần duyệt):** tệp trung bình ~2 MB sau nén (ảnh 0,3–0,8 MB/trang; PDF tới giới hạn upload SRS 6.8 — giả định) → ≈ 400 GB/năm thô.

Hệ số sao chép: backup 3-2-1 yêu cầu **≥ 3 bản** (1 bản chính + 2 bản sao, 1 bản ngoài vùng/tòa nhà) → dung lượng kèm backup ≈ dữ liệu gốc × 3 (chưa tính versioning/snapshot giữ lịch sử — cộng thêm theo chính sách giữ phiên bản, chốt trong PR triển khai, review bởi Tech lead).

| Kịch bản lưu trữ | Thời hạn | Dữ liệu gốc (400 GB/năm) | Kèm backup 3-2-1 (× 3 bản) | Dùng khi |
|---|---|---|---|---|
| (a) Ngắn hạn | 3–5 năm | ≈ **1,2–2,0 TB** | ≈ **3,6–6,0 TB** | Giả định trần cho tài liệu y khoa — đề xuất cần duyệt |
| (b) Dài hạn | 10–20 năm (audit ≥ 10 năm + hồ sơ bệnh án theo Luật KBCB 15/2023/QH15) | ≈ **4–8 TB** | ≈ **12–24 TB** | Pháp chế chốt thời hạn lưu trữ (OQ-055) |

> Bản chính (primary storage) chỉ cần dung lượng cột "dữ liệu gốc"; hai bản sao còn lại có thể nằm trên phương tiện rẻ hơn (vùng/NCC thứ hai, NAS/tape). Khi chưa có quyết định pháp chế, lập ngân sách theo kịch bản (b); con số cụ thể ghi "đề xuất cần duyệt — khoa/pháp chế xác nhận".

- **Database:** dữ liệu quan hệ (hồ sơ, tin nhắn, lịch hẹn, audit) quy mô **chục GB** cho 2.000 BN trong 5 năm (ước lượng); JSONB tài liệu metadata nhỏ gọn; audit chiếm phần lớn khối lượng ghi.
- **Queue/AI:** sizing theo tải thực (~550 tài liệu/ngày × hệ số cao điểm — đề xuất cần duyệt); rate limit AI (SRS Phụ lục 6.8, NFR-002) chỉ là trần, không phải tải thiết kế; worker + container `ai-extractor` mở rộng (thủ công) theo độ sâu queue; năng lực OCR do server OCR nội bộ BV quyết định (CNTT BV xác nhận).
- **Hạ tầng gợi ý:** khớp sizing Phương án A (mục 4.3) — web ×2, api ×2, worker ×2 (hai máy khác nhau — đề xuất, chờ CNTT BV + BGĐ; HZ-52), `ai-extractor` ×1, clamd ×1, DB HA, LiveKit + TURN ×1 (đề xuất cần duyệt).
- **Right-sizing (đề xuất):** con số 100 nhân viên đồng thời và ~100 tài liệu/BN/năm chưa kiểm chứng; khoa cung cấp số liệu thật (BN đang theo dõi, số nhân viên, số tài liệu/tháng, số cuộc gọi video/tuần) trước khi chốt HA/DR. Phương án tối thiểu đề xuất cho V1: một vùng managed + PITR + backup ngoài site nội địa; HA mọi lớp và DR khác nhà cung cấp bật khi số liệu chứng minh cần — chờ khoa + CNTT BV.

### 8.3 Khung TCO 3 năm (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 6.4 — ước lượng tương đối — không nêu giá, cần báo giá chính thức)

| Hạng mục | A — Cloud nội địa | B — On-prem | C — Hybrid |
|---|---|---|---|
| Capex hạ tầng (máy chủ, mạng, UPS, phòng máy) | Gần như không | Cao (đấu thầu, lắp đặt) | Thấp ở C1 → tăng dần ở C3 |
| Opex dịch vụ cloud (server, DB, storage, LB) | Cao, theo dùng | Không (tự vận hành) | Cao ở C1 → giảm dần |
| Nhân sự vận hành | Thấp (managed) | Cao nhất (on-call 24/7, ≥ 4–5 người) | Tăng dần theo giai đoạn |
| Push/EAS (vendor ngoài) | Như nhau ở cả 3 phương án (Expo Push, EAS) | Như A | Như A |
| Video LiveKit self-host + TURN | vServer IP công khai + băng thông media — **cần báo giá** | Máy chủ trong DMZ + băng thông Internet BV — **cần báo giá** | Như A ở C1; theo C2 |
| AI trích xuất (adapter → server OCR nội bộ BV) | Không thuê GPU; chi phí kênh VPN cloud ↔ BV — **cần báo giá** | Không phát sinh hạ tầng mới (server OCR BV đã có — CNTT BV xác nhận năng lực) | Như A ở C1 |
| DR / sao lưu | PITR + backup mã hóa ngoài nhà cung cấp; vùng/NCC thứ hai khuyến nghị, chờ BGĐ (OQ-056) | NAS/tape; phòng máy thứ hai khuyến nghị, chờ BGĐ | Theo giai đoạn |
| Môi trường staging/UAT | VM thu nhỏ + DB/storage riêng — **cần báo giá** | Máy chủ/VM riêng | Như A ở C1 |
| Giám sát, log, crash reporting (Prometheus/Grafana/Loki + GlitchTip tự host) | VM + dung lượng log theo thời hạn lưu SRS 6.8 — **cần báo giá** | VM nội bộ + lưu trữ | Như A ở C1 |
| Quản lý bí mật (KMS nhà cung cấp hoặc Vault/SOPS) | Theo dịch vụ KMS hoặc VM Vault — **cần báo giá** | VM Vault/HSM nội bộ (nếu có) | Như A ở C1 |
| Tên miền, DNS, chứng chỉ TLS | Phí tên miền/chứng chỉ (nếu không dùng chứng chỉ miễn phí) | Như A | Như A |
| CI/CD (GitHub, runner, container registry) | Gói GitHub + runner/registry nội địa (đề xuất) — **cần báo giá** | Runner nội bộ BV | Như A |
| Tài khoản Apple Developer (tổ chức, cần D-U-N-S) + Google Play — đứng tên BV | Phí tài khoản theo nhà cung cấp | Như A | Như A |
| Pentest/đánh giá ATTT độc lập | **Cần báo giá** (trước M8) | Như A | Như A |
| Dịch vụ giám sát/trực 24/7 thuê ngoài (nếu BGĐ chọn phương án (b) — OQ-048) | **Cần báo giá** | Như A | Như A |
| SMS brandname/Zalo ZNS (OTP + kênh dự phòng) | Theo tin, nhà cung cấp chưa chọn (OQ-006) | Như A | Như A |
| Đào tạo + helpdesk cho gia đình | Nhân sự khoa/CNTT BV hoặc thuê ngoài — chờ OQ-047 | Như A | Như A |

### 8.4 Ma trận nhân sự vận hành (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 6.4 — đề xuất cần duyệt)

| Phương án | Số người đề xuất | Kỹ năng | Ca trực |
|---|---|---|---|
| A | 1 người CNTT BV kiêm nhiệm (managed nền) | vDB/vCache/vStorage qua console; LiveKit/TURN trên vServer; backup; giám sát | Giờ hành chính + on-call |
| B | ≥ 4–5 người CNTT BV (đề xuất cần duyệt) | Patroni, Valkey sentinel, MinIO, nginx/upload gateway, LiveKit/TURN, backup/DR (ma trận kỹ năng mục 9.1) | On-call luân phiên 24/7 |
| C | Tăng dần 1 → 4–5 theo bước C1→C3 | Đào tạo theo lộ trình (mục 9) | Theo giai đoạn |
| Tích hợp OCR (cả 3 phương án) | Đầu mối CNTT BV quản lý server OCR nội bộ (đã có) | Giám sát độ chính xác/SLA server OCR, phiên bản model (BV quản lý), hợp đồng API với adapter (NFR-071) | Theo giờ vận hành server OCR của BV |

> **Lưu ý khớp mục tiêu — trình BGĐ quyết (OQ-048, chưa quyết):** uptime 24/7 theo NFR-034 và cấp độ ATTT 3 không khớp với 1 người kiêm nhiệm ở Phương án A (vẫn còn api/worker/LiveKit/Valkey cần người trực). Hai phương án: **(a)** mục tiêu NFR-034 trong giờ hành chính + best-effort ngoài giờ, kèm quy trình thủ công khi sự cố (khám trực tiếp / gọi điện); **(b)** thuê **dịch vụ giám sát/trực 24/7** (dòng TCO mục 8.3) để giữ mục tiêu NFR-034 24/7. Cả hai cần lịch trực IT + đầu mối leo thang và công cụ paging (OQ-049); đối chiếu yêu cầu nhân sự của cấp độ 3. Cảnh báo lâm sàng ngoài giờ vẫn đi chuỗi nhân viên y tế trực (FR-1207), không phụ thuộc phương án IT.

### 8.5 Kế hoạch & nguồn lực (đề xuất — chờ nhà thầu/BGĐ, OQ-001)

Phạm vi và tiêu chí exit từng milestone lấy theo **BRD 13.2 (bản 2.7)** — bảng dưới chỉ bổ sung nguồn lực và phụ thuộc hạ tầng; khi lệch, BRD 13.2 là chuẩn.

**Đội dự án cốt lõi — có mặt từ M1 (đề xuất, chờ nhà thầu/BGĐ — OQ-001):**

| Vai trò | Số lượng đề xuất | Ghi chú |
|---|---|---|
| Tech lead | 1 | Chịu trách nhiệm kiến trúc, review PR triển khai (contract-first), spike M1 |
| Backend | ≥ 2 | NestJS, DB, queue, tích hợp OCR/LiveKit |
| Web frontend | ≥ 1 | Next.js + BFF |
| Mobile | ≥ 1 | Expo, push, OTA (NFR-066) |
| DevOps | 1 (có thể bán thời gian) | CI/CD, Docker Compose/VM, staging, giám sát, bí mật |
| QA | 1 | Kiểm thử theo TEST-STRATEGY |
| PO/PM | Bán thời gian | Backlog, DoR/DoD, sổ câu hỏi mở |
| Trưởng khoa (an toàn lâm sàng) | Khoa | Hazard log, ký nội dung an toàn/OTA |
| Đầu mối CNTT BV | Bán thời gian | Hạ tầng, VPN/OCR, ATTT |

**Sprint 0 (trước M1):** commit baseline + tag bản tài liệu đem ký; chốt đội; dựng backlog + Definition of Ready/Done (OQ-002); gửi yêu cầu chính thức spec API server OCR nội bộ (OQ-009); chọn vendor SMS và **nộp hồ sơ SMS brandname** (OQ-006); khởi động thủ tục tài khoản Apple (D-U-N-S)/Google Play đứng tên BV và chốt bundle ID.

| Milestone (BRD 13.2) | Nguồn lực bổ sung ngoài đội cốt lõi (đề xuất) | Phụ thuộc hạ tầng / vận hành | Liên kết ADR/RK |
|---|---|---|---|
| M1 — Nền tảng: repo/CI, Docker Compose local, contracts + DB/migration + khung xác thực nhân viên, spike OCR + spike BullMQ backend PostgreSQL | CNTT BV (spec + môi trường thử server OCR) | Repo có remote GitHub `origin` do chủ repo cấu hình (repo để public (quyết định chủ dự án 2026-12-24); chủ repo tự push `main`); kiểm tra `pnpm typecheck && pnpm test && pnpm lint` chạy local trước mỗi commit; CI ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)) chưa bật — remote đích dài hạn và bật CI còn mở (OQ-060); staging chỉ dựng khi chốt phương án hạ tầng (OQ-012) | ADR-001/002/003/008; RK-07 |
| M2 — Xác thực & phân quyền | — | **SMS brandname sẵn sàng cho OTP** (cần trước M2 — OQ-006); staging dựng khi đã chốt OQ-012 | ADR-004; ADR-010 |
| M3 — Upload + AI chuỗi cổng + nhập tay (FR-408) | Pháp chế (đồng ý `aiReading`) + CNTT BV (server OCR + VPN) | clamd + `ai-extractor` trên staging; VPN cloud ↔ BV (A) | ADR-006/008/015; RK-01 |
| M4 — Nền tảng video self-host (VM/DMZ + TURN; đang dùng LiveKit, chờ OQ-107) | CNTT BV (VM, cổng, chứng chỉ TURN/TLS) | Phê duyệt mở cổng UDP/TCP + domain trước kiểm thoát staging (OQ-028) | ADR-019; RK-01 |
| M5 — Push + kênh dự phòng + leo thang FR-1207 | Khoa (giá trị T, lịch trực — OQ-032) | Tài khoản APNs/FCM đứng tên BV; vendor SMS/ZNS | ADR-008/012; RK-06 |
| M6 — Ký duyệt lâm sàng & pháp lý | Khoa + pháp chế + CNTT BV | Hồ sơ ATTT lập song song từ M3 | RK-08/RK-09; ARCHITECTURE.md mục 8.5 |
| M7 — UAT + ký duyệt lâm sàng | Khoa | Staging dữ liệu tổng hợp; bản mobile phân phối thử (TestFlight/internal testing — cần tài khoản store BV) | Chờ kế hoạch dự án |
| M8 — Thí điểm (pilot) **dùng dữ liệu thật** | Khoa + CNTT BV + helpdesk | Mọi điều kiện dữ liệu thật trong checklist dưới phải xong **trước M8** | Chờ kế hoạch dự án |
| M9 — Go-live | BGĐ + khoa + CNTT BV + bên nhận bàn giao vận hành | Checklist dưới đây | Chờ kế hoạch dự án |

**Checklist điều kiện go-live (mọi mục cần người chịu trách nhiệm và ngày — chờ kế hoạch dự án; cột "Cần trước" là mốc muộn nhất):**

| # | Điều kiện | Chịu trách nhiệm (đề xuất) | Cần trước |
|---|---|---|---|
| 1 | Đấu thầu/hợp đồng hạ tầng cloud/dịch vụ/phần cứng + DPA với nhà cung cấp | BGĐ + CNTT BV + pháp chế | M7 (staging) / M8 (prod) |
| 2 | Hồ sơ ATTT **cấp độ 3** được phê duyệt (cấp độ chốt trước M2 — OQ-013) | CNTT BV | M8 |
| 3 | Pentest/đánh giá ATTT độc lập đạt, lỗi nghiêm trọng đã đóng | CNTT BV + nhà thầu | M8 |
| 4 | Tài khoản Apple App Store (tổ chức — cần **D-U-N-S**, khởi động ở Sprint 0) / Google Play **đứng tên BV**; tài khoản EAS do BV giữ; bundle ID chốt | BV (pháp nhân) + nhóm dự án | M7 |
| 5 | Đăng ký SMS brandname (+ Zalo OA nếu chọn) — phụ thuộc OTP FR-1005 | CNTT BV + pháp chế | **M2** |
| 6 | Số điện thoại trực thật thay placeholder "Gọi khoa ngay"; thông điệp "Khoa sẽ xem trong ngày" khớp SLA FR-1207/giờ trực | Khoa | M8 |
| 7 | DPIA hoàn tất (NFR-076) + đánh giá xuyên biên giới cho Expo Push/FCM/APNs, push service trình duyệt, EAS, GitHub (OQ-031) | Pháp chế | M8 (đánh giá vendor push: trước M5) |
| 8 | Hazard log ký bởi Trưởng khoa (`docs/04-quality/HAZARD-LOG.md`); bộ luật triage được ký duyệt | Khoa | M8 |
| 9 | Đào tạo nhân viên khoa + tài liệu hướng dẫn gia đình | Khoa + nhóm dự án | M8 |
| 10 | Helpdesk cho gia đình (khóa OTP, xác minh liên kết, hỗ trợ app) có kênh và giờ hỗ trợ | CNTT BV + khoa | M8 |
| 11 | Bên nhận bàn giao vận hành xác định, ký biên bản (mục 9.4) | BGĐ + CNTT BV | M9 |
| 12 | Backup mã hóa + diễn tập khôi phục PITR thành công trong RTO; runbook (mục 9.2) đã diễn tập | CNTT BV | M8 |
| 13 | LiveKit + TURN đạt kiểm thử kết nối từ mạng di động/mạng BV; fallback khám trực tiếp/gọi điện đã phổ biến | CNTT BV + khoa | M8 |
| 14 | Server OCR nội bộ: hợp đồng API, độ chính xác, đơn vị trả về, SLA được CNTT BV xác nhận; FR-408 nhập tay sẵn sàng | CNTT BV + khoa | M8 |
| 15 | Môi trường staging/UAT hoạt động (BOM: LiveKit/TURN, stub hoặc VPN tới OCR, kênh SMS thử, dự án/kênh EAS riêng, push credentials riêng, chính sách reset dữ liệu tổng hợp) | DevOps + CNTT BV | M7 |
| 16 | Tên miền, DNS, chứng chỉ TLS (web, API, LiveKit/TURN) cấu hình + tự gia hạn có giám sát | CNTT BV + DevOps | M8 |
| 17 | Push credentials (APNs key, FCM service account, VAPID) tạo dưới tài khoản BV, ghi sổ đăng ký bí mật (mục 10.5) | CNTT BV + nhóm dự án | M5 |
| 18 | App qua duyệt store (App Store review, Google Play review) cho bản pilot | Nhóm dự án | M8 |
| 19 | Kiểm thử tải đạt (NFR-003, NFR-006) trên staging | QA + DevOps | M8 |
| 20 | Giám sát + paging kiểm thử đầu-cuối; lịch trực IT hoạt động; nếu BGĐ chọn phương án (b) thì hợp đồng giám sát/trực 24/7 có hiệu lực (OQ-048, OQ-049) | CNTT BV | M8 |
| 21 | Chính sách truy cập prod (ai được vào DB prod, break-glass cho vận hành, ghi nhật ký) | CNTT BV | M8 |
| 22 | Quản trị OTA (mục 9.7): code signing bật, kênh/`runtimeVersion` cấu hình, quy trình khoa ký nội dung an toàn, rollback đã diễn tập | Nhóm dự án | M8 |
| 23 | Kế hoạch hypercare + rollback go-live; kế hoạch tiếp nhận người bệnh ban đầu và truyền thông cho khoa | PM + khoa | M9 |

---

## 9. Bàn giao, năng lực vận hành & AI/ML (đề xuất cần duyệt)

> Chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 6.5. Căn cứ BR-74 (đội nhận bàn giao chưa quen stack) và yêu cầu vận hành 3 cụm tự quản (Patroni/Valkey/MinIO) của Phương án B/C3.

### 9.1 Ma trận kỹ năng × thành phần (cột đánh giá để trống — chờ CNTT BV tự đánh giá)

| Thành phần | Cài đặt | Vận hành | Xử lý sự cố | Backup/khôi phục | Đánh giá CNTT BV hiện tại |
|---|---|---|---|---|---|
| PostgreSQL Patroni (HA) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Valkey 8 (sentinel) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| MinIO ×3 | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| nginx + upload gateway | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Backup NAS/tape 3-2-1 | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Adapter ai-extractor ↔ server OCR nội bộ BV (kết nối, giám sát SLA/độ chính xác) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| LiveKit server + TURN (chứng chỉ, cổng, nâng cấp) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Runtime Docker Compose trên VM (deploy cuốn chiếu, restart, image registry) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Giám sát: Prometheus + Grafana + Loki + GlitchTip, paging | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| clamd + mirror chữ ký freshclam | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Quản lý bí mật (KMS/Vault/SOPS), xoay khóa | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| VPN site-to-site cloud ↔ BV (A) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |
| Phát hành mobile/OTA (EAS, khóa ký, tài khoản store) | ☐ | ☐ | ☐ | ☐ | — (BV tự đánh giá) |

### 9.2 Danh mục runbook tối thiểu

Mỗi runbook có **chủ sở hữu, điều kiện kích hoạt (alert/sự kiện), thời gian mục tiêu, tần suất diễn tập, lần diễn tập gần nhất**. Chủ sở hữu và tần suất dưới đây là **đề xuất — CNTT BV chốt** (tần suất diễn tập: OQ mới, xem mục 11); cột "lần diễn tập gần nhất" ghi khi vận hành.

| # | Runbook | Chủ sở hữu (đề xuất) | Điều kiện kích hoạt | Diễn tập (đề xuất) |
|---|---|---|---|---|
| 1 | Khôi phục backup DB + object storage (**PITR**, mục tiêu RPO/RTO theo NFR-017) **kèm áp lại yêu cầu xóa (tombstone, NFR-074)**; đối soát lâm sàng báo cáo/cảnh báo Nguy hiểm trong cửa sổ RPO bị mất — quy trình chờ CNTT BV (OQ-082) | CNTT BV (+ khoa cho đối soát lâm sàng) | Mất/hỏng dữ liệu; sự cố DR | Hằng quý (đo theo RTO) |
| 2 | Failover PostgreSQL (Patroni — B; vDB managed — A, kể cả chuyển leader thủ công) | CNTT BV | Alert DB không healthy | 6 tháng |
| 3 | Valkey failover (sentinel/vCache); Valkey đầy bộ nhớ (`noeviction` từ chối ghi). Khi Valkey sự cố: thông báo (push/SMS/ZNS), AI trích xuất, scan virus — mọi việc bất đồng bộ xuyên module — tạm dừng; **tạo `DangerAlert` không bị ảnh hưởng** (đồng bộ cùng transaction với báo cáo — ARCHITECTURE.md ADR-017 mục 5) và bộ quét `escalateAt` (DB) vẫn là nguồn chuẩn; sau khi khôi phục chạy runbook #5 nếu có nghi mất dữ liệu | CNTT BV | Alert Valkey down / bộ nhớ > ngưỡng | 6 tháng |
| 4 | **Chuyển queue BullMQ sang backend PostgreSQL thủ công** (FR-1205, ADR-008 — không phải failover tự động). Valkey bật AOF giảm mất job; bản ghi `DangerAlert` tạo đồng bộ cùng transaction với báo cáo, leo thang không phụ thuộc job vì `DangerAlert.escalateAt` lưu DB + bộ quét định kỳ là nguồn chuẩn (ADR-012, ADR-017); sự kiện thông báo được outbox (NFR-035) phát lại; consumer idempotent qua `processed_events` nên phát lại an toàn. **Lệnh (chạy trong container `apps/api`):** (1) chuẩn bị trước, ngoài sự cố: `pnpm --filter @liver-care/api ops:queue-migrate` với `MIGRATION_DATABASE_URL` (role owner; tạo schema `bullmq` và cấp quyền cho `liver_care_app`; chạy lại an toàn); (2) ghi mốc `t0` từ `ops:queue-stats`; (3) đặt `QUEUE_BACKEND=postgres` cho cả container HTTP và worker, khởi động lại (log worker in `on postgres`); (4) `ops:replay --from <t0> --to <bây giờ>`; (5) `ops:queue-stats` về bình thường; chuyển ngược: `QUEUE_BACKEND=valkey`, lặp (2)–(5). **Giới hạn:** challenge MFA và mã TOTP đã dùng vẫn lưu ở Valkey (M1-L5/L6), nên khi Valkey sập nhân viên chưa đăng nhập mới được — fallback PostgreSQL cho bộ đếm auth là việc M2 (NFR-002) | Tech lead + CNTT BV | Valkey không khôi phục được trong thời gian mục tiêu | Trên staging trước M8, sau đó 6 tháng |
| 5 | **Outbox tồn đọng / phát lại sau khi Valkey mất dữ liệu** — xả hàng đợi, đối soát sự kiện chưa phát; khi Valkey mất job sau khi relay đã đặt `publishedAt` (failover replica trễ, mất AOF): đối soát outbox ↔ `processed_events` theo consumer trong khoảng thời gian nghi mất, rồi phát lại (đặt lại `publishedAt` cho khoảng đó); an toàn nhờ `processed_events` (ADR-017 mục 8). **Lệnh (M1-L13, chạy trong container `apps/api` sau `build`):** `pnpm --filter @liver-care/api ops:queue-stats` → một dòng JSON `{pending, oldestPendingSeconds, quarantined, dlq}`; `pnpm --filter @liver-care/api ops:replay --from <ISO 8601> --to <ISO 8601>` → đặt lại `publishedAt` cho các dòng đã phát trong khoảng (bỏ qua dòng đang chờ và dòng cách ly), relay của worker phát lại trong ~1 giây; kiểm lại bằng `ops:queue-stats`. `ops:replay` cũng xóa các job **đã lỗi** của những sự kiện được phát lại khỏi hàng đợi của từng consumer (backend theo `QUEUE_BACKEND`), vì BullMQ bỏ qua job trùng `jobId`; job đang chờ hoặc đang chạy giữ nguyên. Lệnh cần kết nối được cả PostgreSQL lẫn backend hàng đợi; nếu lệnh treo, kiểm tra Valkey và `QUEUE_BACKEND`, dừng lệnh (outbox không đổi) rồi chạy lại | Tech lead | Alert outbox lag (sự kiện chưa phát quá ngưỡng); Valkey khôi phục sau sự cố có nghi mất dữ liệu | Trên staging trước M8 |
| 6 | DB đầy đĩa / cạn kết nối | CNTT BV | Alert đĩa > 70% hoặc kết nối gần trần | 6 tháng |
| 7 | MinIO repair (rebuild đĩa/node — B) | CNTT BV | Alert MinIO degraded | 6 tháng |
| 8 | Rollback bản phát hành web/API (image cũ; migration chỉ tiến) | DevOps | Lỗi sau deploy, health gate thất bại | Mỗi lần phát hành lớn (trên staging) |
| 9 | **Rollback OTA** (tái phát hành bản update trước trên kênh; mục 9.7) | Mobile lead (nếu nội dung an toàn) | Lỗi sau OTA, crash tăng (GlitchTip) | Trước M8, sau đó 6 tháng |
| 10 | **Expo Push/FCM/APNs sự cố** — chuyển danh sách gọi điện thủ công, kích hoạt SMS/ZNS dự phòng (FR-1206) khi có vendor | Điều dưỡng trực (lâm sàng) + CNTT BV (kỹ thuật) | Tỷ lệ lỗi ticket/receipt tăng, mã `gone` tăng bất thường | 6 tháng |
| 11 | **VPN cloud ↔ BV sự cố** (A) — tắt cờ vận hành AI, chuyển nhập tay FR-408, thông báo khoa | CNTT BV | Alert tunnel down / OCR không phản hồi | 6 tháng |
| 12 | Sự cố server OCR nội bộ (tắt cờ vận hành AI → nhập tay FR-408) | CNTT BV (đầu mối OCR) | Lỗi/timeout OCR vượt ngưỡng | 6 tháng |
| 13 | **ClamAV sự cố** — tài liệu giữ `pending`, hàng đợi scan dồn; báo khoa tài liệu chưa xem được; khôi phục clamd/chữ ký | CNTT BV | clamd down / tuổi chữ ký quá ngưỡng | 6 tháng |
| 14 | Sự cố LiveKit/TURN (fallback khám trực tiếp/gọi điện) | CNTT BV + khoa | Alert LiveKit down / lỗi kết nối tăng | 6 tháng |
| 15 | Gia hạn chứng chỉ TLS/TURN | CNTT BV | Chứng chỉ sắp hết hạn | Theo lịch gia hạn |
| 16 | Xoay khóa AES-256-GCM `AES_KEY_CURRENT` (khóa ngoài DB), khóa backup, khóa HMAC `PHONE_HMAC_KEY` (`phoneHmac` phải tính lại chỉ mục), pepper hash refresh token `TOKEN_HASH_PEPPER` (mọi refresh token mất hiệu lực → mọi phiên nhân viên và người chăm sóc đăng nhập lại; người chăm sóc đăng nhập lại bằng OTP SMS — OQ-006). Xoay khóa AES/HMAC trước khi có giải mã bằng khóa cũ + lệnh mã hóa lại/tính lại chỉ mục làm dữ liệu không đọc được (HAZARD-LOG HZ-56): đề xuất chỉ xoay sau khi có biện pháp đó; chỉ xoay `TOKEN_HASH_PEPPER` khi không có cảnh báo Nguy hiểm đang mở — **đề xuất, chờ CNTT BV + Tech lead (OQ-016); quy tắc chạm chuỗi ack cần khoa** | CNTT BV + tech lead | Định kỳ hoặc nghi lộ | Năm |
| 17 | **Lộ bí mật** — thu hồi/xoay (JWT, VAPID, LiveKit, S3, SMS, OCR mTLS, khóa ký OTA), rà audit, đánh giá thông báo vi phạm | CNTT BV + pháp chế | Secret scanning cảnh báo / nghi lộ | Năm (diễn tập bàn giấy) |
| 18 | **Ứng phó sự cố an ninh / vi phạm dữ liệu (NFR-018)**: phân loại, ngăn chặn, thu thập chứng cứ từ audit, thông báo cơ quan/chủ thể dữ liệu (thời hạn — cần pháp chế xác minh), mẫu văn bản, sổ đăng ký sự cố | CNTT BV + pháp chế + nhà cung cấp | Phát hiện bất thường (mục 9.6) / báo cáo sự cố | Năm (diễn tập bàn giấy) |
| 19 | **Hàng lỗi (DLQ) có job** — xác định nguyên nhân (poison message, lỗi schema, đích ngoài lỗi), sửa rồi phát lại job từ DLQ hoặc phát lại event từ outbox; consumer idempotent nên phát lại an toàn; không mở payload ngoài phạm vi cần (dữ liệu cá nhân liên quan sức khỏe); thời hạn lưu DLQ — OQ-080 (tạm 14 ngày, `DLQ_RETENTION_DAYS`, worker dọn mỗi giờ). **Lệnh (M1-L13):** `ops:queue-stats` cho độ dài DLQ theo consumer (`dlq`) và số **dòng outbox bị cách ly** (`quarantined` — envelope hỏng hoặc lệch, relay bỏ qua để các dòng sau vẫn phát, HZ-50); job lỗi schema vào DLQ ngay, không retry. Phát lại job lỗi: sửa nguyên nhân, triển khai, rồi chạy `ops:replay --from <ISO 8601> --to <ISO 8601>` với khoảng thời gian **tạo sự kiện** (`outbox.created_at`), không phải lúc job lỗi; kiểm lại `dlq` bằng `ops:queue-stats`. Consumer đã xử lý xong không chạy lần hai (`processed_events`). Chỉ phát lại được khi dòng outbox còn trong thời hạn lưu (`OUTBOX_RETENTION_DAYS`). Tài liệu kẹt `ai: reading` quá 1 giờ đã được worker chuyển `failed`: phát lại **không** đọc lại tài liệu đó, nhân viên bấm đọc lại hoặc nhập tay. Xử lý dòng cách ly: sửa nguyên nhân, xóa `quarantined_at` của dòng đó (role owner, có ghi biên bản) để relay phát lại. Cảnh báo tự động khi DLQ > 0 — đề xuất M5, chờ Tech lead + CNTT BV (OQ-049) | Tech lead | Alert độ dài DLQ > 0 (ngưỡng chốt khi vận hành) | Trên staging trước M8 |
| 20 | **Worker / bộ quét leo thang ngừng chạy** (crash-loop, hết bộ nhớ) — khởi động lại, kiểm tra cảnh báo `open` đã quá `escalateAt`; báo khoa kiểm tra hàng chờ Nguy hiểm thủ công trong thời gian gián đoạn. Cơ chế dead-man switch/heartbeat và giám sát ngoài tiến trình — **OQ-081** (CNTT BV, trước M5); quy trình thủ công ngoài giờ — đề xuất, chờ khoa + BGĐ (OQ-032, OQ-048). **M5-L5 (2026-12-24):** bộ quét chạy trong worker mỗi `ALERT_SWEEP_INTERVAL_SEC` giây, chỉ cần PostgreSQL; quét ngay khi khởi động, cảnh báo quá hạn lên một mức. Lượt quét treo quá `ALERT_SWEEP_DEADLINE_SEC` giây thì worker tự thoát, nên **bắt buộc có chính sách tự khởi động lại**. **Nạp T và lịch trực (M5-L4):** `ops:escalation-policy <file.json> --by <username> --reason "<lý do>"`; mỗi lần nạp là một phiên bản mới, có audit; kết quả in `rotaCoversNow` (lúc này có ai trực không), `rotaEndsAt` (lịch hết khi nào) và các khoảng trống. `rotaCoversNow: false` thường là gõ sai năm hoặc lịch đã hết: sửa file rồi nạp lại. Lý do được lưu vĩnh viễn, không ghi tên người bệnh. Chưa nạp thì cảnh báo vẫn được tạo nhưng không leo thang. `--by` là lời khai của người chạy lệnh, nên chỉ cấp quyền chạy cho người được giao **Kiểm tự động (M5-L11):** worker ghi nhịp tim vào bảng `worker_heartbeats` sau mỗi lượt quét (`alerts.sweep`) và mỗi lần đếm hàng lỗi (`queues`). `ops:alert-health --heartbeat-sec <n> --late-sec <n> --outbox-sec <n>` chỉ đọc PostgreSQL nên vẫn trả lời khi worker hoặc Valkey tắt; in một dòng JSON gồm số đếm và tên lỗi, không có mã người bệnh; mã thoát 0 = ổn, 1 = phải xử lý, 2 = thiếu ngưỡng. `silent:alerts.sweep` = bộ quét ngừng; `silent:queues` = worker hoặc Valkey ngừng; `alerts:late` = cảnh báo quá hạn mà chưa lên mức; `alerts:noDeadline` = chưa nạp T và lịch trực; `alerts:exhausted` = đã báo hết các mức, **gọi điện ngay**; `reports:unclassified` = có báo cáo chưa phân loại, đọc hàng chờ thủ công. Ngưỡng, nơi chạy lệnh theo lịch và người nhận tin: chờ CNTT BV (G8, OQ-081, OQ-049). **Trước khi mở báo cáo cho gia đình:** chạy `ops:alert-predeploy --staff-apps-deployed`; mã thoát 1 khi thiếu T và lịch trực (`policy`), thiếu bộ luật đã ký khớp mã (`ruleset`), số trực còn là số giả (`phone`) hoặc chưa xác nhận bản web và app nhân viên đã triển khai (`staffApps`) **M5-L17b (chờ G1 mới lên `main`):** worker có thêm vòng gửi thông báo mỗi `NOTIFY_INTERVAL_SEC` giây, lấy việc từ PostgreSQL. `silent:notifications` = vòng gửi ngừng; `notifications:late` = có thông báo quá hạn chưa gửi. `PUSH_PROVIDER=fake` là mặc định và ở production ghi mọi push là không gửi được; `expo` chỉ khởi động khi có `PUSH_APPROVAL_REF` (G3, OQ-031) và cần mở egress tới `exp.host`. Độ trễ tới lần gửi đầu tiên: `ops:alert-kpi` (`staffApps`), hoặc khoa chưa duyệt thời gian gia đình chờ trước khi app bảo gọi (`familyWait`, OQ-108). Lệnh đọc giá trị của bản API; bản app đang phát hành phải mang cùng giá trị đã duyệt **Hai worker (M5-R3):** chạy hai bản trên hai máy; nhịp tim ghi theo từng bản (`<vòng>@<tên máy>`). Thêm `--workers 2` thì lệnh báo `workers:few` khi chỉ còn một bản. Nâng API và lệnh kiểm trước hoặc cùng lúc với worker: lệnh cũ không đọc được tên mới. Máy worker mất điện khi đang xử lý thì khóa của nó tự nhả sau 60 giây (đề xuất, kiểm lại ở M7) **Giám sát từ máy khác (M5-R4):** hệ thống giám sát gọi `GET /health/alerts` của API theo lịch; 200 = ổn, 503 hoặc không trả lời = báo động. Chỉ tính lỗi kỹ thuật và cấu hình: worker im hoặc thiếu bản, thông báo tồn đọng, cảnh báo quá hạn chưa lên mức, thiếu chính sách leo thang hoặc bộ luật, tin cảnh báo quá hạn chưa gửi (`notifications:late`), nhà cung cấp push/SMS từ chối hoặc chưa cấu hình trong 30 phút gần đây (`notifications:failed`; người không có số hoặc chưa cài app thì không tính; số có lưu mà không giải mã được thì có tính, xem khóa mã hóa trường của worker). Nhà cung cấp hỏng chỉ lộ ra khi có cảnh báo thật được gửi: bị từ chối thì báo ngay, không trả lời thì sau hơn 3 lần thử (khoảng 2 phút), kể cả khi khoa đã nhận cảnh báo sau đó; khoa nhận trước mốc này thì không có dấu vết. Push được nhận rồi mới bị Google/Apple từ chối thì lộ sau ít nhất 15 phút. Lỗi chỉ hiện 30 phút, nên phải gọi dày hơn thế. `PUSH_PROVIDER=fake` ở production làm mỗi cảnh báo thật báo đỏ 30 phút; tên lỗi trong log API cho biết có lỗi nào khác không. Log API ghi tên lỗi. Đặt `ALERT_HEALTH_HEARTBEAT_SEC`, `ALERT_HEALTH_LATE_SEC`, `ALERT_HEALTH_OUTBOX_SEC`, `ALERT_HEALTH_WORKERS`; thiếu thì luôn 503. WAF chỉ cho IP của hệ thống giám sát gọi đường này. **Không** dùng nó cho health check của container hay LB: worker chết sẽ kéo cả hai API ra khỏi LB. Job lỗi và sự kiện bị cách ly không nằm ở đây, vẫn phải chạy `ops:alert-health` theo lịch | CNTT BV + Tech lead (+ điều dưỡng trực cho phần lâm sàng) | Mất heartbeat worker/bộ quét (khi có — OQ-081); outbox lag tăng | Trên staging trước M8, sau đó 6 tháng |

### 9.3 Giai đoạn chạy song song (dual-run) tối thiểu trước khi cắt chuyển C3

Hệ thống chạy song song cloud + on-prem qua ít nhất 1 chu kỳ backup/diễn tập DR trọn vẹn và 1 đợt cao điểm (thời lượng cụ thể — đề xuất cần duyệt, BV chốt).

### 9.4 Điều kiện nghiệm thu bàn giao (gắn BR-74)

Ma trận kỹ năng (9.1) được BV tự đánh giá và đạt mức yêu cầu thống nhất; toàn bộ runbook (9.2) đã diễn tập thành công ít nhất 1 lần; dual-run (9.3) không sự cố nghiêm trọng; tài liệu vận hành + **sổ đăng ký bí mật** (mục 10.5) và khóa/secret bàn giao đầy đủ — gồm khóa ký store, khóa ký OTA, APNs/FCM/VAPID thuộc tài khoản đứng tên BV — có biên bản (BR-74).

### 9.5 Vận hành phần mềm — CI/CD, migration, rollback, môi trường dev (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 9.4 — NFR-062, NFR-063)

- **Giai đoạn đầu (OQ-060; người dùng quyết 2026-12-22):** repo có remote GitHub `origin` do chủ repo cấu hình — giữ remote; repo để public (quyết định chủ dự án 2026-12-24), không commit bí mật hay dữ liệu người bệnh; chủ repo tự push `main` (agent được push nhánh và `develop`, từ 2026-12-24); chạy `pnpm typecheck && pnpm test && pnpm lint` trước mỗi commit; còn mở: remote đích dài hạn (GitHub vs Git nội địa) và bật CI. Xử lý nếu mất máy (đề xuất): backup định kỳ repo (`git bundle`) ra ổ của BV/nhà thầu.
- **CI provider (đề xuất, khi có remote):** **GitHub Actions** — workflow giữ sẵn ở [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) (gốc repo; chưa chạy). Đích: install → `contracts:build` + build `packages/core` (tsup → `dist/`, để `apps/api` import hàm thuần) → typecheck → lint → `pnpm test` (packages: `node --test`; `apps/api`: Vitest — OQ-062; contract test — đích NFR-063) → diff `openapi.json` → build image. Danh sách cổng CI chuẩn: TEST-STRATEGY mục 11. CI chỉ dùng **dữ liệu tổng hợp**, không có PHI hay secret production; image registry và runner deploy đặt nội địa (đề xuất — CNTT BV chốt).
- **Security gates (đề xuất):** SCA (lỗ hổng dependency) + secret scanning chặn merge; SAST; quét image container; pentest độc lập trước go-live (checklist mục 8.5).
- **Fallback queue FR-1205:** là **chuyển đổi thủ công theo runbook** (mục 9.2, ADR-008), diễn tập trên staging — không phải gate tự động trong CI; spike xác minh BullMQ backend PostgreSQL ở M1.
- **Môi trường:** dev (Docker Compose) → CI → **staging/UAT** (cấu hình giống prod thu nhỏ, dữ liệu tổng hợp sinh từ seed `mock.ts`, dùng cho UAT với khoa — M7; BOM tại checklist #15 mục 8.5; dựng khi chốt phương án hạ tầng — OQ-012) → prod. Promote image đã build qua staging rồi mới lên prod, có phê duyệt thủ công cho prod; secret mỗi môi trường tách riêng (mục 10.5).
- **Đóng gói & runtime:** image Docker cho web (standalone Next 16), api, worker, `ai-extractor`; chạy bằng **Docker Compose trên VM** (restart policy, deploy cuốn chiếu qua 2 node sau LB có health gate — DP-14; không Kubernetes ở V1); mobile qua EAS Build/Update (quản trị OTA mục 9.7).
- **Chọn adapter bằng env (ADR-019):** `OCR_PROVIDER` ở `ai-extractor` — không đặt thì đọc AI tắt (503) dù cờ vận hành bật; `mock` bị từ chối ở production. `KEY_STORE_BACKEND` ở `api` — production luôn là `valkey` (mặc định); `memory` bị từ chối vì mỗi tiến trình đếm riêng, giới hạn đăng nhập sẽ sai khi chạy 2 `api`. `VIDEO_PROVIDER` ở `api` — không đặt thì video tắt (chưa chọn nền tảng, OQ-107): API khởi động không cần biến video nào, app và web không đưa ra lựa chọn "Gọi video", đặt lịch video bị từ chối. `livekit` thì bắt buộc đủ bốn biến `LIVEKIT_*`. Môi trường đang dùng video phải đặt biến này khi nâng lên bản có nó, nếu không video sẽ tắt; đồng thời đổi URL webhook ở máy chủ LiveKit thành `/v1/video/webhook`. `SMS_PROVIDER` ở `api` — mặc định `fake`; ở production bản này từ chối gửi: người chăm sóc không nhận được mã đăng nhập, lỗi `Sign-in code not sent` ghi trong log. `ZNS_PROVIDER` ở `api` — không đặt thì tắt; `ZNS_TEMPLATES` là JSON từ loại tin (`otp`, `staffLink`) sang mã mẫu đã duyệt, loại không có mã mẫu đi SMS.
- **Role DB:** `liver_care_owner` chạy migration; `liver_care_app` dùng lúc runtime, không có UPDATE/DELETE trên `audit_events` (append-only — ARCHITECTURE.md mục 7.5); dev tạo hai role bằng init script của `docker-compose.yml`; prod chờ CNTT BV xác nhận khả năng tạo role trên PostgreSQL managed (OQ-012, OQ-015).
- **Migration Drizzle:** sinh file SQL → review trong PR → chạy có lock **trước** khi nâng version app; **cấm migration phá hủy** (chỉ expand/contract); rollback = migration tiến mới, không bao giờ down sau khi có dữ liệu thật.
- **Rollback bản phát hành:** giữ image cũ; hợp đồng `/v1` chỉ thay đổi additive nên rollback không phá vỡ client.
- **Môi trường dev (nguồn chuẩn ở gốc repo — tài liệu này không lặp lại cấu hình):** [`docker-compose.yml`](../../docker-compose.yml) (postgres:18, valkey 8 với AOF + `noeviction` + **AUTH** (mật khẩu đọc từ env — ADR-017 mục 9), minio, clamav; `pnpm infra:up` / `pnpm infra:down`); biến môi trường mẫu ở `.env.example` của từng app (`apps/api`, `apps/web`, `apps/mobile`); phiên bản Node ở [`.nvmrc`](../../.nvmrc) và `engines` trong `package.json` gốc — tự chủ, không cần Internet sau khi đã kéo image.

### 9.6 Quan sát & cảnh báo (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 9.3 — NFR-060, NFR-061)

**Access log của nginx/WAF không ghi query string** (dùng `$uri`, không dùng `$request` hay `$request_uri`): `GET /v1/patients?q=…` chứa tên hoặc mã người bệnh. Log của API đã bỏ URL và query (NFR-060).

- **Log:** nestjs-pino 5 — request-id (từ `X-Request-ID` hoặc UUID), log cấu trúc (actorId, action, patientId), **redact** token/mật khẩu/mã OTP; quy tắc cứng: **không log dữ liệu lâm sàng hay nội dung tin nhắn**. Gom log về **Loki tự host** (đề xuất), lưu theo SRS Phụ lục 6.8 (mục 10.4).
- **Crash reporting (web + mobile):** **GlitchTip tự host** trong nước (tương thích Sentry SDK) — đề xuất, tránh thêm vendor nước ngoài; scrub PHI trước khi gửi.
- **Giám sát (đề xuất cần duyệt):** Prometheus + Grafana + uptime check `/health` (liveness) + readiness (đường dẫn chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead — không tự đặt tên endpoint ngoài contracts, NFR-061); métric: p95/p99 latency, độ sâu queue BullMQ, lỗi worker, **độ trễ outbox (outbox lag — số/tuổi sự kiện chưa phát quá ngưỡng, NFR-035)**, **độ dài DLQ** theo consumer, heartbeat worker + bộ quét leo thang (cơ chế — OQ-081), tuổi chữ ký ClamAV, số "Nguy hiểm" chưa ack (chỉ số theo dõi); **SLI đường giao cảnh báo**: outbox → push ticket → receipt (tỷ lệ lỗi, `DeviceNotRegistered`) và độ trễ "Nguy hiểm" → ack.
- **Alert hạ tầng (kênh IT):** queue/outbox nghẽn (outbox lag), DLQ có job, mất heartbeat worker/bộ quét (OQ-081), service không healthy, backup thất bại, chữ ký AV quá cũ, chứng chỉ TLS/TURN sắp hết hạn — gửi qua kênh nội bộ (email/chat BV) + **công cụ paging** có leo thang (chưa chọn — OQ-049); **không gắn PHI vào nội dung alert**.
- **Cảnh báo lâm sàng "Nguy hiểm" chưa xử lý:** **không** đi kênh IT — đi chuỗi leo thang lâm sàng theo FR-1207 (người phụ trách → bác sĩ trực → trưởng khoa; T phút và lịch trực chờ khoa + BGĐ chốt).
- **Phát hiện bất thường (NFR-018, đề xuất):** quy tắc trên `audit_events` — đọc hồ sơ hàng loạt/giờ/người, break-glass dồn dập, export bất thường, đăng nhập lạ → mở quy trình ứng phó sự cố (mục 9.2).

### 9.7 Quản trị phát hành mobile & OTA (NFR-066 — đề xuất, chờ khoa + CNTT BV)

- **EAS Update có ký mã (code signing)**: khóa ký do BV giữ (không để Expo giữ), ghi sổ đăng ký bí mật (mục 10.5); app từ chối bản update không có chữ ký hợp lệ.
- **Chính sách `runtimeVersion`** + kênh tách biệt (`staging`/`production`, dự án EAS staging riêng); OTA chỉ cho thay đổi JS/tài nguyên tương thích runtime — thay đổi native phải build binary mới qua store.
- **Phát hành theo giai đoạn + rollback**: OTA đi qua cùng cổng CI như bản phát hành; phát hành theo tỷ lệ thiết bị tăng dần; rollback = tái phát hành bản update trước (runbook #9 mục 9.2).
- **Nội dung an toàn** (thông điệp cảnh báo, hướng dẫn khẩn cấp, câu chữ triage hiển thị) thay đổi qua OTA **cần khoa ký** trước khi phát hành.
- **Logic triage không nằm trong OTA**: server là chuẩn (FR-209); app chỉ lưu bộ luật đã duyệt có chữ ký/phiên bản tải từ server để dùng tạm khi offline.
- **Khóa ký store** (iOS distribution certificate, Android upload key — dùng Play App Signing), **chứng chỉ APNs, service account FCM** tạo dưới **tài khoản đứng tên BV**, ghi vào sổ đăng ký bí mật; nhóm dự án chỉ được cấp quyền thành viên.

---

## 10. Bảo mật hạ tầng vật lý

### 10.1 Vùng mạng & truyền tải

- Phân vùng: DMZ (WAF/reverse proxy cho lưu lượng vào) → vùng ứng dụng (web/api/worker/ai-extractor) → vùng dữ liệu (DB/queue/storage) — áp dụng cho cả 2 phương án (cloud: security group + private network; on-prem: VLAN 3 vùng). Cụ thể: Phương án A mục 4.1 (WAF/vLB), Phương án B mục 5.1 (Firewall/WAF + reverse proxy nginx tại DMZ). Egress ra Internet đi qua proxy egress riêng (mục 10.3), không qua WAF.
- **Ngoại lệ Phương án A:** vStorage là dịch vụ managed có **endpoint public** để client upload/GET trực tiếp bằng presigned URL — bucket private, bucket policy chặn truy cập ẩn danh; upload dùng **presigned POST policy** giới hạn theo key do server cấp + `Content-Type` + **`content-length-range`** — thời hạn và giới hạn upload theo SRS Phụ lục 6.8 (NFR-007); sau upload server kiểm tra **magic bytes** (trong job scan) và bỏ qua `objectKey` client gửi; tài liệu `scanStatus` chưa `clean` **không xem/tải được**; đây là ngoại lệ có kiểm soát của mô hình 3 vùng. **ai-extractor** đặt trong private network (vùng ứng dụng, không public IP, chỉ nhận kết nối từ worker, chỉ gọi ra server OCR nội bộ BV). Cần xác minh vStorage/FPT Object Storage hỗ trợ presigned POST policy — nếu không, dùng presigned PUT có ký `Content-Length` + `HeadObject` khi `complete` (chốt trong PR triển khai, review bởi Tech lead).
- **Bucket tài liệu (Phương án A và B, AF-03):** client chỉ tải lên được vào `uploads/`; `complete` chép sang `documents/` rồi xóa bản tải lên. Người vận hành bật quy tắc vòng đời **tự xóa object dưới tiền tố `uploads/` sau 1 ngày** (tệp bỏ dở hoặc tải lại sau `complete`); bucket bật versioning thì xóa cả phiên bản cũ của `uploads/` sau 1 ngày. **Không áp quy tắc này cho `documents/`.** Khóa truy cập của `apps/api` cần `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` trên cả `uploads/*` và `documents/*` (CopyObject đọc nguồn bằng `GetObject`, ghi đích bằng `PutObject`), và `s3:ListBucket` trên bucket để tệp không tồn tại trả 404 thay vì 403. Cần xác minh vStorage/FPT Object Storage hỗ trợ CopyObject và quy tắc vòng đời theo tiền tố.
- **LiveKit self-host (A và B):** cổng mở ra Internet theo tài liệu self-hosting LiveKit — 443/TCP (signal qua LB/TLS + TURN/TLS), 80/TCP (cấp chứng chỉ TLS, nếu dùng), 7881/TCP (WebRTC qua TCP), 3478/UDP (TURN/UDP), 50000–60000/UDP (WebRTC UDP; hoặc một cổng UDP mux 7882). Chỉ chấp nhận token do API cấp (TTL và cửa sổ vào phòng theo SRS Phụ lục 6.8). Cấu hình LiveKit **bắt buộc** `room.auto_create: false`: chỉ API tạo phòng, nếu để mặc định thì token còn hạn mở lại được phòng của lịch đã hủy (HZ-64). Triển khai API bản này trước hoặc cùng lúc với cấu hình đó. Ở production API không khởi động nếu `LIVEKIT_API_SECRET` là giá trị dev trong repo hoặc `LIVEKIT_PUBLIC_URL` không dùng TLS (`wss://`). Thiết kế phân phối khóa E2EE chờ OQ-029 — chưa chứng minh "server chỉ thấy ciphertext". Nguồn: [docs.livekit.io — Ports and firewall](https://docs.livekit.io/transport/self-hosting/ports-firewall/).
- **TLS 1.2+** cho mọi kênh truyền tải (NFR-016) — terminate tại Firewall/WAF/vLB (mục 4/5); HSTS, CORS allowlist (không `*`), helmet, presigned URL hạn chế theo key + `Content-Type` + thời hạn cấu hình ở mức ứng dụng (ARCHITECTURE.md mục 7.1).
- Cổng mở tối thiểu; VPN cho vận hành (on-prem); DB không lộ Internet.
- **Valkey**: bật **AUTH** ở mọi môi trường (kể cả dev), **TLS** ở prod, chỉ nghe trên mạng private/vùng dữ liệu — vì job/outbox/DLQ chứa `patientId` + loại sự kiện = dữ liệu cá nhân liên quan sức khỏe (ARCHITECTURE.md ADR-017 mục 9); vCache managed có hỗ trợ TLS/AUTH, AOF + `noeviction` hay không — CNTT BV xác minh (OQ-065), không đạt thì tự host Valkey.
- Upload presigned (POST policy) on-prem đi qua **upload gateway** ở vùng ứng dụng (nhận upload rồi forward xuống vùng dữ liệu qua cổng hẹp); **MinIO không nhận kết nối từ DMZ/Internet** (khớp sơ đồ D4 quan hệ `nginx → gateway → minio`).

### 10.2 Mã hóa nghỉ & backup 3-2-1

- **Mã hóa nghỉ (NFR-016):** SSE trên volume/bucket + mã hóa app-level **AES-256-GCM** cho cột nhạy cảm giải mã được (`insuranceNo`, `phone` — kèm blind index HMAC-SHA256 `phoneHmac` để tra cứu đăng nhập, `address`, TOTP secret) với khóa ngoài DB; OTP và refresh token **lưu hash** (SHA-256 + pepper hoặc argon2), không mã hóa AES (NFR-013) — quản lý khóa theo mục 10.5 (KMS nhà cung cấp nếu có, nếu không HashiCorp Vault/SOPS — CNTT BV chốt); xoay khóa AES-256-GCM có runbook (mục 9.2). Yêu cầu mức ứng dụng: ARCHITECTURE.md mục 7.4.
- **Backup 3-2-1**: 3 bản sao, 2 loại phương tiện, 1 bản ngoài vùng/ngoài tòa nhà; RPO/RTO theo NFR-017 (PITR/WAL; OQ-014; ghi chú xung đột mục 3.1). **Mọi bản sao lưu (snapshot, NAS, tape, bản ngoài site) phải mã hóa** (AES-256) bằng **khóa backup riêng**, tách khỏi khóa production, **lưu ngoài nhà cung cấp chính và tách khỏi nhà cung cấp DR** (để khôi phục được khi mất nhà cung cấp chính), escrow có biên bản; kiểm soát và ghi nhật ký truy cập bản sao lưu; vùng/nhà cung cấp thứ hai và DR site (khuyến nghị, chờ BGĐ — OQ-056) **phải nằm trong nước**; sau khôi phục áp lại yêu cầu xóa (tombstone — NFR-074). Phương án thực hiện theo từng phương án: PITR + vDB snapshot + vStorage versioning + bản sao ngoài nhà cung cấp (A — mục 4.4); NAS + tape 3-2-1 + phòng máy thứ hai (B — mục 5.2/5.5).

### 10.3 Chính sách egress

- **Egress nước ngoài chỉ qua vendor đã đánh giá chuyển dữ liệu xuyên biên giới**: **Expo Push Service (chuyển tiếp qua FCM — Google, APNs — Apple) + push service của trình duyệt cho Web Push (FCM cho Chrome, Apple, Mozilla) + EAS Build/Update** — cộng **SMS/Zalo ZNS nếu chọn vendor ngoài (CHƯA CHỌN)** (NFR-073; ARCHITECTURE.md mục 7.6). Push token, thời điểm, tần suất push vẫn là dữ liệu cá nhân (cách phân loại — cần pháp chế xác minh); **payload push không chứa dữ liệu sức khỏe**, thông báo màn hình khóa ẩn nội dung nhạy cảm (NFR-019). **Video LiveKit self-host trong nước — không thuộc danh sách này.** S3/AWS chỉ là phương án đổi provider dự phòng (NFR-064) — không phải vendor nước ngoài hiện hành.
- **Egress vận hành (liệt kê riêng, đề xuất):** cập nhật chữ ký ClamAV (freshclam — ưu tiên mirror nội bộ), vá OS/image registry (mirror nội bộ nếu có), NTP (nội bộ nếu có), OCSP/CRL/cấp chứng chỉ TLS, probe uptime bên ngoài (nếu dùng) — ghi vào allowlist proxy, không mở egress tùy tiện.
- **Egress build/CD (liệt kê riêng, đề xuất):** **GitHub** (mã nguồn + CI GitHub Actions; runner tự host trong BV cần egress tới github.com), **npm registry**, **container registry** (đặt nội địa — đề xuất), **EAS Build/Update** (gọi từ CI, không phải từ app server). GitHub giữ mã nguồn và secret deploy → thuộc đánh giá xuyên biên giới (OQ-031) hoặc chọn Git/CI nội địa (OQ-060 — hiện repo đã có remote GitHub `origin` do chủ repo cấu hình, để public theo quyết định chủ dự án 2026-12-24; remote đích dài hạn còn mở).
- **Thiết bị kết nối trực tiếp (không qua proxy của nền tảng):** app mobile tải bản OTA từ **CDN Expo/EAS Update** và nhận push qua FCM/APNs; trình duyệt nhận Web Push qua push service của trình duyệt — liệt kê để đánh giá xuyên biên giới, không nằm trong allowlist proxy.
- **Phương án A:** AI qua adapter ai-extractor gọi server OCR nội bộ BV qua VPN site-to-site (**không có egress AI ra nước ngoài**); video qua LiveKit self-host trên vServer VN (lưu lượng vào từ client — không phải egress nước ngoài); push qua Expo Push Service + Web Push tự host (worker gửi); SMS/Zalo ZNS (egress, kênh dự phòng). Mọi đường ra Internet từ private network đi qua **proxy egress kiểm soát với allowlist đích đã đánh giá xuyên biên giới** (HTTPS 443; như Phương án B) — WAF/vLB chỉ bảo vệ lưu lượng vào.
- **Ghi hình video P2 (nếu bật)**: LiveKit Egress self-host, lưu vào MinIO/vStorage **nội địa**, cần đồng ý của người bệnh/người giám hộ — không egress ra nước ngoài.
- **Phương án B:** mọi đường ra Internet của vùng ứng dụng (Expo Push, push service trình duyệt, EAS Build/Update, SMS/Zalo ZNS) đi qua **proxy kiểm soát với allowlist đích đã đánh giá xuyên biên giới** — cổng/giao thức (HTTPS 443) chốt trong PR triển khai, review bởi Tech lead; LiveKit self-host ở DMZ nhận lưu lượng vào theo cổng mục 10.1; ai-extractor nằm trong vùng ứng dụng, chỉ giao tiếp nội bộ với worker và server OCR nội bộ BV (HTTP/gRPC) — **không có egress AI ra Internet**; vùng dữ liệu không có kết nối trực tiếp ra Internet.

### 10.4 Lưu trữ audit dài hạn

Chỉ bảng `audit_events` append-only lưu **≥ 10 năm** (đề xuất cần duyệt — khoa/pháp chế chốt theo Luật KBCB 15/2023/QH15 + Luật BVDPCN 91/2025/QH15; yêu cầu phần mềm tại ARCHITECTURE.md mục 7.5, NFR-017). **Log runtime** (ứng dụng/hạ tầng, có `patientId`) lưu theo SRS Phụ lục 6.8 (CNTT BV + pháp chế xác nhận; tối thiểu hóa dữ liệu theo Luật 91/2025/QH15), không gộp vào thời hạn audit. **Outbox đã phát, `processed_events`, job BullMQ hoàn tất/lỗi, DLQ** (dữ liệu cá nhân liên quan sức khỏe) có thời hạn lưu riêng + job dọn — **OQ-080** (đề xuất 30/30/14 ngày cho outbox đã phát / `processed_events` / DLQ, chờ pháp chế + CNTT BV). Dung lượng audit đã tính trong capacity (mục 8.2); phương án lưu trữ dài hạn theo hạ tầng từng phương án (vStorage/volume versioning — A; NAS/tape 3-2-1 — B) và backup theo mục 10.2.

### 10.5 Sổ đăng ký bí mật & quản lý khóa (đề xuất — chờ CNTT BV, OQ-016)

- **Nơi lưu**: KMS/secret manager của nhà cung cấp nếu có (cần xác minh với VNG/FPT); nếu không, **HashiCorp Vault** (hoặc SOPS cho cấu hình mã hóa trong repo vận hành). Secret mỗi môi trường tách riêng; không có secret production trong CI.
- **Khóa backup** tách khỏi khóa production và **tách khỏi nhà cung cấp DR** (mục 10.2).
- **Sổ đăng ký bí mật** (hoàn thiện trong PR triển khai, review bởi Tech lead; chủ sở hữu/nơi lưu chờ CNTT BV — OQ-016) — cột: bí mật | chủ sở hữu | nơi lưu | chu kỳ xoay | phạm vi ảnh hưởng khi lộ. Danh mục tối thiểu:

| Bí mật | Chủ sở hữu (đề xuất) | Ghi chú |
|---|---|---|
| Thông tin đăng nhập DB, Valkey, S3/MinIO | CNTT BV | Mỗi môi trường riêng |
| Khóa AES-256-GCM cột nhạy cảm (`AES_KEY_CURRENT`); khóa HMAC `phoneHmac` (`PHONE_HMAC_KEY`) | CNTT BV | Xoay khóa HMAC phải tính lại chỉ mục; xoay khóa AES cần giải mã khóa cũ trước (runbook #16, HAZARD-LOG HZ-56) |
| Pepper hash refresh token (`TOKEN_HASH_PEPPER`) | CNTT BV | Xoay làm mọi refresh token mất hiệu lực → mọi phiên nhân viên (gồm nhân viên trực) và người chăm sóc đăng nhập lại (runbook #16, HZ-56) |
| Khóa ký JWT; khóa VAPID (Web Push) | CNTT BV | — |
| LiveKit API key/secret | CNTT BV | — |
| Chứng chỉ mTLS `ai-extractor` ↔ server OCR; cấu hình VPN | CNTT BV | — |
| API key vendor SMS/ZNS | CNTT BV | Khi chọn vendor (OQ-006) |
| Khóa ký store (iOS, Android upload key), khóa ký OTA EAS Update | BV (tài khoản đứng tên BV) | NFR-066, mục 9.7 |
| Chứng chỉ/khóa APNs, service account FCM, tài khoản EAS | BV (tài khoản đứng tên BV) | Ghi sổ, bàn giao theo BR-74 |
| Khóa backup | CNTT BV | Escrow ngoài nhà cung cấp chính |

---

## 11. Câu hỏi mở triển khai

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Các câu liên quan tài liệu này: OQ-001, OQ-002, OQ-003, OQ-005, OQ-006, OQ-009, OQ-012, OQ-013, OQ-014, OQ-015, OQ-016, OQ-023, OQ-028, OQ-031, OQ-032, OQ-047, OQ-048, OQ-049, OQ-055, OQ-056, OQ-060, OQ-061, OQ-063, OQ-065, OQ-066, OQ-072, OQ-074, OQ-079, OQ-080, OQ-081, OQ-082 (trước đây #1…#6, #8, #14).

---

## 12. Phụ lục

### 12.1 Liên kết 2 sơ đồ triển khai (HTML explorable — cùng inventory với tài liệu này)

| Sơ đồ | Nội dung | Góc nhìn |
|---|---|---|
| [`docs/02-architecture/diagrams/03-deploy-cloud.html`](./diagrams/03-deploy-cloud.html) | Phương án A — cloud nội địa VN (VNG chính / FPT thay thế); container `ai-extractor` gọi server OCR nội bộ BV (hệ thống ngoài) qua VPN site-to-site; LiveKit self-host + TURN trên vServer VN; egress chỉ Expo Push (FCM/APNs) + push service trình duyệt + EAS (+ SMS/Zalo ZNS nếu vendor ngoài — CHƯA CHỌN) | Deployment |
| [`docs/02-architecture/diagrams/04-deploy-onprem.html`](./diagrams/04-deploy-onprem.html) | Phương án B — on-prem 3 vùng mạng (DMZ/ứng dụng/dữ liệu); container `ai-extractor` ở Zone ứng dụng gọi server OCR nội bộ BV (hệ thống ngoài); LiveKit self-host + TURN ở DMZ từ V1; Expo Push (FCM/APNs) egress; EAS Build/Update egress; Web Push tự host trong platform | Deployment |

> Sơ đồ do nhóm kiến trúc cập nhật theo ARCHITECTURE 1.8; nếu sơ đồ lệch tài liệu (LiveKit Cloud/GPU, thiếu server OCR + VPN, clamd, proxy egress) thì tài liệu này là chuẩn.

### 12.2 Bảng dịch vụ cloud chi tiết (chuyển nguyên vẹn từ ARCHITECTURE.md bản 1.4 mục 13.2 — nguồn kiểm chứng 2026-12-20)

| Nhà cung cấp | Dịch vụ | Dùng cho | Nguồn tham khảo |
|---|---|---|---|
| VNG Cloud | vLB | Cân bằng tải web/api | [vngcloud.vn](https://www.vngcloud.vn/product/vserver) (họ sản phẩm) |
| VNG Cloud | vServer | web ×2, api ×2, worker ×2 (hai máy khác nhau — đề xuất, chờ CNTT BV + BGĐ; HZ-52) | [vngcloud.vn](https://www.vngcloud.vn/product/vserver) |
| VNG Cloud | vDB PostgreSQL (cluster 1 writer + N readers; HCM01/HAN01) | DB HA | [docs.vngcloud.vn — vDB PostgreSQL](https://docs.vngcloud.vn/vng-cloud-document/vn/vdb/relational-database-service-rds/postgresql-cluster/vdb-postgresql-cac-extension-duoc-ho-tro) |
| VNG Cloud | vCache / Valkey self-managed | Queue BullMQ + counter | [docs.vngcloud.vn](https://docs.vngcloud.vn/) |
| VNG Cloud | vStorage (S3-compatible, presigned) | Tài liệu y khoa | [vngcloud.vn](https://www.vngcloud.vn/product/vstorage); [docs.vngcloud.vn — MinIO client tương thích](https://docs.vngcloud.vn/vng-cloud-document/vn/vstorage/object-storage/vstorage-hcm03/3rd-party-softwares/minio-client-mc/tich-hop-cong-cu-minio-client-voi-vstorage) |
| VNG Cloud | vMonitor | Giám sát/cảnh báo | [vngcloud.vn](https://www.vngcloud.vn/) |
| FPT Cloud | FPT Cloud Server (VM/container) | Thay thế vServer | [docs.fptcloud.com](https://docs.fptcloud.com/vi/docs/category/fpt-database-engines/) |
| FPT Cloud | FPT Database Engine (PostgreSQL, Redis) | Thay thế vDB/vCache | [FPT — PostgreSQL Cloud FPT](https://fpt-corp.com/postgresql-cloud-fpt-dich-vu-postgresql-managed-cho-doanh-nghiep.html) |
| LiveKit (mã nguồn mở, self-host) | LiveKit server + TURN tích hợp trên vServer VN (A) / máy chủ DMZ BV (B) | Video E2EE V1 — không dùng LiveKit Cloud | [docs.livekit.io — self-hosting VM](https://docs.livekit.io/transport/self-hosting/vm/); [Ports and firewall](https://docs.livekit.io/transport/self-hosting/ports-firewall/); [LiveKit — E2EE](https://docs.livekit.io/transport/encryption/) |
| Expo | EAS Build/Update + Expo Push Service (chuyển tiếp qua FCM/APNs) | CI/CD mobile + push | [docs.expo.dev — EAS](https://docs.expo.dev/eas/); [docs.expo.dev — push](https://docs.expo.dev/push-notifications/sending-notifications/) |
| BV Nhi Đồng 2 | Server OCR nội bộ (đã có) | AI trích xuất (container `ai-extractor`; cờ vận hành + đồng ý `aiReading`) — hệ thống ngoài | Năng lực, hợp đồng API, SLA — CNTT BV xác nhận |

> Giá dịch vụ: **cần báo giá chính thức** từ từng nhà cung cấp trước khi lập ngân sách (tài liệu này không nêu giá).

---

> **Ghi chú cuối:** Tài liệu này mô tả kiến trúc triển khai đích V1, tách từ `docs/02-architecture/ARCHITECTURE.md` (kiến trúc phần mềm). Mọi con số mới ghi "đề xuất cần duyệt", mọi giá ghi "cần báo giá chính thức". Sau khi hội đồng phê duyệt phương án (mục 7.6) và chốt các câu hỏi mở liên quan ([OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md)), cập nhật trạng thái tài liệu thành "Đã phê duyệt" và ghi kết quả vào lịch sử chỉnh sửa.

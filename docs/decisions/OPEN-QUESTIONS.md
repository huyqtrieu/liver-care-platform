# Sổ câu hỏi mở — Nền tảng theo dõi ngoại trú Ghép Gan

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.21 |
| Ngày | 2026-12-24 |
| Chủ sở hữu sổ | PM (cập nhật); BA rà soát vết truy |
| Phạm vi | Mọi câu hỏi mở / mục chờ chốt của BRD, SRS, ARCHITECTURE, DEPLOYMENT, TECH-STACK, HAZARD-LOG, TEST-STRATEGY |

## Lịch sử thay đổi

| Phiên bản | Ngày | Nội dung |
|---|---|---|
| 1.21 | 2026-12-23 | M4-BRD 1.0 (workflow milestone-brd): thêm OQ-090 (nghĩa công thức TTL token video; TTL không cắt cuộc gọi đang diễn ra), OQ-091 (cùng tài khoản vào phòng từ thiết bị thứ hai), OQ-092 (ai được ở trong phòng "1:1"; căn cứ truy cập cũ trong danh sách người trong phòng), OQ-093 (đá người bị thu hồi quyền hoặc hết hạn break-glass khỏi phòng video — HZ-51); OQ-028 ghi chú phần staging của M4 (C-18 của M4-BRD); OQ-030 nêu thêm hình thức `video` cho loại `xetNghiem`/`bilan`. |
| 1.20 | 2026-12-23 | M3-BRD (workflow milestone-brd, gate chủ dự án 2026-12-23, quyết định D24): OQ-003 — người dùng miễn tạm cổng "CSO đánh giá HZ-48…HZ-53 trước consumer đầu tiên" (bản 1.11) cho mọi consumer merge trước M5, gồm `applyStaffTeams` (M2-L15a) và consumer luồng tài liệu/AI của M3 (M3.5b, M3.7, M3.9); CSO vẫn bắt buộc đánh giá trước consumer cảnh báo/thông báo ở M5 và trước UAT M7; trạng thái vẫn Mở. OQ-089: cột milestone đổi thành lát cắt lõi (M3-BRD D19). |
| 1.19 | 2026-12-24 | Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 1.18 | 2026-12-23 | M2-L16: OQ-022 ghi quyết định tạm của chủ dự án — mã hồ sơ nhận nguyên như gửi (đọc bằng AI hoặc nhập tay, không kiểm định dạng), không gửi thì server sinh `PATIENT_CODE_PREFIX` + số (mặc định `HS-`); thêm cột mã người bệnh của BV tùy chọn; quy tắc chống trùng và mẫu CSV dùng giá trị tạm của M2-BRD L16 (chưa duyệt). Câu hỏi vẫn mở. |
| 1.17 | 2026-12-23 | Audit toàn repo: thêm OQ-089 — xử lý dữ liệu lâm sàng bị thiếu (PELD thiếu z-score, triage thiếu thẻ phân), chờ khoa + CSO. |
| 1.16 | 2026-12-23 | Audit toàn repo: thêm OQ-088 — 3 advisory High trong toolchain mobile (`plist`, `domutils`) bỏ qua tạm để bật gate `pnpm audit` trong CI; CI chạy thêm integration test `apps/api` và build 3 image. |
| 1.15 | 2026-12-23 | M2-L3 (reauth, FR-1009): thêm OQ-087 — reauth nhận access token đã hết hạn của chính phiên, quyết định tạm của người dùng; giới hạn thử `REAUTH_MAX_ATTEMPTS` giá trị tạm 5 (chưa duyệt). |
| 1.14 | 2026-12-23 | M2-L2 (khóa tài khoản, FR-1003, FR-1008): người dùng chọn giá trị tạm cho OQ-078 (khóa tự động chỉ ghi `lockedUntil`/`lockNeedsAdmin`, `status` giữ `active`; đếm theo username; mặc định cắt phiên `LOCKOUT_SESSIONS=revoke`, keep-session mode có thật) và OQ-077 (sai TOTP không tính vào bộ đếm khóa, `LOCKOUT_COUNT_TOTP=false`). Cả hai vẫn mở, chờ chủ sở hữu chốt. |
| 1.13 | 2026-12-23 | M2-L4a (`GET /v1/me` và đăng xuất, workflow task-to-pr): thêm OQ-085 (phân quyền route tự phục vụ — chốt (a) `@Authenticated()`, ngoại lệ của quy ước `@RequirePerm` / ARC-03) và OQ-086 (đăng xuất khi phiên đã idle — chốt giữ idle guard, client xóa token cục bộ). Cả hai do chủ dự án (huyqtrieu) quyết ở gate `approve-trd` 2026-12-23 và đóng ngay. |
| 1.12 | 2026-12-23 | OQ-060: ghi hiện trạng — GitHub Actions workflow `CI` (`.github/workflows/ci.yml`, chạy khi push `main` và khi mở PR) đã chạy từ PR #4 (2026-12-23) và xanh trên PR #4, PR #5 và `main`. Không đóng OQ-060: remote đích dài hạn và việc chạy CI trên máy chủ nước ngoài vẫn chờ Pháp chế + CNTT BV xác nhận. |
| 1.11 | 2026-12-23 | OQ-003: người dùng quyết định merge M1 vào `main`, gồm event bus M1-L11…L13, **trước khi CSO đánh giá HZ-48…HZ-53** (thay cho cổng "không merge trước CSO" ghi ở 1.9). Lý do: M1 không có consumer nào, nên chưa đường cảnh báo hay thông báo nào chạy qua event bus. Đánh giá của CSO vẫn bắt buộc trước khi thêm consumer đầu tiên (M3/M5). |
| 1.10 | 2026-12-23 | M1-L16b: OQ-008 ghi đề xuất từ M1-L14 (worker gọi `ai-extractor` qua HTTP nội bộ, không route công khai); OQ-009/OQ-023 ghi trạng thái spike S1 — chờ spec, M1 chạy `MockOcrAdapter`, spike thật đề xuất dời M3. Không OQ nào được đóng. |
| 1.9 | 2026-12-23 | M1-L11: OQ-010 — người dùng chấp nhận tạm đề xuất kết luận spike S2 thay mặt Nhóm dự án (gate G-S2), Nhóm dự án xác nhận; L11–L13 làm trên nhánh riêng, **không merge trước khi CSO đánh giá HZ-48…HZ-53 (OQ-003)**. OQ-080 — giá trị tạm 30 / 30 / 14 ngày cấu hình qua env (`OUTBOX_RETENTION_DAYS`, `PROCESSED_EVENTS_RETENTION_DAYS`, `DLQ_RETENTION_DAYS`). Cả hai vẫn Mở. |
| 1.8 | 2026-12-23 | M1-L10: OQ-083 ghi lựa chọn tạm của người dùng — người bệnh ngoài phạm vi trả 404 `NOT_FOUND` giống hồ sơ không tồn tại, audit `denied`; trạng thái vẫn Mở, chờ PO + CNTT BV. |
| 1.7 | 2026-12-23 | M1-L6: OQ-077 ghi giá trị tạm 5 lần/challenge do người dùng chọn (cấu hình được qua `MFA_MAX_ATTEMPTS`); trạng thái vẫn Mở, chờ CSO + CNTT BV. Lần sai TOTP chưa tính vào bộ đếm khóa (bộ đếm làm ở M2). |
| 1.6 | 2026-12-23 | M1-L15 (spike S2): OQ-010 ghi đề xuất kết luận — giữ BullMQ 6.9, Valkey chính, backend PostgreSQL của BullMQ là đích chuyển thủ công — kèm link ARCHITECTURE mục 10.2; trạng thái vẫn Mở, chờ Nhóm dự án. |
| 1.5 | 2026-12-22 | Review BRD lát M1-L1a (workflow brd-to-pr — id dạng UUID trong contracts): thêm OQ-084 (UUID nil/max trong `idSchema`, id chữ thường cho so sánh `===`, `z.uuid()` hay `z.guid()`); thêm OQ-084 vào dòng ưu tiên tuần. |
| 1.4 | 2026-12-22 | Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22): thêm OQ-077 (giới hạn thử TOTP), OQ-078 (lockout theo username bị lạm dụng — HZ-53), OQ-079 (ngân sách độ trễ báo cáo Nguy hiểm → thông báo đầu tiên — NFR-036), OQ-080 (thời hạn lưu outbox/`processed_events`/DLQ — NFR-077), OQ-081 (dead-man switch worker — HZ-52), OQ-082 (đối soát lâm sàng sau khôi phục PITR), OQ-083 (403 hay 404 cho tài nguyên ngoài phạm vi); OQ-060 cập nhật theo quyết định người dùng (có remote GitHub `origin`); bổ sung OQ-001 (bus factor — RA-08), OQ-048 (tải vận hành — SL-09/RA-13), OQ-022 (contract cho phép null), OQ-057 (đề xuất dời "cần trước" lên M2); ghi chú "chưa khởi động" cho OQ-003, OQ-006, OQ-009, OQ-023, OQ-061 (RA-10). |
| 1.3 | 2026-12-22 | Ghi quyết định người dùng 2026-12-22: OQ-060 quyết định tạm (repo local, kiểm tra local trước commit; còn mở phần chọn remote); OQ-062 đóng (Vitest cho `apps/api`); OQ-064 đóng (`apps/ai-extractor` độc lập + adapter pattern); OQ-061 ghi chú chưa có thông tin; OQ-076 đang xử lý; cập nhật dòng ưu tiên tuần. |
| 1.2 | 2026-12-22 | Thêm OQ-076 (phân tầng lại MoSCoW — audit sẵn sàng phát triển); dòng ưu tiên tuần chặn M1; bỏ nhắc "TRD" (OQ-008, OQ-029). |
| 1.1 | 2026-12-22 | Thêm OQ-060…OQ-075 và mở rộng OQ-032 theo audit R2. |

## Cách dùng

- **Ưu tiên tuần này (chặn M1): OQ-061, OQ-076; OQ-077 (trước T6), OQ-083 (trước T8), OQ-080 (trước T9), OQ-084 (trước T4a — L1b); OQ-003 (khoa đánh giá HZ-48…HZ-53 trước T9); OQ-060 còn mở remote đích dài hạn + bật CI. OQ-062, OQ-064 đã đóng 2026-12-22.**

- Đây là **sổ câu hỏi mở duy nhất** của dự án (thay BRD mục 14 + 13.3, SRS 2.5.1, ARCHITECTURE mục 12, DEPLOYMENT mục 11, TECH-STACK mục 10, HAZARD-LOG mục 6 và "sổ quyết định" ở TEST-STRATEGY). Tài liệu khác chỉ trỏ tới mã `OQ-xxx`, không giữ danh sách riêng.
- **ID ổn định**: `OQ-001…` không đánh lại số, không tái sử dụng. Câu mới thêm vào cuối dải (OQ-060 trở đi) và đặt đúng nhóm milestone khi hiển thị.
- **Chủ sở hữu quyết định** là bên ký chốt câu trả lời; PM theo dõi hạn, BA cập nhật FR/NFR/BR bị ảnh hưởng khi câu được chốt.
- **Cần trước milestone**: mốc muộn nhất phải có câu trả lời (Sprint 0, M1…M9 theo BRD 13.2). Pilot **M8 dùng dữ liệu thật**, nên mọi điều kiện dữ liệu thật (DPIA, kết luận SaMD, hazard log đã ký, pentest, hồ sơ ATTT, ký duyệt bộ luật triage, số trực thật) phải xong **trước M8**.
- **Trạng thái**: `Mở` hoặc `Đóng (YYYY-MM-DD)`. Chỉ đóng khi có biên bản/ý kiến chính thức của chủ sở hữu; ghi nơi lưu bằng chứng vào cột câu hỏi. Khi đóng: cập nhật giá trị chốt vào tài liệu nguồn (SRS là chuẩn cho giá trị) rồi mới đổi trạng thái. Câu đã đóng giữ nguyên dòng để vết truy.
- Giá trị trong cột câu hỏi ghi "đề xuất" là đề xuất của nhóm dự án, **chưa phải quyết định**.
- Sắp xếp: theo "cần trước milestone", rồi theo ID.

## Danh sách

| ID | Câu hỏi | Ảnh hưởng (FR/NFR/BR) | Chủ sở hữu quyết định | Cần trước milestone | Trạng thái | Nguồn cũ |
|---|---|---|---|---|---|---|
| OQ-001 | **Nhân sự dự án từ M1** (đề xuất): tech lead, backend, web FE, mobile, DevOps, QA, PO/PM (bán thời gian) (khoa cử); xác nhận capacity sprint 1. **Bổ sung 2026-12-22 (review CP1 — RA-08):** hiện chỉ **1 nhà phát triển** (bus factor 1) trong khi kế hoạch giả định đội 7+ vai trò và lát cắt song song M2–M5 — đề xuất ghi thành rủi ro dự án có trigger (chưa chốt nhân sự khi qua checkpoint kế tiếp → báo BGĐ); chờ nhà thầu + BGĐ | Toàn bộ kế hoạch M1–M9 | Nhà thầu + BGĐ | Sprint 0 | Mở | Mới (audit R2 — F15) |
| OQ-002 | **Baseline và quy trình làm việc**: commit baseline + tag bản tài liệu đem ký; backlog, Definition of Ready/Done, nhịp sprint | Toàn bộ kế hoạch M1–M9 | PO + PM | Sprint 0 | Mở | Mới (audit R2 — F15) |
| OQ-003 | Ai ký duyệt an toàn lâm sàng (hazard log, bộ luật triage, nội dung an toàn của bản OTA). **Đóng 2026-12-24 (chủ dự án):** không dùng vai trò riêng; Trưởng khoa (hoặc người được ủy quyền) ký. Khoa đánh giá HZ-48…HZ-53 trước khi thêm consumer đầu tiên (M3/M5). **2026-12-23 (người dùng, M3-BRD D24):** miễn tạm cổng này cho mọi consumer merge trước M5 — `applyStaffTeams` (M2-L15a) và consumer luồng tài liệu/AI M3 (M3.5b, M3.7, M3.9); khoa vẫn đánh giá HZ-48…HZ-53 trước consumer cảnh báo/thông báo ở M5 và trước UAT M7 — tạm, chờ Trưởng khoa xác nhận miễn này. | BR-77 | Chủ dự án | Sprint 0 | Đóng | HAZARD §6 #1 |
| OQ-004 | **Phân tầng MoSCoW V1** (BRD mục 6.0) | BRD 6.0 (mọi FR) | PO đề xuất, khoa duyệt | Sprint 0 | Mở | BRD §14 #34 |
| OQ-005 | **Kế hoạch dự án và ngân sách**: ngày M7–M9, thứ tự release, ước lượng chi phí (phát triển, hạ tầng, vendor, nhân sự vận hành); ngân sách capex/opex, báo giá VNG/FPT, VM + băng thông LiveKit self-host, VPN cloud ↔ BV, SMS — cần báo giá chính thức | BRD 13.2 (M1–M9) | BGĐ + CNTT BV + PO | Sprint 0 | Mở | BRD §14 #30 (phần kế hoạch/chi phí); DEPLOYMENT #3 |
| OQ-006 | **Nhà cung cấp SMS/Zalo ZNS** cho (a) OTP đăng nhập người bệnh (FR-1005, Must — phụ thuộc cứng V1) và (b) kênh dự phòng cảnh báo "Nguy hiểm" (FR-1206; Should — nâng thành Must khi chốt; trước đó điều dưỡng trực gọi điện thủ công). Chọn vendor ở Sprint 0; đăng ký SMS brandname/Zalo OA **cần xong trước M2**; phương án tạm kích hoạt tài khoản qua nhân viên tại khoa — đề xuất. **Chưa khởi động tại 2026-12-22** (review CP1 — RA-10): đề xuất gửi văn bản chính thức ngay, PM theo dõi ngày gửi/hạn trả lời. | FR-1005, FR-1206 | CNTT BV + pháp chế (khoa duyệt phương án tạm) | Sprint 0 | Mở | BRD §14 #5; DEPLOYMENT #4; TECH-STACK #6 |
| OQ-060 | **Nơi lưu mã nguồn và CI/CD**: GitHub (máy chủ nước ngoài) hay hệ thống Git/CI nội địa (GitLab tự host…); ảnh hưởng egress build và chuyển dữ liệu xuyên biên giới (mã nguồn, secret CI). **Quyết định tạm 2026-12-22:** kiểm tra chạy local bằng `pnpm typecheck && pnpm test && pnpm lint` trước mỗi commit; workflow `.github/workflows/ci.yml` giữ sẵn nhưng chưa chạy. **Cập nhật 2026-12-22 (quyết định người dùng, review CP1 — RA-09):** repo **có remote GitHub `origin`** do chủ repo cấu hình — giữ remote; chủ repo tự kiểm tra repo ở chế độ private và tự push; agent không push. **Cập nhật 2026-12-23 (hiện trạng, không phải quyết định):** GitHub Actions workflow `CI` (`.github/workflows/ci.yml`, chạy khi push `main` và khi mở PR) đã chạy từ PR #4 (2026-12-23) và xanh trên PR #4, PR #5 và `main`; kiểm tra local trước commit vẫn giữ. **Còn mở:** remote đích dài hạn (GitHub vs Git nội địa — đánh giá cùng OQ-031) và xác nhận cho phép CI chạy trên GitHub (egress mã nguồn, secret CI). **Xử lý nếu mất máy** (đề xuất): backup định kỳ repo (`git bundle`) ra ổ của BV/nhà thầu | Vận hành (DEPLOYMENT), BR-45 | Pháp chế + CNTT BV | Sprint 0 | Quyết định tạm 2026-12-22 (có remote GitHub `origin`); CI GitHub Actions chạy từ 2026-12-23; còn mở remote đích dài hạn + xác nhận CI trên GitHub | Mới (audit R2); DEPLOYMENT 1.3 §11; review CP1 (RA-09) |
| OQ-061 | **Định danh và tài khoản phát hành app**: bundle ID / application ID, tài khoản Apple App Store + Google Play và số D-U-N-S **đứng tên BV** (pháp nhân); khóa ký APNs/FCM thuộc tài khoản BV (chi tiết hóa phần tài khoản store của OQ-047). 2026-12-22: chưa có thông tin từ BV. **Chưa khởi động tại 2026-12-22** (review CP1 — RA-10): đề xuất gửi văn bản chính thức ngay, PM theo dõi ngày gửi/hạn trả lời. | NFR-066, BR-74 | BV (pháp nhân) | Sprint 0 | Mở | Mới (audit R2); DEPLOYMENT 1.3 §11 |
| OQ-062 | **Test runner cho `apps/api`** (đề xuất Vitest để thống nhất với các gói khác, hoặc Jest). **Chốt 2026-12-22: Vitest** cho `apps/api` (`packages/*` giữ `node --test`) | TEST-STRATEGY | Tech lead | Sprint 0 | Đóng (2026-12-22) | Mới (audit R2) |
| OQ-076 | **Phân tầng lại MoSCoW: 93/102 FR đang là Must** — mục tiêu ~60% Must trước khi ký baseline. Đang xử lý: đề xuất tại [MOSCOW-PROPOSAL.md](../01-requirements/MOSCOW-PROPOSAL.md) (đã soạn 2026-12-22: 93 → 75 Must), chờ PO + khoa duyệt | BRD 6.0 (mọi FR), OQ-004 | PO + khoa | Sprint 0 | Mở (đang xử lý) | Mới (audit sẵn sàng phát triển) |
| OQ-007 | **Hội đồng xác nhận stack**: ma trận stack, 3 shared packages, contract-first; ORM Drizzle 0.45 (dự phòng Prisma 7); mobile giữ Expo (không Kotlin/KMP) — đã chốt kỹ thuật, chờ HĐ xác nhận | ADR-003, ADR-009 | Hội đồng | M1 | Mở | BRD §14 #6; ARCH #9, #10; TECH-STACK #1, #2, #5 |
| OQ-008 | **Tên endpoint AI đích** (dưới `/v1`) và giao thức gọi `ai-extractor` (HTTP/gRPC nội bộ) — chốt trong PR triển khai (contract-first) **Đề xuất (M1-L14, 2026-12-23) — chờ Nhóm dự án:** worker gọi `ai-extractor` qua **HTTP nội bộ** (`POST /extract`, multipart tệp + `kind`, chỉ mạng private, không route công khai); route phía client giữ dưới `/v1/documents/:id` trong `apps/api`. | FR-402 | Nhóm dự án | M1 | Mở | BRD §14 #7 |
| OQ-009 | **Server OCR nội bộ BV — hợp đồng tích hợp**: hợp đồng API (endpoint, định dạng, **đơn vị** trả về, confidence), độ chính xác trên phiếu xét nghiệm của BV (bộ đánh giá, chỉ tiêu, hiệu chỉnh ngưỡng độ tin cậy 0,8). Gửi yêu cầu chính thức ở Sprint 0; cần cho spike M1. **Chưa khởi động tại 2026-12-22** (review CP1 — RA-10): đề xuất gửi văn bản chính thức ngay, PM theo dõi ngày gửi/hạn trả lời. **Trạng thái spike S1 (2026-12-23):** chờ spec; M1 chạy `MockOcrAdapter` theo spec giả định (ARCHITECTURE ADR-015), spike với server OCR thật đề xuất dời M3 — chờ CNTT BV. | FR-402, NFR-071, BR-78 | CNTT BV (khoa duyệt chỉ tiêu độ chính xác) | M1 | Mở | BRD §14 #4; ARCH #12; SRS O-14; DEPLOYMENT #14; TECH-STACK #7 |
| OQ-010 | **BullMQ backend PostgreSQL**: spike xác minh ở M1; trước đó dự phòng queue là chuyển thủ công theo runbook (ADR-008). **Spike S2 xong 2026-12-23 — đề xuất, chờ Nhóm dự án:** giữ BullMQ 6.9, Valkey chính, backend PostgreSQL của BullMQ là đích chuyển thủ công; số đo + runbook: [ARCHITECTURE mục 10.2](../02-architecture/ARCHITECTURE.md). **Gate G-S2: người dùng chấp nhận tạm 2026-12-23 thay Nhóm dự án — Nhóm dự án xác nhận; event bus (M1-L11…L13) chưa merge khi khoa chưa đánh giá (OQ-003).** | FR-1205 | Nhóm dự án | M1 | Mở | SRS O-19 |
| OQ-011 | **Mức kiểm chứng bảo mật**: OWASP ASVS Level 2 cho web/API (đề xuất); MASVS L2 cho dữ liệu sức khỏe trên mobile, chặn chụp màn hình (đề xuất) | NFR-019 | Hội đồng + CNTT BV | M1 | Mở | ARCH #11; SRS O-16; BRD §14 #31 (phần MASVS) |
| OQ-063 | **VNG vStorage có hỗ trợ presigned POST policy với điều kiện `content-length-range`** không; nếu không, phương án thay (kiểm tra kích thước sau upload + xóa) | FR-401 | CNTT BV | M1 | Mở | Mới (audit R2) |
| OQ-064 | **Vị trí mã nguồn `ai-extractor` trong monorepo** (`apps/ai-extractor` hay `services/…`), ngôn ngữ và cách build container riêng. **Chốt 2026-12-22:** `apps/ai-extractor` — ứng dụng **độc lập** (package, Dockerfile, container riêng), không import/không bị import bởi module khác ngoài `@liver-care/contracts`; **adapter pattern**: port `OcrProvider` (`extract(file, kind)` → kết quả theo schema contracts) với `BvOcrAdapter` (server OCR nội bộ BV) và `MockOcrAdapter` (dev/CI); đổi server OCR chỉ thay adapter; TypeScript (Node, cùng toolchain). Hợp đồng API OCR vẫn ở OQ-009/OQ-023 (ADR-015) | FR-402 | Tech lead | M1 | Đóng (2026-12-22) | Mới (audit R2) |
| OQ-065 | **VNG vCache (managed) có bật được AOF + `maxmemory-policy noeviction`** cho Valkey hàng đợi; nếu không, tự host Valkey trên VM | FR-1205, FR-1207 | CNTT BV | M1 | Mở | Mới (audit R2); DEPLOYMENT 1.3 §11 |
| OQ-066 | **Sản phẩm object storage cho phương án B (on-prem)**: giấy phép/phân phối MinIO đã thay đổi, image `minio/minio` không còn kéo ẩn danh từ Docker Hub (môi trường dev local đang dùng image Chainguard) — chọn sản phẩm S3-compatible có hỗ trợ dài hạn | FR-401, NFR-017 | CNTT BV | M1 | Mở | Mới (audit R2); DEPLOYMENT 1.3 §11 |
| OQ-077 | **Giới hạn số lần thử TOTP trên mỗi challenge** ở `/v1/auth/staff/mfa` (đề xuất 5 lần rồi hủy challenge, trả 429 `RATE_LIMITED`). **Tạm (người dùng 2026-12-23): 5, cấu hình qua `MFA_MAX_ATTEMPTS` (M1-L6) — vẫn chờ CNTT BV chốt;** lần sai TOTP có tính vào bộ đếm khóa FR-1003 không. **Tạm (người dùng 2026-12-23, M2-L2): không tính — cấu hình `LOCKOUT_COUNT_TOTP` (mặc định `false`); giới hạn mỗi challenge vẫn áp dụng — vẫn chờ CNTT BV chốt** | FR-1001, FR-1003, NFR-015, SRS 6.8 | CNTT BV | M1 (trước T6) | Mở | Mới (review CP1 2026-12-22 — SEC-05, BA-06, TL-15) |
| OQ-080 | **Thời hạn lưu dữ liệu hàng đợi**: outbox đã phát / `processed_events` / DLQ (đề xuất 30 / 30 / 14 ngày; **tạm áp dụng 2026-12-23 qua env, M1-L11 — vẫn chờ pháp chế + CNTT BV**); dữ liệu này chứa `patientId` + loại sự kiện = dữ liệu cá nhân liên quan sức khỏe | NFR-077, NFR-074, SRS 6.8 | Pháp chế + CNTT BV | M1 (trước T9; giá trị tạm cấu hình được) | Mở | Mới (review CP1 2026-12-22 — SEC-08, RA-13) |
| OQ-083 | **Tài nguyên/người bệnh ngoài phạm vi trả 403 `SCOPE_DENIED` hay 404 `NOT_FOUND`** (404 không lộ sự tồn tại của hồ sơ) — đề xuất 404. **Tạm (người dùng 2026-12-23): 404, đã làm ở M1-L10 — vẫn chờ PO + CNTT BV chốt** | FR-1006, FR-1404 | PO + CNTT BV | M1 (trước T8) | Mở | Mới (review CP1 2026-12-22 — BA-10) |
| OQ-084 | **Định dạng id UUID trong contracts — ba điểm còn mở** (đề xuất, chờ Tech lead): (a) `idSchema` (`z.uuid()`) hiện nhận UUID nil (`00000000-…`) và max (`ffffffff-…`) — có từ chối làm id thực thể không; (b) `z.uuid()` nhận chữ hoa, PostgreSQL trả chữ thường — cần quy ước id chữ thường (canonical) cho mọi so sánh `===` giữa id từ request và id từ DB, gồm hàm `canManageUser` trong `packages/core/src/access.ts` (khóa tự sửa tài khoản của chính mình, FR-901) có thể bị lách bằng id viết hoa từ L1b trở đi; sửa trong `access.ts` cần FR SRS + test biên, hoặc chuẩn hóa chữ thường ngay ở contracts; (c) dùng `z.uuid()` (RFC 9562) hay `z.guid()` | FR-901, FR-1006, FR-1401 | Tech lead | M1 (trước T4a — L1b) | Mở | Mới (review BRD M1-L1a 2026-12-22) |
| OQ-012 | **Phương án triển khai**: Cloud nội địa (A) / On-prem (B) / Hybrid (C — khuyến nghị); staging dựng khi chốt phương án | Hạ tầng V1 (DEPLOYMENT) | BGĐ + CNTT BV | M2 | Mở | DEPLOYMENT #1 |
| OQ-013 | **Cấp độ an toàn thông tin**: đề xuất cấp độ 3 (kèm phương án cấp độ 4) theo NĐ 85/2016 + TT 12/2022/TT-BTTTT; chốt cấp độ trước M2, hồ sơ cấp độ được phê duyệt trước M8 | NFR-017, BR-45 | CNTT BV + cơ quan chủ quản | M2 | Mở | BRD §14 #29 (phần ATTT); SRS O-17 (phần ATTT); DEPLOYMENT #2 |
| OQ-014 | **RPO/RTO**: mục tiêu đề xuất RPO ≤ 1 giờ (PITR/WAL) thay 24 h; RTO 4 h xung đột với ngân sách downtime tháng (~3,6 h ở 99,5%) | NFR-017, BR-26, NFR-034 | CNTT BV + BGĐ | M2 | Mở | BRD §14 #29 (phần RPO); SRS O-17 (phần RPO); ARCH #17; DEPLOYMENT #6 (phần RPO) |
| OQ-015 | **Xác minh VNG vDB PostgreSQL hỗ trợ PITR** (điều kiện để đạt RPO ≤ 1 giờ ở phương án A) | NFR-017 | CNTT BV + nhóm dự án | M2 | Mở | Mới (audit R2 — F5) |
| OQ-016 | **Quản lý bí mật và khóa** (đề xuất): sổ đăng ký bí mật; KMS của nhà cung cấp nếu có, nếu không dùng HashiCorp Vault/SOPS; khóa backup tách khỏi nhà cung cấp DR | Vận hành (DEPLOYMENT) | CNTT BV | M2 | Mở | Mới (audit R2 — F8) |
| OQ-017 | **Số liệu quy mô thật** (số BN đang theo dõi, số nhân viên) thay số đề xuất | NFR-006 | Khoa | M2 | Mở | SRS O-23 |
| OQ-018 | **Quy tắc tuổi 18** cho căn cứ liên kết `guardian`/`self`; liên kết `guardian` tự chuyển `reconfirm` khi đủ 18 tuổi (đã quyết định); hiệu lực các đồng ý do người giám hộ đã cấp và quyền riêng nhóm 16–18 tuổi — cần pháp chế xác minh | FR-1502 | Khoa + pháp chế | M2 | Mở | BRD §14 #10; SRS O-11 |
| OQ-019 | **Người bệnh vị thành niên 12–17 tuổi**: ai thao tác app (cha mẹ, trẻ hay cả hai), trẻ có tài khoản riêng không, cha mẹ còn thấy gì; độ tuổi tối đa khoa tiếp nhận và chuyển tiếp sang BV người lớn | FR-1501…FR-1506, FR-1601…FR-1604 | Khoa + pháp chế | M2 | Mở | BRD §14 #26; SRS O-13 |
| OQ-020 | **Loại ghi chú lâm sàng (NoteKind) điều dưỡng được ghi**: code hiện cho ghi mọi `NoteKind`; giới hạn `chanDoan`/`keHoach` là đề xuất | FR-103 | Khoa | M2 | Mở | BRD §14 #12 |
| OQ-021 | **Offline + đồng bộ ghi nhận hằng ngày**: đề xuất đồng bộ offline đầy đủ là Won't cho V1; hàng đợi offline cho báo cáo triệu chứng + ghi liều là Should (nhắc thuốc cục bộ là Must) | NFR-033 | Khoa | M2 | Mở | BRD §14 #17 |
| OQ-022 | **Tiếp nhận người bệnh**: trường bắt buộc, quy tắc chống trùng, mẫu CSV, có dùng mã người bệnh của BV không, nhập danh sách hiện có; vòng đời hồ sơ (chuyển viện, ngừng theo dõi, tử vong — tắt thông báo) và ai được đóng hồ sơ. **Ghi chú 2026-12-22 (review CP1 — BA-09):** contract `Patient` tạm cho phép null các trường `address`, `insuranceNo`, `bloodGroup`, `weightKg`, `heightCm`, `growthZ`, `doctorId`, `caregiver` cho tới khi chốt câu này **Quyết định tạm 2026-12-23 (chủ dự án, M2-L16 — chưa phải chốt của khoa):** mã hồ sơ do AI đọc hoặc nhập tay được giữ nguyên, không kiểm định dạng; thiếu thì server sinh `PATIENT_CODE_PREFIX` + 6 chữ số (mặc định `HS-`, cấu hình); cột `hospitalCode` (mã người bệnh của BV) tùy chọn, duy nhất khi có; chống trùng tạm theo `PATIENT_DUPLICATE_RULES` (trùng mã BV; trùng họ tên chuẩn hóa + ngày sinh); mẫu CSV tạm `hoTen,ngaySinh,gioiTinh,chanDoan,nhom,maBV,maHoSo`; trường bắt buộc tạm = tối thiểu FR-109. | FR-109, BR-90 | Khoa + nhóm dự án | M2 | Mở | BRD §14 #22; SRS O-06 |
| OQ-067 | **Khôi phục tài khoản người bệnh/gia đình**: mất hoặc đổi số điện thoại, gia đình dùng chung một máy; trạng thái liên kết **"chờ xác minh"** khi khôi phục/đổi số trước khi mở lại quyền xem hồ sơ | FR-1005, FR-1501…FR-1506 | PO + khoa | M2 | Mở | Mới (audit R2) |
| OQ-068 | **FR-1501 — kênh gửi yêu cầu liên kết**: gia đình tự gửi trong app (bằng mã hồ sơ) hay chỉ liên kết tại quầy/khoa do nhân viên thực hiện | FR-1501, FR-109 | PO + khoa | M2 | Mở | Mới (audit R2) |
| OQ-069 | **Break-glass và khóa idle trên app nhân viên mobile**: break-glass có trên app mobile hay chỉ web; cơ chế khóa idle app nhân viên (thời gian, mở khóa sinh trắc/PIN) | FR-1007, FR-1009, FR-1701 | PO + khoa / CNTT BV | M2 | Mở | Mới (audit R2) |
| OQ-070 | **Mã lỗi `ACCOUNT_LOCKED` lộ trạng thái khóa** — mâu thuẫn quy tắc một thông báo lỗi chung của FR-1001; đề xuất chỉ trả `ACCOUNT_LOCKED` sau khi mật khẩu đúng | FR-1001, FR-1404 | PO + CNTT BV | M2 | Mở | Mới (audit R2) |
| OQ-057 | **Tích hợp HIS/LIS/PACS/EMR**: ngoài phạm vi V1; CNTT BV khảo sát HIS/LIS đang dùng (nhà cung cấp, API/HL7/xuất tệp) để lập lộ trình V1.1 (ưu tiên nhập xét nghiệm một chiều từ LIS, định danh người bệnh từ HIS); khoa xác nhận phạm vi. **Bổ sung 2026-12-22 (review CP1 — SL-10):** định danh người bệnh từ HIS ảnh hưởng thiết kế khóa định danh `Patient` ngay từ V1 — đề xuất có câu trả lời phần định danh trước M2, chờ PO | BRD 4.2, DEF-06 | CNTT BV + khoa (PO quyết mốc) | M2 (đề xuất dời từ M9 — chờ PO) | Mở | BRD §14 #8 |
| OQ-078 | **Lockout theo username bị lạm dụng**: kẻ ngoài cố ý nhập sai để khóa tài khoản bác sĩ/điều dưỡng trực → đứt chuỗi ack cảnh báo (HZ-53). Cần chốt phạm vi đếm (username hay cặp username + IP/thiết bị), khóa cứng từ IP lạ, khóa có cắt phiên đang hoạt động không, quy trình mở khóa ngoài giờ. **Tạm (người dùng 2026-12-23, M2-L2): (1) khóa tự động chỉ ghi `staff_users.locked_until` (15 phút) và `lock_needs_admin` (lần khóa thứ 3 trong 24 giờ), `status` giữ `active` — khóa thủ công/deactivate mới đổi `status` (M2-L15b); tài khoản đang khóa tự động đọc ra từ hai cột này chứ không từ `status = locked` như dòng "Ra" của FR-1003; (2) đếm theo username (key Valkey `auth:login-failures:<staffId>`; đổi sang username + IP chỉ cần đổi key, chưa hiện thực); (3) `LOCKOUT_SESSIONS=revoke` (mặc định, theo FR-1008: cắt mọi phiên khi khóa) hoặc `keep` (chỉ chặn đăng nhập mới, phiên đang mở chạy tiếp — HZ-53); mở khóa: `POST /v1/staff/{id}/unlock` của admin kèm lý do — vẫn chờ PO + CNTT BV chốt** | FR-1003, FR-1008, NFR-015, FR-1207 | PO + CNTT BV | M2 | Mở | Mới (review CP1 2026-12-22 — SEC-06) |
| OQ-085 | **Phân quyền cho route tự phục vụ (`GET /v1/me`, `POST /v1/auth/logout`)** (TRD M2-L4a, OQ-NEW-1). `PermissionGuard` fail-closed và test quét route M1-L7 đòi `@Public()` hoặc `@RequirePerm`, nhưng 33 quyền SRS 6.7 không có quyền nào mọi vai trò cùng có. Phương án: (a) decorator `@Authenticated()` (cần access token hợp lệ — chữ ký, hạn, idle, `status` — nhưng không cần quyền vai trò) hay (b) BA thêm một quyền tự phục vụ vào SRS 6.7 (34 quyền, đổi `PERMS` và test (a) của L6). **Chốt 2026-12-23: (a)** — chủ dự án (huyqtrieu) quyết ở gate `approve-trd` của workflow task-to-pr M2-L4a. Chỉ với route có `@Authenticated()`, `PermissionGuard` cho qua khi có `req.user`; route không `@Public()`, không `@RequirePerm`, không `@Authenticated()` vẫn 403 `SCOPE_DENIED` có audit; test quét route khóa danh sách `@Authenticated()` đúng bằng `['/v1/me', '/v1/auth/logout']`. Đây là ngoại lệ của quy ước `@RequirePerm` (ARCHITECTURE ARC-03, M2-BRD mục 6). Không thêm ghi chú ký duyệt khoa (quyết định chủ dự án) | FR-1006, FR-1002; ARC-03 | Tech lead + BA | M2 | Đóng (2026-12-23) | Mới (TRD M2-L4a) |
| OQ-086 | **Đăng xuất khi phiên đã idle** (TRD M2-L4a, OQ-NEW-2). Guard M1-L8 trả 401 `idle` trước khi tới route, nên nhân viên bấm "Đăng xuất" sau 15 phút không hoạt động không thu hồi được family phía server; family còn tới trần `staffMaxHours` (refresh bị từ chối khi idle, tiếp tục cần reauth mật khẩu + TOTP). Phương án: miễn kiểm idle cho riêng route logout, hay giữ guard và để client xóa token cục bộ. **Chốt 2026-12-23: giữ idle guard cho logout, không miễn**; khi logout trả 401 (`details.reason` = `idle` hoặc `accessExpired`), client tự xóa token cục bộ và về màn đăng nhập (L4 web, L5 mobile) — chủ dự án (huyqtrieu) quyết ở gate `approve-trd` của workflow task-to-pr M2-L4a | FR-1002, FR-1009 | Tech lead + CNTT BV | M2 | Đóng (2026-12-23) | Mới (TRD M2-L4a) |
| OQ-087 | **Reauth nhận access token đã hết hạn** (M2-L3). Idle 15 phút bằng TTL access 15 phút và refresh bị từ chối khi idle, nên lúc reauth access token của phiên gần như luôn đã hết hạn. **Tạm (người dùng 2026-12-23): riêng `POST /v1/auth/reauth` (decorator `@Reauth()`) bỏ kiểm hạn access và idle; vẫn kiểm chữ ký, phiên chưa thu hồi, tài khoản `active`, trần `staffMaxHours`, và bắt buộc mật khẩu + TOTP; sai liên tiếp `REAUTH_MAX_ATTEMPTS` (giá trị tạm 5 = `failLock`, chưa duyệt) thì thu hồi phiên — vẫn chờ Tech lead xác nhận.** Phương án khác: nhận diện phiên bằng refresh token trong body; hoặc chỉ nhận access còn hạn (reauth gần như không dùng được) | FR-1009, FR-1002, NFR-014 | Tech lead | M2 | Mở | Mới (M2-L3) |
| OQ-088 | **Lỗ hổng mức High trong dependency gián tiếp của toolchain mobile** (audit 2026-12-23). `pnpm audit --prod` báo: `plist` <5.0.1 GHSA-rwwr-mcmf-whxp (qua `expo` → `@expo/config-plugins` → `xcode` → `simple-plist`, chỉ dùng lúc build/prebuild) và `domutils` ≤4.0.2 GHSA-42h4-gpjh-8xhf, GHSA-67qx-9g9r-35qr (qua `react-native-svg` → `css-select`, chạy ở client khi parse SVG; app chỉ render SVG của chính mình). Bản vá là major mới, ép override có thể làm vỡ build Expo. **Tạm (audit 2026-12-23): bỏ qua đúng 3 ID này trong `package.json` `pnpm.auditConfig.ignoreGhsas`; gate CI `pnpm audit --prod --audit-level high` chặn mọi advisory High mới — chờ Tech lead nâng `expo`/`react-native-svg` khi có bản tương thích rồi xóa ignore.** | NFR-010, TEST-STRATEGY gate 6, DEPLOYMENT 9.5 | Tech lead | M2 | Mở | Mới (audit 2026-12-23) |
| OQ-089 | **Dữ liệu đầu vào lâm sàng bị thiếu** (audit 2026-12-23): (1) PELD khi `growthZ` thiếu (`null`): `peld.ts` coi như tăng trưởng bình thường, bỏ số hạng +0,667 — nên trả "không tính được / thiếu z-score" hay tính như hiện tại kèm cảnh báo? (2) `triage()` khi `stoolColor` là `null` (cột nullable): `null <= 3` đúng nên mọi báo cáo thành Nguy hiểm — cần quy tắc "không có thẻ phân = không xét". Không đổi mã trước khi khoa chốt (thay đổi triage cần hazard log + ký duyệt) | FR-301, FR-205, FR-209, SRS 6.1, 6.4 | Khoa | Lát cắt lõi FR-301/FR-209 (cùng thời gian M3 — M3-BRD D19) | Mở | Mới (audit 2026-12-23) |
| OQ-023 | **Server OCR nội bộ — SLA & năng lực**: SLA (mục tiêu AI < 30 s/trang), năng lực phục vụ thêm tải, giờ bảo trì, đường mạng từ hạ tầng nền tảng (A cloud — VPN site-to-site / B on-prem) tới server OCR; quyết định phần AI đạt điều kiện go-live hay chỉ dùng nhập tay FR-408. **Chưa khởi động tại 2026-12-22** (review CP1 — RA-10): đề xuất gửi văn bản chính thức ngay, PM theo dõi ngày gửi/hạn trả lời. **Trạng thái spike S1 (2026-12-23):** chưa đo được SLA vì chưa có spec/endpoint; đề xuất đo ở spike M3 — chờ CNTT BV. | NFR-005, FR-408, BR-78 | CNTT BV | M3 | Mở | BRD §14 #14; ARCH #13; SRS O-14; DEPLOYMENT #14; TECH-STACK #7 |
| OQ-024 | **Người duyệt kết quả AI**: hiện bác sĩ và điều dưỡng (quyền `document:approve`) đều được duyệt từng giá trị — có giới hạn chỉ bác sĩ không? | FR-404 | Khoa | M3 | Mở | BRD §14 #15; HAZARD §6 #4 (người duyệt) |
| OQ-025 | **Nhập và chuẩn hóa xét nghiệm**: bắt buộc người nhập ≠ người duyệt khi nhập tay; bác sĩ đồng ký cho chỉ số đầu vào điểm; ngưỡng miền sinh lý từng chỉ số; cửa sổ ghép chỉ số tính PELD/MELD (đề xuất ≤ 24 giờ quanh ngày lấy mẫu) | FR-102, FR-301, FR-302, FR-404, FR-408, FR-409, BR-52, BR-91 | Khoa | M3 | Mở | BRD §14 #21; SRS O-03, O-04, O-05; HAZARD §6 #4 (cửa sổ ghép mẫu, đơn vị) |
| OQ-026 | **Căn cứ xử lý và đồng ý**: (a) căn cứ pháp lý cho xử lý dữ liệu khám chữa bệnh là đồng ý `care` hay căn cứ khác — ma trận căn cứ theo mục đích (điều trị, tin nhắn, AI, video, push); (b) hệ quả khi rút `care`; (c) `childAgreed` bắt buộc hay không, từ độ tuổi nào; (d) quy trình khi nhiều người giám hộ bất đồng | FR-1601, FR-1603, NFR-072, BR-67 | Pháp chế + khoa | M3 | Mở | BRD §14 #3; SRS O-10 |
| OQ-027 | **Rút đồng ý `aiReading` và `noticeVersion`**: xử lý giá trị xét nghiệm chưa duyệt khi rút `aiReading`; có yêu cầu cấp lại đồng ý khi `noticeVersion` tăng không | FR-1604 | Pháp chế + khoa | M3 | Mở | SRS O-21 |
| OQ-028 | **Hạ tầng LiveKit self-host V1** (đã chốt self-host trong nước): năng lực VM (A) / máy chủ DMZ (B), băng thông, mở cổng UDP/TCP, domain + chứng chỉ TURN/TLS. **Ghi chú (M4-BRD, 2026-12-23):** hạn "M4" là phần staging của M4 — thoát M4 kiểm trên Docker Compose local/LAN; kiểm "media trong lãnh thổ VN" và TURN/TLS ở staging, trước kiểm thoát staging (DEPLOYMENT dòng M4); đề xuất, chờ PO + CNTT BV | FR-1301…FR-1304 | CNTT BV | M4 | Mở | DEPLOYMENT #5 |
| OQ-029 | **Thiết kế phân phối khóa E2EE của LiveKit self-host** — chưa chứng minh "server chỉ thấy ciphertext" | FR-1303 | Nhóm dự án | M4 | Mở | SRS O-18 |
| OQ-030 | **Chính sách lịch hẹn**: hạn chót gia đình hủy/đổi lịch từ app; khoa từ chối hoặc đề xuất giờ khác; vắng mặt (`vangMat`); tự đóng lịch quá giờ chưa xác nhận. **Nêu thêm (M4-BRD, 2026-12-23):** người chăm sóc có được đặt hình thức `video` cho loại `xetNghiem`/`bilan` (cần lấy mẫu trực tiếp) không — tạm thời code không chặn, dựa vào bước nhân viên xác nhận (từ chối hoặc đổi sang trực tiếp) theo quyết định chủ dự án 2026-12-23; chính sách chờ khoa | FR-601 | Khoa | M4 | Mở | BRD §14 #32; SRS O-20 |
| OQ-090 | **TTL token video** (M4-BRD): (a) đọc công thức SRS FR-1302/6.8 "min(2 giờ, thời điểm hết cửa sổ vào phòng + 60 phút)" là `exp = min(iat + 2 giờ, giờ hẹn + 60 phút + 60 phút)` có đúng ý không; (b) LiveKit tự làm mới token cho người đang trong phòng nên TTL chỉ giới hạn việc vào/kết nối lại — cuộc gọi có phải bị kết thúc ở mốc nào không. Tạm thời: giá trị là cấu hình, nhãn "chưa duyệt" (M4-L3, M4-L7a) | FR-1302, SRS 6.8 | Khoa + CNTT BV (PO quyết mốc) | M4 | Mở | Mới (M4-BRD C-02, C-15) |
| OQ-091 | **Cùng tài khoản vào phòng video từ thiết bị thứ hai**: từ chối hay cho phép (SRS FR-1302 "đề xuất cần duyệt"). Tạm thời: cấu hình, mặc định đề xuất "từ chối khi thiết bị đầu còn trong phòng"; mã từ chối `SCOPE_DENIED` + reason `otherDevice` (quyết định chủ dự án 2026-12-23, M4-BRD D-20) | FR-1302 | PO + khoa | M4 | Mở | Mới (M4-BRD C-07) |
| OQ-092 | **Ai được ở trong phòng video "1:1"**: mọi nhân viên trong nhóm có `video:join`, mọi người chăm sóc có liên kết `active` (kể cả mức `view`), nhân viên ngoài nhóm có grant break-glass còn hạn, mọi `head` (phạm vi toàn khoa) và `onCall` khi có (M5, OQ-033) đều xin được token — có giới hạn số người/vai trò/căn cứ truy cập không. Gộp thêm (quyết định chủ dự án vòng 2, 2026-12-23): căn cứ truy cập trong danh sách người trong phòng là giá trị lúc cấp token, người đã bị thu hồi/hết hạn vẫn hiện căn cứ cũ cho tới khi rời phòng — chấp nhận hay phải làm mới. Tạm thời theo SRS 6.7 + UI hiện danh sách người trong phòng kèm vai trò và căn cứ truy cập + audit (M4-BRD D-21, D-35); đề xuất, chờ PO + khoa + pháp chế | FR-1301, FR-1302, SRS 6.7, HZ-64 | PO + khoa + pháp chế | M4 | Mở | Mới (M4-BRD C-14) |
| OQ-031 | **Đánh giá chuyển dữ liệu xuyên biên giới** cho từng vendor nước ngoài (Expo Push và FCM/APNs, push service trình duyệt cho Web Push, EAS; SMS/Zalo ZNS nếu chọn vendor ngoài) theo Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP. Video đã self-host trong nước — không thuộc danh sách | FR-1201…FR-1206, BR-45 | Pháp chế | M5 | Mở | BRD §14 #2; TECH-STACK #3 |
| OQ-032 | **Mô hình trực và leo thang cảnh báo Nguy hiểm**: giá trị T (phút), lịch trực, chủ sở hữu cảnh báo ngoài giờ/đêm/cuối tuần, giờ phục vụ kênh tin nhắn, câu chữ "app không thay thế cấp cứu" và thông điệp "Khoa sẽ xem trong ngày" khớp SLA. Giá trị tạm cấu hình được trước M5; lịch trực thật trước M8. Bổ sung (audit R2): **hết chuỗi leo thang mà không ai ack** thì xử lý thế nào — lặp lại chuỗi, gọi điện thủ công, kênh dự phòng FR-1206 (HZ-43) | FR-1207, FR-1702, FR-206, BR-40 | Khoa + BGĐ | M5 | Mở | BRD §14 #19; SRS O-01; ARCH #16; HAZARD §6 #4 (T leo thang, lịch trực); HAZARD 1.1 (HZ-43); audit R2 |
| OQ-033 | **Quyền tạm thời `onCall`** cho bác sĩ trực khác nhóm (đề xuất): giới hạn đúng BN bị cảnh báo, hết hiệu lực khi cảnh báo đóng, có audit | FR-1207 | Khoa | M5 | Mở | Mới (audit R2 — F4) |
| OQ-034 | **Quên thuốc chống thải ghép**: có tự phát hiện từ `DoseLog` không; quy trình xử lý quên liều (thuốc nào, quên bao lâu, uống bù, mức phân loại); có theo dõi nồng độ đáy tacrolimus/thuốc ức chế miễn dịch khác không | FR-501…FR-505 | Khoa | M5 | Mở | BRD §14 #18; SRS O-07 (phần tacrolimus, quên liều); HAZARD §6 #4 (thuốc chống thải ghép) |
| OQ-035 | **Vòng đời báo cáo triệu chứng** `stable`/`caution`: ai đóng, khi nào, có tự đóng/gộp theo ngày không | FR-205 | Khoa | M5 | Mở | BRD §14 #20 |
| OQ-071 | **Nội dung thông báo theo từng sự kiện** (push/SMS/Web Push): câu chữ, mức chi tiết dữ liệu sức khỏe hiển thị trên màn hình khóa; rà soát pháp lý | FR-1201…FR-1208 | PO + pháp chế | M5 | Mở | Mới (audit R2) |
| OQ-079 | **Ngân sách độ trễ "báo cáo Nguy hiểm → thông báo đầu tiên"** tới người phụ trách (giá trị mục tiêu, cách đo, ngưỡng cảnh báo vận hành) — đề xuất thêm NFR mới (SRS NFR-036, chưa có số) | NFR-036, FR-1207, FR-1204, FR-1206, BR-16 | khoa | M5 | Mở | Mới (review CP1 2026-12-22 — SL-07) |
| OQ-081 | **Dead-man switch / heartbeat worker và bộ quét leo thang**: giám sát ngoài tiến trình (heartbeat, chỉ số cảnh báo `open` quá `escalateAt`), người nhận khi worker chết, banner cho nhân viên lâm sàng, chạy nhiều bản bộ quét — xem HZ-52 | FR-1207, NFR-035, NFR-061, NFR-034 | CNTT BV | M5 | Mở | Mới (review CP1 2026-12-22 — RA-02) |
| OQ-036 | **Ngưỡng phân loại triệu chứng** (`triage.ts` — gồm đề xuất `dauBung` ≥ `caution`, ngưỡng sốt 38,0 °C cho trẻ sau Kasai/ức chế miễn dịch, `phanBac` khi thẻ 4–7) và **màu thẻ phân** (hiệu chỉnh theo thẻ in); ký duyệt bộ luật triage trước dữ liệu thật | FR-202, FR-209, BR-60 | Khoa | M6 | Mở | BRD §14 #1 (phần ngưỡng triage, thẻ phân); HAZARD §6 #4 (luật sốt/đau bụng) |
| OQ-037 | **Công thức PELD** (UNOS 2002 cổ điển — đề xuất mặc định, hay bản OPTN sau 2023-07-13) và **ngưỡng phân nhóm 20/10** dùng chung PELD/MELD | FR-301, FR-302 | Khoa | M6 | Mở | BRD §14 #1 (phần PELD/ngưỡng nhóm; "Q14.1"); HAZARD §6 #4 (phiên bản PELD) |
| OQ-038 | **PELD — hạng tử tuổi** [cần xác minh OPTN]: hạng tử 0,436 có kéo dài tới 24 tháng cho trẻ được đưa vào danh sách chờ trước 1 tuổi không? (tuổi hiện tính tại ngày lấy mẫu) | FR-301 | Khoa | M6 | Mở | BRD §14 #16 |
| OQ-039 | **Mẫu "không triệu chứng hôm nay"** (`noSymptoms`) cho trẻ em: có mở cho nhóm PELD không (hiện ẩn) | FR-204, FR-207 | Khoa | M6 | Mở | BRD §14 #1 (phần `noSymptoms`); SRS O-08 |
| OQ-040 | **Duyệt nội dung tài liệu hướng dẫn** (bài viết cho gia đình) trước khi phát hành | Bài viết hướng dẫn (cổng `draft` — TEST-STRATEGY mục 11) | Khoa | M6 | Mở | BRD §14 #1 (phần nội dung tài liệu) |
| OQ-041 | **Các điểm triage lâm sàng còn mở** (ghi hazard log, không đổi logic code trước khi khoa ký): tick "Sốt" không nhập nhiệt độ; sốt ở trẻ sau Kasai/sau ghép; đau bụng sau ghép; co giật; xuất huyết ngoài tiêu hóa; trẻ nhũ nhi bú kém; nôn khiến không uống được tacrolimus; giá trị xét nghiệm nguy hiểm (critical values) có sinh cảnh báo không; bộ triệu chứng | FR-202, FR-209, SRS 6.4 | Khoa | M6 | Mở | BRD §14 #23; SRS O-07; HAZARD §6 #4 (bộ triệu chứng, critical values) |
| OQ-042 | **Điểm lâm sàng ở giao diện báo cáo** (ghi hazard log, không đổi code triage): (a) Kasai + sốt — mâu thuẫn giữa kết quả triage và màn khẩn cấp; (b) "co giật" trong form không có ô nhập; (c) thông điệp hiển thị khi gửi báo cáo lỗi; (d) giờ trả lời tin nhắn so với số trực 24/7; (e) ghi chú tự do không qua triage | FR-201…FR-206, FR-209 | Khoa | M6 | Mở | Mới (audit R2 — F17) |
| OQ-043 | **Ma trận rủi ro hazard log** (định nghĩa S, L, quy tắc chấp nhận); hazard log rà soát + ký trước UAT | BR-77 | khoa | M6 | Mở | HAZARD §6 #2 |
| OQ-044 | **Dữ liệu người hiến** (chủ thể dữ liệu riêng): gia đình (kể cả liên kết `view`/`authorised`) được thấy mức nào; có cần đồng ý riêng của người hiến không | FR-802, FR-804 | Pháp chế + khoa ghép | M6 | Mở | BRD §14 #27; SRS O-22 |
| OQ-045 | **Break-glass**: giới hạn số lần/người/ngày và thời hạn rà soát (đề xuất 72 giờ) | FR-1007 | Khoa | M6 | Mở | BRD §14 #28; SRS O-12 |
| OQ-046 | **Thiết bị của app nhân viên**: thiết bị BV cấp hay cá nhân, quản lý thiết bị (MDM), xóa từ xa khi mất máy | FR-1701…FR-1705, BR-92 | CNTT BV | M6 | Mở | BRD §14 #31 |
| OQ-047 | **Mô hình vận hành**: bên nhận bàn giao, RACI khoa / CNTT BV / nhà cung cấp, helpdesk cho gia đình, hợp đồng bảo trì, nơi giữ tài khoản app store (đứng tên BV) và secret | BR-74 | BGĐ + CNTT BV + PO | M6 | Mở | BRD §14 #30 (phần vận hành) |
| OQ-048 | **Mục tiêu khả dụng**: uptime ≥ 99,5%/tháng 24/7 (đề xuất) so với 1 IT kiêm nhiệm — phương án (a) 99,5% giờ hành chính + best-effort ngoài giờ, hoặc (b) thuê dịch vụ giám sát/trực 24/7. **Bổ sung 2026-12-22 (review CP1 — SL-09, RA-13):** ADR-017 thêm việc vận hành (outbox, `processed_events`, DLQ, relay, runbook phát lại) cho 1 IT kiêm nhiệm; đề xuất xét tải vận hành này cùng câu hỏi và kéo OQ-049 (paging), OQ-074 (diễn tập) lên trước M5 — chờ BGĐ + CNTT BV | NFR-034 | BGĐ + CNTT BV | M6 | Mở | DEPLOYMENT #8 |
| OQ-049 | **Công cụ paging** cho cảnh báo vận hành (người nhận, kênh, lịch trực IT) | NFR-034 | CNTT BV | M6 | Mở | Mới (audit R2 — F8) |
| OQ-072 | **Thời hạn lưu log runtime 90 ngày** (đề xuất, tách khỏi audit ≥ 10 năm) — xác nhận theo Luật 91/2025/QH15 và yêu cầu điều tra sự cố | NFR-017 | Pháp chế + CNTT BV | M6 | Mở | Mới (audit R2); DEPLOYMENT 1.3 §11 |
| OQ-050 | **Cửa sổ vào phòng video**: thống nhất tài liệu và code là 10 phút trước / 60 phút sau giờ hẹn; khoa xác nhận tại UAT (M7) | FR-1302 | Khoa | M7 | Đóng (2026-12-22) | BRD §14 #13 |
| OQ-073 | **Quy trình khoa ký nội dung an toàn khi phát hành OTA** (EAS Update): tiêu chí bản OTA chạm nội dung an toàn/logic lâm sàng, bằng chứng ký, kênh phát hành theo giai đoạn | NFR-066, BR-77 | Khoa | M7 | Mở | HAZARD 1.1 (HZ-46); Mới (audit R2) |
| OQ-074 | **Tần suất diễn tập runbook** (khôi phục backup, chuyển đổi hàng đợi, ứng phó sự cố) và người chủ trì | NFR-017, NFR-034 | CNTT BV | M7 | Mở | Mới (audit R2); DEPLOYMENT 1.3 §11 |
| OQ-075 | **Các FR Must bổ sung** (FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1702) có thuộc điều kiện tiên quyết dữ liệu thật BR-45 không | FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1702, BR-45 | PO + khoa | M7 | Mở | Mới (audit R2) |
| OQ-093 | **Đá người khỏi phòng video khi mất quyền**: người bị thu hồi liên kết, bị kết thúc grant break-glass hoặc bị rút khỏi nhóm khi đang trong phòng vẫn ở lại (LiveKit self-host tự làm mới token, không thu hồi — HZ-51): task nào, milestone nào đá người ra; gọi đồng bộ `removeParticipant(patientId, accountId)` (facade của module `appointments`, M4-L7c) từ đường thu hồi hay dùng consumer sự kiện (consumer đầu tiên kích hoạt điều kiện của OQ-003). Gộp thêm (quyết định chủ dự án vòng 2, 2026-12-23): grant break-glass **hết hạn tự nhiên** giữa cuộc gọi (thời hạn theo SRS 6.8) cũng không đá người ra; phòng chỉ đóng khi `huy`/`hoanTat` hoặc khi mọi người rời, M4 không tự đóng lịch quá giờ (OQ-030). Gộp thêm (review M4-BRD vòng 3): facade gỡ mọi identity `{accountId}:` mà không kiểm lại quyền, trong khi một tài khoản có thể có nhiều căn cứ (thành viên nhóm đồng thời có grant break-glass, hoặc `head`) — đề xuất: bên gọi (hoặc facade) kiểm lại `can('video:join', patientId)` trước khi gỡ, chỉ gỡ khi không còn căn cứ nào. Đề xuất, chờ PO + tech lead + CSO | FR-1302, FR-1007, FR-1503, HZ-51 | PO + tech lead + CSO | M7 (đề xuất: trước UAT M7 — chờ PO) | Mở | Mới (M4-BRD D-33, C-15) |
| OQ-051 | **Số trực thật** thay số placeholder ở nhãn "Gọi khoa ngay" (số điện thoại liên hệ khoa/cấp cứu) | FR-203, FR-206 | Khoa | M8 | Mở | BRD §14 #1 (phần số điện thoại); SRS O-02 |
| OQ-052 | **Phân loại thiết bị y tế (SaMD)**: triage + điểm PELD/MELD có thuộc phần mềm thiết bị y tế không — chưa kết luận, cần pháp chế xác minh (có thể cần tư vấn bên ngoài) | FR-202, FR-301…FR-304, BR-77 | Pháp chế + BGĐ | M8 | Mở | BRD §14 #24; SRS O-09; ARCH #15; HAZARD §6 #3 |
| OQ-053 | **DPIA và ứng phó sự cố**: căn cứ, thủ tục, mẫu DPIA, cơ quan tiếp nhận, thời hạn thông báo vi phạm; phân vai bên kiểm soát / bên xử lý (BV / nhà thầu / nhà cung cấp hạ tầng); đầu mối bảo vệ dữ liệu | NFR-018, NFR-076, BR-29 | Pháp chế + BGĐ | M8 | Mở | BRD §14 #25; SRS O-15 |
| OQ-054 | **Mục tiêu định lượng "đề xuất cần duyệt"**: tỷ lệ bao phủ hồ sơ, rate limit AI, thời gian lưu audit (SRS tạm ghi ≥ 10 năm); chỉ tiêu KPI kết quả BR-16/BR-17 và KPI khác, cách đo BR-43; BGĐ chọn KPI đánh giá dự án | BR-16, BR-17, BR-43 | Khoa + PO (BGĐ chọn KPI) | M8 | Mở | BRD §14 #9 |
| OQ-055 | **Chính sách lưu trữ, xóa và ẩn danh hóa dữ liệu** (quyền chủ thể dữ liệu); thời hạn lưu tài liệu y khoa (3–5 năm là giả định trần — đề xuất) và hồ sơ bệnh án theo Luật KBCB 15/2023/QH15; audit ≥ 10 năm tính riêng; quyết định dung lượng storage | NFR-074, NFR-075 | Pháp chế + khoa | M8 | Mở | BRD §14 #11; ARCH #7 |
| OQ-056 | **DR site thứ hai** (vùng/nhà cung cấp thứ hai trong nước cho A; phòng máy thứ hai cho B) — khuyến nghị | NFR-017 | BGĐ + CNTT BV | M8 | Mở | DEPLOYMENT #6 (phần DR site) |
| OQ-082 | **Đối soát lâm sàng sau khôi phục PITR**: báo cáo Nguy hiểm/ack mất trong cửa sổ RPO — lập danh sách người bệnh cần gọi lại từ log ứng dụng + biên nhận push/SMS, thông báo gia đình gửi lại báo cáo; quy trình gọi lại | NFR-017, FR-1207, HZ-40 | CNTT BV | M8 | Mở | Mới (review CP1 2026-12-22 — RA-12) |
| OQ-058 | **Hệ thống ghép quốc gia**: khoa có nghĩa vụ báo cáo/trao đổi dữ liệu với hệ thống hoặc trung tâm điều phối ghép quốc gia không; nếu có thì đưa vào phạm vi sau V1 | — | Khoa | M9 | Mở | BRD §14 #33 |
| OQ-059 | **Cập nhật trích dẫn pháp lý** (NĐ 13/2023/NĐ-CP đã hết hiệu lực → Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP) — hoàn tất; nghiệm thu định kỳ `grep '13/2023'` (mọi kết quả phải kèm "đã hết hiệu lực") | BR-45, NFR-070 | Nhóm dự án | — | Đóng (2026-12-20) | TECH-STACK #4; BRD §14 #2 (phần đồng bộ trích dẫn) |

## Ánh xạ ID cũ → OQ

| Nguồn cũ | OQ |
|---|---|
| BRD §14 #1 | OQ-036, OQ-037, OQ-039, OQ-040, OQ-051 |
| BRD §14 #2 | OQ-031, OQ-059 |
| BRD §14 #3 | OQ-026 |
| BRD §14 #4 | OQ-009 |
| BRD §14 #5 | OQ-006 |
| BRD §14 #6 | OQ-007 |
| BRD §14 #7 | OQ-008 |
| BRD §14 #8 | OQ-057 |
| BRD §14 #9 | OQ-054 |
| BRD §14 #10 | OQ-018 |
| BRD §14 #11 | OQ-055 |
| BRD §14 #12 | OQ-020 |
| BRD §14 #13 | OQ-050 |
| BRD §14 #14 | OQ-023 |
| BRD §14 #15 | OQ-024 |
| BRD §14 #16 | OQ-038 |
| BRD §14 #17 | OQ-021 |
| BRD §14 #18 | OQ-034 |
| BRD §14 #19 | OQ-032 |
| BRD §14 #20 | OQ-035 |
| BRD §14 #21 | OQ-025 |
| BRD §14 #22 | OQ-022 |
| BRD §14 #23 | OQ-041 |
| BRD §14 #24 | OQ-052 |
| BRD §14 #25 | OQ-053 |
| BRD §14 #26 | OQ-019 |
| BRD §14 #27 | OQ-044 |
| BRD §14 #28 | OQ-045 |
| BRD §14 #29 | OQ-013, OQ-014 |
| BRD §14 #30 | OQ-005, OQ-047 |
| BRD §14 #31 | OQ-046, OQ-011 |
| BRD §14 #32 | OQ-030 |
| BRD §14 #33 | OQ-058 |
| BRD §14 #34 | OQ-004 |
| "Q14.1" (SRS/BRD — công thức PELD) | OQ-037 |
| ARCH mục 12 Q1…Q18 (bảng đối chiếu BRD) | như BRD §14 #1…#18 |
| ARCH #4 (đã chuyển DEPLOYMENT) | OQ-006 |
| ARCH #7 | OQ-055 |
| ARCH #9 | OQ-007 |
| ARCH #10 | OQ-007 |
| ARCH #11 | OQ-011 |
| ARCH #12 | OQ-009 |
| ARCH #13 | OQ-023 |
| ARCH #15 | OQ-052 |
| ARCH #16 | OQ-032 |
| ARCH #17 | OQ-014 |
| DEPLOYMENT #1 | OQ-012 |
| DEPLOYMENT #2 | OQ-013 |
| DEPLOYMENT #3 | OQ-005 |
| DEPLOYMENT #4 | OQ-006 |
| DEPLOYMENT #5 | OQ-028 |
| DEPLOYMENT #6 | OQ-014, OQ-056 |
| DEPLOYMENT #8 | OQ-048 |
| DEPLOYMENT #14 | OQ-009, OQ-023 |
| SRS O-01 | OQ-032 |
| SRS O-02 | OQ-051 |
| SRS O-03 | OQ-025 |
| SRS O-04 | OQ-025 |
| SRS O-05 | OQ-025 |
| SRS O-06 | OQ-022 |
| SRS O-07 | OQ-041, OQ-034 |
| SRS O-08 | OQ-039 |
| SRS O-09 | OQ-052 |
| SRS O-10 | OQ-026 |
| SRS O-11 | OQ-018 |
| SRS O-12 | OQ-045 |
| SRS O-13 | OQ-019 |
| SRS O-14 | OQ-009, OQ-023 |
| SRS O-15 | OQ-053 |
| SRS O-16 | OQ-011 |
| SRS O-17 | OQ-013, OQ-014 |
| SRS O-18 | OQ-029 |
| SRS O-19 | OQ-010 |
| SRS O-20 | OQ-030 |
| SRS O-21 | OQ-027 |
| SRS O-22 | OQ-044 |
| SRS O-23 | OQ-017 |
| TECH-STACK #1 | OQ-007 |
| TECH-STACK #2 | OQ-007 |
| TECH-STACK #3 | OQ-031 |
| TECH-STACK #4 | OQ-059 |
| TECH-STACK #5 | OQ-007 |
| TECH-STACK #6 | OQ-006 |
| TECH-STACK #7 | OQ-009, OQ-023 |
| HAZARD §6 #1 | OQ-003 |
| HAZARD §6 #2 | OQ-043 |
| HAZARD §6 #3 | OQ-052 |
| HAZARD §6 #4 | OQ-032, OQ-036, OQ-041, OQ-025, OQ-024, OQ-037, OQ-034 |
| TEST-STRATEGY "sổ quyết định" | Sổ này |
| DEPLOYMENT 1.3 §11 (câu mới) | OQ-060, OQ-061, OQ-065, OQ-066, OQ-072, OQ-074 |
| HAZARD 1.1 (HZ-43, HZ-46) | OQ-032, OQ-073 |
| HAZARD 1.2 (HZ-52, HZ-53) | OQ-081, OQ-078 |
| Review kiến trúc CP1 2026-12-22 (SEC/BA/RA/SL) | OQ-077…OQ-083 |
| Review BRD M1-L1a (workflow brd-to-pr) 2026-12-22 | OQ-084 |

# BRD milestone M2: Xác thực & phân quyền

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.4 |
| Ngày | 2026-12-24 |
| Nguồn | [BRD](../BRD.md) 2.9 mục 13.2, [MOSCOW-PROPOSAL](../MOSCOW-PROPOSAL.md) (2026-12-22, đề xuất — chờ OQ-076), [SRS](../SRS.md) 2.10 (bảng thuộc tính còn ghi 2.9; mục 3.2.1 FR-109, 3.2.9, 3.2.10, 3.2.18, Phụ lục 6.7, 6.8), `tasks/plan.md` (mục M1, M2), [M1-BRD](./M1-BRD.md) 1.0 (chờ phê duyệt), PROTOTYPE-GAPS 1.3, OPEN-QUESTIONS 1.4, HAZARD-LOG 1.3, ARCHITECTURE (ADR-003, ADR-011, ADR-017) |
| Trạng thái | Chờ phê duyệt |

## Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.4 | 2026-12-23 | Nhóm phân tích nghiệp vụ | Theo M4-BRD 1.0 (D-34, quyết định chủ dự án 2026-12-23): tiêu chí chấp nhận L5 ghi nhận việc L5 đã làm ở commit `91fba21` — nối đăng nhập OTP thật của người chăm sóc trên app (`apps/mobile/src/app/login/otp.tsx` với `requestOtp`/`verifyOtp` của `@/lib/api/auth` khi bật API thật); M4-L9 phụ thuộc phần này. Không thêm tiêu chí cho task đang mở. |
| 1.3 | 2026-12-24 | Nhóm phân tích nghiệp vụ (workflow Muster milestone-brd) | Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 1.2 | 2026-12-23 | Nhóm phân tích nghiệp vụ | M2-L4a: mục 6 ghi ngoại lệ của quy ước `@RequirePerm` — `GET /v1/me` và `POST /v1/auth/logout` dùng `@Authenticated()` (OQ-085, chủ dự án chốt ở gate `approve-trd` 2026-12-23). |
| 1.1 | 2026-12-23 | Nhóm phân tích nghiệp vụ | Đổi số hazard "phiên nhân viên trực bị khóa/đăng xuất khi cần ack" từ HZ-56 sang HZ-60, vì HZ-56 được dùng cho mối nguy mất/xoay khóa của M1-L2 (quyết định cổng huyqtrieu 2026-12-23, workflow brd-to-pr M1-L2). Dải hazard M2: HZ-55, HZ-57…HZ-60. |
| 1.0 | 2026-12-22 | Nhóm phân tích nghiệp vụ (workflow Muster milestone-brd) | Tạo mới sau bốn vòng review chéo (truy vết, an toàn lâm sàng, task) và gate của workflow; áp dụng hai sửa chữa câu chữ của review lâm sàng vòng cuối khi ghi (đánh đổi khi reauth sai trên phiên đang khóa; câu task của L1, L8a). Phạm vi theo ranh giới M1/M2 của `tasks/plan.md` và M1-BRD: phần nền (DB, audit, đăng nhập 2 bước, token, guard, idle phía server, facade `access`) thuộc M1 và là phụ thuộc. Giữ các quyết định của chủ dự án ngày 2026-12-22 từ các vòng review chéo trước; thêm task nền phiên và phạm vi người chăm sóc (L8a) và `GET /v1/me` + đăng xuất (L4a). |

## 1. Mục tiêu và tiêu chí thoát

Mục tiêu (BRD 13.2, tiêu đề dòng M2): "Xác thực & phân quyền (FR-1001…FR-1009, khớp BR-59/BR-80)".

Kết quả đầu ra (nguyên văn): "Đăng nhập 2 bước, JWT/refresh, OTP SMS, khóa tài khoản, `can()`/`PERMS` (33 quyền) với scope `teamId`; tạo hồ sơ người bệnh (FR-109)".

Phụ thuộc (nguyên văn): "M1; **đăng ký SMS brandname + vendor SMS sẵn sàng trước M2** để kiểm thử OTP end-to-end (OQ-006) — không để tới go-live".

Tiêu chí thoát (nguyên văn): "100% endpoint trừ danh sách công khai (`/health`, đăng nhập, gửi/xác minh OTP, kích hoạt lời mời) yêu cầu xác thực; kiểm thử phân quyền khớp bảng grants (SRS 6.7)".

**Ranh giới M1/M2.** Theo `tasks/plan.md` và M1-BRD, M1 làm: bảng `identity` (`staff_users`, `staff_sessions`, `refresh_tokens`) và `access` (`care_teams`, `team_members`, `access_grants`) (M1-L1b), audit append-only (M1-L3), bảng `patients` + view phạm vi + seed (M1-L4), facade `access` `scopeFilter`/`loadMe` (M1-L9), đăng nhập bước 1 (M1-L5), TOTP + token + refresh (M1-L6), guard JWT + `@RequirePerm` fail-closed + test quét route (M1-L7), idle phía server + `X-Activity: passive` (M1-L8), `/v1/patients` từ DB + chống IDOR (M1-L10), mock `packages/core` parse bằng contracts (M1-L17). M2 không làm lại các việc này; task M2 ghi task M1 làm phụ thuộc.

Cách kiểm tiêu chí thoát (L6 sở hữu, mọi task sau giữ):
- (a) Test đơn vị bảng `can()`: mọi quyền trong `PERMS` × mọi vai trò theo SRS 6.7 (33 quyền cho tới khi L7 thêm quyền ghi nhận sau khi BA cập nhật SRS 6.7).
- (b) Test HTTP duyệt mọi route đã đăng ký: gọi không token → 401 `AUTH_REQUIRED`, trừ danh sách công khai (L6 dựng; M1-L7 chỉ quét metadata route). Task thêm endpoint công khai (L8b OTP, L14 kích hoạt lời mời) cập nhật danh sách công khai trong test và `@Public()`.
- (c) Test HTTP theo vai trò cho từng endpoint M2. Task nào thêm endpoint thì thêm test (c) của endpoint đó.
- Sau task cuối cùng được merge (L15b, hoặc L7 nếu muộn hơn), chạy lại (a), (b), (c) trên `main` làm bước kiểm tiêu chí thoát M2.

Danh sách công khai dùng theo SRS FR-1006, dài hơn BRD 13.2: có thêm xác minh MFA `/v1/auth/staff/mfa` và làm mới token `/v1/auth/refresh`. SRS là nguồn chuẩn; BRD 13.2 cần BA đồng bộ (đề xuất, chờ BA).

## 2. Phạm vi theo MoSCoW

Tiêu đề dòng M2 ở BRD 13.2 nêu FR-1001…FR-1009; FR-109 nằm ở cột "Kết quả đầu ra". Cột "Milestone" của MOSCOW-PROPOSAL gán M2 cho FR-109, FR-901…FR-904, FR-1001…FR-1009. FR-901…FR-904 được giữ trong M2 vì kết quả đầu ra cần scope `teamId` (FR-902), AccessGrant (FR-903), audit (FR-904) và phê duyệt hai người khi mời nhân viên (FR-901 ↔ FR-1004) — đề xuất, chờ PO xác nhận.

Theo quyết định của chủ dự án ngày 2026-12-22, M2 nhận thêm (đề xuất, chờ PO xác nhận phạm vi):
- GAP-05 (lặp đồng ý theo từng hồ sơ, tuổi là cấu hình — sổ GAP ghi milestone M2), kéo một phần FR-1601, FR-1603 vào M2 (L17).
- Nền tối thiểu của tài khoản người chăm sóc, liên kết và đồng ý (`patient_users`, `patient_links`, `consents`, seed tổng hợp, đọc) (L1) và phiên người chăm sóc (L8a) để L8b, L8c, L16, L17 và test tiêu chí thoát cho vai trò `caregiver` chạy được. Luồng gửi/xác minh/thu hồi liên kết FR-1501…FR-1506 vẫn ngoài M2.

| FR | Tên ngắn | MoSCoW | BR | Chặn tiêu chí thoát | Phần đã làm ở M1 | Task M2 sở hữu (closing task) |
|---|---|---|---|---|---|---|
| FR-109 | Tạo hồ sơ + mã hồ sơ + nhập CSV | Must | BR-01, BR-11, BR-51, BR-66, BR-90 | Có (phần nhập CSV: xem ghi chú) | Bảng + seed (M1-L4) | L16 |
| FR-901 | Quản lý nhân sự + phê duyệt hai người | Must | BR-15, BR-58 | Có | — | L15a (trừ đổi vai trò, trạng thái — L15b) |
| FR-902 | Nhóm điều trị (scope `teamId`) | Must | BR-15, BR-21, BR-58 | Có | Bảng nhóm, `scopeFilter` (M1-L1b, M1-L9) | L11 |
| FR-903 | Phân quyền hồ sơ + AccessGrant | Must | BR-15, BR-21, BR-58, BR-65 | Có | Bảng grant, nạp grant còn hiệu lực (M1-L1b, M1-L9) | L13 |
| FR-904 | Nhật ký audit | Must | BR-15, BR-20, BR-58, BR-69, BR-76 | Có | Ghi audit append-only (M1-L3) | L12 |
| FR-1001 | Đăng nhập nhân viên 2 bước + MFA | Must | BR-59, BR-80 | Có | API 2 bước (M1-L5, M1-L6) | L4 (trừ app nhân viên — L5) |
| FR-1002 | JWT access 15 phút + refresh rotation | Must | BR-59, BR-80 | Có | API token, refresh (M1-L6) | L4 (trừ refresh người bệnh 30 ngày — L8a) |
| FR-1003 | Khóa tài khoản | Must | BR-59, BR-80 | Có | Cột `status`/`lockedUntil` (M1-L1b); cắt phiên khi `status ≠ active` (M1-L6, M1-L7); bộ đếm và mở khóa để M2 | L2 |
| FR-1004 | Mời nhân viên một lần | Must | BR-59, BR-80 | Có | — | L14 |
| FR-1005 | OTP SMS người bệnh | Must | BR-59, BR-66, BR-80 | Có | — | L8b |
| FR-1006 | Phân quyền `can()`/`PERMS` mọi request | Must | BR-21, BR-59, BR-80 | Có | Guard fail-closed, quét route, IDOR (M1-L7, M1-L9, M1-L10) | L6 (trừ nhánh `caregiver` — L8a) |
| FR-1007 | Break-glass | Must | BR-21, BR-59, BR-65, BR-80 | Có | Bảng grant (M1-L1b) | L13 |
| FR-1008 | Audit xác thực + chấm dứt phiên khi khóa | Must | BR-20, BR-59, BR-80 | Có | Audit đăng nhập, thu hồi khi không `active` (M1-L5…L7) | L2 |
| FR-1009 | Idle timeout + reauth | Must | BR-59, BR-80 | Có | Idle phía server (M1-L8) | L3 |

Mỗi FR có đúng một task M2 "đóng" FR (sở hữu phần tiêu chí còn lại sau M1); phần ghi "trừ … (Lx)" do task nêu tên làm và kiểm. Task khác chỉ "đóng góp" phần ghi rõ trong dòng FR của task.

Mọi FR trên là Must ở SRS hiện tại và ở bản đề xuất MoSCoW (chưa ký — OQ-076), trừ một điểm: MOSCOW-PROPOSAL nêu "FR-109 phần nhập CSV" là ứng viên hạ vòng 2, chờ khoa quyết. Nếu khoa hạ, tiêu chí nhập CSV của L16 không còn chặn tiêu chí thoát M2.

## 3. Khoảng cách prototype (GAP) xử lý trong milestone

| GAP | Mô tả ngắn | FR liên quan | Task làm | Closing task GAP trong sổ |
|---|---|---|---|---|
| GAP-04 | Helper `X-Activity` phía client; app nhân viên mobile chưa khóa idle (phần server: M1-L8) | FR-1002, FR-1009 | L9, L10 | Gắn HZ-60: L10 ghi "chờ khoa kiểm chứng"; khoa đóng |
| GAP-05 | Đồng ý hỏi một lần cho mọi hồ sơ, tuổi hỏi ý kiến trẻ cứng 84 tháng → lặp theo từng hồ sơ, tuổi là cấu hình | FR-1601, FR-1603 | L17 | Gắn HZ-59: L17 ghi "chờ khoa kiểm chứng"; khoa đóng |
| GAP-18 | Phiên demo cookie `lc_demo` + `NEXT_PUBLIC_DEMO` → BFF cookie `httpOnly` (ADR-011) | FR-1001…FR-1009 | L4, L5 | L5 |
| GAP-21 | Nhân viên trong nhóm vẫn có `link:manage`/`consent:manage` → tách quyền ghi nhận (pháp chế xác nhận phạm vi) | SRS 6.7, FR-1006, FR-1007 | L7 | L7 |
| GAP-22 | Thiếu nút "Kết thúc truy cập khẩn cấp" (thu hồi sớm, `revokedAt`) ở `apps/web/components/BreakGlass.tsx` | FR-1007 | L13 | Gắn HZ-51: L13 ghi "chờ khoa kiểm chứng"; khoa đóng |
| GAP-24 | Màn OTP không tách trạng thái liên kết; thiếu "Không nhận được mã?" | FR-1005 | L8c | Gắn HZ-55: L8c ghi "chờ khoa kiểm chứng"; khoa đóng |
| GAP-25 | UI báo trạng thái khóa, trái quy tắc một lỗi chung | FR-1001 (chờ OQ-070) | L4, L5 | L5 |
| GAP-28 (M1-BRD) | Màn hình web/mobile chưa dùng hàm mock dạng hợp đồng | FR-1406 | Màn hình mỗi task M2 chuyển sang client thật | Không đóng ở M2 (đóng dần theo milestone) |

GAP có hạn "trước M2" nhưng không phải việc code: GAP-08 (SRS 3.1.1 đã ghi "`/login/activate` = đồng ý sử dụng lần đầu" — chủ sổ GAP đóng), GAP-09 (quyết định kênh liên kết — OQ-068, **quá hạn**).

Chủ sổ GAP cập nhật: cột xử lý GAP-21 (tên quyền ghi nhận chốt trong SRS 6.7 do BA, không còn "chốt trong PR"); dòng code đã lệch — GAP-21 trỏ `packages/core/src/access.ts:22`, `:62` (hiện `:74-75`, `:148-151`); GAP-05 trỏ `apps/mobile/src/app/login/activate.tsx:52`, `:88` (hiện `childAgreed` gửi ở `:55`, `ConsentRows` ở `:89`; giá trị 84 tháng ở `:46` vẫn đúng).

## 4. Câu hỏi mở cần chốt trước milestone

| OQ | Câu hỏi | Chủ sở hữu | Hạn trong sổ | Chặn task |
|---|---|---|---|---|
| OQ-006 | Vendor SMS + brandname cho OTP | CNTT BV + pháp chế (khoa duyệt phương án tạm) | Sprint 0 — **quá hạn** | L8b (kiểm thử OTP end-to-end; code chạy với provider giả) |
| OQ-003 | Đã đóng 2026-12-24: khoa ký thay vai trò riêng | Chủ dự án | — | Ký duyệt các task an toàn, HZ-55, HZ-57…HZ-60 và đóng GAP gắn hazard (gate trước UAT M7, mục 5) |
| OQ-001 | Nhân sự: hiện 1 nhà phát triển (bus factor 1) | Nhà thầu + BGĐ | Sprint 0 — **quá hạn** | Không chặn; quyết định số task chạy song song thực tế |
| OQ-076 | Phân tầng lại MoSCoW (FR-109 phần CSV là ứng viên hạ vòng 2) | PO + khoa | Sprint 0 — **quá hạn** | Phần CSV của L16 |
| OQ-011 | Mức kiểm chứng bảo mật: ASVS L2 web/API, MASVS L2 mobile, chặn chụp màn hình (đề xuất) | Hội đồng + CNTT BV | M1 — **quá hạn** | Không chặn L10 (khóa nền dùng giá trị chốt ở SRS 6.8) |
| OQ-077 | Giới hạn thử TOTP mỗi challenge; sai TOTP có tính vào bộ đếm khóa không | CNTT BV | M1 (trước T6) — **quá hạn** | L2 (phần bộ đếm khóa); phần giới hạn thử ở M1-L6 |
| OQ-083 | Tài nguyên ngoài phạm vi trả 403 hay 404 | PO + CNTT BV | M1 (trước T8) — **quá hạn** | M1-L10 xử lý; L6 giữ trong test (c). Lưu ý cho khoa: 404 có thể làm bác sĩ trực khác nhóm hiểu "không tồn tại" thay vì "cần break-glass" (HZ-44) |
| OQ-070 | `ACCOUNT_LOCKED` lộ trạng thái khóa | PO + CNTT BV | M2 | L2, L4, L5 (GAP-25) |
| OQ-078 | Phạm vi đếm lockout; khóa có cắt phiên không; mở khóa ngoài giờ (HZ-53) | PO + CNTT BV | M2 | L2 |
| OQ-067 | Khôi phục tài khoản người bệnh khi mất/đổi số | PO + khoa | M2 | L8b, L8c (phần khôi phục/đổi số — không làm ở M2) |
| OQ-069 | Break-glass và khóa idle trên app nhân viên mobile | PO + khoa / CNTT BV | M2 | Không chặn L10 (chưa chốt thì chỉ reauth mật khẩu + TOTP); phần mobile của L13 |
| OQ-022 | Tiếp nhận người bệnh: trường bắt buộc, chống trùng, mẫu CSV, vòng đời hồ sơ | Khoa + nhóm dự án | M2 | L16 |
| OQ-057 | Định danh người bệnh từ HIS (đề xuất trả lời phần định danh trước M2) | CNTT BV + khoa (PO quyết mốc) | M2 (đề xuất) | L16 |
| OQ-019 | Người bệnh 12–17 tuổi: ai thao tác app, trẻ có tài khoản riêng không | Khoa + pháp chế | M2 | L17 (tuổi là cấu hình; không chặn code) |
| OQ-026 | Căn cứ xử lý và đồng ý; `childAgreed` bắt buộc từ độ tuổi nào | Pháp chế + khoa | M3 | L17 (giá trị tuổi chốt trước M8; không chặn code) |
| OQ-053 | DPIA | Pháp chế + BGĐ | M8 | Không chặn task; nhận ba mục rủi ro ở mục 8 |
| OQ-068 | Kênh gửi yêu cầu liên kết (app hay quầy) | PO + khoa | M2 | Không chặn (L16 vẫn sinh mã hồ sơ) |
| OQ-045 | Giới hạn break-glass mỗi người/ngày, thời hạn rà soát | Khoa | M6 | Không chặn L13 (cấu hình, giới hạn/ngày mặc định tắt) |
| OQ-075 | FR-109 có thuộc điều kiện tiên quyết dữ liệu thật BR-45 không | PO + khoa | M7 | Không chặn |
| OQ-013 | Cấp độ ATTT (chốt trước M2) | CNTT BV + cơ quan chủ quản | M2 | Không chặn task nào; chặn hồ sơ ATTT |
| OQ-016 | Quản lý bí mật và khóa | CNTT BV | M2 | Không chặn code; chặn staging |
| OQ-012 | Phương án triển khai; staging | BGĐ + CNTT BV | M2 | Không chặn (kiểm tra local) |

Các câu trên chỉ được trích, không trả lời ở tài liệu này. Mọi giá trị SRS 6.8 ghi "đề xuất cần duyệt" hoặc "chưa chốt" giữ nguyên trạng thái và là giá trị cấu hình. Không có OQ mới.

## 5. An toàn lâm sàng

M2 không đặt hay đổi ngưỡng, công thức hay thẻ phân lâm sàng nào. Mọi thông số phiên và khóa lấy từ SRS 6.8 (nguồn duy nhất) và `authPolicy`; tài liệu chỉ dẫn chiếu.

Task thay đổi logic an toàn theo skill liver-care-clinical-change (quyền và phạm vi, break-glass, đồng ý, lockout và phiên trên chuỗi ack cảnh báo, đường hỗ trợ hướng tới người bệnh):

| Task | Logic an toàn | Ký duyệt |
|---|---|---|
| L2 | Khóa tài khoản, cắt/giữ phiên (HZ-53, HZ-54 của M1) | khoa; PO + CNTT BV (chủ HZ-53) |
| L3 | Reauth, kể cả khi đang khóa tự động ở keep-session mode (HZ-60, HZ-53) | khoa; PO + CNTT BV (chủ HZ-53) |
| L9, L10 | Idle, khóa màn trên chuỗi ack (HZ-60) | khoa |
| L4, L5 | Refresh single-flight (HZ-55, HZ-60) | khoa |
| L6 | Áp phân quyền mọi endpoint, kiểm tiêu chí thoát (HZ-58, HZ-54 của M1) | khoa |
| L7 | Tách quyền ghi nhận liên kết/đồng ý trong `access.ts` (GAP-21) | khoa; pháp chế xác nhận phạm vi |
| L8a | Phạm vi của người chăm sóc (`Me` nạp liên kết, nhánh `caregiver` của `scopeFilter`) (HZ-55, HZ-51, HZ-54 của M1) | khoa |
| L8b | OTP người chăm sóc (HZ-55) | khoa |
| L8c | Đường hỗ trợ khi không đăng nhập được (HZ-55); câu chữ khoa duyệt | khoa |
| L11 | Đổi nhóm người bệnh đổi phạm vi ngay; báo cáo nhóm trống (HZ-58, HZ-57) | khoa |
| L13 | Break-glass, thu hồi sớm (HZ-51, HZ-44) | khoa; pháp chế (tồn dư HZ-51) |
| L15a, L15b | Gán nhóm, đổi vai trò, khóa/deactivate (HZ-58) | khoa |
| L16 | Định danh khi tiếp nhận (HZ-57) | khoa |
| L17 | Đồng ý theo từng hồ sơ (HZ-59) | khoa + pháp chế |

**Safety sign-off (quyết định chủ dự án 2026-12-22):** các task trên được merge với ghi chú "ký duyệt chờ khoa". Chữ ký là gate **trước UAT M7** (hazard log được khoa ký — BRD 13.2 dòng M7 và "Điều kiện tiên quyết") và phải còn hiệu lực tại M8: không dùng các thay đổi này với dữ liệu thật hay nhân viên trực thật trước khi có chữ ký.

**Đóng GAP gắn hazard (quyết định chủ dự án 2026-12-22):** task làm GAP-04, GAP-05, GAP-22, GAP-24 ghi vào sổ GAP "đã hiện thực, có test tự động; chờ khoa kiểm chứng". GAP chỉ đóng khi khoa xác nhận, cùng lúc ký hazard log trước UAT M7. GAP không gắn hazard (GAP-18, GAP-21, GAP-25) do closing task.

**Số hazard.** HAZARD-LOG 1.3 kết thúc ở HZ-53; M1-BRD đề xuất HZ-54. Hazard mới của M2 là HZ-55, HZ-57…HZ-60 (HZ-56 dùng cho M1-L2 — mất/xoay khóa); nếu M1 chưa ghi HZ-54 khi M2 ghi, vẫn giữ số này (không lấp chỗ trống). **L6 ghi năm dòng dưới đây vào HAZARD-LOG** (mẫu hazard-entry, mức "Chờ đánh giá", trạng thái "Mở (đề xuất — chờ khoa)"), sửa câu đầu mục 5 của sổ thành "HZ-48…HZ-60", nâng phiên bản, thêm dòng lịch sử và dòng "Tham chiếu". Các task sau chỉ cập nhật cột biện pháp của dòng mình (mục 7).

Hazard có sẵn M2 chạm:

| Hazard | Liên quan M2 | Việc trong milestone | Chủ sở hữu (theo HAZARD-LOG) |
|---|---|---|---|
| HZ-53 | Lockout theo username bị lạm dụng khóa nhân viên trực → đứt chuỗi ack (FR-1003, FR-1008) | L2: default mode cắt phiên (theo FR-1008, đã có ở M1-L6/M1-L7); keep-session mode làm thật (quyết định chủ dự án 2026-12-22) — test gọi endpoint lâm sàng. **Cấu hình mặc định chưa có biện pháp kiểm soát HZ-53**: khoa chọn mặc định hoặc chấp nhận rủi ro tồn dư trước UAT M7. Mở khóa ngoài giờ: ngoài phạm vi M2 (OQ-078) | PO + CNTT BV |
| HZ-51 | Thu hồi grant phải đồng bộ (FR-1007) | L13: thu hồi sớm ghi `revokedAt`, kiểm từ DB mỗi request qua `loadMe` (M1-L9), dùng lại test HTTP của M1-L10 | Trưởng nhóm kỹ thuật; pháp chế (tồn dư); khoa đánh giá |
| HZ-44 | Bác sĩ trực khác nhóm chỉ có break-glass; break-glass hiện chỉ trên web (GAP-04, OQ-069) | L13 không thêm quyền `onCall` (chờ khoa — OQ-033) | Khoa + BGĐ; trưởng nhóm kỹ thuật |
| HZ-34 | Vòng đời hồ sơ (FR-109 mở rộng — chờ PO) | L16 không làm vòng đời hồ sơ; chờ OQ-022 | Khoa |

Dòng đề xuất mới (L6 ghi vào HAZARD-LOG mục 5, chờ khoa đánh giá; không chứa ngưỡng lâm sàng):

| ID | Mối nguy | Nguyên nhân | Hậu quả | Biện pháp kiểm soát hiện có / đề xuất | Yêu cầu liên quan | Mức rủi ro ban đầu | Chủ sở hữu | Trạng thái | Nguồn |
|---|---|---|---|---|---|---|---|---|---|
| HZ-55 | Người chăm sóc không vào được app đúng lúc trẻ có dấu hiệu nặng | OTP không tới (chưa có vendor — OQ-006); bị chặn do quá số lần gửi hoặc mã bị hủy; trạng thái liên kết (`invited`/`pending`/`reconfirm`/`expired`/`revoked`) hiển thị như "không có liên kết"; mất/đổi số (OQ-067); refresh song song bị coi là dùng lại → phiên bị thu hồi; người chăm sóc đã đăng nhập nhưng bị `can()`/phạm vi từ chối trên hồ sơ của trẻ (lỗi nạp liên kết) | Gia đình không thấy hướng dẫn khẩn cấp và không gửi được báo cáo Nguy hiểm; chậm liên hệ khoa | Đề xuất: thông báo riêng cho từng trạng thái liên kết + đường "Không nhận được mã?" gọi khoa/quầy ở mọi nhánh lỗi, kể cả 429 (GAP-24, M2-L8c); refresh single-flight (M2-L4/L5); test dương tính người chăm sóc có liên kết `active` đọc được hồ sơ của trẻ (M2-L8a); kích hoạt tại khoa khi chưa có vendor (SRS FR-1005 — đề xuất, chờ duyệt); hướng dẫn khẩn cấp xem được không cần đăng nhập; đề xuất, chờ khoa | FR-1005, FR-1002, FR-206, FR-1501 | Chờ đánh giá | Khoa / Kỹ thuật | Mở (đề xuất — chờ khoa) | GAP-24; OQ-006; OQ-067; review BRD M2 |
| HZ-57 | Sai định danh khi tiếp nhận người bệnh | Tạo trùng hồ sơ (quy tắc chống trùng chưa chốt — OQ-022/OQ-057); gán sai nhóm điều trị khi tạo hoặc nhập CSV hàng loạt; cấp nhầm mã hồ sơ cho gia đình | Báo cáo/kết quả của trẻ nằm ở hồ sơ khác hoặc tách làm hai; nhóm phụ trách không thấy người bệnh nên cảnh báo không đến đúng người; gia đình liên kết nhầm hồ sơ | Đề xuất: quy tắc chống trùng là cấu hình do khoa duyệt; nghi trùng → cảnh báo, không tạo bản trùng; báo cáo nhập CSV liệt kê dòng nghi trùng và dòng lỗi (M2-L16); báo cáo nhóm không còn nhân viên lâm sàng (M2-L11); đề xuất, chờ khoa | FR-109, FR-902, FR-1501 | Chờ đánh giá | Khoa / Kỹ thuật | Mở (đề xuất — chờ khoa) | OQ-022; OQ-057; review BRD M2 |
| HZ-58 | Nhân viên lâm sàng mất quyền xem/ack người bệnh của mình mà hệ thống không báo | Lỗi bảng `can()` hoặc phạm vi (fail-closed nên không báo lỗi); đổi nhóm người bệnh có hiệu lực ngay; gán nhân viên vào nhóm chờ head duyệt; đổi vai trò không cần duyệt (FR-901) có thể hạ quyền nhân viên đang trực; deactivate/khóa thủ công cắt phiên; thu hồi sớm grant break-glass do người khác | Người bệnh thuộc nhóm không ai xem được; báo cáo Nguy hiểm không ai ack; chậm xử trí | Đề xuất: test bảng `can()` đủ quyền × vai trò (M2-L6); báo cáo người bệnh thuộc nhóm không còn nhân viên lâm sàng (M2-L11); audit hai bước và audit đổi vai trò (M2-L15a/L15b); hạn duyệt và người duyệt thay khi head vắng; quyền thu hồi grant — đề xuất, chờ khoa (SRS không có giá trị). Liên quan HZ-54 (M1), HZ-44 | FR-1006, FR-901, FR-902, FR-903, FR-1007, FR-1207 | Chờ đánh giá | Kỹ thuật | Mở (đề xuất — chờ khoa) | Review BRD M2 (suy luận, chưa có trong tài liệu nguồn) |
| HZ-59 | Consent gate theo từng hồ sơ chặn người chăm sóc khỏi app hoặc khỏi hồ sơ của một trẻ | Đồng ý lặp theo từng hồ sơ (GAP-05); vòng lặp bị ngắt giữa chừng; lỗi ở một hồ sơ; consent gate hiện chuyển mọi route sang `/login/activate` (`apps/mobile/src/lib/session.ts:62`, `apps/mobile/src/app/patient/_layout.tsx:31`); endpoint báo cáo triệu chứng phía server có thể kiểm đồng ý | Gia đình không mở được màn khẩn cấp, không gọi được khoa hoặc không gửi được báo cáo Nguy hiểm | Đề xuất: consent gate không chặn màn khẩn cấp, nút "Gọi khoa" và việc gửi báo cáo Nguy hiểm; lỗi một hồ sơ không chặn hồ sơ đã đồng ý; test vòng lặp bị ngắt (M2-L17); mang sang task FR-201 phía server: endpoint báo cáo triệu chứng không kiểm đồng ý, có test; căn cứ xử lý chờ pháp chế (OQ-026); đề xuất, chờ khoa + pháp chế | FR-1601, FR-1603, FR-201, FR-206 | Chờ đánh giá | Khoa / Kỹ thuật; pháp chế (căn cứ) | Mở (đề xuất — chờ khoa) | GAP-05; OQ-026; OQ-019 |
| HZ-60 | Phiên nhân viên trực bị khóa hoặc đăng xuất đúng lúc cần xem/ack báo cáo Nguy hiểm, hoặc màn hình ngừng cập nhật mà không báo | Idle, trần phiên 12 giờ, khóa nền app; reauth sai bị tính vào bộ đếm khóa (OQ-077); ở keep-session mode, reauth sai đủ giới hạn thử thì phiên bị thu hồi khi tài khoản đang khóa tự động — nhân viên trực mất phiên và chưa đăng nhập lại được (cùng hậu quả HZ-53); refresh song song → `refreshReused` thu hồi cả phiên; màn chỉ polling bị khóa mà không hiện trạng thái; client quên `X-Activity` (rủi ro chấp nhận của FR-1009) | Báo cáo Nguy hiểm chậm được xem/ack; nhân viên tưởng danh sách đang cập nhật trong khi đã ngừng | Đề xuất: màn khóa hiện rõ "đã khóa — dữ liệu không cập nhật"; cảnh báo trước theo `idleExpiresAt`; reauth giữ ngữ cảnh (M2-L3/L9/L10); helper `X-Activity` mặc định + test; refresh single-flight + test (M2-L4/L5); không đổi giá trị thời gian (SRS 6.8); đề xuất, chờ khoa | FR-1009, FR-1002, FR-1003, NFR-019, FR-1207 | Chờ đánh giá | Kỹ thuật | Mở (đề xuất — chờ khoa) | GAP-04; OQ-069; OQ-077; review BRD M2 |

## 6. Task (mỗi task chạy brd-to-pr thành 1 PR)

Mỗi task là một lần chạy workflow brd-to-pr và kết thúc bằng một PR.

Quy ước chung cho mọi task:
- Mọi ngưỡng có test hai phía biên (ví dụ lần sai thứ 4/5/6; lý do 14/15 ký tự; idle 14:59/15:00; khóa nền 4:59/5:00; OTP 299/300 giây; mật khẩu 11/12 ký tự).
- Giá trị SRS 6.8 ghi "đề xuất cần duyệt" hoặc "chưa chốt" là cấu hình, không hardcode. Giá trị tạm do chủ dự án chọn mang nhãn "chưa duyệt".
- Dữ liệu tổng hợp (synthetic) only; id dạng UUID (M1-L1a); không đọc `client-docs/`.
- Dependency mới cần tech lead duyệt trước khi thêm; task cần dependency mới ghi gate này ở dòng "Phụ thuộc".
- Task thêm endpoint thì thêm shape contract (additive) và test HTTP theo vai trò trong cùng PR (mục 1, mức c); route dùng `@RequirePerm` của M1-L7; ngoại lệ duy nhất là hai route tự phục vụ của L4a (`GET /v1/me`, `POST /v1/auth/logout`) dùng `@Authenticated()` (OQ-085).
- Module theo ADR-017: `identity` (nhân viên, người chăm sóc, phiên, refresh, OTP), `access` (nhóm, liên kết, đồng ý, grant), `audit`, `patients`. Ghi audit qua `platform/audit.record(tx)` (M1-L3); mã hóa cột nhạy cảm qua `platform/crypto` (M1-L2).
- **Test phía client (quyết định chủ dự án 2026-12-22):** `apps/web` và `apps/mobile` chưa có test runner. Logic quyết định của client đặt trong `packages/core`, mỗi task một file `src/<chủ đề>.ts` và `src/<chủ đề>.test.ts` riêng (script test hiện có nhận `src/*.test.ts`), test bằng `node --test` có test biên. Phần UI ghi là kiểm tay trong PR; E2E (Playwright/Maestro) để sau khi có runner.
- Task an toàn (mục 5) ghi trong PR: "Cập nhật dòng HZ-xx; logic an toàn: chờ khoa ký duyệt (gate trước UAT M7)".

### L4a: `GET /v1/me` và đăng xuất
- FR: đóng góp FR-1002, FR-1006 (client biết người đang đăng nhập)
- Tiêu chí chấp nhận: Given guard M1-L7 dựng `Me`, Then `GET /v1/me` trả vai trò, trạng thái, tên hiển thị, `teamIds` (contract trước; không trả dữ liệu lâm sàng), có test (c) theo vai trò; `POST /v1/auth/logout` thu hồi family refresh của phiên hiện tại và ghi audit; sau logout, refresh cũ → 401.
- Phụ thuộc: M1-L6, M1-L7
- Vùng: api
- Task đưa vào brd-to-pr: "M2-L4a: Thêm contract và `GET /v1/me` (dựng từ `Me` của guard M1) cùng `POST /v1/auth/logout` (thu hồi family refresh, audit) theo SRS FR-1002, FR-1006."

### L1: Nền tài khoản người chăm sóc, liên kết và đồng ý
- FR: nền; đóng góp FR-1005 (bảng `patient_users`), FR-1501 (phần bảng liên kết), FR-1601 (phần bảng đồng ý)
- Tiêu chí chấp nhận: Given schema M1, Then có bảng `patient_users` tối thiểu trong `identity` (số điện thoại mã hóa + `phoneHmac` qua `platform/crypto`; cột `status` mà `hasPerm()` đòi `active`; không làm OTP), `patient_links` trong `access` (`userId` → `patient_users`; có `basis` và `level` (`full`/`view`) mà `can()` đọc; cột trạng thái dùng đủ enum SRS `invited/pending/active/reconfirm/revoked/expired`), `consents` trong `access`; seed tổng hợp dùng đúng `teamId` của seed M1-L4, gồm một người chăm sóc có nhiều hồ sơ, liên kết `guardian`, liên kết mức `view`, và liên kết ở cả sáu trạng thái; facade chỉ đọc `access.linksOf(userId)`, `access.consentsOf(userId, patientId)`; migration sinh bằng `drizzle-kit generate`. Không làm luồng gửi/xác minh/thu hồi liên kết (FR-1501…FR-1506).
- Phụ thuộc: L4a (cùng module `identity` — tuần tự), M1-L1b, M1-L4, M1-L9
- Vùng: api
- Task đưa vào brd-to-pr: "M2-L1: Thêm bảng `patient_users` có cột `status` (identity), `patient_links` có `basis` và `level` (`full`/`view`) và `consents` (access) với seed tổng hợp đủ sáu trạng thái liên kết, có liên kết mức `view`, và facade chỉ đọc; không làm luồng liên kết FR-1501…FR-1506."

### L2: Khóa tài khoản, mở khóa và hai nhánh cắt phiên
- FR: FR-1003, FR-1008 (đóng)
- Tiêu chí chấp nhận:
  - Đã có ở M1: cột `status`, `lockedUntil` (M1-L1b); cắt phiên + thu hồi family khi `status ≠ active` (M1-L7) và từ chối refresh (M1-L6). L2 không dựng cơ chế cắt phiên thứ hai.
  - L2 thêm: bộ đếm sai liên tiếp — lần thứ 5 (test 4/5/6) khóa 15 phút rồi tự mở; lần khóa tự động thứ 3 trong 24 giờ → chỉ admin mở (`user:manage`), kèm lý do + audit; endpoint mở khóa cho admin (màn web ở L15b); `identity.revokeSessions(staffId)` cho L15b.
  - Cắt phiên khi khóa tự động là cấu hình. **Mặc định theo SRS FR-1008** (cắt phiên — giữ hành vi M1, có test hồi quy). **Keep-session mode làm thật** (quyết định chủ dự án 2026-12-22): khóa tự động chỉ chặn đăng nhập mới; guard M1-L7, kiểm refresh M1-L6, `scopeFilter` M1-L9 và `can()` không coi khóa tự động là mất hiệu lực của phiên đang mở. Cách tách (ví dụ dùng `lockedUntil` cho đăng nhập, không đổi trạng thái phiên) do Tech lead chọn, chờ OQ-078. Khóa thủ công và deactivate luôn cắt phiên.
  - Test kịch bản HZ-53 (nhập sai từ nhiều IP vào tài khoản trực) trên cả hai nhánh, gọi một endpoint lâm sàng có `can()` (đọc người bệnh trong nhóm): keep-session mode → 200; default mode → 401.
  - Keep-session mode và reauth: L2 chỉ đảm bảo trạng thái khóa tự động không chặn tiếp tục phiên đang mở; hành vi và test reauth khi đang khóa tự động thuộc L3.
  - Đối chiếu HZ-54 (M1): khi đổi điều kiện trạng thái ở `can()`/`scopeFilter`, L2 cập nhật test đối chiếu `scopeFilter` ↔ `can()` của M1-L9 cho trạng thái khóa tự động ở cả hai nhánh.
  - Phạm vi đếm (username hay username + IP/thiết bị) là cấu hình, mặc định đề xuất, chờ PO + CNTT BV (OQ-078); sai TOTP (ở đăng nhập và reauth) có tính vào bộ đếm hay không là cấu hình, chờ OQ-077; sai mật khẩu luôn tính. Trả `ACCOUNT_LOCKED` hay không theo OQ-070 (mặc định không, như M1-L5).
  - L2 sửa `auth.guard.ts` (M1-L7), kiểm refresh (M1-L6) và, nếu cần, `access.ts`; không đổi đăng ký `APP_GUARD`. **Ký duyệt chờ khoa (gate trước UAT M7).** Cập nhật dòng HZ-53.
- Phụ thuộc: L1 (cùng module `identity` — tuần tự), M1-L6, M1-L7, M1-L9
- Vùng: api, core
- Task đưa vào brd-to-pr: "M2-L2: Thêm bộ đếm khóa theo `authPolicy`, mở khóa của admin, `revokeSessions`, và cấu hình cắt/giữ phiên khi khóa tự động (mặc định theo SRS FR-1008, giữ hành vi M1; keep-session mode sửa guard/refresh/scope của M1) theo SRS FR-1003, FR-1008; test HZ-53 gọi endpoint lâm sàng trên cả hai nhánh và test đối chiếu `scopeFilter` ↔ `can()`. Cập nhật dòng HZ-53; logic an toàn: chờ khoa ký duyệt."

### L3: Reauth sau idle
- FR: FR-1009 (đóng; idle phía server ở M1-L8)
- Tiêu chí chấp nhận: Given phiên bị chặn với `details.reason = idle` (M1-L8), When `POST /v1/auth/reauth` dùng access token của chính phiên đó kèm mật khẩu + TOTP, Then guard miễn kiểm idle chỉ cho route này (decorator riêng, test quét route xác nhận), trả cặp token mới theo `authTokensSchema` (access + refresh xoay vòng theo FR-1002) kèm `idleExpiresAt`, `sessionExpiresAt`; không vượt trần `staffMaxHours` — reauth sau trần phiên → 401 `sessionMax`; sai mật khẩu → 401 và tính vào bộ đếm của L2; sai TOTP tính hay không theo cấu hình của L2 (OQ-077). Keep-session mode (HZ-53): phiên đang mở của tài khoản bị khóa tự động vẫn reauth được — reauth là tiếp tục phiên, không phải đăng nhập mới; test idle → reauth khi đang khóa tự động → 200, rồi gọi endpoint lâm sàng → 200; giới hạn thử reauth trên phiên đó: sai liên tiếp đủ giới hạn thì thu hồi phiên; giá trị giới hạn là cấu hình, giá trị tạm bằng `failLock` của `authPolicy` ("chưa duyệt"); test biên theo giá trị cấu hình. Đánh đổi: thu hồi phiên làm nhân viên trực đang bị khóa tự động mất phiên (nguyên nhân ghi ở HZ-60 và mục 8) — đề xuất, chờ PO + CNTT BV (OQ-078). Route không thuộc danh sách công khai. **Ký duyệt chờ khoa.** Cập nhật dòng HZ-53, HZ-60.
- Phụ thuộc: L2 (cùng module `identity` — tuần tự), M1-L8
- Vùng: api
- Task đưa vào brd-to-pr: "M2-L3: Thêm `POST /v1/auth/reauth` (access token của phiên + mật khẩu + TOTP, miễn kiểm idle chỉ cho route này) trả cặp token mới kèm `idleExpiresAt`, không vượt trần phiên, cho phép reauth phiên đang mở của tài khoản bị khóa tự động ở keep-session mode (có giới hạn thử), theo SRS FR-1009. Cập nhật dòng HZ-53, HZ-60; logic an toàn: chờ khoa ký duyệt."

### L4: BFF web, đăng nhập thật trên web và xử lý hết hạn token
- FR: FR-1001, FR-1002 (đóng phía client; API ở M1); GAP-18, GAP-25
- Tiêu chí chấp nhận: Given API đăng nhập 2 bước, token của M1 và `GET /v1/me` + logout của L4a, When nhân viên đăng nhập trên web, Then đi qua BFF cookie `httpOnly` (ADR-011); `Shell` lấy vai trò từ `GET /v1/me`; đăng xuất gọi logout; client API dùng `@liver-care/contracts`, tách file theo domain; helper fetch nền là file riêng; L4 tạo `packages/core/src/session-tokens.ts`: `accessExpired` → refresh rồi gửi lại, **một lần refresh dùng chung cho mọi request đang chờ** (single-flight; test N request đồng thời → 1 lần gọi refresh), `refreshReused`/`sessionMax` → về màn đăng nhập — L5 dùng lại; màn đăng nhập không lộ trạng thái khóa (GAP-25, chờ OQ-070); build fail nếu `NEXT_PUBLIC_DEMO=1` với `NODE_ENV=production` (đề xuất GAP-18). **Ký duyệt chờ khoa (single-flight là biện pháp HZ-60).**
- Phụ thuộc: L4a, M1-L6, M1-L7, M1-L17
- Vùng: web, core
- Task đưa vào brd-to-pr: "M2-L4: Dựng BFF Next.js cookie `httpOnly`, client API theo contracts tách file theo domain, đăng nhập 2 bước thật trên web dùng `GET /v1/me` và logout, xử lý hết hạn token có refresh single-flight trong `packages/core`, chặn build production có `NEXT_PUBLIC_DEMO=1`; theo GAP-18, GAP-25. Cập nhật dòng HZ-55, HZ-60; chờ khoa ký duyệt."

### L5: Client API mobile và đăng nhập thật trên app nhân viên
- FR: đóng góp FR-1001, FR-1002 (phía app nhân viên); GAP-18, GAP-25
- Tiêu chí chấp nhận: Given API của M1, L4a và `session-tokens.ts` của L4, When nhân viên đăng nhập trên app, Then đi qua client API theo contracts (tách file theo domain, helper fetch nền riêng, không phân biệt vai trò — L8c dùng lại), token lưu bằng kho bảo mật của thiết bị, hết hạn token xử lý bằng `session-tokens.ts` (single-flight); vai trò lấy từ `GET /v1/me`; màn đăng nhập không lộ trạng thái khóa; build production fail khi `EXPO_PUBLIC_DEMO=1` (`apps/mobile/src/lib/session.ts:5`), logic kiểm test ở `packages/core`. GAP-18, GAP-25 đóng khi L5 merge. Ghi nhận (M4-BRD D-34, 2026-12-23): L5 (commit `91fba21`) cũng nối màn OTP người chăm sóc `apps/mobile/src/app/login/otp.tsx` với `requestOtp`/`verifyOtp` của `@/lib/api/auth` khi bật API thật; M4-L9 dùng phần này. **Ký duyệt chờ khoa (single-flight là biện pháp HZ-55, HZ-60).** Cập nhật dòng HZ-55, HZ-60.
- Phụ thuộc: L4, L4a; **Tech lead duyệt `expo-secure-store`**
- Vùng: mobile, core
- Task đưa vào brd-to-pr: "M2-L5: Thêm client API theo contracts (tách file theo domain) cho app Expo và đăng nhập 2 bước thật cho app nhân viên dùng `session-tokens.ts`, `GET /v1/me` và kho bảo mật của thiết bị; chặn build production có `EXPO_PUBLIC_DEMO=1`. Cập nhật dòng HZ-55, HZ-60; chờ khoa ký duyệt."

### L6: Phân quyền mọi endpoint, kiểm tiêu chí thoát M2 và ghi hazard mới
- FR: FR-1006 (đóng); đóng góp FR-902, FR-903 (phạm vi trong nhóm)
- Tiêu chí chấp nhận: Given guard fail-closed và test quét metadata route của M1-L7, `scopeFilter`/`loadMe` của M1-L9, Then: (a) test bảng `can()` đủ mọi quyền `PERMS` × mọi vai trò theo SRS 6.7 (file test riêng trong `packages/core`); (b) test HTTP duyệt mọi route đã đăng ký, gọi không token → 401 `AUTH_REQUIRED`, trừ danh sách công khai FR-1006; (c) test HTTP theo vai trò cho mọi endpoint hiện có; không đủ quyền → 403 `SCOPE_DENIED`; `can()` trả `false` cho quyền gắn người bệnh khi không xác định được người bệnh, `hasPerm()` chỉ dùng cho điều hướng; `admin` bị từ chối mọi endpoint lâm sàng; nhánh break-glass của `can()` test ở mức đơn vị; sửa chỗ lệch trong route/decorator và `access.ts`; lệch nằm trong `auth.guard.ts` thì ghi thành việc của L2/L3/L8a (quy ước mục 7), không sửa ở L6. Vai trò `caregiver` trong (c) do L8a thêm. Không đổi grants (GAP-21 ở L7). Ghi HZ-55, HZ-57…HZ-60 vào HAZARD-LOG theo mục 5. **Ký duyệt chờ khoa (gate trước UAT M7).**
- Phụ thuộc: M1-L7, M1-L9, M1-L10
- Vùng: core, api, docs
- Task đưa vào brd-to-pr: "M2-L6: Thêm test bảng `can()` đủ quyền × vai trò theo SRS 6.7, test HTTP mọi route không token → 401 và test HTTP theo vai trò cho mọi endpoint, sửa chỗ lệch theo SRS FR-1006; ghi HZ-55, HZ-57…HZ-60 (đề xuất, chờ khoa) vào HAZARD-LOG. Không đổi grants. Cập nhật dòng HZ-58; logic phạm vi: chờ khoa ký duyệt."

### L7: Tách quyền ghi nhận liên kết/đồng ý (GAP-21)
- FR: đóng góp FR-1006, FR-1007; GAP-21
- Tiêu chí chấp nhận: Given BA đã cập nhật SRS 6.7 với quyền ghi nhận mới (điều kiện bắt đầu task), Then nhân viên trong nhóm không còn `link:manage`/`consent:manage`, chỉ có quyền ghi nhận mới; grant break-glass **không** gồm quyền ghi nhận mới (SRS FR-1007: dùng grant để ghi nhận liên kết/đồng ý → 403), test ở `can()`; test bảng `can()` cập nhật theo SRS 6.7 mới; `apps/web/components/record/FamilyAccessCard.tsx:62` dùng quyền mới. **Ký duyệt chờ khoa; pháp chế xác nhận phạm vi (gate trước UAT M7).**
- Phụ thuộc: L6, L4; BA cập nhật SRS 6.7
- Vùng: core, web
- Task đưa vào brd-to-pr: "M2-L7: Tách quyền ghi nhận liên kết/đồng ý của nhân viên khỏi `link:manage`/`consent:manage` theo GAP-21 và SRS 6.7 (bản BA cập nhật); grant break-glass không gồm quyền mới; sửa web dùng quyền mới. Logic an toàn: ký duyệt khoa và pháp chế chờ."

### L8a: Phiên người chăm sóc
- FR: đóng góp FR-1002 (refresh người bệnh 30 ngày), FR-1006 (nhánh `caregiver`)
- Tiêu chí chấp nhận: Given `patient_users` và liên kết của L1, Then có bảng phiên + refresh cho người chăm sóc trong `identity` (refresh lưu hash, xoay vòng, phát hiện dùng lại như FR-1002, refresh người bệnh 30 ngày); guard M1-L7 nhận JWT `kind=patient` (vai trò `caregiver`, theo `Me.kind` trong `packages/core/src/types.ts`); `Me` của người chăm sóc nạp liên kết `active` từ DB mỗi request qua facade `access` (HZ-51); `scopeFilter` (M1-L9) thêm nhánh `caregiver`: chỉ hồ sơ có liên kết `active`; endpoint `GET /v1/me/records` chỉ trả hồ sơ có liên kết `active`, kèm `basis`, `level` và ngày sinh (L17 dùng lại) — trả gì cho liên kết khác `active` (ví dụ chỉ trạng thái, không tên/ngày sinh) là đề xuất, chờ PO + pháp chế; test liên kết `revoked` không thấy tên và ngày sinh của trẻ; L8a mở rộng test đối chiếu `scopeFilter` ↔ `can()` của M1-L9 cho vai trò `caregiver` (HZ-54), gồm liên kết `view` và người chăm sóc `status` khác `active`; test: người chăm sóc có liên kết `active` đọc được hồ sơ của trẻ (test dương tính, HZ-55), đọc hồ sơ không liên kết hoặc liên kết `revoked` → 403/404 theo cấu hình OQ-083 (chống IDOR), `caregiver` gọi mọi endpoint chỉ dành cho nhân viên đang có (gồm tạo hồ sơ của L16) → 403; `GET /v1/me` (L4a) với token người chăm sóc trả `role = caregiver` và danh sách mã hồ sơ liên kết `active`; thêm vai trò `caregiver` vào test (c) của L6. L8a sửa `auth.guard.ts` của M1-L7, không đổi đăng ký `APP_GUARD`. Phát hành phiên cho người chăm sóc chỉ qua L8b. **Ký duyệt chờ khoa.** Cập nhật dòng HZ-55.
- Phụ thuộc: L3 (cùng module `identity` — tuần tự), L1, L4a, L16
- Vùng: api
- Task đưa vào brd-to-pr: "M2-L8a: Thêm phiên + refresh cho người chăm sóc, cho guard nhận JWT `kind=patient`, dựng `Me` người chăm sóc từ liên kết `active`, thêm nhánh `caregiver` cho `scopeFilter` (chống IDOR), `GET /v1/me/records` chỉ trả liên kết `active` (test liên kết `revoked` không thấy tên, ngày sinh của trẻ), và mở rộng test đối chiếu `scopeFilter` ↔ `can()` cho `caregiver` (liên kết `view`, `status` khác `active` — HZ-54) theo SRS FR-1002, FR-1006. Cập nhật dòng HZ-55; logic phạm vi: chờ khoa ký duyệt."

### L8b: Gửi và xác minh OTP SMS (api)
- FR: FR-1005 (đóng)
- Tiêu chí chấp nhận: Given số điện thoại, Then response luôn `{resendAfterSec: 60}`; OTP 6 số, TTL 300 giây, gửi lại sau 60 giây, tối đa 5 lần gửi/giờ, sai 5 lần hủy mã (test hai phía mỗi biên); quá số lần gửi → 429 `RATE_LIMITED` kèm `retryAfter`, cùng shape cho số có/không tồn tại; mã lưu hash; xác minh đúng → phát hành phiên của L8a; response xác minh mang trạng thái liên kết (đủ sáu trạng thái) để L8c chọn thông báo; SMS qua interface provider, provider giả cho tới khi chốt OQ-006; endpoint OTP vào danh sách công khai của test (b); không làm khôi phục/đổi số (OQ-067). **Ký duyệt chờ khoa.** Cập nhật dòng HZ-55.
- Phụ thuộc: L8a (cùng module `identity` — tuần tự)
- Vùng: api
- Task đưa vào brd-to-pr: "M2-L8b: Hiện thực gửi/xác minh OTP SMS cho người chăm sóc theo SRS FR-1005 với provider SMS qua interface (provider giả khi chưa có vendor — OQ-006), phát hành phiên của L8a. Cập nhật dòng HZ-55; chờ khoa ký duyệt."

### L8c: Màn OTP và đường hỗ trợ (mobile)
- FR: đóng góp FR-1005 (phía app); GAP-24
- Tiêu chí chấp nhận: Given API của L8b, Then màn OTP dùng hàm chọn thông báo trong `packages/core` ánh xạ đủ sáu trạng thái liên kết và trạng thái 429 sang thông báo (bảng ánh xạ ghi trong PR; câu chữ đề xuất, chờ PO + khoa); mọi nhánh lỗi đều có đường "Không nhận được mã?" gọi khoa/quầy; test hàm phủ sáu trạng thái + 429; dùng helper của L5. GAP-24 ghi "đã hiện thực, có test tự động; chờ khoa kiểm chứng". **Ký duyệt chờ khoa; câu chữ đường hỗ trợ khoa duyệt.** Cập nhật dòng HZ-55.
- Phụ thuộc: L8b, L5
- Vùng: mobile, core
- Task đưa vào brd-to-pr: "M2-L8c: Sửa màn OTP mobile theo GAP-24: thông báo riêng cho sáu trạng thái liên kết và 429 (hàm trong `packages/core` có test), đường 'Không nhận được mã?' ở mọi nhánh lỗi. Cập nhật dòng HZ-55; chờ khoa ký duyệt."

### L9: Idle và reauth trên web
- FR: đóng góp FR-1009 (phía web); GAP-04 (phần web)
- Tiêu chí chấp nhận: Given phiên web, Then L9 tạo trong `packages/core`: hàm chọn header `X-Activity` (request nền/polling/refresh → `passive`; test) và máy trạng thái idle/cảnh báo/khóa `idle.ts` (test biên 14:59/15:00, cảnh báo phút 13 theo `idleExpiresAt` từ phản hồi token) — L10 dùng lại cả hai; helper fetch nền web dùng hàm chọn header (kể cả refresh qua BFF); màn chỉ có polling vẫn khóa sau 15 phút và hiện rõ "đã khóa — dữ liệu không cập nhật"; reauth (L3) giữ route và nội dung nháp (overlay của `apps/web/components/IdleGuard.tsx`). **Ký duyệt chờ khoa.** Cập nhật dòng HZ-60.
- Phụ thuộc: L3, L4
- Vùng: web, core
- Task đưa vào brd-to-pr: "M2-L9: Chuyển IdleGuard web sang phiên thật: hàm chọn header `X-Activity` và máy trạng thái idle trong `packages/core` có test, cảnh báo phút 13, màn khóa hiện rõ dữ liệu ngừng cập nhật, reauth giữ route và nháp, theo SRS FR-1009. Cập nhật dòng HZ-60; chờ khoa ký duyệt."

### L10: Idle, reauth và khóa nền trên app nhân viên
- FR: đóng góp FR-1009 (phía app nhân viên); GAP-04 (phần mobile); NFR-019 (khóa nền app nhân viên)
- Tiêu chí chấp nhận: Given app nhân viên, Then helper fetch nền dùng hàm chọn header của L9; khóa idle và reauth dùng `idle.ts` của L9; khóa app khi ở nền theo `authPolicy.appLockAfterBackgroundMin` (SRS 6.8) với hàm `packages/core/src/app-lock.ts` có test biên 4:59/5:00; cơ chế mở khóa (sinh trắc/PIN) chờ OQ-069 — chưa chốt thì chỉ reauth mật khẩu + TOTP; UI kiểm tay. GAP-04 ghi "đã hiện thực, có test tự động; chờ khoa kiểm chứng". **Ký duyệt chờ khoa.** Cập nhật dòng HZ-60.
- Phụ thuộc: L9, L5 (OQ-069 không chặn: chưa chốt thì chỉ reauth mật khẩu + TOTP)
- Vùng: mobile, core
- Task đưa vào brd-to-pr: "M2-L10: Thêm khóa idle (dùng `idle.ts` của L9), reauth và khóa khi ở nền (`app-lock.ts` có test biên) cho app nhân viên Expo theo SRS FR-1009, NFR-019 và GAP-04; cơ chế mở khóa chờ OQ-069. Cập nhật dòng HZ-60; chờ khoa ký duyệt."

### L11: Đổi nhóm người bệnh và báo cáo nhóm trống
- FR: FR-902 (đóng, trừ luồng admin gán nhân viên — L15a)
- Tiêu chí chấp nhận:
  - FR-902: Given head có `patient:assign`, When đổi nhóm của người bệnh (ghi qua facade module `patients`), Then phạm vi truy cập đổi ngay ở request kế tiếp (qua `scopeFilter` M1-L9), có audit.
  - Biện pháp đề xuất cho HZ-58, **ngoài SRS** (quyết định chủ dự án 2026-12-22 — đề xuất, chờ PO; ghi SRS deviation cho BA): endpoint báo cáo cho head liệt kê người bệnh thuộc nhóm không còn nhân viên lâm sàng `active` (đọc trạng thái qua facade `identity`), hiển thị ở `/admin/teams`; admin chỉ thấy số người bệnh theo nhóm (`report:view`), admin gọi danh sách → 403 (FR-1006); test: Given thành viên lâm sàng cuối cùng của nhóm có `status` khác `active` (dữ liệu seed) → người bệnh của nhóm xuất hiện trong báo cáo.
  - **Ký duyệt chờ khoa (gate trước UAT M7).** Cập nhật dòng HZ-58.
- Phụ thuộc: M1-L9, M1-L10, L4
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L11: Hiện thực việc head đổi nhóm người bệnh có hiệu lực ngay theo SRS FR-902, và báo cáo người bệnh thuộc nhóm không còn nhân viên lâm sàng (biện pháp đề xuất cho HZ-58, ngoài SRS; head xem danh sách, admin chỉ xem số đếm). Cập nhật dòng HZ-58; logic phạm vi: chờ khoa ký duyệt."

### L12: Trang nhật ký audit
- FR: FR-904 (đóng; ghi audit ở M1-L3)
- Tiêu chí chấp nhận: Given head hoặc admin (`audit:read`), Then xem được `/admin/audit-log` với lọc theo `category` và kết quả; vai trò khác → 403; trang chỉ hiển thị những gì `audit_events.detail` chứa (không có giá trị lâm sàng). Sửa trang có sẵn `apps/web/app/admin/audit-log`.
- Phụ thuộc: M1-L3, M1-L7, L4
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L12: Thêm endpoint đọc nhật ký audit có kiểm `audit:read` và chuyển trang `/admin/audit-log` sang dữ liệu thật theo SRS FR-904."

### L13: Break-glass có thu hồi sớm và rà soát
- FR: FR-1007, FR-903 (đóng); GAP-22
- Tiêu chí chấp nhận:
  - Tạo: lý do 14 ký tự → từ chối; 15 ký tự → chấp nhận; grant 4 giờ (bảng `access_grants` của M1-L1b); head gọi break-glass → 403; mỗi lượt có audit `access.breakGlass` với `detail` theo FR-904 (không chứa lý do); giới hạn số lần/ngày là cấu hình, mặc định tắt cho tới OQ-045; grant không gồm `link:manage`/`consent:manage` (test mức `can()`).
  - Thu hồi sớm (GAP-22): người tạo grant kết thúc sớm qua endpoint và nút "Kết thúc truy cập khẩn cấp" ở `apps/web/components/BreakGlass.tsx` → ghi `revokedAt` + audit; request kế tiếp mất quyền (dùng lại test HTTP của M1-L10; kiểm từ DB — HZ-51). Ai khác được thu hồi (ví dụ head) là đề xuất, chờ PO + khoa (SRS FR-1007 không nói).
  - Rà soát: head ghi nhận rà soát (thiếu `access:review` → 403); lượt chưa rà soát quá hạn (72 giờ — đề xuất, OQ-045) nổi bật ở `/admin/audit-log?xem-xet=1`.
  - Đọc lý do: lý do lưu trong `access_grants`; head đọc bằng `access:review`, admin bằng `audit:read` (không đổi grants); endpoint đọc chỉ trả lý do, thời điểm, người tạo, người rà soát và mã người bệnh của grant, không trả dữ liệu hồ sơ; ghi nhận rà soát cần `access:review` — admin gọi → 403, head ghi nhận được (test cả hai). Quyết định chủ dự án 2026-12-22 — lệch SRS FR-1006 và phạm vi `audit:read` ở SRS 6.7, ghi SRS deviation cho BA, chờ PO + pháp chế; rủi ro quyền riêng tư (gồm việc trả mã người bệnh) vào DPIA (OQ-053); màn break-glass nhắc "không ghi chi tiết lâm sàng vào lý do" (đề xuất, chờ PO + pháp chế); test admin vẫn không mở được hồ sơ lâm sàng.
  - Phần mobile chờ OQ-069. GAP-22 ghi "đã hiện thực, có test tự động; chờ khoa kiểm chứng". **Ký duyệt chờ khoa (gate trước UAT M7).** Cập nhật dòng HZ-51.
- Phụ thuộc: M1-L9, M1-L10, L12, L4
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L13: Hiện thực AccessGrant break-glass có lý do, thời hạn, thu hồi sớm (endpoint + nút ở `BreakGlass.tsx`), rà soát của head và đánh dấu lượt quá hạn rà soát theo SRS FR-1007, FR-903, GAP-22; lý do lưu trong grant, không trong audit detail. Cập nhật dòng HZ-51; logic an toàn: chờ khoa ký duyệt."

### L14: Lời mời và kích hoạt tài khoản nhân viên
- FR: FR-1004 (đóng); đóng góp FR-901 (phê duyệt lời mời vai trò lâm sàng)
- Tiêu chí chấp nhận: Given admin tạo lời mời, Then token dùng 1 lần, hết hạn 72 giờ (test hai phía); lời mời vai trò lâm sàng chỉ hiệu lực sau khi head phê duyệt (`staff:approve`, audit cả hai bước) — L14 tạo nơi lưu đề nghị chờ duyệt trong `identity`, L15a mở rộng nơi này; kích hoạt xong có mật khẩu ≥ 12 ký tự (test 11/12) + TOTP + `pledgeVersion`; endpoint kích hoạt vào danh sách công khai của test (b). Sửa trang có sẵn `apps/web/app/activate/[token]`, `admin/staff/new`.
- Phụ thuộc: L8b (cùng module `identity` — tuần tự), L4
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L14: Hiện thực lời mời nhân viên một lần có phê duyệt của head và luồng kích hoạt (mật khẩu, TOTP, cam kết) theo SRS FR-1004."

### L15a: Phê duyệt hai người cho gán nhóm và reset MFA
- FR: FR-901 (đóng); đóng góp FR-902 (admin gán nhân viên vào nhóm cần head duyệt)
- Tiêu chí chấp nhận: Given admin gán nhân viên vào nhóm hoặc reset MFA, Then thay đổi chỉ hiệu lực sau khi head phê duyệt (`staff:approve`), audit cả hai bước, mở rộng nơi lưu đề nghị của L14; người không có `staff:approve` phê duyệt → 403 `SCOPE_DENIED`; người đề nghị không tự phê duyệt; không ai tự sửa nhóm/MFA của mình; đề nghị chờ duyệt hiện ở danh sách của head; hạn duyệt và người duyệt thay khi head vắng — đề xuất, chờ khoa (không làm ở M2). Sửa trang có sẵn `apps/web/app/admin/teams` và phần duyệt ở `admin/staff`. **Ký duyệt chờ khoa (gate trước UAT M7).** Cập nhật dòng HZ-58.
- Phụ thuộc: L14 (cùng module `identity` — tuần tự), L11
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L15a: Hiện thực phê duyệt hai người cho gán nhóm và reset MFA cùng danh sách chờ duyệt của head theo SRS FR-901, FR-902. Cập nhật dòng HZ-58; logic an toàn: chờ khoa ký duyệt."

### L15b: Đổi vai trò, khóa, mở khóa và deactivate
- FR: đóng góp FR-901 (đổi vai trò, trạng thái), FR-1008 (deactivate chấm dứt phiên)
- Tiêu chí chấp nhận: Given admin, Then đổi vai trò làm trực tiếp theo SRS FR-901 (chỉ lời mời vai trò lâm sàng — L14 —, gán nhóm và reset MFA — L15a — cần duyệt), có audit; test admin đổi vai trò người khác thành công, không tự đổi vai trò/trạng thái của mình; khóa thủ công/deactivate gọi `revokeSessions` (L2); màn mở khóa tài khoản cho admin (endpoint L2); test hồi quy báo cáo nhóm trống L11 bằng deactivate thật. Rủi ro: đổi vai trò không cần duyệt có thể dùng để lách phê duyệt hai người (nâng một tài khoản lên head rồi để tài khoản đó duyệt) hoặc hạ quyền nhân viên đang trực — ghi SRS deviation cho BA, đề xuất, chờ PO + khoa (HZ-58). Sửa trang có sẵn `apps/web/app/admin/staff`, `staff/[id]`. **Ký duyệt chờ khoa (gate trước UAT M7).** Cập nhật dòng HZ-58.
- Phụ thuộc: L15a (cùng module `identity` — tuần tự)
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L15b: Hiện thực đổi vai trò, khóa/mở khóa và deactivate tài khoản nhân viên (gọi `revokeSessions`) trong `/admin/staff` theo SRS FR-901, FR-1008. Cập nhật dòng HZ-58; logic an toàn: chờ khoa ký duyệt."

### L16: Tạo hồ sơ người bệnh và nhập CSV
- FR: FR-109 (đóng)
- Tiêu chí chấp nhận: Given `patient:create` (nurse, doctor, head), When tạo hồ sơ hợp lệ, Then sinh mã hồ sơ duy nhất, gán `teamId` (nhóm có sẵn từ M1), ghi audit; thiếu trường bắt buộc (SRS FR-109) → 400 `VALIDATION_FAILED`; nghi trùng → cảnh báo, không tạo bản trùng; `admin` → 403 `SCOPE_DENIED` (test `caregiver` → 403 nằm ở L8a, chạy sau). Quy tắc chống trùng là cấu hình; giá trị khởi đầu "giá trị tạm, chưa duyệt — chờ khoa (OQ-022/OQ-057)": trùng mã người bệnh của BV, hoặc trùng họ tên chuẩn hóa + ngày sinh; test dùng cấu hình tiêm vào test. Nhập CSV (có thể hạ tầng — OQ-076): dòng lỗi không chặn dòng hợp lệ và được liệt kê lý do, dòng nghi trùng được liệt kê, mỗi lần nhập ghi audit. Tiêu chí "mã hồ sơ dùng được ở FR-1501" kiểm ở task liên kết (ngoài M2). Không làm vòng đời hồ sơ (HZ-34). **Ký duyệt chờ khoa.** Cập nhật dòng HZ-57.
- Phụ thuộc: M1-L10, L11 (cùng module `patients`), L4
- Vùng: api, web
- Task đưa vào brd-to-pr: "M2-L16: Hiện thực tạo hồ sơ người bệnh và nhập CSV theo SRS FR-109, quy tắc chống trùng là cấu hình với giá trị tạm chưa duyệt (chờ OQ-022/OQ-057). Cập nhật dòng HZ-57; chờ khoa ký duyệt."

### L17: Đồng ý theo từng hồ sơ (GAP-05)
- FR: đóng góp FR-1601, FR-1603 (phần GAP-05)
- Tiêu chí chấp nhận: Given người chăm sóc có nhiều hồ sơ (seed L1; danh sách từ `GET /v1/me/records` của L8a), When đồng ý lần đầu, Then hỏi và ghi đồng ý riêng cho từng hồ sơ (bảng `consents`, kèm `noticeVersion`, `byBasis`, kênh `app`); endpoint ghi đồng ý chỉ nhận chủ thể `kind=patient` có liên kết `active` mức `full` và căn cứ không phải `authorised` — test liên kết mức `view` → 403 — test "nurse cùng nhóm → 403" (không phụ thuộc L7); câu hỏi ý kiến của trẻ dùng tuổi từ cấu hình thay giá trị cứng `apps/mobile/src/app/login/activate.tsx:46` — giá trị ban đầu 84 tháng, nhãn "giá trị prototype, chưa duyệt" (quyết định chủ dự án 2026-12-22), chốt trước M8 (OQ-026/OQ-019); consent gate không chặn màn khẩn cấp (`/patient/record/emergency`), nút "Gọi khoa" và việc gửi báo cáo Nguy hiểm — test: người chăm sóc có hồ sơ chưa đồng ý hoặc đang dở vòng lặp vẫn mở được màn khẩn cấp, gọi được khoa, và `nextRoute` (gọi hàm quyết định consent gate của task này, không lặp logic) không chặn màn gửi triệu chứng của hồ sơ đó; lỗi ở một hồ sơ không chặn hồ sơ đã đồng ý; test vòng lặp bị ngắt giữa chừng; hàm quyết định consent gate test ở `packages/core`. GAP-05 ghi "đã hiện thực, có test tự động; chờ khoa kiểm chứng". **Ký duyệt chờ khoa + pháp chế (gate trước UAT M7).** Cập nhật dòng HZ-59.
- Phụ thuộc: L8a, L8c, L1, L5
- Vùng: api, mobile, core
- Task đưa vào brd-to-pr: "M2-L17: Lặp đồng ý theo từng hồ sơ trên app (endpoint chỉ nhận chủ thể có liên kết `active`), đọc tuổi hỏi ý kiến trẻ từ cấu hình (ban đầu 84 tháng, nhãn chưa duyệt) và giữ đường khẩn cấp mở theo GAP-05, SRS FR-1601, FR-1603, HZ-59. Cập nhật dòng HZ-59; logic an toàn: ký duyệt khoa + pháp chế chờ."

## 7. Thứ tự và song song

Điều kiện bắt đầu M2: các task M1 được ghi làm phụ thuộc đã merge (tối thiểu M1-L1b, M1-L2, M1-L3, M1-L4, M1-L6, M1-L7, M1-L8, M1-L9, M1-L10, M1-L17).

Critical path: L4a → L1 → L2 → L3 → L8a → L8b → L14 → L15a → L15b. Module `identity` (L4a, L1, L2, L3, L8a, L8b, L14, L15a, L15b) chạy tuần tự.

| Wave | Task | Ghi chú |
|---|---|---|
| 1 | L4a ∥ L6 | identity (me, logout); test phân quyền + HAZARD-LOG |
| 2 | L1 ∥ L4 | identity + access bảng; web + `session-tokens.ts` |
| 3 | L2 ∥ L5 ∥ L11 ∥ L12 | identity + guard; mobile; patients + teams; audit-log |
| 4 | L3 ∥ L13 ∥ L16 ∥ L7 | identity; access grant; patients (sau L11); L7 chỉ khi SRS 6.7 đã cập nhật |
| 5 | L8a ∥ L9 | identity + guard; web idle + core |
| 6 | L8b ∥ L10 | identity OTP; mobile nhân viên |
| 7 | L8c ∥ L14 | mobile caregiver; identity lời mời |
| 8 | L15a ∥ L17 | identity + admin teams; mobile caregiver + access consents |
| 9 | L15b | identity + admin staff |

Test `caregiver → 403` cho endpoint tạo hồ sơ nằm ở L8a (wave 5), sau L16 (wave 4).

Quy ước khi các task song song chạm file chung:
- **Migration (drizzle-kit, ADR-003):** sau khi rebase lên `main`, xóa migration của task mình rồi chạy lại `drizzle-kit generate`; không sửa `meta/_journal.json` hay snapshot bằng tay.
- **`packages/contracts/openapi/openapi.json`:** sinh lại sau khi rebase, không sửa tay. **`packages/contracts/src/index.ts`, `packages/core/src/index.ts`, `apps/api/src/modules/access/index.ts`, `apps/api/src/modules/identity/index.ts`, `apps/api/src/modules/patients/index.ts`:** chỉ thêm export; khi xung đột, giữ cả hai.
- **`packages/core`:** mỗi task một file `src/<chủ đề>.ts` và `src/<chủ đề>.test.ts`; không sửa `src/core.test.ts` chung trừ khi đổi hàm đã có.
- **`apps/api/src/common/auth.guard.ts` (M1-L7):** chỉ L2, L3, L8a sửa (tuần tự trong chuỗi `identity`); không task M2 nào đổi đăng ký `APP_GUARD`. **`scopeFilter` của `access`:** L2 và L8a sửa (tuần tự).
- **`apps/api/src/app.module.ts`:** mỗi task chỉ thêm module của mình vào `imports`.
- **Client API web/mobile:** mỗi task chỉ thêm hoặc sửa file domain của mình; helper fetch nền chỉ L9 (web) và L10 (mobile) sửa sau L4/L5; L8c dùng lại helper của L5.
- **File mobile:** L10 sửa `app/_layout.tsx`, `app/staff/_layout.tsx`; L8c và L17 sửa `app/patient/_layout.tsx`, `login/*` (trừ `login/staff.tsx` — L5) và `nextRoute` trong `lib/session.ts` (L8c trước, L17 sau).
- **`access.ts` và test bảng `can()`:** task merge sau trong cặp L7/L13 (và L2 nếu đổi `can()`) cập nhật test bảng `can()`.
- **Trang `/admin/*` có sẵn:** task sửa trang của mình, không tạo route trùng; L15a sửa `admin/teams` + phần duyệt, L15b sửa `admin/staff`, `staff/[id]`.
- **HAZARD-LOG, PROTOTYPE-GAPS:** L6 thêm HZ-55, HZ-57…HZ-60; sau đó mỗi task chỉ sửa dòng HZ/GAP của mình; GAP gắn hazard chỉ ghi "chờ khoa kiểm chứng" (mục 5).

Với nhân sự hiện tại (1 nhà phát triển — OQ-001), "song song" nghĩa là các task không chặn nhau, không phải chạy cùng lúc.

## 8. Ngoài phạm vi, giả định và rủi ro

Ngoài phạm vi:
- Việc M1 làm (mục 1, ranh giới M1/M2).
- Luồng gửi/xác minh/thu hồi liên kết người thân (FR-1501…FR-1506, GAP-09); phần còn lại của đồng ý FR-1601…FR-1603 (task lõi M2–M5); FR-1604 (M3).
- Khôi phục tài khoản người bệnh (OQ-067); mở khóa tài khoản ngoài giờ (OQ-078).
- Khóa app khi ở nền cho app người chăm sóc và các phần khác của NFR-019 (thông báo màn hình khóa, chặn chụp màn hình — OQ-011); L10 chỉ làm khóa nền app nhân viên.
- Vòng đời hồ sơ (HZ-34, OQ-022); quyền `onCall` (HZ-44, OQ-033); hash chain audit (đề xuất trong SRS); staging (OQ-012); hồ sơ ATTT (OQ-013).

Giả định:
- M1 đạt tiêu chí thoát theo M1-BRD (đang chờ phê duyệt). Nếu M1-BRD đổi ranh giới khi duyệt, BRD này cập nhật lại phụ thuộc.
- FR-901…FR-904 thuộc M2 theo MOSCOW-PROPOSAL (đề xuất, chờ PO xác nhận).
- GAP-05 và nền tài khoản người chăm sóc/liên kết/đồng ý (L1) thuộc M2 (quyết định chủ dự án 2026-12-22 — đề xuất, chờ PO xác nhận phạm vi).
- Danh sách endpoint công khai theo SRS FR-1006 (đề xuất, chờ BA đồng bộ BRD 13.2).
- L7 chỉ bắt đầu khi BA đã cập nhật SRS 6.7 với quyền ghi nhận mới.

SRS deviation cần BA xử lý:
- FR-1003 để việc cắt phiên khi khóa chờ OQ-078, trong khi FR-1008 ghi cắt ngay; L2 mặc định theo FR-1008 và có keep-session mode.
- Báo cáo người bệnh thuộc nhóm không còn nhân viên lâm sàng (L11) không có trong SRS FR-902/FR-905 — biện pháp đề xuất cho HZ-58 (chờ PO).
- `GET /v1/me` và đăng xuất (L4a), `GET /v1/me/records` (L8a) chưa có contract trong SRS (SRS ghi "cần endpoint riêng — viết contract trước").
- Reauth trên phiên đang khóa tự động (keep-session mode, L3) và giới hạn thử của nó không có trong SRS (chờ PO + CNTT BV, OQ-078).
- Admin đọc lý do break-glass bằng `audit:read` (L13) lệch FR-1006 "admin không truy cập dữ liệu lâm sàng" và mở rộng phạm vi `audit:read` ở SRS 6.7 (chờ PO + pháp chế).
- Quyền ghi nhận mới của GAP-21 làm SRS 6.7 / FR-906 và BRD 13.2 ("33 quyền") không còn đúng.
- Đổi vai trò không cần duyệt (FR-901) có thể dùng để lách phê duyệt hai người (chờ PO + khoa).

Rủi ro:
- OQ-006 chưa khởi động → phụ thuộc BRD 13.2 "vendor SMS sẵn sàng trước M2" chưa đạt. M2 dùng provider giả; kiểm thử OTP end-to-end chạy khi OQ-006 đóng, muộn nhất trước UAT M7 — đề xuất, chờ PO + CNTT BV. Phương án kích hoạt tại khoa là đề xuất chờ duyệt (SRS FR-1005, mục 2.5).
- OQ-001, OQ-003, OQ-006, OQ-076 (Sprint 0), OQ-011, OQ-077, OQ-083 (M1) và GAP-09 (trước M2) đã quá hạn khi M2 bắt đầu; OQ-070, OQ-078 chưa chốt → hiện thực dạng cấu hình, đổi giá trị cần test lại.
- Ký duyệt các task an toàn và HZ-53, HZ-55, HZ-57…HZ-60 dồn về trước UAT M7; nếu khoa chưa ký, M7 và M8 bị chặn.
- Ở keep-session mode, reauth sai đủ giới hạn thử thu hồi phiên của tài khoản đang khóa tự động: nhân viên trực có thể mất phiên đúng lúc cần ack (HZ-53, HZ-60). Phương án khác: trả 429 `RATE_LIMITED`, giữ phiên. Đề xuất, chờ PO + CNTT BV (OQ-078); khoa chọn trước UAT M7 cùng default mode.
- HZ-53 chưa có biện pháp kiểm soát ở cấu hình mặc định cho tới khi khoa chọn mặc định hoặc chấp nhận tồn dư (trước UAT M7).
- Kiểm soát HZ-59 phải được mang sang task FR-201 ở server (endpoint báo cáo triệu chứng không kiểm đồng ý).
- DPIA (OQ-053, pháp chế + BGĐ) cần nhận ba mục: admin xem lý do break-glass và mã người bệnh của grant (L13); đồng ý theo từng hồ sơ cùng tuổi hỏi ý kiến trẻ (L17); căn cứ xử lý báo cáo Nguy hiểm của hồ sơ chưa đồng ý (HZ-59 — OQ-026 (a)). Chủ OQ-053 ghi các mục này vào DPIA.
- Tuổi hỏi ý kiến trẻ dùng tạm 84 tháng của prototype (chưa duyệt) cho tới khi OQ-026/OQ-019 chốt; phải chốt trước M8 — đề xuất thêm vào "Điều kiện tiên quyết trước khi dùng dữ liệu thật" của BRD 13.2 (chờ PO).
- Web/mobile chưa có test runner: kiểm soát HZ-55/HZ-60/HZ-59 chỉ có test ở mức logic `packages/core`; UI kiểm tay cho tới khi có E2E.
- Keep-session mode của L2 sửa guard, refresh và phạm vi của M1: nếu làm sai, nhân viên bị khóa vẫn thao tác được ngoài ý muốn — test cả hai nhánh và ký duyệt của khoa là bắt buộc.
- Bus factor 1 (OQ-001): 21 task M2 sau 19 task M1 cho một người.
- SRS: dòng đầu ghi 2.10, bảng thuộc tính ghi 2.9 — BA cần sửa (không chặn M2).

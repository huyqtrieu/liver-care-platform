# BRD milestone M4: Video LiveKit P1 self-host trong nước

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.3 |
| Ngày | 2026-12-24 |
| Nguồn | [BRD](../BRD.md) 2.10 mục 13.2, [MOSCOW-PROPOSAL](../MOSCOW-PROPOSAL.md) (2026-12-22, đề xuất — chờ OQ-076), [SRS](../SRS.md) 2.12 (bảng thuộc tính còn ghi 2.11; mục 3.2.6, 3.2.13, 3.2.14 bảng mã lỗi FR-1404, 3.2.19 FR-1704, 4 mô hình dữ liệu `Appointment`, 4.1a, Phụ lục 6.7, 6.8), `tasks/plan.md` (mục M4, M5, "Nghiệp vụ lõi"), `spec/capability-map-m4.md` (đã gỡ 2026-12-24, xem `git show c921e12:spec/capability-map-m4.md`) (đã duyệt 2026-12-23), `tasks/plan-m4.md` (đã gỡ, xem `git show c921e12:tasks/plan-m4.md`; mục 2, mục 3 sổ C-01…C-11), [M1-BRD](./M1-BRD.md) 1.0, [M2-BRD](./M2-BRD.md) 1.2, OPEN-QUESTIONS 1.18, TECH-STACK 1.14 (mục 6.3), DEPLOYMENT 1.9 (giống nhau ở base và nhánh M2). Tài liệu đã đổi trên nhánh M2 đang làm: PROTOTYPE-GAPS 1.10 ở base `55fd00b` → 1.14, HAZARD-LOG 1.17 → 1.22, ARCHITECTURE 1.26 → 1.31 (ADR-005, ADR-010, ADR-011, ADR-017, luồng (e), RK-11) tại `5629ff3` (M2-L7, commit mới nhất ở checkout `liver-care-platform`, nhánh `feat/m2-l7-record-permissions`; M2-L5 là `91fba21`, M2-L17 là `6a46e32`). Số liệu đọc ngày 2026-12-23 sau `5629ff3`, đọc lại khi ghi tài liệu này (mục 8) |
| Phụ thuộc milestone | M2 (xong toàn bộ — danh sách tối thiểu ở mục 8). Chưa có ở base `55fd00b`: M2-L5 (commit `91fba21`, chưa merge; đã nối đăng nhập OTP thật của người chăm sóc vào app mobile — phụ thuộc D-34 đã thỏa trên nhánh M2, còn chờ merge), M2-L17 (commit `6a46e32`, chưa merge). M2-L4, M2-L8a, M2-L8c có ở `55fd00b` nhưng chưa vào `main`. M1 (outbox, audit, guard, `scopeFilter`) |
| Trạng thái | Chờ phê duyệt |

## Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 | 2026-12-23 | Nhóm phân tích nghiệp vụ (workflow Muster milestone-brd) | Tạo mới sau ba vòng review chéo (truy vết, an toàn lâm sàng, task) và gate approve-brd. Phạm vi M4 theo BRD 13.2 (FR-1301…FR-1304) cộng lịch hẹn FR-601/FR-602 theo quyết định người dùng 2026-12-23; E2EE (FR-1303) code sau cờ mặc định tắt, OQ-029 mở (SRS deviation, GAP-34). Vòng 1 (brd-review-r1: 2 Critical, 15 Important) và 8 quyết định chủ dự án: FR-602 chặn thoát; FR-603/FR-1301 không đóng ở M4; HZ-51 trong video là tồn dư + OQ-093; vào phòng qua break-glass/`head`/`onCall` có hiện căn cứ truy cập; audit vào/rời phòng; đầu phòng hiện họ tên + ngày sinh; `SCOPE_DENIED` + `otherDevice`; sửa DEPLOYMENT dòng M4 (C-18). Vòng 2 (brd-review-r2: 1 Critical, 4 Important) và 3 quyết định chủ dự án: webhook L7b có chữ ký là SRS deviation FR-1006 (C-20); tách L7 thành L7a/L7b/L7c, facade `removeParticipant(patientId, accountId)`; quy tắc gộp sổ dùng chung khi task song song; break-glass hết hạn giữa cuộc gọi và căn cứ truy cập cũ gộp vào OQ-093, OQ-092. Vòng 3 (brd-review-r3: duyệt kèm 15 sửa khi viết, đã áp dụng khi ghi). Khi ghi: HZ-NEW-1…4 thành HZ-63…HZ-66; OQ-090…OQ-093, GAP-34…GAP-36 vào sổ; sửa ARCHITECTURE (C-01), DEPLOYMENT (C-18), TECH-STACK (C-19), M2-BRD (D-34), `tasks/plan.md` (mục 9). Chỉ tài liệu; code bắt đầu sau khi M2 xong. |
| 1.1 | 2026-12-24 | Nhóm phát triển (M4-L15) | Thêm mục 11: kết quả kiểm thoát M4 — (a), (b) đạt; (c) đạt phần web trên local kèm ép relay, phần app trên máy thật chưa kiểm; không ghi hình, chặn LiveKit Cloud, lộ trình FR-1304 khớp. FR-1304 đóng; FR-1301, FR-1303, FR-603 chưa đóng. Phát hiện mới ghi ở OQ-094…OQ-096. Ký duyệt chờ CSO + khoa. |
| 1.2 | 2026-12-24 | Nhóm phát triển | Rebase M4 lên M3 (M3.17): hazard M4 đánh lại HZ-63…HZ-66 (M3 dùng HZ-61, HZ-62); migration M4 thành 0015–0017; số test tích hợp sau rebase ở mục 11. OQ-003 đã đóng (chủ dự án 2026-12-24, bỏ vai trò CSO riêng): mọi chỗ "CSO" hoặc "CSO + khoa" trong tài liệu này đọc là khoa (Trưởng khoa hoặc người được ủy quyền); câu chữ lịch sử giữ nguyên. |
| 1.3 | 2026-12-24 | Nhóm phát triển | Trỏ tài liệu nguồn đã gỡ về lịch sử Git; không đổi nội dung. |

## Thuật ngữ

| Từ | Nghĩa |
|---|---|
| Task | Một phần việc chạy workflow brd-to-pr thành đúng 1 PR. ID: M4-L<n> (quy ước repo M1-L/M2-L/M3-L — D-01), trong tài liệu viết tắt L<n> |
| Closing task | Task làm xong phần còn lại của một FR hoặc GAP; mỗi FR có đúng một closing task |
| Wave | Nhóm task chạy song song được |
| Critical path | Chuỗi task dài nhất, quyết định thời gian hoàn thành milestone |
| Gate | Chỗ workflow dừng chờ người duyệt |
| SRS deviation | BRD làm khác SRS, chờ BA sửa SRS |

Giữ nguyên các từ tiếng Anh này, không dịch. Dùng đúng một từ cho mỗi khái niệm trong cả tài liệu.

## 1. Mục tiêu và tiêu chí thoát

Mục tiêu (BRD 13.2, tiêu đề dòng M4, nguyên văn): "M4 — Video LiveKit P1 self-host trong nước (FR-1301…FR-1304)".

Kết quả đầu ra (nguyên văn): "Cuộc gọi 1:1 E2EE trên LiveKit + TURN tự host; token cấp theo lịch hẹn".

Phụ thuộc (nguyên văn): "M2".

Tiêu chí thoát (nguyên văn): "Gọi video thật hoạt động theo lịch hẹn (quyền `video:join`)".

**Ghi chú phạm vi thoát (quyết định người dùng 2026-12-23, C-03, C-10, C-18):**
- E2EE chưa bật — chờ OQ-029. M4 giao code E2EE sau cờ `VIDEO_E2EE_ENABLED` (mặc định tắt) và test "khóa không có trong token/metadata phòng/log" khi bật cờ ở môi trường dev; kiểm thử "server không giải mã được media" và việc bật cờ chuyển sang sau khi OQ-029 đóng (SRS deviation FR-1303, GAP-34). Vì vậy FR-1303 và FR-603 không đóng ở M4 (mục 2).
- Thoát M4 kiểm trên Docker Compose local/LAN. Kiểm "media không đi qua hạ tầng ngoài lãnh thổ VN" và TURN/TLS dời tới staging khi chốt OQ-028/OQ-012 (đề xuất, chờ PO + CNTT BV — D-24). Vì vậy FR-1301 không đóng ở M4. Dòng M4 của DEPLOYMENT đã sửa thành "Phê duyệt mở cổng UDP/TCP + domain trước kiểm thoát staging (OQ-028)" (quyết định chủ dự án 2026-12-23 — C-18). Phần dời có chủ ở `tasks/plan.md` M4 "phần còn lại" (mục 9).

**Ranh giới với milestone khác.** M1 giao: outbox + relay (`platform/outbox`), `platform/audit.record(tx)`, guard fail-closed `@RequirePerm`, `access.scopeFilter`/`loadMe`, `platform/crypto`. M2 giao: BFF web (M2-L4), client API mobile (M2-L5), phiên người chăm sóc và nhánh `caregiver` của `scopeFilter` (M2-L8a), OTP (M2-L8b/L8c), consent gate (M2-L17). M5 giao: push (FR-1201), nhắc cục bộ (FR-1203), consumer thông báo. Các việc này là phụ thuộc, không thành task M4. M4 không đổi grants (`packages/core/src/access.ts` đã có `appointment:request`, `appointment:manage`, `video:join` khớp SRS 6.7).

Cách kiểm tiêu chí thoát (L15 sở hữu, mọi task giữ):
- (a) Test HTTP theo vai trò cho mọi endpoint M4 (nurse, doctor, head, caregiver liên kết `full`, caregiver liên kết `view`, admin, không token; với token video thêm nhân viên có grant break-glass còn hạn / hết hạn / bị thu hồi và `head` nhóm khác — D-35) — task nào thêm endpoint thì thêm test của endpoint đó; route mới không nằm trong danh sách công khai, trừ webhook L7b (xác thực bằng chữ ký LiveKit, D-36; SRS deviation FR-1006 — C-20, mục 9).
- (b) Test biên cửa sổ vào phòng và TTL (L3), test máy trạng thái (L2, L6), test token (L7a), test webhook (L7b), test thao tác phòng (L7c) xanh trên `main`.
- (c) Kiểm tay theo kịch bản ghi trong PR của L15: bác sĩ trên web ↔ người chăm sóc trên app (dev build, một máy Android thật; iOS tùy chọn vì cần ký Apple bằng tài khoản BV) gọi hai chiều theo lịch hẹn `daXacNhan` trong cửa sổ; lặp lại với client ép đi qua TURN (relay); dữ liệu tổng hợp.

## 2. Phạm vi theo MoSCoW

Cột "Milestone" của MOSCOW-PROPOSAL gán M4 cho FR-603, FR-1301…FR-1304. FR-601/FR-602 thuộc "lõi M2–M5"; **quyết định phạm vi của người dùng 2026-12-23** gộp backend + UI lịch hẹn vào M4 vì token video (FR-1302) phải kiểm lịch hẹn thật và `apps/api` chưa có module `appointments`. Quyết định này không sửa MoSCoW (C-04): MOSCOW-PROPOSAL "chỉ đề xuất, SRS và BRD giữ nguyên" cho tới khi ký (OQ-076), nên cột "Chặn tiêu chí thoát" theo MoSCoW của SRS. FR-1704 (app nhân viên `/staff/appointments`) thuộc "sau M5" → không task (C-11).

| FR | Tên ngắn | MoSCoW (SRS / đề xuất) | BR | Chặn tiêu chí thoát | Closing task |
|---|---|---|---|---|---|
| FR-601 | Quản lý lịch hẹn + ma trận chuyển trạng thái | Must / Must | BR-14, BR-55, BR-62 | Có | L6 (đóng — mọi tiêu chí SRS FR-601 ở API; đóng góp L1, L2, L5; L8, L9 dùng) |
| FR-602 | Người bệnh đặt lịch video từ app; bác sĩ xem/xác nhận | Must / **Should** | BR-14, BR-55, BR-62 | Có (phần M4: đặt lịch từ app → `choXacNhan`, bác sĩ xác nhận → `daXacNhan`) — C-16 | L9 (phần M4; L9 phụ thuộc L8 vì phần bác sĩ xác nhận nằm ở L8; nhắc lịch push/cục bộ thuộc M5, chủ ghi ở `tasks/plan.md` M5 — C-05, C-12) |
| FR-603 | Phòng khám video bản demo (P0) | Must / **Could** | BR-31, BR-32, BR-55, BR-62, BR-82 | Theo FR-1301 | Không task: đóng khi FR-1301 và FR-1303 đóng (C-09); không đóng ở M4 |
| FR-1301 | LiveKit self-host + TURN, 1:1, `appt-{aid}`, không ghi hình | Must (P1) / Must (P1) | BR-55, BR-62, BR-82 | Có — phần M4 (local/LAN + ép relay, D-24) | L11 (phần M4; đóng góp L4, L7a, L10; kiểm lại ở L15). Kiểm lãnh thổ VN + TURN/TLS chờ staging (D-24, OQ-028) → FR chưa đóng ở M4 |
| FR-1302 | Token theo lịch hẹn, `video:join`, cửa sổ, TTL, audit | Must / Must | BR-55, BR-62, BR-82 | Có | L7c (đóng góp L3, L7a, L7b) |
| FR-1303 | E2EE | Must / Must | BR-55, BR-62, BR-82 | Có — theo SRS deviation: chỉ phần code sau cờ + test khóa (mục 1) | L14 (phần M4; FR chưa đóng — GAP-34, OQ-029) |
| FR-1304 | Lộ trình P0→P1→P2, không dùng LiveKit Cloud | Must (P1) / Won't now (P2) — giống nhau ở SRS và đề xuất | BR-62, BR-70, BR-72, BR-82 | Có | L15 (đóng góp L4: chặn host LiveKit Cloud) |

Chỉ FR Must chặn tiêu chí thoát; Should/Could không chặn (MOSCOW-PROPOSAL mục 3). Cột MoSCoW lấy theo SRS cho tới khi OQ-076 ký đề xuất. Nếu OQ-076 hạ FR-602 thành Should thì FR-602 không chặn thoát nữa; L9 vẫn làm phần M4 nên không đổi task (C-16).

## 3. Khoảng cách prototype (GAP) xử lý trong milestone

GAP mới đã ghi vào PROTOTYPE-GAPS cùng lần ghi tài liệu này (GAP-34…GAP-36, tiếp sau GAP-33 — ID cao nhất ở base và mọi nhánh M2 ngày 2026-12-23, đọc theo quy tắc mục 8).

| GAP | Mô tả ngắn | FR liên quan | Task làm | Closing task |
|---|---|---|---|---|
| GAP-34 (mới) | E2EE sau cờ `VIDEO_E2EE_ENABLED` mặc định tắt trong M4 (SRS deviation FR-1303); thiết kế khóa chờ OQ-029 | FR-1303 | L12, L13, L14 | Không đóng ở M4: đóng khi OQ-029 chốt, cờ bật và có test "server không giải mã được" (trước M8 — BR-45) |
| GAP-35 (mới) | Chuyển trạng thái lịch hẹn không theo ma trận SRS 4.1a: `setAppointmentStatus` đặt trạng thái bất kỳ, không lý do, không `version`, `hoanTat` trước giờ hẹn (`packages/core/src/api.ts:941-949`); web "Từ chối" (`choXacNhan → huy`) không hỏi lý do (`apps/web/app/doctor/appointments/page.tsx:98`); web đặt lịch từ hồ sơ tự xác nhận (`apps/web/components/record/TreatmentTab.tsx:280`) | FR-601, FR-602 | L2, L6, L8, L9 | Không đóng hết ở M4: phần web + app người chăm sóc đóng ở L9; app nhân viên `apps/mobile/src/app/staff/appointments.tsx:117` chờ FR-1704 (sau M5) |
| GAP-36 (mới) | Phòng video P0: web chỉ mở camera của chính mình (`apps/web/app/doctor/appointments/[aid]/page.tsx:56`), mobile demo (`apps/mobile/src/app/video-call/[id].tsx`); mock `appointment(aid)` chỉ kiểm `video:join`, không kiểm trạng thái `daXacNhan` và cửa sổ (`packages/core/src/api.ts:918-924`; app nhân viên vẫn dùng mock, M4 không sửa — mục 8) | FR-603, FR-1301, FR-1302 | L7a, L10, L11 | Không đóng hết ở M4. Gắn HZ-63: phần phòng video web + app người chăm sóc L11 ghi "đã hiện thực, có test tự động; chờ CSO kiểm chứng"; phần mock `appointment(aid)` chờ FR-1704 (app nhân viên, sau M5) như GAP-35; L15 giữ nguyên; CSO đóng. GAP đóng không kéo theo đóng FR-603/FR-1301 (mục 2) |
| GAP-28 (có sẵn) | Màn hình còn đọc hình dạng mock | FR-1401, FR-1406 | L8, L9 chuyển màn lịch hẹn web/app người chăm sóc sang API | Không đóng ở M4 (đóng dần theo milestone) |

## 4. Câu hỏi mở cần chốt trước milestone

OQ mới đã ghi vào OPEN-QUESTIONS cùng lần ghi tài liệu này (OQ-090…OQ-093, tiếp sau OQ-089 — ID cao nhất ở base và mọi nhánh M2 ngày 2026-12-23, đọc theo quy tắc mục 8).

| OQ | Câu hỏi | Chủ sở hữu | Hạn trong sổ | Chặn task |
|---|---|---|---|---|
| OQ-028 | Hạ tầng LiveKit self-host V1 (VM/DMZ, băng thông, cổng, domain + chứng chỉ TURN/TLS) | CNTT BV | M4 | Không chặn task (dev local); chặn kiểm "trong lãnh thổ VN" và TURN/TLS ở staging, tức chặn đóng FR-1301 (C-10). DEPLOYMENT dòng M4 sửa thành "trước kiểm thoát staging" (C-18, quyết định chủ dự án 2026-12-23); hạn "M4" trong sổ giữ nguyên, có ghi chú "phần staging của M4" |
| OQ-029 | Thiết kế phân phối khóa E2EE | Nhóm dự án | M4 | Không chặn code sau cờ (L12–L14); chặn bật cờ và đóng GAP-34 |
| OQ-030 | Chính sách lịch hẹn: hạn chót hủy/đổi từ app, `vangMat`, tự đóng lịch quá giờ. Nêu thêm trong sổ: người chăm sóc có được đặt hình thức `video` cho loại `xetNghiem`/`bilan` (cần lấy mẫu trực tiếp) không — tạm dựa vào bước nhân viên xác nhận (D-37) | Khoa | M4 | L2, L9 (hạn chót là cấu hình, mặc định "trước giờ hẹn", nhãn "chưa duyệt"); `vangMat`/tự đóng không làm ở M4; L9 không chặn loại × hình thức (D-37) |
| OQ-050 | Cửa sổ vào phòng −10/+60 phút | Khoa | M7 — **Đóng** (2026-12-22), khoa xác nhận tại UAT M7 | Không chặn; L3 dùng giá trị SRS 6.8 |
| OQ-090 (mới) | TTL token video: (a) đọc công thức SRS FR-1302/6.8 "min(2 giờ, thời điểm hết cửa sổ vào phòng + 60 phút)" là `exp = min(iat + 2 giờ, giờ hẹn + 60 phút + 60 phút)` có đúng ý không; (b) LiveKit tự làm mới token cho người đang trong phòng nên TTL chỉ giới hạn việc vào/kết nối lại — cuộc gọi có phải bị kết thúc ở mốc nào không | Khoa + CNTT BV (PO quyết mốc) | M4 | Không chặn L3, L7a (giá trị là cấu hình, nhãn "chưa duyệt"); chặn ký 6.8 |
| OQ-091 (mới) | Cùng tài khoản vào phòng từ thiết bị thứ hai: từ chối hay cho phép (SRS FR-1302 "đề xuất cần duyệt") | PO + khoa | M4 | Không chặn L7c (cấu hình, mặc định đề xuất "từ chối khi thiết bị đầu còn trong phòng", mã `SCOPE_DENIED` + `otherDevice` theo quyết định chủ dự án — D-20) |
| OQ-092 (mới) | Ai được ở trong phòng "1:1": mọi nhân viên trong nhóm có `video:join`, mọi người chăm sóc có liên kết `active` (kể cả mức `view`), nhân viên ngoài nhóm có grant break-glass còn hạn, mọi `head` (phạm vi toàn khoa) và `onCall` khi có (M5, OQ-033) đều xin được token — có giới hạn số người/vai trò/căn cứ truy cập không. Gộp thêm (quyết định chủ dự án vòng 2): căn cứ truy cập trong danh sách người trong phòng là giá trị lúc cấp token, người đã bị thu hồi/hết hạn vẫn hiện căn cứ cũ cho tới khi rời phòng — chấp nhận hay phải làm mới | PO + khoa + pháp chế | M4 | Không chặn L7a (mặc định theo SRS 6.7: ai có `video:join` trong phạm vi, kể cả break-glass/`head`/`onCall` khi có (M5, OQ-033); UI hiện danh sách người trong phòng kèm vai trò và căn cứ truy cập; audit — D-21, D-35) |
| OQ-093 (mới) | Người bị thu hồi liên kết, bị kết thúc grant break-glass hoặc bị rút khỏi nhóm khi đang trong phòng video vẫn ở lại (LiveKit self-host tự làm mới token, không thu hồi — HZ-51): task nào, milestone nào đá người ra; gọi đồng bộ `removeParticipant(patientId, accountId)` từ đường thu hồi hay dùng consumer sự kiện (consumer đầu tiên kích hoạt điều kiện OQ-003). Gộp thêm (quyết định chủ dự án vòng 2): grant break-glass **hết hạn tự nhiên** giữa cuộc gọi (thời hạn theo SRS 6.8) cũng không đá người ra; phòng chỉ đóng khi `huy`/`hoanTat` (D-11) hoặc khi mọi người rời, M4 không tự đóng lịch quá giờ (OQ-030). Gộp thêm (review BRD M4 vòng 3): facade gỡ mọi identity `{accountId}:` mà không kiểm lại quyền — bên gọi (hoặc facade) kiểm lại `can('video:join', patientId)` trước khi gỡ, chỉ gỡ khi không còn căn cứ nào (đề xuất) | PO + tech lead + CSO | Đề xuất: trước UAT M7 (chờ PO) | Không chặn task M4 (D-33): L7c lộ `removeParticipant(patientId, accountId)`; tồn dư ghi ở HAZARD-LOG HZ-51 |
| OQ-083 | Ngoài phạm vi trả 403 hay 404 (tạm 404) | PO + CNTT BV | M1 — **quá hạn** | L5, L7a dùng 404 như M1-L10 |
| OQ-076 | Phân tầng lại MoSCoW (FR-602 → Should, FR-603 → Could) | PO + khoa | Sprint 0 — **quá hạn** | Không chặn task. Nếu duyệt hạ FR-602 thì FR-602 thôi chặn thoát (C-16); tới lúc đó FR-602 chặn thoát |
| OQ-003 | Cử CSO | Khoa | Sprint 0 — **quá hạn** | Ký duyệt các task an toàn và HZ-63…HZ-66 (gate trước UAT M7). M4 không thêm consumer sự kiện (điều kiện OQ-003 2026-12-23 không bị kích hoạt); nếu OQ-093 chọn consumer thì điều kiện này có hiệu lực |
| OQ-001 | Nhân sự (bus factor 1) | Nhà thầu + BGĐ | Sprint 0 — **quá hạn** | Không chặn; quyết định số task chạy song song thực tế |
| OQ-005 | Ngân sách, gồm VM + băng thông LiveKit | BGĐ + CNTT BV + PO | Sprint 0 — **quá hạn** | Không chặn (local) |
| OQ-012 | Phương án triển khai; staging | BGĐ + CNTT BV | M2 | Không chặn; chặn kiểm thoát phần staging (C-10) |
| OQ-016 | Quản lý bí mật (khóa/secret LiveKit) | CNTT BV | M2 | Không chặn code; chặn staging |
| OQ-031 | Đánh giá xuyên biên giới (EAS) | Pháp chế | M5 | Không chặn: L11 dùng dev build local, không dùng EAS (D-14) |
| OQ-051 | Số trực thật thay placeholder | Khoa | M8 | Không chặn L10/L11 (đường dự phòng hiển thị số từ `labels.ts`, còn placeholder — HZ-02) |
| OQ-053 | DPIA | Pháp chế + BGĐ | M8 | Không chặn; nhận ba mục: người trong phòng video (OQ-092), E2EE tắt và việc `apps/api` giữ khóa theo đề xuất ADR-018, nhật ký vào/rời phòng (L7b, D-36) |

Các câu trên chỉ được trích, không trả lời ở tài liệu này. Giá trị SRS 6.8 ghi "đề xuất cần duyệt" (TTL token video) giữ nguyên trạng thái và là cấu hình.

## 5. An toàn lâm sàng

M4 không đặt hay đổi ngưỡng, công thức, thẻ phân lâm sàng hay grants. Cửa sổ, TTL, hạn chót hủy lấy từ SRS 6.8/4.1a (nguồn duy nhất), là cấu hình; tài liệu chỉ dẫn chiếu.

Task chạm logic an toàn theo skill liver-care-clinical-change (phạm vi/quyền theo từng request, câu chữ hướng tới người bệnh trên đường dự phòng):

| Task | Logic an toàn | Ký duyệt |
|---|---|---|
| L2 | Ai được chuyển trạng thái nào (ma trận 4.1a), hạn chót hủy | CSO + khoa |
| L3 | Cửa sổ vào phòng, TTL token (HZ-63) | CSO + khoa |
| L5 | Phạm vi danh sách lịch hẹn, chống IDOR (HZ-54, HZ-64) | CSO + khoa |
| L6 | Kiểm quyền chuyển trạng thái, `version` (HZ-37, HZ-66) | CSO + khoa |
| L7a | Token đúng người bệnh/đúng người, căn cứ truy cập (nhóm/break-glass/`head`/người chăm sóc; `onCall` khi M5 thêm — OQ-033) (HZ-63, HZ-64) | CSO + khoa |
| L7c | Quy tắc thiết bị thứ hai, đóng phòng khi `huy`/`hoanTat`, `removeParticipant(patientId, accountId)` (HZ-63, HZ-64, HZ-51) | CSO + khoa |
| L7b | Nhật ký ai thực sự vào/rời phòng (HZ-64) | CSO + khoa; pháp chế (OQ-053) |
| L8 | Nút theo máy trạng thái, hủy có lý do, hiển thị giờ Việt Nam (HZ-66) | CSO + khoa |
| L9 | Người chăm sóc đặt/hủy; trạng thái hiển thị rõ; nút vào phòng theo giờ server (HZ-63, HZ-66) | CSO + khoa |
| L10, L11 | Đường dự phòng khi gọi lỗi, nhắc 115/gọi khoa, trạng thái "bác sĩ chưa vào", định danh người bệnh ở đầu phòng, danh sách người trong phòng kèm căn cứ truy cập (HZ-63, HZ-64, HZ-02); câu chữ khoa duyệt | CSO + khoa |
| L13, L14 | Không hiển thị "mã hóa đầu cuối" khi cờ tắt; khi cờ bật nhãn không nói hay ngụ ý server không đọc được media (HZ-65) | CSO + khoa; pháp chế (câu chữ quyền riêng tư) |

**Safety sign-off** (giữ quyết định chủ dự án 2026-12-22 của M2 — D-27): các task trên merge với ghi chú "ký duyệt chờ CSO + khoa"; chữ ký là gate trước UAT M7 và còn hiệu lực tại M8. Không dùng với dữ liệu thật trước khi có chữ ký. CSO chưa được cử (OQ-003).

**Đóng GAP gắn hazard:** GAP-36 (gắn HZ-63) chỉ ghi "đã hiện thực, có test tự động; chờ CSO kiểm chứng"; CSO đóng. Không task M4 nào (kể cả L15) đóng GAP gắn hazard hay đổi trạng thái hazard.

**Ghi sổ.** Bốn dòng đề xuất dưới đây đã ghi vào HAZARD-LOG mục 5 cùng lần ghi tài liệu này, với ID HZ-63…HZ-66 (tiếp sau HZ-62 — ID cao nhất sau M3-BRD, vì M3 dùng HZ-61, HZ-62; đọc theo quy tắc mục 8), mức "Chờ đánh giá", trạng thái "Mở (đề xuất — chờ CSO)"; câu đầu mục 5 sửa theo; HAZARD-LOG tăng phiên bản và thêm dòng lịch sử. Cùng lần đó, tồn dư video đã ghi vào dòng HZ-51 và FR-1302, FR-1503 đã thêm vào cột yêu cầu liên quan của HZ-51 (bảng dưới, D-33). Task chỉ cập nhật cột biện pháp của dòng mình; xung đột khi rebase theo quy tắc gộp ở mục 8.

Hazard có sẵn M4 chạm:

| Hazard | Liên quan M4 | Việc trong milestone | Chủ sở hữu (theo HAZARD-LOG) |
|---|---|---|---|
| HZ-02 | Đường dự phòng "gọi khoa" khi video lỗi dùng số placeholder (GAP-10, OQ-051) | L10, L11 dùng số từ `labels.ts`, không thêm số mới | Khoa / BV |
| HZ-37 | Sửa đồng thời lịch hẹn | L6: `version` + 409 `VERSION_CONFLICT` (SRS 4) | Trưởng nhóm kỹ thuật |
| HZ-51 | Thu hồi liên kết, kết thúc grant break-glass hoặc rút khỏi nhóm khi đang trong phòng: LiveKit self-host không thu hồi token, tự làm mới token người đang ở trong phòng | Quyết định chủ dự án 2026-12-23 (D-33): ghi tồn dư, không thêm task M4. L7a chỉ kiểm khi cấp token; L7c lộ facade `removeParticipant(patientId, accountId)` (xóa mọi identity bắt đầu bằng `{accountId}:` trong các phòng `appt-{aid}` đang mở của người bệnh) để task sau nhỏ. Đã ghi tồn dư vào dòng HZ-51: "người bị thu hồi quyền, hoặc có grant break-glass hết hạn tự nhiên giữa cuộc gọi, còn ở trong phòng video tới khi phòng đóng (`huy`/`hoanTat` — D-11 — hoặc mọi người rời; M4 không tự đóng lịch quá giờ — OQ-030); căn cứ truy cập hiển thị là giá trị lúc cấp token, người đã bị thu hồi/hết hạn vẫn hiện căn cứ cũ"; đã thêm FR-1302, FR-1503 vào cột yêu cầu liên quan và mở OQ-093 (task, milestone, gọi đồng bộ hay consumer). Không giao cho M2-L13 (đã đóng FR-1007, không có phạm vi LiveKit). L7c chỉ cập nhật cột biện pháp | Trưởng nhóm kỹ thuật; pháp chế (tồn dư) |
| HZ-54 | Danh sách lịch hẹn lọc SQL phải khớp `can()` | L5: test đối chiếu danh sách nhân viên ↔ `can('appointment:manage')` | Trưởng nhóm kỹ thuật; CSO |
| HZ-34 | Nhắc lịch cho hồ sơ đã đóng | Không làm ở M4 (nhắc lịch là M5) | Khoa |

Dòng đề xuất mới (không chứa giá trị lâm sàng):

| ID | Mối nguy | Nguyên nhân | Hậu quả | Biện pháp kiểm soát hiện có / đề xuất | Yêu cầu liên quan | Mức rủi ro ban đầu | Chủ sở hữu | Trạng thái | Nguồn |
|---|---|---|---|---|---|---|---|---|---|
| HZ-63 | Buổi khám video không diễn ra hoặc đứt giữa chừng mà gia đình không được hướng sang khám trực tiếp/gọi điện | LiveKit/TURN sự cố; mạng chặn kết nối trực tiếp; token bị từ chối (ngoài cửa sổ, lịch chưa `daXacNhan`, lệch đồng hồ thiết bị); rơi mạng sau mốc hết cửa sổ thì không xin được token mới; quy tắc thiết bị thứ hai chặn nhầm (OQ-091); thiếu quyền camera/micro | Khám chậm; dấu hiệu nặng không được đánh giá đúng hẹn; gia đình chờ trong phòng trống | Đề xuất: màn lỗi tách theo `details.reason` kèm hướng dẫn "khám trực tiếp hoặc gọi điện" và số khoa (FR-1301; HZ-02) (L10, L11); nút vào phòng bật theo cửa sổ tính bằng giờ server, không theo giờ máy, server quyết (L3, L7a, L9, D-31); TURN tự host và kiểm ép relay (L4, L15); video không dùng cho tình huống khẩn cấp — màn phòng có dòng "Khẩn cấp: gọi 115 / gọi khoa" từ `labels.ts` (L10, L11); trạng thái "bác sĩ chưa vào" và đường dự phòng sau độ trễ cấu hình (L10, L11, D-30); quy trình khoa gọi lại khi gọi lỗi/không diễn ra (D-29); đề xuất, chờ CSO + khoa | FR-1301, FR-1302, FR-206 | Chờ đánh giá | Khoa / Kỹ thuật / CSO | Mở (đề xuất — chờ CSO) | GAP-36; OQ-028; OQ-090; OQ-091; review BRD M4 |
| HZ-64 | Người không đúng vào phòng khám video, hoặc bác sĩ khám nhầm người bệnh | Lỗi phạm vi khi cấp token (IDOR theo `aid`); tên phòng do client đặt; nhiều người có `video:join` vào cùng phòng (OQ-092); nhân viên ngoài nhóm có grant break-glass và mọi `head` (phạm vi toàn khoa) đều có `video:join` theo `can()`; `onCall` khi có (M5, OQ-033) — `can()` không phân biệt loại grant nên cũng sẽ có `video:join` (D-35); liên kết/grant bị thu hồi khi đang gọi nhưng vẫn ở trong phòng (HZ-51, OQ-093); lịch đã hủy mà phòng còn mở | Lộ dữ liệu sức khỏe của trẻ; tư vấn cho nhầm người bệnh | Đề xuất: token chỉ cấp sau `can('video:join', patientId)` dựng từ `aid` → `patientId`, ngoài phạm vi → 404 (L7a, test IDOR, test break-glass/`head`); `roomName = "appt-{aid}"` chỉ do server đặt; token không chứa tên/dữ liệu người bệnh; danh sách người trong phòng hiện vai trò và căn cứ truy cập (L10, L11, D-35); đầu phòng hiện họ tên đầy đủ + ngày sinh người bệnh đọc từ API theo `aid`, không từ token/metadata LiveKit (L10, L11, D-38); đóng phòng khi `huy`/`hoanTat` (L7c; tồn dư: `deleteRoom` lỗi thì người trong phòng ở lại sau `huy`, có audit `video.roomCloseFailed` — D-11); audit mỗi lần cấp token và mỗi lần vào/rời phòng (L7a, L7b, D-36); route webhook `POST /v1/video/livekit-webhook` không JWT, xác thực bằng chữ ký LiveKit; sai chữ ký → 401, không ghi (L7b, C-20); bác sĩ xác minh danh tính người bệnh đầu cuộc gọi (quy trình — D-26). Tồn dư: giao webhook không được đảm bảo (API ngừng, sai URL hoặc khóa webhook), nên audit vào/rời phòng có thể thiếu mà không ai biết; audit cấp token (L7a) là bản ghi được đảm bảo; mặc định kỹ thuật cho TRD: log cảnh báo không PHI khi đã cấp token cho một phòng mà không thấy sự kiện `participant_joined`, hoặc để là tồn dư; đề xuất, chờ CSO + khoa | FR-1302, FR-1301, FR-1006, SRS 6.7 | Chờ đánh giá | Kỹ thuật / Khoa / CSO | Mở (đề xuất — chờ CSO) | OQ-092; OQ-083; C-20; review BRD M4 |
| HZ-65 | Người dùng tin cuộc gọi được mã hóa đầu cuối trong khi E2EE đang tắt | Cờ `VIDEO_E2EE_ENABLED` mặc định tắt (GAP-34); tài liệu và kết quả đầu ra BRD 13.2 ghi "1:1 E2EE" | Gia đình/nhân viên trao đổi thông tin nhạy cảm với kỳ vọng sai về quyền riêng tư | Đề xuất: UI chỉ hiện nhãn "mã hóa đầu cuối" khi server báo E2EE bật (L13, L14); cho tới khi OQ-029 đóng, nhãn không nói hay ngụ ý server không đọc được media (D-28); kiểm env ở L4 từ chối `VIDEO_E2EE_ENABLED=true` ngoài dev/test cho tới khi OQ-029 đóng (D-15); không dùng dữ liệu thật trước khi OQ-029 chốt và cờ bật hoặc pháp chế chấp nhận (BR-45, OQ-053). Tồn dư: khóa do `apps/api` sinh và giữ (đề xuất ADR-018), người vận hành đọc được khóa; đề xuất, chờ CSO + pháp chế | FR-1303, BR-45 | Chờ đánh giá | Kỹ thuật / pháp chế / CSO | Mở (đề xuất — chờ CSO) | GAP-34; OQ-029 |
| HZ-66 | Gia đình hoặc khoa không biết lịch hẹn đã đổi trạng thái → bỏ lỡ buổi tái khám | Thông báo "bên còn lại" khi hủy và nhắc lịch là M5 (FR-1201, FR-1203); lịch `choXacNhan` không ai xác nhận (tự đóng chờ OQ-030); sửa đồng thời; hiển thị sai giờ (lưu UTC, hiển thị không đổi sang giờ Việt Nam) | Trẻ sau ghép lỡ tái khám; chậm phát hiện biến chứng | Đề xuất: trạng thái và lý do hủy hiển thị rõ trên web và app (L8, L9); giờ hẹn hiển thị giờ Việt Nam qua một helper `packages/core` có test qua ranh giới ngày (L3, D-17); lý do bắt buộc khi nhân viên hủy (L2, L6); sự kiện `appointment.statusChanged.v1` qua outbox để M5 gửi thông báo (L6); tới M5, khoa gọi điện báo gia đình khi hủy/đổi lịch (quy trình tạm — D-25); đề xuất, chờ CSO + khoa | FR-601, FR-602, FR-1201, FR-1203 | Chờ đánh giá | Khoa / Kỹ thuật / CSO | Mở (đề xuất — chờ CSO) | OQ-030; review BRD M4 |

## 6. Quyết định đề xuất

Chủ dự án duyệt cả bảng một lần ở gate, chỉ sửa dòng không đồng ý. Dòng kỹ thuật: người soạn chọn, tech lead xem. Dòng lâm sàng, pháp lý, phạm vi: "đề xuất, chờ <owner>".

| ID | Câu hỏi | Mặc định đề xuất | Loại | Ai quyết |
|---|---|---|---|---|
| D-01 | ID task | `M4-L<n>` theo quy ước M1/M2/M3 của repo (template ghi `M4.<n>`) | kỹ thuật | Người soạn; tech lead xem |
| D-02 | TURN tự host | TURN tích hợp của LiveKit (TECH-STACK "TURN tích hợp"), local TURN/UDP; TURN/TLS ở staging (OQ-028) | kỹ thuật | Người soạn; tech lead xem |
| D-03 | Chạy LiveKit local | Profile `video` dùng file cấu hình riêng thay cờ `--dev`; key/secret qua env (placeholder trong `.env.example`; giá trị mẫu `LIVEKIT_API_SECRET` ≥ 32 ký tự, kiểm bằng helper `secret` của `env.ts`); khóa giao cho LiveKit qua `LIVEKIT_KEYS` hoặc file cấu hình (TRD kiểm lại với tài liệu LiveKit); `rtc.node_ip` (IP LAN) lấy từ env để máy thật gọi được; không có dịch vụ egress/ghi hình | kỹ thuật | Người soạn; tech lead xem |
| D-04 | Endpoint và response token | `POST /v1/appointments/:aid/video-token` (ARCHITECTURE luồng (e)), body `{deviceId: uuid}` `.strict()` → `{token, url, roomName, expiresAt, e2ee?}` (`url` = `LIVEKIT_PUBLIC_URL`; `e2ee` theo D-15, D-18); identity LiveKit = `"{accountId}:{deviceId}"` để hai thiết bị cùng tài khoản không đá nhau (cùng identity thì LiveKit đá người vào trước); attributes người tham gia chứa id tài khoản, vai trò, căn cứ truy cập (D-35) — không PHI; tên hiển thị không chứa dữ liệu người bệnh; không metadata phòng | kỹ thuật | Người soạn; tech lead xem |
| D-05 | Biên cửa sổ và mã lỗi | Đoạn đóng `[giờ hẹn − 10 phút, giờ hẹn + 60 phút]` theo đồng hồ server (UTC); ngoài cửa sổ, lịch không `daXacNhan` hoặc không phải `video` → 403 `VIDEO_WINDOW_CLOSED` với `details = [{path: 'reason', code, message}]` (mảng, như `error.ts`), `code` ∈ `early`/`late`/`notConfirmed`/`notVideo` — enum reason khai ở contracts (L1). Dùng `VIDEO_WINDOW_CLOSED` cho `notConfirmed`/`notVideo` là SRS deviation (bảng FR-1404 chỉ nói "ngoài cửa sổ" — mục 9) | kỹ thuật | Người soạn; tech lead xem |
| D-06 | TTL token | Theo nghĩa đen SRS: `exp = min(iat + 2 giờ, giờ hẹn + 60 phút + 60 phút)`, cấu hình, nhãn "chưa duyệt" (OQ-090) | kỹ thuật (giá trị chờ OQ-090) | Người soạn; khoa + CNTT BV chốt nghĩa |
| D-07 | Lịch hẹn ngoài phạm vi | 404 `NOT_FOUND` (tạm theo OQ-083, như M1-L10) | kỹ thuật | Người soạn; tech lead xem |
| D-08 | Nơi đặt máy trạng thái | Hàm thuần trong `packages/core` (từ × đến × quyền × điều kiện), API dùng để quyết, client dùng để bật/tắt nút; chuyển sai → 409 `INVALID_TRANSITION`; `hoanTat` trước giờ hẹn → 409 `INVALID_TRANSITION`; nhân viên hủy thiếu lý do → 400 `VALIDATION_FAILED`; lệch `version` → 409 `VERSION_CONFLICT` | kỹ thuật | Người soạn; tech lead xem |
| D-09 | Route cho hai vai trò (đặt/hủy của caregiver và nhân viên) | Mở rộng `@RequirePerm` nhận danh sách quyền (đủ một quyền), test quét route cập nhật; service kiểm ma trận bằng `can()` theo từng chuyển | kỹ thuật | Người soạn; tech lead xem (đổi guard dùng chung) |
| D-10 | Sự kiện miền | `appointment.statusChanged.v1` (theo cách đặt tên `defineEvent` hiện có, ví dụ `identity.staffTeamsApproved`; id + trạng thái cũ/mới, không lý do, không dữ liệu lâm sàng) qua outbox; tạo lịch cũng phát sự kiện này với trạng thái cũ `null` (không thêm `appointment.booked.v1` ở M4); M4 không thêm consumer | kỹ thuật | Người soạn; tech lead xem |
| D-11 | Phòng khi lịch kết thúc | `huy`/`hoanTat` → API gọi LiveKit `deleteRoom` sau commit (đá mọi người — L7c); lỗi gọi LiveKit không chặn chuyển trạng thái (vẫn 200, trạng thái đã lưu), ghi log không PHI và audit `video.roomCloseFailed` (chỉ `aid`); người trong phòng ở lại sau `huy` khi `deleteRoom` lỗi là tồn dư (HZ-64); thử lại do TRD quyết | kỹ thuật | Người soạn; tech lead xem |
| D-12 | Endpoint đọc | Nhân viên `GET /v1/appointments` (`appointment:manage`, `scopeFilter`, phân trang `{data, pagination}`; query `.strict()`: `status?`, `from?`, `to?`, `page`, `pageSize` — ADR-010; item = `Appointment` + `patient: {id, code, displayName}`, đọc theo lô qua facade `patients`; nguồn `displayName`: `patientCards.name` hoặc chỉ mã người bệnh, theo hướng tối thiểu PHI — đề xuất, chờ review-clinical); theo người bệnh `GET /v1/patients/:pid/appointments` (`record:read`); một lịch `GET /v1/appointments/:aid` (`@RequirePerm('record:read')`, phạm vi theo `patientId`, ngoài phạm vi 404; kèm `patient: {id, code, fullName, dateOfBirth}` cho đầu phòng — D-38) | kỹ thuật | Người soạn; tech lead xem |
| D-13 | Dependency mới | `livekit-server-sdk` (api); `livekit-client` + `@livekit/components-react` (web); mobile: `@livekit/react-native` 3.1.0 (ghim ở TECH-STACK 6.3, ARCHITECTURE 3.2), `@livekit/react-native-webrtc`, `@livekit/react-native-expo-plugin`, `@config-plugins/react-native-webrtc`, `expo-dev-client`. Đầu L11 kiểm tương thích RN 0.88.2 / Expo 58; L13 kiểm worker E2EE build được với Next 16; đổi phiên bản thì task đó sửa dòng của nó trong TECH-STACK; tech lead duyệt trong task | kỹ thuật | Tech lead |
| D-14 | Build mobile | Dev build local (`expo run:*`), không dùng EAS (vendor ngoài, OQ-031); bundle id/package dạng dev tạm, id chính thức theo tài khoản store của BV | kỹ thuật | Người soạn; tech lead xem |
| D-15 | Cờ E2EE | `VIDEO_E2EE_ENABLED` ở `apps/api`, mặc định `false`; kiểm env từ chối `true` khi `NODE_ENV` không phải dev/test cho tới khi OQ-029 đóng (HZ-65); client theo trường `e2ee` trong response token, không có cờ riêng ở client | kỹ thuật | Người soạn; tech lead xem |
| D-16 | Chặn LiveKit Cloud (FR-1304) | Env của API từ chối `LIVEKIT_URL` (URL nội bộ server gọi, vd `http://livekit:7880`) và `LIVEKIT_PUBLIC_URL` (URL trả cho thiết bị) có host `*.livekit.cloud` | kỹ thuật | Người soạn; tech lead xem |
| D-17 | Giờ hẹn | Lưu `timestamptz` UTC; cửa sổ/TTL tính UTC; UI hiển thị giờ Việt Nam qua một helper `packages/core` (L3) có test qua ranh giới ngày (17:00Z = 00:00 giờ VN hôm sau) | kỹ thuật | Người soạn; tech lead xem |
| D-18 | Thiết kế khóa E2EE (nội dung ADR-018, L12) | Đề xuất: `apps/api` sinh khóa ngẫu nhiên 256 bit cho mỗi lịch hẹn khi cấp token đầu tiên trong cửa sổ, lưu mã hóa qua `platform/crypto`, trả trong trường `e2ee.key` của response API (không trong JWT LiveKit, không metadata phòng, không log/audit), hủy sau khi hết hạn token; client dùng khóa chung (web `ExternalE2EEKeyProvider`, mobile `useRNE2EEManager` — API thử nghiệm); không xoay khóa trong một lịch hẹn. Tồn dư: người vận hành `apps/api` đọc được khóa (chỉ SFU "thấy ciphertext"). Phương án khác ghi trong ADR: trao đổi khóa ECDH giữa client | kỹ thuật — **đề xuất, chờ nhóm dự án (OQ-029)** | Nhóm dự án |
| D-19 | Tiêu chí thoát FR-1303 trong M4 | Code sau cờ + test khóa vắng mặt khi bật cờ; bật cờ và kiểm "server không giải mã được" sau OQ-029 (SRS deviation, GAP-34) | phạm vi — **quyết định người dùng 2026-12-23** | PO |
| D-20 | Thiết bị thứ hai (OQ-091) | Cấu hình; mặc định từ chối khi thiết bị khác của cùng tài khoản còn trong phòng (so id tài khoản trong attributes người tham gia; cùng `deviceId` vào lại được); thiết bị đầu đã rời phòng thì thiết bị khác vào được; giá trị "cho phép" = hai thiết bị cùng ở trong phòng (identity khác nhau — D-04); từ chối trả 403 `SCOPE_DENIED` + reason `otherDevice` (**quyết định chủ dự án 2026-12-23**: không thêm mã lỗi). `listParticipants` lỗi → đóng: 503 `SERVICE_UNAVAILABLE` (đề xuất, khớp D-32). Giới hạn đã biết: hai thiết bị xin token cùng lúc đều qua; thiết bị vừa rớt mạng vẫn tính là trong phòng tới khi LiveKit hết thời gian chờ rời phòng. Kiểm ở L7c. Giá trị mặc định từ chối/cho phép vẫn chờ OQ-091 | phạm vi — mã lỗi đã quyết; giá trị đề xuất, chờ PO + khoa | PO + khoa |
| D-21 | Người trong phòng (OQ-092) | Theo SRS: mọi tài khoản có `video:join` trong phạm vi (gồm break-glass/`head`/`onCall` khi có (M5, OQ-033) — D-35); UI hiện danh sách người trong phòng kèm vai trò và căn cứ truy cập; không giới hạn số người cho tới khi OQ-092 chốt | phạm vi/pháp lý — đề xuất, chờ PO + khoa + pháp chế | PO + khoa + pháp chế |
| D-22 | Hủy lịch `choXacNhan` của người chăm sóc (C-13) | Theo nghĩa đen SRS 4.1a: chỉ người chăm sóc đã đặt lịch; `daXacNhan → huy`: mọi người chăm sóc có `appointment:request` trên hồ sơ | phạm vi — đề xuất, chờ PO + khoa (liên quan OQ-030) | PO + khoa |
| D-23 | Hạn chót người chăm sóc hủy `daXacNhan` (OQ-030) | Cấu hình; giá trị tạm "trước giờ hẹn" (0 phút) theo SRS 4.1a, nhãn "chưa duyệt" | lâm sàng — đề xuất, chờ khoa | Khoa |
| D-24 | Kiểm thoát FR-1301 (C-10, C-18) | Thoát M4 kiểm local/LAN + ép relay; kiểm "trong lãnh thổ VN" và TURN/TLS ở staging sau OQ-028/OQ-012, chủ ghi ở `tasks/plan.md` M4 "phần còn lại"; FR-1301 đóng khi kiểm staging xong. DEPLOYMENT dòng M4 sửa thành "trước kiểm thoát staging" (**quyết định chủ dự án 2026-12-23**) | phạm vi — đề xuất, chờ PO + CNTT BV | PO + CNTT BV |
| D-25 | Báo gia đình khi hủy/đổi lịch trước M5 | Quy trình tạm: khoa gọi điện; M5 thay bằng thông báo | lâm sàng — đề xuất, chờ khoa | Khoa |
| D-26 | Xác minh danh tính người bệnh đầu cuộc gọi | Quy trình khám video: bác sĩ xác nhận tên + ngày sinh của trẻ với gia đình trước khi tư vấn (không phải code) | lâm sàng — đề xuất, chờ khoa + CSO | Khoa + CSO |
| D-27 | Safety sign-off | Như M2: merge với ghi chú "ký duyệt chờ CSO + khoa", gate trước UAT M7 | phạm vi — đề xuất, chờ chủ dự án | Chủ dự án |
| D-28 | Câu chữ đường dự phòng và nhãn E2EE | Đề xuất trong PR (L10, L11, L13, L14), chờ PO + khoa; nhãn quyền riêng tư chờ pháp chế; cho tới khi OQ-029 đóng nhãn không nói hay ngụ ý server không đọc được media | pháp lý / lâm sàng — đề xuất, chờ PO + khoa + pháp chế | PO + khoa + pháp chế |
| D-29 | Khoa gọi lại khi cuộc gọi lỗi hoặc không diễn ra | Quy trình: khoa gọi điện cho gia đình khi buổi khám video lỗi/không diễn ra (không phải code; màn lỗi L10/L11 nói rõ khoa sẽ gọi lại hoặc gia đình gọi khoa) | lâm sàng — đề xuất, chờ khoa | Khoa |
| D-30 | "Bác sĩ chưa vào" | Phòng app hiện trạng thái "bác sĩ chưa vào"; sau một độ trễ cấu hình (không ghi số trong tài liệu; giá trị tạm nhãn "chưa duyệt") hiện đường dự phòng "khám trực tiếp hoặc gọi điện" | lâm sàng — đề xuất, chờ khoa | Khoa |
| D-31 | Đồng hồ client | Client tính cửa sổ bằng giờ server: độ lệch = header `Date` của response API − giờ máy, hàm L3 nhận `now` đã hiệu chỉnh; chưa có độ lệch thì bật nút và để server trả `VIDEO_WINDOW_CLOSED`; test `packages/core` lệch ±15 phút ở cả hai mép cửa sổ. L9 đọc header `Date` qua client mobile của M2-L5 (`apps/mobile/src/lib/api/client.ts`); nếu client chưa lộ header thì L9 mở rộng client. Web (L8, L10) không tính cửa sổ phía client nên không cần | kỹ thuật | Người soạn; tech lead xem |
| D-32 | Biến env LiveKit và cấu hình | Task đọc biến nào thì thêm biến đó vào `env.ts` + `.env.example` (L4: LiveKit, `LIVEKIT_PUBLIC_URL`, E2EE; L6: D-22/D-23; L7a: D-06; L7c: D-20). L7b không thêm biến: kiểm chữ ký webhook bằng `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` của L4. Biến LiveKit không bắt buộc ngoài production; thiếu thì endpoint video (kể cả webhook) trả 503 `SERVICE_UNAVAILABLE`; bắt buộc ở production. Vì không bắt buộc ngoài production nên `apps/api/test/env.mjs` và service `api` trong `docker-compose*.yml` không phải sửa (L4 sửa profile `video` của `docker-compose.yml`); test của L7a, L7b, L7c đặt `LIVEKIT_*` trong từng file test sau `import './env.mjs'` (L7c trỏ `LIVEKIT_URL` về stub LiveKit) | kỹ thuật | Người soạn; tech lead xem |
| D-33 | HZ-51 trong video | Ghi tồn dư vào HAZARD-LOG + OQ-093, không thêm task M4; L7c lộ facade `removeParticipant(patientId, accountId)` trong `index.ts` của `appointments` (xóa mọi participant có identity bắt đầu bằng `{accountId}:` trong các phòng `appt-{aid}` đang mở của người bệnh — đường thu hồi chỉ biết `patientId` và `accountId`, không biết `aid` hay `deviceId`) và hàm đóng phòng, để task sau gọi đồng bộ từ đường thu hồi. Bên gọi (hoặc facade) kiểm lại `can('video:join', patientId)` trước khi gỡ; chỉ gỡ khi không còn căn cứ nào (một tài khoản có thể có nhiều căn cứ, ví dụ thành viên nhóm đồng thời có grant break-glass, hoặc `head`) — đề xuất, chờ PO + tech lead + CSO (OQ-093); M4 không gọi facade | an toàn — **quyết định chủ dự án 2026-12-23**; task/milestone chờ OQ-093 (PO + tech lead + CSO) | Chủ dự án |
| D-34 | OTP thật của người chăm sóc trên mobile | Phụ thuộc đã thỏa trên nhánh M2: commit `91fba21` (M2-L5) nối `apps/mobile/src/app/login/otp.tsx` với `requestOtp`/`verifyOtp` của `@/lib/api/auth` khi bật API thật; chưa merge vào base `55fd00b`/`main`. M2-BRD 1.4 (dòng lịch sử) đã ghi nhận việc M2-L5 đã làm vào tiêu chí chấp nhận M2-L5, không thêm tiêu chí cho task đang mở; M4 chỉ ghi phụ thuộc (M2-L5 merge) | phạm vi — **quyết định chủ dự án 2026-12-23** | Chủ dự án |
| D-35 | Vào phòng qua break-glass / `head` / `onCall` | Cho phép theo SRS 6.7 (`can()` không đổi): grant còn hạn → 200, grant hết hạn/bị thu hồi → 404, `head` nhóm khác → 200; căn cứ truy cập (nhóm/break-glass/`head`/người chăm sóc) do API tính trong `appointments` qua facade `access`, server đặt vào attributes, ghi audit, hiện trong danh sách người trong phòng. M4 chưa có grant `onCall` (`apps/api/src/modules/access/schema.ts`: đến ở M5); `can()` không phân biệt loại grant nên `onCall` khi có sẽ có `video:join` — căn cứ và test `onCall` thêm khi M5 thêm grant (OQ-033); gộp vào OQ-092 | phạm vi/pháp lý — **quyết định chủ dự án 2026-12-23**; giới hạn thêm chờ OQ-092 (PO + khoa + pháp chế) | Chủ dự án |
| D-36 | Audit vào/rời phòng | Ghi audit cả lúc vào và lúc rời phòng (webhook LiveKit `participant_joined`/`participant_left` tới `POST /v1/video/livekit-webhook`, kiểm chữ ký bằng `WebhookReceiver` của `livekit-server-sdk`, không JWT), không chỉ lúc cấp token (L7b); thuộc DPIA (OQ-053). Route không cần access token là SRS deviation FR-1006 (C-20, mục 9) | pháp lý — **quyết định chủ dự án 2026-12-23**; route webhook có chữ ký: **quyết định chủ dự án vòng 2**, sửa FR-1006 chờ BA + PO, CSO xem cùng HZ-64 | Chủ dự án |
| D-37 | Hình thức `video` cho loại `xetNghiem`/`bilan` | Không chặn trong code; dựa vào bước nhân viên xác nhận (nhân viên từ chối hoặc đổi sang trực tiếp); nêu thêm dưới OQ-030 | lâm sàng — **quyết định chủ dự án 2026-12-23**; chính sách chờ khoa (OQ-030) | Khoa |
| D-38 | Định danh người bệnh ở đầu phòng | Họ tên đầy đủ + ngày sinh (hai định danh), đọc từ `GET /v1/appointments/:aid` theo `aid`, không từ token/metadata LiveKit (giữ D-04); trên web (L10) và app (L11) | lâm sàng — **quyết định chủ dự án 2026-12-23**; khoa + CSO xác nhận khi ký duyệt (D-27) | Chủ dự án |

## 7. Task (mỗi task chạy brd-to-pr thành 1 PR)

Quy ước chung cho mọi task:
- Mọi ngưỡng có test hai phía biên (cửa sổ: −10:00 / −10:01 trước giờ hẹn và +60:00 / +60:01 sau giờ hẹn; TTL hai nhánh của `min`; `hoanTat` 1 giây trước / đúng giờ hẹn).
- Giá trị SRS 6.8 ghi "đề xuất cần duyệt" và giá trị chờ OQ là cấu hình, không hardcode; giá trị tạm mang nhãn "chưa duyệt".
- Dữ liệu tổng hợp only; id UUID; không đọc `client-docs/`; ảnh chụp/video kiểm tay trong PR dùng tài khoản và người bệnh tổng hợp.
- Contract trước (`packages/contracts`, additive), OpenAPI sinh lại; endpoint có `@RequirePerm`, test HTTP theo vai trò (mục 1 (a)); audit qua `platform/audit.record(tx)` (`ok` trong tx, `denied` tx riêng); log không PHI, không token, không khóa. `detail` của audit là `strictObject({fields?, count?})` (`platform/audit.ts`), nên đề xuất: căn cứ truy cập (L7a, L7b) ghi ở `reason` (chuỗi enum ngắn, ví dụ `basis:breakGlass`), chuyển trạng thái (L6) ghi ở `action`/`reason`; cách khác: L6 mở rộng `detail` thêm khóa tùy chọn (L6 chạy trước L7a, L7b) — tech lead chọn ở TRD.
- Module `appointments` theo ADR-017: sở hữu bảng của mình, chỉ lộ `index.ts`; đọc người bệnh/phạm vi qua facade `access`/`patients`.
- Dependency mới cần tech lead duyệt trước khi thêm (D-13), ghi ở dòng "Phụ thuộc".
- Test phía client: logic quyết định đặt trong `packages/core` (file riêng mỗi task, `node --test`); UI kiểm tay, ghi trong PR.
- Task an toàn (mục 5) ghi trong PR: "Cập nhật dòng HZ-xx; logic an toàn: ký duyệt CSO + khoa chờ (gate trước UAT M7)".
- Verify mọi task: `pnpm typecheck && pnpm test && pnpm lint`.

### L1: Contract lịch hẹn, token video và sự kiện
- FR: đóng góp FR-601, FR-602, FR-1302
- Tiêu chí chấp nhận: Given SRS 4 (`Appointment`: id, patientId, at, kind, mode, status, with, reason, cancelledBy, cancelReason, version) và D-04, D-05, D-12, Then có schema zod + route OpenAPI cho: danh sách nhân viên (phân trang; item = `Appointment` + `patient: {id, code, displayName}`, nguồn `displayName` theo D-12; query `.strict()` gồm `status?`, `from?`, `to?`, `page`, `pageSize` — D-12), danh sách theo người bệnh, một lịch (kèm `patient: {id, code, fullName, dateOfBirth}` — D-38), tạo, chuyển trạng thái (`to`, `reason?`, `version`), token video (request `{deviceId: uuid}` `.strict()`; response `{token, url, roomName, expiresAt, e2ee?}`); sự kiện `appointment.statusChanged.v1` chỉ chứa id + trạng thái cũ/mới (D-10); enum reason (`early`/`late`/`notConfirmed`/`notVideo`/`otherDevice`) và cách mã hóa `details` dạng mảng (D-05); mã lỗi dùng mã có sẵn (`VIDEO_WINDOW_CLOSED`, `SCOPE_DENIED`, `INVALID_TRANSITION`, `VERSION_CONFLICT`); test contract: parse mẫu hợp lệ, parse được sự kiện tạo lịch có trạng thái cũ `null`, từ chối `null` ở trạng thái mới, từ chối trạng thái ngoài enum, từ chối payload sự kiện có trường thừa, từ chối body token thiếu/sai `deviceId` hoặc có trường thừa, từ chối query có tham số lạ.
- Phụ thuộc: M2 xong
- Vùng: contracts
- Task đưa vào brd-to-pr: "M4-L1: Thêm contract zod + OpenAPI cho lịch hẹn (đọc có `patient`, query lọc `.strict()`, tạo, chuyển trạng thái có `version`), token video (body `deviceId`, enum reason) và sự kiện `appointment.statusChanged.v1` theo SRS FR-601, FR-602, FR-1302, mục 4 và 4.1a; không thêm mã lỗi mới."

### L2: Máy trạng thái lịch hẹn trong `packages/core`
- FR: đóng góp FR-601, FR-602; GAP-35
- Tiêu chí chấp nhận: Given bảng SRS 4.1a, When gọi hàm với (từ, đến, quyền của người thực hiện, là người đặt lịch?, giờ hẹn, now, lý do), Then trả cho phép hoặc lý do từ chối; test đủ mọi cặp từ × đến × vai trò (gồm trạng thái kết thúc `hoanTat`/`huy` → mọi chuyển bị từ chối); `daXacNhan → hoanTat` từ giờ hẹn trở đi (test 1 giây trước / đúng giờ); nhân viên hủy thiếu lý do → từ chối; người chăm sóc hủy `daXacNhan` theo hạn chót cấu hình (mặc định "trước giờ hẹn", nhãn "chưa duyệt", OQ-030, D-23) — test biên: lúc `giờ hẹn − D − 1 giây` được hủy, lúc `giờ hẹn − D` bị từ chối (D = hạn chót hủy cấu hình, chờ OQ-030); `choXacNhan → huy` của người chăm sóc chỉ khi là người đặt (D-22, cấu hình theo kết quả gate). Không làm `vangMat`/tự đóng. **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-66.
- Phụ thuộc: M2 xong
- Vùng: core
- Task đưa vào brd-to-pr: "M4-L2: Thêm hàm thuần máy trạng thái lịch hẹn theo SRS 4.1a trong `packages/core` (từ × đến × quyền × điều kiện giờ hẹn, lý do, hạn chót hủy cấu hình chờ OQ-030) có test đủ ma trận và biên. Cập nhật dòng HZ-66; ký duyệt CSO + khoa chờ."

### L3: Cửa sổ vào phòng và TTL token trong `packages/core`
- FR: đóng góp FR-1302
- Tiêu chí chấp nhận: Given giờ hẹn, trạng thái, hình thức, now, Then hàm trả "mở" hoặc lý do (`early`/`late`/`notConfirmed`/`notVideo`) theo D-05 — test −10:00 mở, −10:01 đóng, +60:00 mở, +60:01 đóng; hàm TTL trả `exp = min(iat + 2 giờ, giờ hẹn + 60 phút + 60 phút)` (D-06), giá trị đọc từ cấu hình, nhãn "chưa duyệt" (OQ-090) — test cả hai nhánh của `min` và điểm bằng nhau; mọi phép tính theo UTC. Hàm nhận `now` đã hiệu chỉnh theo giờ server (D-31) — test thiết bị lệch ±15 phút ở cả hai mép cửa sổ. Thêm hàm chọn thông điệp từ `details.reason` (dùng chung cho L10, L11; lỗi không có `details.reason` — ví dụ `SCOPE_DENIED` do không có quyền, admin 403 — ánh xạ sang thông điệp chung, có test) và helper hiển thị giờ hẹn theo giờ Việt Nam (D-17); reason dùng literal union trong `packages/core`, không import enum từ contracts (để L3 không phụ thuộc L1) — test qua ranh giới ngày (17:00Z = 00:00 giờ VN hôm sau). **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-63, HZ-66.
- Phụ thuộc: M2 xong
- Vùng: core
- Task đưa vào brd-to-pr: "M4-L3: Thêm hàm cửa sổ vào phòng −10/+60 phút (chỉ `daXacNhan`, chỉ `video`, `now` theo giờ server) và TTL token `min(iat + 2h, giờ hẹn + 120 phút)` cấu hình được, hàm chọn thông điệp theo `details.reason`, helper hiển thị giờ Việt Nam trong `packages/core` theo SRS FR-1302, 6.8, có test biên hai phía và test lệch đồng hồ. Cập nhật dòng HZ-63, HZ-66; ký duyệt CSO + khoa chờ."

### L4: LiveKit + TURN local (profile `video`) và env API
- FR: đóng góp FR-1301, FR-1304
- Tiêu chí chấp nhận: Given `docker compose --profile video up -d`, Then LiveKit chạy bằng file cấu hình (D-03) có TURN tích hợp bật (D-02), không có dịch vụ ghi hình/egress; mở cổng 7880/tcp, 7881/tcp, dải UDP RTC và 3478/udp, `rtc.node_ip` lấy từ env; `curl http://<LAN-IP>:7880` từ máy khác trong LAN → 200; webhook LiveKit trỏ về `POST /v1/video/livekit-webhook` của API, URL lấy từ env của profile `video` (dev: `host.docker.internal:<port>`; profile `app`: `api:<port>`) (dùng ở L7b); `apps/api` validate env `LIVEKIT_URL`, `LIVEKIT_PUBLIC_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (≥ 32 ký tự, helper `secret`), `VIDEO_E2EE_ENABLED` (mặc định `false`) bằng zod; biến LiveKit không bắt buộc ngoài production, thiếu → endpoint video 503 `SERVICE_UNAVAILABLE` (D-32); từ chối host `*.livekit.cloud` ở cả hai URL (D-16) — test env cả hai chiều: từ chối `livekit.cloud`, `wss://x.livekit.cloud`; chấp nhận `wss://notlivekit.cloud.vn`; từ chối `VIDEO_E2EE_ENABLED=true` ngoài dev/test cho tới khi OQ-029 đóng (D-15) — test env; `.env.example` chỉ placeholder; README có mục chạy video local. Cập nhật dòng HZ-65.
- Phụ thuộc: M2 xong (theo quyết định "code M4 bắt đầu sau khi xong M2")
- Vùng: infra, api (platform env), docs
- Task đưa vào brd-to-pr: "M4-L4: Chuyển LiveKit profile `video` sang file cấu hình có TURN tích hợp, không ghi hình, chạy được trong LAN, webhook về API; thêm env LiveKit (URL nội bộ + URL công khai) + `VIDEO_E2EE_ENABLED` vào validate env của `apps/api` (chặn host LiveKit Cloud, chặn bật E2EE ngoài dev/test khi OQ-029 còn mở, 503 khi thiếu biến ngoài production) và hướng dẫn chạy local, theo SRS FR-1301, FR-1304, DEPLOYMENT. Cập nhật dòng HZ-65."

### L5: Module `appointments`: bảng, seed và đọc theo phạm vi
- FR: đóng góp FR-601, FR-602
- Tiêu chí chấp nhận: Given contract L1, Then có module `apps/api/src/modules/appointments/` (bảng `appointments` có `version`, `created_by`, `cancelled_by`, `cancel_reason`; migration sinh bằng `drizzle-kit generate`; seed tổng hợp đủ bốn trạng thái, cả hai hình thức; kịch bản kiểm tay của L10, L11, L15 tạo lịch trong cửa sổ qua API của L6, không dựa vào seed); `GET /v1/appointments` (nhân viên, `scopeFilter` trong `WHERE`, phân trang, query lọc theo D-12; `patient` đọc theo lô qua facade `patients` — không đọc bảng `patients`, ADR-017), `GET /v1/patients/:pid/appointments` (`record:read`), `GET /v1/appointments/:aid` (`@RequirePerm('record:read')`, phạm vi theo `patientId`, kèm họ tên + ngày sinh qua facade `patients` — D-38); ngoài phạm vi → 404 (D-07); admin → 403; caregiver liên kết `active` đọc được lịch của trẻ, liên kết `revoked` → 404; test đối chiếu danh sách nhân viên ↔ `can('appointment:manage')` (HZ-54); test phạm vi cho phần `patient` của danh sách. Endpoint token video (L7a) nằm trong cùng module `appointments` nên không cần facade; L5 không thêm gì vào `index.ts` (L7c thêm facade video — D-33). **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-54, HZ-64.
- Phụ thuộc: L1; M1-L9, M2-L8a
- Vùng: api
- Task đưa vào brd-to-pr: "M4-L5: Tạo module `appointments` (bảng có `version`, migration, seed tổng hợp) và ba endpoint đọc lịch hẹn lọc theo phạm vi (`scopeFilter`, 404 ngoài phạm vi, admin 403) theo SRS FR-601, ADR-017; test đối chiếu `scopeFilter` ↔ `can()`. Cập nhật dòng HZ-54, HZ-64; ký duyệt CSO + khoa chờ."

### L6: Tạo lịch và chuyển trạng thái (API)
- FR: FR-601 (đóng); đóng góp FR-602; GAP-35 (phần API)
- Tiêu chí chấp nhận: Given máy trạng thái L2, When tạo lịch (caregiver `appointment:request` hoặc nhân viên `appointment:manage`) → `choXacNhan`; When chuyển trạng thái, Then áp ma trận L2 với quyền đọc lại mỗi request; chuyển sai (vd `hoanTat → choXacNhan`) → 409 `INVALID_TRANSITION`; lệch `version` → 409 `VERSION_CONFLICT`; nhân viên hủy thiếu lý do → 400 `VALIDATION_FAILED`; ghi `cancelledBy`, `cancelReason`; mỗi lần chuyển ghi audit (actor, cũ → mới, không lý do tự do trong `detail`) và phát `appointment.statusChanged.v1` qua outbox cùng transaction (tạo lịch cũng phát, trạng thái cũ `null` — D-10); caregiver liên kết `view` tạo lịch → 403; biến cấu hình D-22/D-23 thêm vào `env.ts` (D-32); route dùng `@RequirePerm` nhận danh sách quyền (D-09), test quét route cập nhật. **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-37, HZ-66.
- Phụ thuộc: L5 (cùng module — tuần tự), L2
- Vùng: api
- Task đưa vào brd-to-pr: "M4-L6: Hiện thực tạo lịch hẹn và chuyển trạng thái theo ma trận SRS 4.1a (dùng hàm L2), 409 `INVALID_TRANSITION`/`VERSION_CONFLICT`, lý do bắt buộc khi nhân viên hủy, audit mỗi lần chuyển và sự kiện `appointment.statusChanged.v1` qua outbox, theo SRS FR-601. Cập nhật dòng HZ-37, HZ-66; ký duyệt CSO + khoa chờ."

### L7a: Token video theo lịch hẹn (API)
- FR: đóng góp FR-1302, FR-1301
- Tiêu chí chấp nhận: Given lịch `daXacNhan` hình thức `video`, When `POST /v1/appointments/:aid/video-token` với body `{deviceId}`, Then kiểm `video:join` trên `patientId` của `aid` (nurse, doctor, head, caregiver liên kết `full` và `view` → 200; nhân viên ngoài nhóm có grant break-glass còn hạn → 200 theo SRS 6.7, grant hết hạn hoặc bị thu hồi → 404; `head` nhóm khác → 200 — D-35; admin → 403; không quyền → 403; ngoài phạm vi → 404); căn cứ truy cập (nhóm/break-glass/`head`/người chăm sóc) tính trong module `appointments` qua facade `access` (`loadMe`, `linksOf`), không sửa `packages/core/src/access.ts`; `onCall` chưa có ở M4, test thêm khi M5 thêm grant (OQ-033); ngoài cửa sổ hoặc sai trạng thái/hình thức → 403 `VIDEO_WINDOW_CLOSED` có reason trong `details` (dùng L3, D-05); token ký bằng `livekit-server-sdk`, `roomName = "appt-{aid}"`, `exp` theo L3, `url` = `LIVEKIT_PUBLIC_URL`, identity `"{accountId}:{deviceId}"`, attributes gồm id tài khoản, vai trò, căn cứ truy cập do server đặt (D-04, D-35); token không cấp `canUpdateOwnMetadata` — test trên token đã giải mã; test token không chứa tên/ngày sinh người bệnh; gọi lại trong cửa sổ cấp token mới; biến LiveKit thiếu → 503 `SERVICE_UNAVAILABLE` (D-32); biến D-06 thêm vào `env.ts`; mỗi lần cấp và mỗi lần từ chối ghi audit, kèm căn cứ truy cập. Task không gọi API server của LiveKit (thiết bị thứ hai, đóng phòng, facade thuộc L7c). Next.js không tự cấp token. **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-63, HZ-64.
- Phụ thuộc: L6 (cùng module — tuần tự), L3, L4; tech lead duyệt `livekit-server-sdk`
- Vùng: api
- Task đưa vào brd-to-pr: "M4-L7a: Hiện thực `POST /v1/appointments/:aid/video-token` theo SRS FR-1302, 6.7: `video:join` + phạm vi từ `aid` (gồm break-glass/`head`, căn cứ truy cập do server đặt trong attributes, không `canUpdateOwnMetadata`, audit), chỉ `daXacNhan`/`video` trong cửa sổ −10/+60 (403 `VIDEO_WINDOW_CLOSED`), TTL theo L3, `appt-{aid}`, identity `{accountId}:{deviceId}`, 503 khi thiếu env. Cập nhật dòng HZ-63, HZ-64; ký duyệt CSO + khoa chờ."

### L7b: Audit vào/rời phòng qua webhook LiveKit (API)
- FR: đóng góp FR-1302 (audit)
- Tiêu chí chấp nhận: Given webhook LiveKit cấu hình ở L4 trỏ `POST /v1/video/livekit-webhook`, When LiveKit gửi `participant_joined`/`participant_left` cho phòng `appt-{aid}`, Then API đọc raw body (parser raw đăng ký trong `configureApp` (`app.setup.ts`), dùng chung cho `main.ts` và test HTTP — test dựng app bằng `configureApp(await NestFactory.create(AppModule, { logger: false }))`, không chạy `main.ts`; ví dụ `app.use('/v1/video/livekit-webhook', raw({ type: 'application/webhook+json' }))`) và kiểm chữ ký bằng `WebhookReceiver` (`livekit-server-sdk`) với `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` (không thêm biến — D-32); sai hoặc thiếu chữ ký → 401 `AUTH_REQUIRED` với reason `webhookSignature` (thêm vào `authFailureReasonSchema`) trong `details` (dạng mảng như D-05; thuộc SRS deviation C-20 vì FR-1404 dành `AUTH_REQUIRED` cho phiên) và không ghi gì; thêm `webhookSignature` vào enum reason trong contract (contract-first, cùng PR); thiếu env LiveKit ngoài production → 503 `SERVICE_UNAVAILABLE` (D-32), không phải 401; dedupe theo `id` sự kiện webhook (LiveKit gửi lại): lưu ở một bảng nhỏ do module `appointments` sở hữu, cột `event_id` unique, ghi bằng `ON CONFLICT DO NOTHING` (retry đồng thời vẫn chỉ một dòng), L7b thêm migration theo quy tắc migration ở mục 8, không tra `audit_events` (bảng của module `audit` — ADR-017) — test gửi cùng sự kiện hai lần chỉ ghi một audit; ghi audit (actor từ identity `{accountId}:{deviceId}`, `aid`, căn cứ truy cập, sự kiện vào/rời, thời điểm) qua `platform/audit.record(tx)`, không PHI, không token; sự kiện của phòng không theo mẫu `appt-{aid}` bị bỏ qua và ghi log không PHI; route không cần JWT người dùng, thêm vào danh sách endpoint công khai của test quét route kèm lý do "chữ ký LiveKit — SRS deviation FR-1006 (C-20)"; contract trước: route thêm vào OpenAPI ở `packages/contracts` trong cùng PR; test HTTP với chữ ký hợp lệ/không hợp lệ ký bằng khóa test (D-36, OQ-053). **Ký duyệt chờ CSO + khoa; pháp chế (OQ-053).** Cập nhật dòng HZ-64.
- Phụ thuộc: L7a (cùng module — tuần tự), L4
- Vùng: api (module `appointments` gồm migration bảng dedupe; `configureApp` trong `app.setup.ts` cho raw body), contracts
- Task đưa vào brd-to-pr: "M4-L7b: Nhận webhook LiveKit `participant_joined`/`participant_left` tại `POST /v1/video/livekit-webhook` (raw body, kiểm chữ ký `WebhookReceiver`, 401 `AUTH_REQUIRED` + `webhookSignature`, dedupe theo `id`) và ghi audit vào/rời phòng `appt-{aid}` (không PHI) theo SRS FR-1302, quyết định chủ dự án 2026-12-23 (OQ-053); route công khai là SRS deviation FR-1006 (C-20). Cập nhật dòng HZ-64; ký duyệt CSO + khoa chờ."

### L7c: Thao tác phòng LiveKit: thiết bị thứ hai, đóng phòng, gỡ người (API)
- FR: FR-1302 (đóng)
- Tiêu chí chấp nhận: Given L7a và stub HTTP (Twirp) của API server LiveKit mà `LIVEKIT_URL` trỏ tới trong test (gọi qua `RoomServiceClient` của `livekit-server-sdk`; test API chạy qua HTTP trên `dist/`), Then: quy tắc thiết bị thứ hai theo D-20 trong luồng cấp token (`listParticipants`, so id tài khoản trong attributes; cấu hình, test cả hai giá trị; từ chối → 403 `SCOPE_DENIED` + `otherDevice`; giá trị "cho phép" → hai thiết bị cùng ở trong phòng, không đá nhau; `listParticipants` lỗi → 503 `SERVICE_UNAVAILABLE`); `huy`/`hoanTat` gọi `deleteRoom` sau commit (D-11) — test stub ném lỗi thì chuyển trạng thái vẫn 200, trạng thái đã lưu, log không PHI, có audit `video.roomCloseFailed` chỉ chứa `aid`; facade `removeParticipant(patientId, accountId)` và hàm đóng phòng trong `index.ts` của `appointments` cho task HZ-51 sau này (D-33, OQ-093): tìm phòng `appt-{aid}` đang mở của các lịch thuộc `patientId`, xóa mọi participant có identity bắt đầu bằng `{accountId}:` — test với stub: hai thiết bị của một tài khoản đều bị xóa, tài khoản khác ở lại; biến D-20 thêm vào `env.ts`; sửa file test token của L7a trỏ `LIVEKIT_URL` về stub (hoặc dùng chung helper stub), vì sau L7c luồng cấp token gọi `listParticipants`. **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-63, HZ-64; dòng HZ-51: chỉ cột biện pháp (`removeParticipant`) — FR-1302, FR-1503 đã thêm vào cột yêu cầu liên quan khi ghi tài liệu này (mục 5).
- Phụ thuộc: L7b (cùng module — tuần tự), L7a
- Vùng: api (gồm stub LiveKit cho test)
- Task đưa vào brd-to-pr: "M4-L7c: Thêm thao tác phòng LiveKit qua `RoomServiceClient` theo SRS FR-1302: quy tắc thiết bị thứ hai cấu hình (OQ-091, `SCOPE_DENIED` + `otherDevice`, 503 khi `listParticipants` lỗi), xóa phòng khi `huy`/`hoanTat` (lỗi không chặn chuyển trạng thái, audit `video.roomCloseFailed`), facade `removeParticipant(patientId, accountId)` xóa mọi identity `{accountId}:`, test bằng stub LiveKit. Cập nhật dòng HZ-63, HZ-64, HZ-51; ký duyệt CSO + khoa chờ."

### L8: Web lịch hẹn thật (`/doctor/appointments`, tab Điều trị)
- FR: dùng FR-601 (UI web trên API của L6); đóng góp FR-602 (bác sĩ xem/xác nhận); GAP-35 (phần web), GAP-28 (phần lịch hẹn web)
- Tiêu chí chấp nhận: Given API L5/L6 qua BFF (M2-L4), Then `/doctor/appointments` đọc danh sách thật, xác nhận/hủy/hoàn tất qua API; nút chỉ bật khi hàm L2 cho phép; hủy bắt buộc nhập lý do; 409 `VERSION_CONFLICT` → tải lại và báo; đặt lịch từ tab Điều trị tạo `choXacNhan` rồi xác nhận bằng chuyển trạng thái riêng (không tự đặt `daXacNhan`); giờ hẹn hiển thị giờ Việt Nam bằng helper L3; bảng điều khiển bác sĩ đếm từ API; client lịch hẹn là file domain riêng trong `apps/web/lib/client/`. UI kiểm tay. **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-66.
- Phụ thuộc: L6, L2, L3; M2-L4
- Vùng: web
- Task đưa vào brd-to-pr: "M4-L8: Chuyển `/doctor/appointments`, phần lịch hẹn của tab Điều trị và bộ đếm bảng điều khiển sang API lịch hẹn thật qua BFF (client domain riêng), nút theo máy trạng thái L2, hủy có lý do, xử lý 409, theo SRS FR-601, FR-602, GAP-35. Cập nhật dòng HZ-66; ký duyệt CSO + khoa chờ."

### L9: App người chăm sóc: đặt, xem và hủy lịch
- FR: FR-602 (đóng phần M4; nhắc lịch là M5); dùng FR-601 (UI app trên API của L6); GAP-35 (phần app người chăm sóc — closing), GAP-28
- Tiêu chí chấp nhận: Given client API mobile và đăng nhập OTP thật của người chăm sóc (M2-L5, đã có ở `91fba21` — D-34), API L5/L6 và web lịch hẹn L8 đã merge, When người chăm sóc liên kết `full` đặt lịch (trực tiếp hoặc video; không chặn loại × hình thức — D-37), Then lịch ở `choXacNhan` và xuất hiện ở `/doctor/appointments` (kiểm tay cùng L8); hủy theo L2 (D-22, D-23) — nút ẩn khi không được phép; liên kết `view` không thấy nút đặt/hủy nhưng thấy "Vào phòng" (kiểm tay — C-06, FR-1504); màn chính và hồ sơ hiển thị trạng thái + lý do hủy, giờ Việt Nam bằng helper L3; lịch `daXacNhan` hình thức `video` có nút "Vào phòng" bật theo hàm L3 với `now` theo giờ server (D-31: đọc header `Date` qua client M2-L5, mở rộng client nếu chưa lộ header; server vẫn quyết); app nhân viên `/staff/appointments` không đổi (FR-1704 sau M5). GAP-35 ghi "phần web + app người chăm sóc đã hiện thực; phần app nhân viên chờ FR-1704". **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-63, HZ-66.
- Phụ thuộc: L6, L8 (bước kiểm tay xác nhận ở `/doctor/appointments`), L2, L3; M2-L5 (gồm OTP thật của người chăm sóc, đã có ở `91fba21` — D-34), M2-L17
- Vùng: mobile
- Task đưa vào brd-to-pr: "M4-L9: Chuyển màn lịch hẹn của app người chăm sóc (đặt, xem, hủy, nút vào phòng theo cửa sổ) sang API thật qua client mobile của M2-L5, theo SRS FR-602, FR-601, 4.1a; không đổi app nhân viên. Cập nhật dòng HZ-63, HZ-66; ký duyệt CSO + khoa chờ."

### L10: Phòng gọi web bằng LiveKit
- FR: đóng góp FR-1301; GAP-36 (phần web)
- Tiêu chí chấp nhận: Given token L7a lấy qua BFF (client domain `video` riêng; gửi `deviceId` theo từng lần cài, lưu ở `localStorage`), Then `/doctor/appointments/[aid]` kết nối LiveKit bằng LiveKit Components React, gọi 1:1 hai chiều với một phiên web thứ hai (nurse tổng hợp; không dùng client thử LiveKit hosted — egress); đầu phòng hiện họ tên đầy đủ + ngày sinh người bệnh đọc từ `GET /v1/appointments/:aid`, không từ token/metadata LiveKit (D-38); hiện danh sách người trong phòng kèm vai trò và căn cứ truy cập (D-21, D-35); có dòng "Khẩn cấp: gọi 115 / gọi khoa" từ `labels.ts` (HZ-02); lỗi `VIDEO_WINDOW_CLOSED`/`SCOPE_DENIED` hiện thông báo theo reason bằng hàm L3; mọi nhánh lỗi (token bị từ chối, không kết nối được, mất kết nối không vào lại được) hiện hướng dẫn "khám trực tiếp hoặc gọi điện", số khoa từ `labels.ts` (HZ-02) và việc khoa gọi lại (D-29); "Hoàn tất" gọi chuyển `hoanTat` của L6; không còn trạng thái "chỉ hiện camera bác sĩ + chờ"; giữ UI Tamagui. UI kiểm tay, kịch bản có bước kiểm định danh đầu phòng. **Ký duyệt chờ CSO + khoa; câu chữ chờ PO + khoa (D-28).** Cập nhật dòng HZ-63, HZ-64.
- Phụ thuộc: L7a, L8 (cùng vùng `doctor/appointments`), L3; tech lead duyệt `livekit-client`, `@livekit/components-react`
- Vùng: web
- Task đưa vào brd-to-pr: "M4-L10: Thay phòng video P0 ở `/doctor/appointments/[aid]` bằng LiveKit Components React, token từ `apps/api` qua BFF (`deviceId` theo lần cài), đầu phòng hiện họ tên + ngày sinh từ API, danh sách người trong phòng kèm căn cứ truy cập, nhắc 115/gọi khoa, màn lỗi theo reason có đường dự phòng khám trực tiếp/gọi điện, theo SRS FR-1301, FR-1302, GAP-36. Cập nhật dòng HZ-63, HZ-64; ký duyệt CSO + khoa chờ."

### L11: Phòng gọi mobile bằng `@livekit/react-native`
- FR: FR-1301 (phần M4; FR chưa đóng — kiểm lãnh thổ VN + TURN/TLS chờ staging, D-24, OQ-028; kiểm lại ở L15); FR-603 không đóng ở M4 (đóng khi FR-1301 và FR-1303 đóng — C-09); GAP-36 (closing phần M4; phần mock chờ FR-1704)
- Tiêu chí chấp nhận: Given dev build local (D-14; đầu task kiểm tương thích RN 0.88.2 / Expo 58 — D-13) và token L7a qua client mobile (gửi `deviceId` theo lần cài, lưu ở secure store của M2-L5), Then `apps/mobile/src/app/video-call/[id].tsx` kết nối LiveKit; gọi hai chiều web (L10) ↔ app trên một máy Android thật (iOS tùy chọn), lặp lại với client ép relay qua TURN (kiểm tay, ghi kết quả trong PR); đầu phòng hiện họ tên đầy đủ + ngày sinh người bệnh đọc từ API theo `aid` (D-38); có dòng "Khẩn cấp: gọi 115 / gọi khoa" từ `labels.ts` (HZ-02); trạng thái "bác sĩ chưa vào" và đường dự phòng sau độ trễ cấu hình (D-30); quyền camera/micro bị từ chối → hướng dẫn mở quyền + đường dự phòng; danh sách người trong phòng kèm căn cứ truy cập và màn lỗi như L10 (hàm chọn thông điệp của L3, có việc khoa gọi lại — D-29); không ghi hình. Lối vào của app nhân viên (`?ben=staff`) giữ nguyên, không kiểm ở M4 (app nhân viên ngoài M4 — FR-1704); id lịch mock → 404 → màn lỗi có đường dự phòng. GAP-36 ghi "phòng video web + app người chăm sóc đã hiện thực, có test tự động; chờ CSO kiểm chứng; phần mock `appointment(aid)` chờ FR-1704". **Ký duyệt chờ CSO + khoa; câu chữ chờ PO + khoa.** Cập nhật dòng HZ-63, HZ-64.
- Phụ thuộc: L7a, L9 (nút vào phòng ở `lib/ApptRow.tsx`), L10 (tiêu chí chấp nhận là gọi web ↔ app), L3; M2-L5; tech lead duyệt bộ mobile ở D-13
- Vùng: mobile
- Task đưa vào brd-to-pr: "M4-L11: Thay demo `video-call/[id].tsx` bằng `@livekit/react-native` (dev build local, không EAS), token từ `apps/api` (`deviceId` theo lần cài), đầu phòng hiện họ tên + ngày sinh, nhắc 115/gọi khoa, trạng thái bác sĩ chưa vào, gọi hai chiều với web kể cả qua TURN, màn lỗi có đường dự phòng, theo SRS FR-1301 (phần M4), GAP-36. Cập nhật dòng HZ-63, HZ-64; ký duyệt CSO + khoa chờ."

### L12: ADR-018 đề xuất phân phối khóa E2EE
- FR: đóng góp FR-1303; GAP-34
- Tiêu chí chấp nhận: Given D-18 và OQ-029, Then ARCHITECTURE mục 10 có ADR-018 trạng thái "Đề xuất — chờ OQ-029 (nhóm dự án)" theo template ADR: bối cảnh (FR-1303, LiveKit E2EE khóa chung), quyết định đề xuất (D-18), phương án khác (ECDH giữa client; khóa suy ra từ bí mật server), mô hình đe dọa và tồn dư (người vận hành `apps/api` đọc được khóa), cách kiểm "server không giải mã được"; ARCHITECTURE bump phiên bản + dòng lịch sử; OQ-029 không đổi trạng thái. Không câu nào tuyên bố "server chỉ thấy ciphertext" đã được chứng minh.
- Phụ thuộc: không (chỉ tài liệu)
- Vùng: docs
- Task đưa vào brd-to-pr: "M4-L12: Viết ADR-018 (Đề xuất, chờ OQ-029) cho phân phối khóa E2EE LiveKit theo SRS FR-1303: khóa mỗi lịch hẹn do `apps/api` sinh, giao ngoài JWT/metadata, phương án khác, tồn dư và cách kiểm."

### L13: E2EE sau cờ: API và web
- FR: đóng góp FR-1303; GAP-34
- Tiêu chí chấp nhận: Given `VIDEO_E2EE_ENABLED=false` (mặc định), Then response token không có trường `e2ee` và hành vi như L7a/L10 (test hồi quy); Given cờ bật, Then API giao khóa theo D-18 trong `e2ee`, test: JWT LiveKit đã giải mã không chứa khóa, không metadata phòng, log và audit `detail` không chứa khóa (test bắt log); web bật E2EE bằng khóa nhận được (kiểm worker E2EE build được với Next 16 — D-13); UI chỉ hiện nhãn "mã hóa đầu cuối" khi `e2ee` có mặt, và cho tới khi OQ-029 đóng nhãn không nói hay ngụ ý server không đọc được media (D-28). Kiểm "server không giải mã được" không thuộc task (GAP-34). **Ký duyệt chờ CSO + khoa; nhãn chờ pháp chế.** Cập nhật dòng HZ-65.
- Phụ thuộc: L10, L12; L7a, L7b, L7c (cùng module — tuần tự sau L7c). L13 nằm trên critical path chỉ vì thứ tự module; L13 không dùng hành vi nào của L7c, nên tech lead có thể đổi thứ tự nếu L7c trễ
- Vùng: api, web
- Task đưa vào brd-to-pr: "M4-L13: Thêm E2EE sau cờ `VIDEO_E2EE_ENABLED` (mặc định tắt) cho API (giao khóa theo đề xuất ADR-018, không trong JWT/metadata/log) và phòng web, nhãn E2EE chỉ khi bật, theo SRS FR-1303 (SRS deviation, GAP-34, OQ-029 mở). Cập nhật dòng HZ-65; ký duyệt CSO + khoa chờ."

### L14: E2EE sau cờ: mobile
- FR: FR-1303 (phần M4; FR chưa đóng — GAP-34); GAP-34
- Tiêu chí chấp nhận: Given cờ bật trên server, Then app bật E2EE bằng khóa trong `e2ee` (API thử nghiệm của SDK — ghi trong PR), gọi được với web đang bật E2EE (kiểm tay); cờ tắt → như L11; nhãn như L13 (không ngụ ý server không đọc được media khi OQ-029 còn mở); khóa không ghi log app. GAP-34 ghi "code sau cờ đã có trên web và mobile; chờ OQ-029". **Ký duyệt chờ CSO + khoa.** Cập nhật dòng HZ-65.
- Phụ thuộc: L11, L13
- Vùng: mobile
- Task đưa vào brd-to-pr: "M4-L14: Bật E2EE trên app khi response token có `e2ee` (cờ server mặc định tắt), gọi được với web E2EE, nhãn E2EE chỉ khi bật, theo SRS FR-1303 (SRS deviation, GAP-34). Cập nhật dòng HZ-65; ký duyệt CSO + khoa chờ."

### L15: Kiểm tiêu chí thoát M4 (closing task)
- FR: FR-1304 (đóng); kiểm lại FR-1301, FR-1302, FR-601
- Tiêu chí chấp nhận: Given mọi task M4 đã merge, Then trên `main`: chạy lại mục 1 (a), (b); kiểm tay (c) có ghi kết quả (gồm ép relay); xác nhận không có dịch vụ ghi hình/egress và env chặn LiveKit Cloud (FR-1301, FR-1304); lộ trình P0→P1→P2 trong TECH-STACK 6.3/ARCHITECTURE luồng (e) khớp FR-1304; kịch bản (c) có bước kiểm định danh đầu phòng (D-38) và danh sách người trong phòng; cập nhật `tasks/plan.md` mục M4 (trạng thái; trỏ M4-BRD đã có từ khi ghi tài liệu này), PROTOTYPE-GAPS (GAP-34/35; GAP-36 giữ "chờ CSO kiểm chứng"), HAZARD-LOG (chỉ cột biện pháp HZ-63…HZ-66, trạng thái giữ "Chờ đánh giá") — mỗi tài liệu bump phiên bản + dòng lịch sử; không đóng GAP gắn hazard; ghi rõ "E2EE chưa bật — chờ OQ-029", "kiểm trong lãnh thổ VN chờ staging (OQ-028)", "FR-1301, FR-1303, FR-603 chưa đóng" và ghi chú "ký duyệt chờ CSO + khoa".
- Phụ thuộc: L1…L14 (gồm L7a, L7b, L7c)
- Vùng: docs, api (test)
- Task đưa vào brd-to-pr: "M4-L15: Kiểm tiêu chí thoát M4 trên `main` (test theo vai trò, test biên, gọi hai chiều web ↔ app kể cả TURN, không ghi hình, chặn LiveKit Cloud) và cập nhật `tasks/plan.md`, PROTOTYPE-GAPS, HAZARD-LOG theo SRS FR-1301…FR-1304."

## 8. Thứ tự và song song

Điều kiện bắt đầu code M4: M2 xong (quyết định người dùng 2026-12-23), tối thiểu M2-L4, M2-L5 (gồm đăng nhập OTP thật của người chăm sóc trên mobile — đã nối ở `91fba21`, chờ merge, D-34), M2-L8a, M2-L8c, M2-L17 đã merge. Chỉ L12 (tài liệu) chạy sớm được nếu chủ dự án muốn; mọi task code, kể cả L4, chờ M2 xong.

Critical path: L1 → L5 → L6 → L7a → L7b → L7c → L13 → L14 → L15 (9 task; module `appointments` chạy tuần tự nên L7b, L7c và phần API của L13 nằm trên critical path). Các đường L1 → L5 → L6 → L7a → L10 → L11 → L14 → L15 và L1 → L5 → L6 → L8 → L9 → L11 → L14 → L15 ngắn hơn một task. Module `appointments` (L5, L6, L7a, L7b, L7c, phần API của L13) chạy tuần tự theo thứ tự này.

| Wave | Task | Ghi chú |
|---|---|---|
| 1 | L1 ∥ L2 ∥ L3 ∥ L4 ∥ L12 | contracts; core `appointment-status`; core `video-window` (cửa sổ, TTL, thông điệp reason, giờ VN); compose + env; ARCHITECTURE (ADR-018) |
| 2 | L5 | module `appointments` đọc |
| 3 | L6 | module `appointments` ghi + outbox |
| 4 | L7a ∥ L8 | token (api); web lịch hẹn |
| 5 | L7b ∥ L9 ∥ L10 | webhook audit (api, sau L7a); app người chăm sóc (sau L8); phòng web (sau L7a, L8) |
| 6 | L7c ∥ L11 | thao tác phòng + stub LiveKit (api, sau L7b); phòng mobile (sau L9, L10) |
| 7 | L13 | E2EE api + web (sau L7c, L10, L12) |
| 8 | L14 | E2EE mobile |
| 9 | L15 | kiểm thoát |

Quy ước khi task song song chạm file chung:
- **Migration (drizzle-kit):** sau rebase, xóa migration của task mình rồi chạy lại `drizzle-kit generate`; không sửa `meta/_journal.json`/snapshot bằng tay.
- **`packages/contracts/openapi/openapi.json`:** sinh lại sau rebase. **`packages/contracts/src/index.ts`, `src/events/index.ts`, `packages/core/src/index.ts`, `apps/api/src/app.module.ts`:** chỉ thêm export/import; khi xung đột giữ cả hai.
- **`pnpm-lock.yaml`:** không sửa tay; sau rebase chạy `pnpm install` để tạo lại.
- **`docs/02-architecture/TECH-STACK.md`:** task nào thêm dependency thì chỉ sửa dòng của dependency đó (D-13).
- **`packages/core`:** mỗi task một file `src/<chủ đề>.ts` + `src/<chủ đề>.test.ts` (L2, L3); hàm chọn thông điệp theo reason thuộc L3, L10/L11 chỉ dùng; không sửa `src/core.test.ts` chung. Không task M4 nào sửa mock `packages/core/src/api.ts` (app nhân viên vẫn dùng mock — FR-1704).
- **`apps/api/src/platform/env.ts`, `apps/api/.env.example`:** task đọc biến nào thì thêm biến đó (D-32: L4, L6, L7a, L7c; L7b không thêm biến); chỉ thêm dòng, khi xung đột giữ cả hai.
- **Guard dùng chung (`require-perm.decorator.ts`, `permission.guard.ts`, test quét route):** chỉ L6 sửa (D-09); L7b chỉ thêm route webhook vào danh sách công khai của test quét route (C-20).
- **Client web:** L8 sở hữu `lib/client/appointments.ts`; L10, L13 sở hữu `lib/client/video.ts` và `doctor/appointments/[aid]`.
- **File mobile:** L9 sở hữu `app/patient/**` lịch hẹn và `lib/ApptRow.tsx`; L11, L14 sở hữu `app/video-call/[id].tsx`, `app.json`, `package.json` mobile.
- **HAZARD-LOG, PROTOTYPE-GAPS:** dòng mới đã ghi cùng tài liệu này; sau đó mỗi task chỉ sửa dòng HZ/GAP của mình; L15 cập nhật cột biện pháp cuối, không đổi trạng thái. Nhiều task song song sửa cùng dòng và cùng tăng phiên bản (ví dụ wave 1: L2, L3 cùng HZ-66; wave 4–6: L7a, L7b, L7c, L9, L10, L11 cùng HZ-63/HZ-64; wave 5: L7b, L10 cùng HZ-64; wave 6: L7c, L11 cùng HZ-63/HZ-64). Quy tắc gộp khi rebase: trong ô bị xung đột giữ nội dung của cả hai task (phần của task merge trước đứng trước); phiên bản tài liệu = số cao nhất sau rebase, tăng số sau dấu chấm thêm 1 (ví dụ 1.9 → 1.10, 1.22 → 1.23), không dùng số đã tính trước rebase; giữ cả hai dòng lịch sử, dòng của task mình đặt cuối. Cùng quy tắc cho ARCHITECTURE, TECH-STACK, OPEN-QUESTIONS khi hai task cùng tăng phiên bản.
- **Mốc ID và phiên bản (M2 đang làm, M3 có thể song song):** không dùng `main` làm mốc — `main` (`e160d0f`) đi sau base `55fd00b` 10 commit. Lúc mỗi task ghi sổ, đọc ID OQ/GAP/HZ/ADR và phiên bản tài liệu cao nhất trên base `55fd00b`, mọi nhánh cục bộ M2/M3 (`feat/m2-*`, `docs/m4-brd`, nhánh M3 nếu có) và cả hai working tree (`liver-care-platform` gồm thay đổi chưa commit, `liver-care-platform-m4`); hoặc ghi sổ sau khi M2 đang làm đã commit. Ngày 2026-12-23, đọc tại `5629ff3` (M2-L7, commit M2 mới nhất; M2-L5 `91fba21` là tổ tiên): OQ-089, GAP-33, HZ-60, ADR-017 là cao nhất ở mọi nơi (tài liệu này dùng OQ-090…OQ-093, GAP-34…GAP-36, HZ-63…HZ-66; ADR-018 còn trống cho L12); ARCHITECTURE 1.31, HAZARD-LOG 1.22, PROTOTYPE-GAPS 1.14 trên nhánh M2 (base: 1.26, 1.17, 1.10); OPEN-QUESTIONS 1.18, TECH-STACK 1.14, DEPLOYMENT 1.9, M2-BRD 1.2 giống nhau. Task tăng phiên bản từ số cao nhất đọc được; nếu ID đã bị dùng thì lấy số kế tiếp và sửa BRD này (bump phiên bản).

Với nhân sự hiện tại (1 nhà phát triển — OQ-001), "song song" nghĩa là các task không chặn nhau, không phải chạy cùng lúc.

## 9. Ngoài phạm vi, giả định và rủi ro

Ngoài phạm vi (việc của milestone khác — phụ thuộc, không task):
- Nhắc lịch push (FR-1201) và cục bộ (FR-1203), phần nhắc lịch của FR-602, thông báo "bên còn lại" khi hủy, consumer của `appointment.statusChanged.v1` — M5.
- App nhân viên `/staff/appointments` (FR-1704) — sau M5; phòng video từ app nhân viên.
- `vangMat`, tự đóng lịch quá giờ, đổi lịch (OQ-030); hội chẩn nhiều bên, ghi hình (FR-1304 P2, Won't cho V1).
- Đá người khỏi phòng khi thu hồi liên kết/grant/rút khỏi nhóm: tồn dư HZ-51, chủ và milestone chờ OQ-093 (D-33; không giao M2-L13); staging, LiveKit hạ tầng thật, TURN/TLS, kiểm lãnh thổ VN (OQ-028, OQ-012, D-24); bật E2EE và phần còn lại của FR-1303 (OQ-029).
- Đăng nhập OTP thật của người chăm sóc trên mobile — M2-L5 (D-34).

Chuyển tiếp đã ghi vào `tasks/plan.md` (theo tiền lệ "Chuyển tiếp từ M2-L4a"), để mọi phần dời có chủ:
- §M5: phần nhắc lịch của FR-602 (push FR-1201, cục bộ FR-1203) và consumer `appointment.statusChanged.v1` (C-05, C-12).
- §M4 "phần còn lại": FR-1303 bật cờ + kiểm "server không giải mã được" sau OQ-029 (đóng GAP-34; trước M8 — BR-45); kiểm staging của FR-1301 (lãnh thổ VN, TURN/TLS) sau OQ-028/OQ-012 (D-24); đá người khỏi phòng theo HZ-51 — task/milestone theo OQ-093. FR-603 đóng khi FR-1301 và FR-1303 đóng.
- Mục M4 và "Nghiệp vụ lõi" trỏ về M4-BRD.
- Cùng lần ghi tài liệu này: M2-BRD ghi nhận OTP thật của người chăm sóc (đã làm ở M2-L5, `91fba21`) vào tiêu chí chấp nhận M2-L5 (1.2 → 1.3, dòng lịch sử — D-34); DEPLOYMENT dòng M4 (C-18); ARCHITECTURE luồng (e) bước 2 (C-01); TECH-STACK dòng "Video call" và 6.3 (C-19). Mỗi tài liệu tăng phiên bản + dòng lịch sử.

Giả định:
- M2 đạt tiêu chí thoát theo M2-BRD; M2-L5 cung cấp client API mobile và đăng nhập OTP thật cho caregiver (D-34).
- FR-601/602 thuộc M4 theo quyết định người dùng 2026-12-23; MoSCoW không đổi (OQ-076).
- `@livekit/react-native` chạy được với Expo SDK 58 / RN 0.88.2 qua dev build (chưa kiểm — rủi ro dưới).

SRS deviation cần BA xử lý:
- FR-1303: M4 giao E2EE sau cờ mặc định tắt, chưa kiểm "server không giải mã được" (GAP-34, OQ-029); BRD 13.2 "Kết quả đầu ra: Cuộc gọi 1:1 E2EE" chưa đạt ở M4.
- FR-1302 TTL: SRS giả định token hết hạn giới hạn cuộc gọi; LiveKit tự làm mới token của người đang trong phòng nên TTL chỉ giới hạn vào/kết nối lại (OQ-090).
- FR-1302 thiết bị thứ hai: trả `SCOPE_DENIED` + reason `otherDevice` vì bảng mã lỗi FR-1404 không có mã riêng (D-20, quyết định chủ dự án 2026-12-23; giá trị chờ OQ-091).
- FR-1404 `VIDEO_WINDOW_CLOSED` chỉ mô tả "ngoài cửa sổ"; BRD dùng thêm cho `notConfirmed`/`notVideo` (D-05).
- FR-1303/FR-1301/FR-603 không đóng ở M4 dù chặn thoát: thoát M4 chỉ kiểm phần M4 (mục 1, mục 2).
- FR-1301 "1:1" chưa được ràng buộc bằng quyền; SRS 6.7 cho mọi người có `video:join` trong phạm vi (OQ-092).
- FR-1006: danh sách endpoint công khai không cần access token là danh sách đóng; M4 thêm webhook LiveKit `POST /v1/video/livekit-webhook` (xác thực bằng chữ ký `WebhookReceiver`, không JWT; sai chữ ký → 401 `AUTH_REQUIRED` + reason `webhookSignature`, trong khi FR-1404 dành `AUTH_REQUIRED` cho phiên) — BA thêm "webhook LiveKit có chữ ký" vào FR-1006; đề xuất, chờ BA + PO; CSO xem cùng HZ-64 (C-20, quyết định chủ dự án vòng 2).
- SRS: dòng đầu ghi 2.12, bảng thuộc tính ghi 2.11 (C-17).

Rủi ro:
- `@livekit/react-native` (E2EE là API thử nghiệm) có thể chưa tương thích RN 0.88/Expo 58 → L11/L14 trễ; giảm thiểu: L11 kiểm tương thích đầu task, báo tech lead nếu không chạy.
- Gọi thật cần máy thật có camera và mạng LAN; simulator iOS không có camera.
- Bus factor 1 (OQ-001): 17 task M4 sau M2.
- Ký duyệt HZ-63…HZ-66 dồn về trước UAT M7; CSO chưa cử (OQ-003).
- Lịch `choXacNhan` không ai xác nhận và thông báo chưa có tới M5 (HZ-66) — dựa vào quy trình gọi điện tạm (D-25).
- Người bị thu hồi quyền, hoặc có grant break-glass hết hạn tự nhiên giữa cuộc gọi, còn ở trong phòng video tới khi phòng đóng — phòng chỉ đóng khi `huy`/`hoanTat` (D-11) hoặc khi mọi người rời, M4 không tự đóng lịch quá giờ (OQ-030); căn cứ truy cập hiển thị là giá trị lúc cấp token (HZ-51 tồn dư, OQ-093, OQ-092) — lộ PHI có giới hạn trong thời gian cuộc gọi; nhật ký vào/rời phòng (L7b) chỉ là best-effort vì giao webhook không được đảm bảo (HZ-64); audit cấp token (L7a) là bản ghi được đảm bảo.
- Màn hình dùng chung `lib/ApptRow.tsx` giữa app người chăm sóc (API thật) và app nhân viên (mock) — L9 phải giữ hành vi màn nhân viên.

Kiểm tra bắt buộc mỗi task: `pnpm typecheck && pnpm test && pnpm lint`.

## 10. Sổ mâu thuẫn nguồn (chép từ `tasks/plan-m4.md` mục 3, file đã gỡ)

| ID | Mâu thuẫn | Nguồn | Xử lý trong BRD này |
|---|---|---|---|
| C-01 | Cửa sổ −10/+60: OQ-050 Đóng, ARCHITECTURE luồng (e) bước 2 ghi "(đề xuất cần duyệt)" | OQ-050; ARCHITECTURE; SRS 6.8 | Đã sửa ARCHITECTURE luồng (e) bước 2: bỏ số đã chép, thay bằng "theo SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090)" (SRS 6.8 "nguồn duy nhất… không chép số", ARCHITECTURE §0.2), tăng phiên bản + dòng lịch sử. BRD dùng −10/+60 theo SRS (L3) |
| C-02 | TTL "min(2 giờ, hết cửa sổ + 60 phút)" hai nghĩa | SRS FR-1302, 6.8; ARCHITECTURE; TECH-STACK | Công thức tường minh theo nghĩa đen `exp = min(iat + 2 giờ, giờ hẹn + 60 phút + 60 phút)` là cấu hình nhãn "chưa duyệt" (D-06, L3); mở OQ-090 (a) để khoa + CNTT BV xác nhận nghĩa — không chọn ngầm. Bản chép trong ARCHITECTURE xử lý ở C-01, trong TECH-STACK ở C-19 |
| C-03 | BRD 13.2 "1:1 E2EE", FR-1303 Must; người dùng: E2EE sau cờ tắt | BRD 13.2; SRS FR-1303; capability map | SRS deviation FR-1303 (mục 9); GAP-34; tiêu chí thoát ghi "E2EE chưa bật — chờ OQ-029" (mục 1); L12–L14; HZ-65; FR-1303 không đóng ở M4, phần còn lại có chủ ở `tasks/plan.md` M4 "phần còn lại" (mục 9) |
| C-04 | FR-601/602 "lõi M2–M5" nhưng gộp vào M4 | MOSCOW; capability map | Mục 2 ghi quyết định phạm vi người dùng 2026-12-23, không sửa MoSCoW. FR-602 là Must ở SRS (MOSCOW chưa ký) nên chặn thoát với phần M4; nếu OQ-076 hạ FR-602 thành Should thì không chặn |
| C-05 | FR-602 nhắc lịch push/cục bộ; push thuộc M5 | SRS FR-602; `tasks/plan.md` M5 | Nhắc lịch push = phụ thuộc M5; nhắc cục bộ cũng M5 (C-12); không task M4; FR-602 phần nhắc lịch mở tới M5, đã ghi vào `tasks/plan.md` §M5 (mục 9) |
| C-06 | FR-1302 có `head`; grants kế thừa; caregiver `view` có `video:join` | SRS FR-1302, 6.7, FR-1504 | Không mâu thuẫn. L7a test: nurse, doctor, head, caregiver `full`, caregiver `view` → 200; admin → 403. L9 kiểm tay: caregiver `view` thấy "Vào phòng" nhưng không đặt/hủy được (FR-1504) |
| C-07 | Thiết bị thứ hai chưa có OQ | SRS FR-1302 | Mở OQ-091 (PO + khoa), mặc định từ chối, cấu hình ở L7c; mã từ chối `SCOPE_DENIED` + reason `otherDevice` (quyết định chủ dự án 2026-12-23 — D-20) |
| C-08 | `hoanTat` từ giờ hẹn; hạn chót hủy chờ OQ-030 | SRS 4.1a; OQ-030 | Hạn chót là cấu hình, giá trị tạm "trước giờ hẹn" nhãn "chưa duyệt" (D-23, L2); `hoanTat` trước giờ hẹn → 409 (L2, L6) |
| C-09 | FR-603 bị thay bởi FR-1301 | MOSCOW; SRS FR-603 | Không task riêng; FR-603 đóng khi FR-1301 và FR-1303 đóng (FR-603 cần video 1:1 E2EE; FR-1301 cần kiểm lãnh thổ VN ở staging) — không đóng ở M4 |
| C-10 | Media trong lãnh thổ VN, hạ tầng thật chờ OQ-028 | SRS FR-1301; DEPLOYMENT; OQ-028 | Thoát M4 kiểm local/LAN + ép relay; kiểm lãnh thổ VN + TURN/TLS ở staging (D-24, mục 1); FR-1301 không đóng ở M4; mâu thuẫn với DEPLOYMENT dòng M4 xử lý ở C-18 |
| C-11 | FR-1704 thuộc milestone nào | SRS FR-1704; MOSCOW | MOSCOW ghi "sau M5" → không task M4; `apps/mobile/src/app/staff/appointments.tsx` giữ mock (GAP-28, GAP-35) |
| C-12 (mới) | C-05 để ngỏ "M4 có nhắc cục bộ nếu giữ trong phạm vi", nhưng nhắc lịch cục bộ là FR-1203 (đề xuất Should, milestone M5) | SRS FR-602, FR-1203; MOSCOW; ARCHITECTURE luồng (f) bước 6 | Nhắc cục bộ thuộc M5 → không task M4; tiêu chí "người bệnh nhận nhắc lịch" của FR-602 chưa đạt ở M4 (mục 2); chủ ghi ở `tasks/plan.md` §M5 (mục 9) |
| C-13 (mới) | SRS 4.1a: `choXacNhan → huy` cho "caregiver đặt lịch", `daXacNhan → huy` cho "caregiver" — không rõ người chăm sóc khác của cùng trẻ có hủy được lịch chưa xác nhận không | SRS 4.1a | Mặc định theo nghĩa đen (chỉ người đặt), cấu hình; đề xuất, chờ PO + khoa (D-22, liên quan OQ-030) |
| C-14 (mới) | FR-1301 "cuộc gọi 1:1" nhưng FR-1302/SRS 6.7 cho mọi nhân viên trong nhóm và mọi người chăm sóc có liên kết (kể cả `view`) xin token cùng phòng | SRS FR-1301, FR-1302, 6.7 | Mở OQ-092 (PO + khoa + pháp chế), gồm cả break-glass/`head` (và `onCall` khi M5 thêm grant — OQ-033) và căn cứ truy cập cũ trong danh sách người trong phòng; mặc định theo SRS 6.7 + UI hiện danh sách người trong phòng kèm căn cứ truy cập + audit (D-21, D-35); HZ-64 |
| C-15 (mới) | FR-1302 TTL giả định token hết hạn giới hạn phiên; LiveKit làm mới token cho người đang trong phòng (mỗi 5 phút) và bản self-host không thu hồi token | SRS FR-1302, 6.8; tài liệu LiveKit docs.livekit.io/frontends/reference/tokens-grants (mục "Token refresh"; "Token revocation › Self-hosted deployments") | OQ-090 (b); mặc định không cắt cuộc gọi theo TTL, xóa phòng khi `huy`/`hoanTat` (D-11); thu hồi quyền hoặc grant break-glass hết hạn khi đang gọi: tồn dư HZ-51, OQ-093, `removeParticipant(patientId, accountId)` (D-33); SRS deviation (mục 9) |
| C-16 (mới) | FR-602 Must ở SRS nhưng Should ở MOSCOW (chưa ký); FR-603 Must ở SRS nhưng Could | SRS 3.2.6; MOSCOW; OQ-076 | MOSCOW "chỉ đề xuất, SRS và BRD giữ nguyên" tới khi ký → theo SRS: FR-602 (phần M4) chặn thoát, closing task L9; FR-603 theo FR-1301 (C-09). Nếu OQ-076 hạ FR-602 thành Should / FR-603 thành Could thì không chặn; không đổi task |
| C-17 (mới) | SRS dòng đầu 2.12, bảng thuộc tính 2.11 | SRS | BA sửa; không chặn M4 |
| C-18 (mới, vòng 2) | DEPLOYMENT 1.9 dòng M4 ghi "Phê duyệt mở cổng UDP/TCP + domain **trước M4** (OQ-028)"; OPEN-QUESTIONS đặt hạn OQ-028 "M4"; BRD (D-24) dời kiểm hạ tầng thật sang staging | DEPLOYMENT; OPEN-QUESTIONS OQ-028; D-24 | Quyết định chủ dự án 2026-12-23: đã sửa dòng M4 của DEPLOYMENT thành "… trước kiểm thoát staging (OQ-028)", DEPLOYMENT 1.10 → 1.11 + dòng lịch sử; OQ-028 giữ hạn "M4", có ghi chú "phần staging của M4"; D-24 giữ "chờ PO + CNTT BV" |
| C-19 (mới, vòng 2) | TECH-STACK 1.14 dòng "Video call" (bảng stack) và mục 6.3 chép TTL "min(2 giờ, hết cửa sổ vào phòng + 60 phút)" và cửa sổ "10 phút trước / 60 phút sau" mà không ghi trạng thái SRS | TECH-STACK; SRS 6.8 | Đã thay số bằng "theo SRS 6.8 (cửa sổ: OQ-050 Đóng; TTL: đề xuất cần duyệt — OQ-090)" như C-01, TECH-STACK 1.14 → 1.15 + dòng lịch sử |
| C-20 (mới, vòng 3) | Webhook LiveKit của L7b là route không cần access token; SRS FR-1006 ghi danh sách endpoint công khai "chỉ gồm `/health`, đăng nhập, xác minh MFA, làm mới token, gửi/xác minh OTP, kích hoạt lời mời". ARCHITECTURE (bảng ARC-03 và luồng video) đã tính tới đường webhook, SRS chưa | SRS FR-1006, FR-1404; ARCHITECTURE; D-36 | Quyết định chủ dự án vòng 2 (2026-12-23): giữ L7b; route `POST /v1/video/livekit-webhook` xác thực bằng chữ ký LiveKit (`WebhookReceiver`), không JWT; ghi SRS deviation FR-1006 (mục 9), gồm 401 `AUTH_REQUIRED` + reason `webhookSignature`; BA thêm "webhook LiveKit có chữ ký" vào FR-1006 — đề xuất, chờ BA + PO; CSO xem cùng HZ-64 |

Sổ này mở: vòng review sau thêm dòng C-21…, không xóa dòng cũ.

## 11. Kết quả kiểm thoát (L15, 2026-12-24)

Chuỗi nhánh `docs/m4-brd` → `feat/m4-l1-…` → … → `feat/m4-l14-e2ee-mobile` → `feat/m4-l15-exit-check`, mỗi task một commit. Kiểm trên đỉnh chuỗi (gồm L1…L14), **chưa merge vào `main`, chưa push**; khi merge phải chạy lại (a), (b) trên `main`. Dữ liệu tổng hợp; không dùng dữ liệu thật.

Tiêu chí thoát (mục 1):
- (a) Test HTTP theo vai trò — đạt: `apps/api/test/int/appointments-read.test.mjs`, `appointments-write.test.mjs`, `video-token.test.mjs` (nurse, doctor, head, caregiver `full`/`view`, admin, không token, break-glass còn hạn/hết hạn/bị thu hồi, `head` nhóm khác — D-35), `livekit-webhook.test.mjs` (route công khai duy nhất của M4, chữ ký LiveKit — C-20), `video-room-ops.test.mjs`, `video-e2ee.test.mjs`; test quét route giữ danh sách công khai.
- (b) Test biên — đạt: `packages/core` (`appointment-status`, `video-window`, `caregiver-appointments`, `caregiver-room`, `video-room`) và test tích hợp trên. `pnpm typecheck && pnpm test && pnpm lint` đạt; `pnpm --filter @liver-care/api test:int` 36 tệp, 244 test đạt trước rebase; sau rebase lên M3: 46 tệp, 383 test đạt (Postgres + Valkey riêng `-p m4test-int`, đã gỡ).
- (c) Kiểm tay — **đạt một phần**. Đã kiểm trên Docker Compose local (stack `-p m4test`, LiveKit profile `video` bind `127.0.0.1`, cờ `VIDEO_E2EE_ENABLED` tắt), hai trang web Chrome (bác sĩ `bs.an` + điều dưỡng `dd.binh`, camera/micro tổng hợp):
  1. Lịch video tạo qua API L6 trong cửa sổ (giờ hẹn = bây giờ + 5 phút), xác nhận → `daXacNhan` (không dựa vào seed).
  2. Đầu phòng hiện họ tên + ngày sinh + mã hồ sơ (D-38); dòng "Khẩn cấp: gọi 115 / gọi khoa".
  3. Hai trang vào phòng, nhận video của nhau (640×360 hai chiều); danh sách "Người trong phòng (2)" kèm vai trò và nhóm.
  4. **Ép relay**: mọi `RTCPeerConnection` của trang đặt `iceTransportPolicy: 'relay'` (tương đương `rtcConfig` của `livekit-client`); `getStats` cho thấy cặp ICE được chọn là `relay/udp` → SFU ở cả hai trang, chỉ có ứng viên `relay`. Trên Docker Desktop phải đặt `NODE_IP` = IP cố định của container LiveKit và trang kiểm gọi TURN qua `127.0.0.1:3478`: với `NODE_IP=127.0.0.1` mặc định, SFU trả lời từ IP container nên TURN loại gói (không có permission) và cuộc gọi ép relay không kết nối được. Đây là giới hạn của NAT Docker Desktop, chưa kiểm trên Linux/staging.
  5. Bác sĩ hủy lịch (có lý do) khi hai người đang trong phòng → API đóng phòng (LiveKit không còn phòng `appt-{aid}`), hai trang về màn "Mất kết nối" kèm đường dự phòng và số khoa; xin token lại → 403 `VIDEO_WINDOW_CLOSED` (`notConfirmed`).
  6. Audit theo lịch hẹn: `appointment.create`, `appointment.transition` (×2), `appointment.read`, `appointment.videoToken` (`ok` ×2, `denied` sau hủy), `video.participantJoined`/`video.participantLeft` cho cả hai người (webhook có chữ ký).
  Ảnh: `m4-shots/l15-1-prejoin-header.png`, `l15-2-nurse-relay.png`, `l15-3-doctor-relay.png`, `l15-4-doctor-after-cancel.png`, `l15-5-nurse-after-cancel.png` (thư mục tạm của phiên kiểm, không commit).
  **Chưa kiểm trên máy thật:** bác sĩ web ↔ người chăm sóc trên app (dev build, Android thật; iOS tùy chọn), cả lần ép relay; E2EE web ↔ app (L14). Cần thiết bị và dev build — chủ: nhóm phát triển, ghi ở `tasks/plan.md` M4 "phần còn lại".
- Không ghi hình/egress (FR-1301, FR-1304) — đạt: compose và `infra/livekit/livekit.yaml` không có dịch vụ egress; token phòng chỉ có `roomJoin` (test thêm ở L15: không `roomRecord`, `roomAdmin`, `roomCreate`, `roomList`, `ingressAdmin`). Host `*.livekit.cloud` bị env từ chối (`apps/api/test/livekit-env.test.mjs`).
- Lộ trình P0 → P1 → P2 (FR-1304) — khớp: TECH-STACK 6.3 và ARCHITECTURE luồng (e) bước 4–5 ghi P0 demo → P1 1:1 trên LiveKit self-host trong nước (V1) → P2 hội chẩn/ghi hình có đồng ý, lưu nội địa; không giai đoạn nào dùng LiveKit Cloud. ARCHITECTURE luồng (e) bước 3 mô tả đích "E2EE bật" kèm "chờ OQ-029" — đúng với bản đích, M4 chạy cờ tắt (GAP-34).

Trạng thái FR: FR-601 đóng (L6); FR-602 phần M4 xong (L8, L9; nhắc lịch ở M5); FR-1302 đóng (L7c); **FR-1304 đóng (L15)**. **FR-1301, FR-1303, FR-603 chưa đóng**: E2EE chưa bật — chờ OQ-029; kiểm trong lãnh thổ VN và TURN/TLS chờ staging (OQ-028, D-24); gọi web ↔ app trên máy thật chưa kiểm.

Sổ cập nhật: HAZARD-LOG 1.53 (cột biện pháp HZ-63…HZ-66; trạng thái giữ "Chờ đánh giá"), PROTOTYPE-GAPS 1.32 (GAP-34/35/36 không đóng; GAP-36 giữ "chờ CSO kiểm chứng"), OPEN-QUESTIONS 1.22 (OQ-094…OQ-096; gộp vào OQ-029, OQ-080), `tasks/plan.md` M4.

Phát hiện khi kiểm (đề xuất, chờ người nêu ở cột cuối):

| Nội dung | Nguồn | Chờ |
|---|---|---|
| Sau khi hủy lịch lúc đang gọi, trang phòng web vẫn hiện "Đã xác nhận" và mời "Vào phòng để thử lại" (bấm lại mới thấy lý do từ chối) — nên tải lại trạng thái khi mất kết nối | L15 (c) bước 5; HZ-63, HZ-66 | PO + khoa |
| Ép relay trên Docker Desktop cần `NODE_IP` = IP container; triển khai staging nên kiểm lại với cấu hình mạng thật (Linux, host network hoặc IP công khai) | L15 (c) bước 4; OQ-028 | CNTT BV + tech lead |
| Khóa idle web có thể che phòng trong cuộc gọi dài | L10 | OQ-094 (PO + khoa / CNTT BV) |
| Độ trễ "bác sĩ chưa vào" 5 phút (tạm) và quy tắc "có nhân viên = bác sĩ đã vào" | L11, D-30 | OQ-095 (khoa) |
| Audit `video.roomCloseFailed` dùng outcome `denied` | L7c | OQ-096 (tech lead) |
| Đổi dạng khóa E2EE sang passphrase trong ADR-018 | L13 | OQ-029 (tech lead xác nhận) |
| Hạn lưu bảng `video_webhook_events` | L7b | OQ-080 (pháp chế + CNTT BV) |

Tài liệu lệch phát hiện, không sửa ở L15: SRS dòng đầu ghi 2.12 nhưng bảng thuộc tính ghi 2.11 (C-17 — BA sửa); BRD và TEST-STRATEGY còn chép giá trị cửa sổ vào phòng (−10/+60 phút) thay vì trỏ SRS 6.8 (BA/QA sửa theo quy tắc nguồn duy nhất). Mục lục `docs/README.md` ghi TEST-STRATEGY 1.4 trong khi tệp là 1.5 — đã sửa ở L15.

Ký duyệt: mọi task an toàn của M4 (mục 5) và HZ-63…HZ-66 — **ký duyệt chờ CSO + khoa** (gate trước UAT M7; CSO chưa cử — OQ-003). Không dùng với dữ liệu thật trước khi có chữ ký.

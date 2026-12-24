# Kế hoạch lập tài liệu M4 — review chéo nhiều vòng, không mâu thuẫn

Trạng thái: đã duyệt (2026-12-23); thực hiện xong vòng 0–5, xem `docs/01-requirements/milestones/M4-BRD.md`. Phạm vi: **chỉ tài liệu** (quyết định người dùng 2026-12-23). Code M4 bắt đầu sau khi
xong M2. Bản đồ capability: [`spec/capability-map-m4.md`](../spec/capability-map-m4.md). Workflow dùng: Muster
`workflow:milestone-brd` v7 (lập BRD), sau đó `workflow:task-to-pr` / `workflow:brd-to-pr` cho từng task khi code.

## 1. Mục tiêu

Tạo `docs/01-requirements/milestones/M4-BRD.md` 1.0. Điều kiện:

- Không câu nào mâu thuẫn với SRS, BRD 13.2, MOSCOW-PROPOSAL, ARCHITECTURE, TECH-STACK, DEPLOYMENT, OPEN-QUESTIONS,
  HAZARD-LOG, PROTOTYPE-GAPS, M1-BRD, M2-BRD.
- Mâu thuẫn **có sẵn giữa các nguồn** không được chọn ngầm. Mỗi mâu thuẫn có một dòng trong sổ mâu thuẫn (mục 3) và một
  hướng xử lý: sửa nguồn sai (có bump version + dòng lịch sử), ghi SRS deviation, hoặc mở OQ.
- Mỗi Must FR của M4 nằm trong đúng một task; giá trị lâm sàng/pháp lý không tự đặt.

## 2. Nguồn chuẩn và thứ tự ưu tiên khi lệch

1. SRS (bản đích V1) > BRD > ARCHITECTURE/TECH-STACK/DEPLOYMENT > `tasks/plan.md` > code prototype.
2. OQ đã **Đóng** trong OPEN-QUESTIONS thắng câu "đề xuất cần duyệt" ở tài liệu khác (tài liệu đó được sửa cho khớp).
3. Quyết định người dùng ghi trong `spec/capability-map-m4.md` thắng phân bổ milestone trong MOSCOW-PROPOSAL, nhưng phải ghi
   ra là quyết định phạm vi, không sửa MoSCoW.
4. Code lệch SRS → GAP mới, không sửa SRS.

ID mới bắt đầu từ: **OQ-090**, **GAP-34**, hazard `HZ-NEW-<n>` → bước write cấp **HZ-63** trở đi (kiểm lại trên base + nhánh M2 mới nhất, không dùng `main` — M4-BRD §8
lúc write, vì M2 còn đang chạy có thể cấp ID mới).

## 3. Sổ mâu thuẫn đã thấy trước (vòng 0)

Người soạn BRD nhận sổ này làm input. Reviewer truy vết kiểm từng dòng có hướng xử lý.

| ID   | Mâu thuẫn                                                                                                                                                           | Nguồn                                                        | Hướng xử lý đề xuất                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| C-01 | Cửa sổ vào phòng −10/+60 phút: OQ-050 **Đóng** (2026-12-22), nhưng ARCHITECTURE luồng video ghi "(đề xuất cần duyệt)"                                               | OPEN-QUESTIONS OQ-050; ARCHITECTURE bảng luồng video, bước 2 | Sửa ARCHITECTURE bỏ "đề xuất cần duyệt", trỏ OQ-050 (bump version)                                                                   |
| C-02 | TTL token "min(2 giờ, thời điểm hết cửa sổ vào phòng + 60 phút)" đọc được 2 nghĩa: hết cửa sổ (= giờ hẹn +60) rồi +60 nữa, hay chính mốc hết cửa sổ                 | SRS FR-1302; ARCHITECTURE; TECH-STACK                        | BRD viết công thức tường minh `exp = min(now + 2h, apptAt + 60m + 60m)` nếu đúng nghĩa đen; mở OQ-090 nếu nghĩa khác — không tự chọn |
| C-03 | BRD 13.2 đầu ra M4 ghi "Cuộc gọi 1:1 E2EE", FR-1303 là Must; quyết định người dùng: E2EE sau cờ, mặc định tắt, OQ-029 mở                                            | BRD 13.2; SRS FR-1303; capability-map                        | Ghi **SRS deviation** cho FR-1303 trong M4-BRD; tiêu chí thoát M4 ghi rõ "E2EE chưa bật — chờ OQ-029"; GAP-34                        |
| C-04 | FR-601 (Must) và FR-602 (Should) thuộc "lõi M2–M5" trong MOSCOW, nhưng người dùng gộp vào M4                                                                        | MOSCOW-PROPOSAL dòng FR-601/602; capability-map              | M4-BRD mục phạm vi ghi "quyết định phạm vi người dùng 2026-12-23"; FR-602 Should không chặn thoát                                    |
| C-05 | FR-602 "người bệnh nhận nhắc lịch (push/cục bộ)" — push thuộc M5                                                                                                    | SRS FR-602; `tasks/plan.md` M5                               | Nhắc lịch push = phụ thuộc M5, không là task M4; M4 chỉ có nhắc cục bộ nếu giữ trong phạm vi                                         |
| C-06 | FR-1302 vai trò gồm `head`; grants: `head` kế thừa `doctor` ← `nurse` ← `caregiver` có `video:join` → khớp. Caregiver liên kết `view` vẫn có `video:join` (FR-1504) | SRS FR-1302, 6.7, FR-1504                                    | Không mâu thuẫn; BRD ghi test theo vai trò gồm caregiver `view`, `admin` → 403                                                       |
| C-07 | FR-1302 "thiết bị thứ hai bị từ chối (hoặc ghi rõ cho phép — đề xuất cần duyệt)" chưa có OQ                                                                         | SRS FR-1302                                                  | Mở OQ-091 (chủ: PO + khoa), mặc định đề xuất: từ chối                                                                                |
| C-08 | SRS 4.1a: `daXacNhan → hoanTat` "từ giờ hẹn trở đi"; caregiver hủy `daXacNhan` "trước giờ hẹn, hạn chót chờ OQ-030"                                                 | SRS 4.1a; OQ-030                                             | Hạn chót là cấu hình, nhãn "chưa duyệt"; không hardcode                                                                              |
| C-09 | FR-603 (Could, mô tả prototype) "bị thay bởi FR-1301" — không được tính là việc phải làm                                                                            | MOSCOW; SRS FR-603                                           | BRD ghi FR-603 đóng bởi FR-1301, không task riêng                                                                                    |
| C-10 | FR-1301 "media không đi qua hạ tầng ngoài VN" — dev local dùng LiveKit Docker, hạ tầng thật chờ OQ-028                                                              | SRS FR-1301; DEPLOYMENT; OQ-028                              | Thoát M4 kiểm trên Docker Compose local/LAN; kiểm "trong lãnh thổ VN" dời tới staging (ghi rõ trong tiêu chí thoát)                  |
| C-11 | FR-1704 (Should, app nhân viên `/staff/appointments`) — thuộc milestone nào                                                                                         | SRS FR-1704; MOSCOW                                          | Reviewer truy vết kiểm cột milestone; nếu không phải M4 → không task                                                                 |

Sổ này **mở**: mỗi vòng review thêm dòng mới (C-12…) khi thấy, không xóa dòng cũ — chỉ đổi cột xử lý.

## 4. Quy trình (vòng nào, ai, chặn gì)

### Vòng 0 — chuẩn bị (người lập kế hoạch, trước khi chạy workflow)

- [x] R0.1 Người dùng duyệt `spec/capability-map-m4.md` và file này.
- [x] R0.2 Tạo branch `docs/m4-brd` từ `main` (sau khi M2 đã merge những gì có trên `main`). Thực tế: tạo từ base `55fd00b` (M2-L9), vì `main` đi sau base.
- [x] R0.3 Đọc lại ID cao nhất trên `main`: OQ, GAP, HZ. Cập nhật mục 2 nếu đổi. Thực tế: đọc trên base, mọi nhánh M2 và cả hai working tree (M4-BRD mục 8) — OQ-089, GAP-33, HZ-60 không đổi.
- Verify: `git log -1 main`; `grep -o "OQ-[0-9]*" docs/decisions/OPEN-QUESTIONS.md | sort -t- -k2 -n | tail -1` (tương tự GAP, HZ).

### Vòng 1…3 — `workflow:milestone-brd` (BRD nháp → 3 review song song → gộp → gate)

- [x] Xong 2026-12-23: 3 vòng; vòng 3 duyệt kèm 15 sửa khi viết (brd-review-r3), gate approve-brd đã duyệt.

Input cho bước `brd`: milestone `M4`, `spec/capability-map-m4.md`, mục 3 file này (sổ mâu thuẫn).

| Bước              | Vai                      | Chỉ xét                                                                                                                                              | Kết quả          |
| ----------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `brd`             | planner                  | Soạn BRD từ nguồn; mọi lựa chọn vào bảng proposed-decisions có mặc định; trả lời từng dòng sổ C-xx                                                   | `milestone-brd`  |
| `review-trace`    | docs-writer              | Truy vết FR ↔ task (mỗi Must FR đúng 1 task), không lấn milestone khác, OQ/GAP khớp sổ, **mỗi C-xx có xử lý và xử lý không mâu thuẫn nguồn**         | `trace-notes`    |
| `review-clinical` | clinical-safety-reviewer | Hazard video (LiveKit sự cố → khám trực tiếp/gọi điện; token sai bệnh nhân = lộ PHI; E2EE tắt), không giá trị lâm sàng tự đặt, ghi chờ ký CSO + khoa | `clinical-notes` |
| `review-slices`   | api-engineer             | Task vừa 1 PR; tiêu chí test được; phụ thuộc đủ (M2-L5, M5 push); task song song không chung file; default kỹ thuật (SDK LiveKit, env, compose)      | `slice-notes`    |
| `merge-reviews`   | docs-writer              | Gộp, bỏ trùng, xếp lại mức; Critical/Important → changes_requested                                                                                   | `brd-review`     |
| `approve-brd`     | **người dùng**           | Duyệt bảng proposed-decisions + verdict                                                                                                              | gate             |

Lặp tối đa 3 vòng. Vòng sau: người soạn chỉ sửa finding Critical/Important, ghi danh sách "finding ID → mục đã sửa";
reviewer chỉ xem finding cũ + mục đã đổi.

Tiêu chí qua gate:

- 0 Critical, 0 Important còn mở.
- Mọi dòng C-xx có xử lý; không xử lý nào là "chọn ngầm".
- Bảng proposed-decisions: dòng lâm sàng/pháp lý/phạm vi đều ghi "đề xuất, chờ <owner>".

### Vòng 4 — write + checks + review độc lập (trong workflow)

- [x] `write` (2026-12-23): ghi `M4-BRD.md` 1.0 + dòng `docs/README.md`; OQ mới chỉ vào OPEN-QUESTIONS; hazard mới chỉ vào HAZARD-LOG
      (HZ-NEW → HZ-63…); sửa nguồn theo C-xx (ví dụ C-01 ARCHITECTURE) kèm bump version + dòng lịch sử.
- `checks`: `pnpm typecheck && pnpm test && pnpm lint` (tài liệu không được làm đỏ).
- `review`: reviewer độc lập (không thấy lý do của write) kiểm khớp bản đã duyệt + quy tắc docs. Tối đa 3 vòng.

### Vòng 5 — rà mâu thuẫn chéo tài liệu (thêm ngoài workflow, agent mới không có ngữ cảnh)

Một agent review **chưa đọc** BRD nháp/review trước. Chỉ nhận danh sách giá trị cần đối chiếu, tự grep:

| Giá trị                                                       | Phải giống nhau ở                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Cửa sổ −10/+60, TTL token                                     | SRS FR-1302, 4.1a; ARCHITECTURE; TECH-STACK; M4-BRD; OQ-050               |
| `roomName = "appt-{aid}"`                                     | SRS FR-1301; M4-BRD                                                       |
| Quyền `video:join`, `appointment:request/manage` theo vai trò | SRS 6.7; ARCHITECTURE bảng vai trò; `packages/core/src/access.ts`; M4-BRD |
| `VIDEO_WINDOW_CLOSED` 403, `INVALID_TRANSITION` 409           | SRS bảng mã lỗi; `packages/contracts`; M4-BRD                             |
| Trạng thái E2EE (OQ-029 mở, cờ tắt)                           | BRD 13.2; SRS FR-1303; TECH-STACK; `tasks/plan.md` M4; M4-BRD             |
| Phân bổ FR-601/602/603/1704                                   | MOSCOW; M4-BRD; `tasks/plan.md`                                           |
| ID mới OQ/GAP/HZ                                              | Không trùng với M1-BRD, M2-BRD, các register                              |
| Phụ thuộc M2/M5                                               | M2-BRD §6; `tasks/plan.md`; M4-BRD                                        |

Kết quả: bảng "khớp / lệch + vị trí". Lệch → quay về vòng 4 (`write`) sửa đúng chỗ. Qua khi 0 lệch.

### Vòng 6 — chốt

- [ ] Cập nhật `tasks/plan.md` mục M4 trỏ tới M4-BRD; đánh dấu `spec/capability-map-m4.md` "đã duyệt".
- [ ] Một commit tài liệu trên `docs/m4-brd` (không push). Người dùng review diff cuối.

## 5. Sau khi M4-BRD duyệt (khi bắt đầu code, ngoài phạm vi hiện tại)

Mỗi task §6 của M4-BRD chạy `workflow:brd-to-pr` (TRD + review chéo + code + test), một branch, một commit, kiểm tra local
trước commit. Thứ tự theo capability map: `appointments-api` ∥ `video-infra-local` → `video-token` → `appointments-ui` ∥
`video-web` ∥ `video-mobile` → `video-e2ee` → `m4-exit`. Mỗi PR chạy lại bảng vòng 5 cho giá trị nó chạm.

## 6. Rủi ro

| Rủi ro                                              | Giảm thiểu                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------- |
| M2 cấp thêm OQ/GAP/HZ trong lúc soạn → trùng ID     | R0.3 và bước write đọc lại ID trên `main`                              |
| Reviewer cùng ngữ cảnh lặp lại lỗi của người soạn   | Review song song `independent_of: brd`; vòng 5 dùng agent mới          |
| Sửa nguồn (ARCHITECTURE…) phát sinh mâu thuẫn mới   | Vòng 5 chạy sau mọi lần sửa nguồn                                      |
| Gộp lịch hẹn vào M4 làm M4 phình                    | FR-602/1704 Should không chặn thoát; task tách nhỏ theo review-slices  |
| Quyết định lâm sàng/pháp lý lọt vào BRD như đã chốt | Gate yêu cầu nhãn "đề xuất, chờ <owner>"; review-clinical xếp Critical |

## 7. Chi phí ước lượng

milestone-brd: 5 agent/vòng × tối đa 3 vòng + write/review (tối đa 3 vòng) ≈ 8–20 lần chạy agent; vòng 5 thêm 1–2.

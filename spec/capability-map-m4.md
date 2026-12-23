# Capability Map: M4 — Video LiveKit self-host trong nước

Trạng thái: đã duyệt (2026-12-23); BRD milestone: [M4-BRD](../docs/01-requirements/milestones/M4-BRD.md). Nguồn: BRD 13.2 (dòng M4), SRS 3.2.6 (FR-601…FR-603), 3.2.13 (FR-1301…FR-1304),
4.1a (máy trạng thái lịch hẹn), 6.7 (grants), TECH-STACK (LiveKit), DEPLOYMENT (profile `video`), `tasks/plan.md` mục M4.

Quyết định của người dùng (2026-12-23):

- Backend + UI lịch hẹn (FR-601/602) **gộp vào M4**, vì token video phải kiểm lịch hẹn thật.
- E2EE (FR-1303): M4 viết **thiết kế khóa đề xuất**, ghi "đề xuất, chờ nhóm dự án". Code E2EE nằm sau cờ cấu hình, mặc định tắt. OQ-029 vẫn mở.
- Hiện **chỉ viết tài liệu** (M4-BRD + task). Chưa lên lịch code. Code bắt đầu sau khi xong M2 (M4 cần M2-L5).

| Module id           | Trách nhiệm                                                                                                                                                                                                                                                           | Phụ thuộc                             |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `m4-brd`            | `docs/01-requirements/milestones/M4-BRD.md` theo khung M2-BRD (mục tiêu/thoát, MoSCoW, GAP, OQ, an toàn lâm sàng, §6 task)                                                                                                                                            | —                                     |
| `appointments-api`  | Module `apps/api/src/modules/appointments/`: bảng, contract, máy trạng thái SRS 4.1a, `appointment:request`/`appointment:manage`, phạm vi, audit mỗi lần chuyển, 409 `INVALID_TRANSITION`                                                                             | M2                                    |
| `video-infra-local` | LiveKit + TURN trong profile `video` của `docker-compose.yml`; key/secret qua env; hướng dẫn chạy local                                                                                                                                                               | —                                     |
| `video-token`       | `POST /v1/appointments/:aid/video-token`: `video:join` + phạm vi + chỉ `daXacNhan` + cửa sổ vào phòng (403 `VIDEO_WINDOW_CLOSED`) + TTL token (giá trị: SRS 6.8; nghĩa TTL chờ OQ-090) + audit; `livekit-server-sdk`; logic cửa sổ/TTL ở `packages/core` có test biên | appointments-api                      |
| `appointments-ui`   | Web `/doctor/appointments` (xem, xác nhận, hủy, hoàn tất) và mobile (đặt, hủy) thay mock                                                                                                                                                                              | appointments-api, M2-L5               |
| `video-web`         | Phòng gọi web bằng LiveKit Components React; token lấy từ `apps/api` qua BFF                                                                                                                                                                                          | video-token, video-infra-local        |
| `video-mobile`      | `@livekit/react-native` thay demo `apps/mobile/src/app/video-call`; cần dev build                                                                                                                                                                                     | video-token, video-infra-local, M2-L5 |
| `video-e2ee`        | E2EE web + mobile sau cờ (mặc định tắt) theo thiết kế khóa đề xuất; khóa không đi qua token/metadata/log                                                                                                                                                              | video-web, video-mobile               |
| `m4-exit`           | Kiểm tiêu chí thoát: gọi thật 2 chiều kể cả qua TURN; hazard "LiveKit sự cố → khám trực tiếp/gọi điện"; cập nhật `tasks/plan.md`, PROTOTYPE-GAPS                                                                                                                      | tất cả                                |

Thứ tự build: `m4-brd` → `appointments-api`, `video-infra-local` (song song) → `video-token` →
`appointments-ui`, `video-web`, `video-mobile` → `video-e2ee` → `m4-exit`.

Câu hỏi mở liên quan: OQ-028 (hạ tầng LiveKit thật — không chặn dev local), OQ-029 (khóa E2EE), OQ-030 (chính sách
lịch hẹn: hạn hủy, `vangMat`, tự đóng lịch), FR-1302 "thiết bị thứ hai" (đề xuất cần duyệt).

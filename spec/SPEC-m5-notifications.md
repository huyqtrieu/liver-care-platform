# Spec: m5-notifications — Thông báo, push, SMS dự phòng (M5-L15…L19) — V1

Status: implemented on branches (2026-12-24). **Mã nằm trên nhánh, chỉ merge sau khi khoa đánh giá HZ-48…HZ-53 (gate G1).**

Nguồn: [M5-BRD](../docs/01-requirements/milestones/M5-BRD.md) 1.3 mục 6 (D-15, D-24…D-29, D-32, D-34) và mục 7 (L15…L19);
SRS FR-1201, FR-1204…FR-1208; ADR-012, ADR-017; HZ-01, HZ-48…HZ-53, HZ-66, HZ-67.

## Objective

Cảnh báo Nguy hiểm và vài sự kiện khác tới được từng người nhận qua push và SMS, không phụ thuộc Valkey, không lộ dữ liệu sức
khỏe. Mặc định không gọi ra ngoài: push và SMS đều chạy bản giả cho tới khi G3, G5 mở.

## Thiết kế

- Module mới `notifications`, chỉ gọi facade của module khác; không module nào gọi ngược nó.
- **Hai đường tạo thông báo cảnh báo, cùng một khóa chống trùng.** Consumer của `alert.raised.v1`, `alert.escalated.v1` chạy
  ngay khi có sự kiện. Mỗi lượt quét của worker cũng tìm cảnh báo còn mở mà lần báo đầu hoặc lần lên mức mới nhất chưa có
  thông báo nào, rồi tạo bù. Nhờ vậy Valkey tắt vẫn có thông báo, và lần triển khai đầu tự quét các cảnh báo đang mở.
- Khóa chống trùng: `(source, người nhận)`, với `source` là `raised:<alertId>` hoặc `step:<escalationId>`. Lần lặp ở mức cuối là
  một `escalationId` mới nên được báo lại (D-13).
- Consumer kiểm "cảnh báo còn `open`", không so `aggregateVersion` (D-25, C-09).
- Người nhận tìm lại lúc tạo thông báo, bằng chính hàm của bộ quét (D-11, D-12).

| Bảng                      | Chủ sở hữu      | Nội dung                                                                                              |
| ------------------------- | --------------- | ----------------------------------------------------------------------------------------------------- |
| `notifications`           | `notifications` | một dòng cho mỗi (nguồn, người nhận); id ngẫu nhiên là id duy nhất đi ra ngoài                        |
| `notification_deliveries` | `notifications` | một dòng cho mỗi kênh của một thông báo; trạng thái, số lần thử, mã vé của nhà cung cấp               |
| `push_tokens`             | `identity`      | token gắn với phiên. Khác ADR-017 cũ: phải xóa cùng giao dịch với phiên mà `identity` không gọi ngược |
| `alert_escalations`       | `alerts`        | thêm `channel`, `failed_count`: dòng có `channel` là một lần gửi, không phải một lần lên mức (D-15)   |

- **Gửi:** worker nhận việc bằng `FOR UPDATE SKIP LOCKED` và hạn thuê, gọi nhà cung cấp ngoài giao dịch, rồi ghi kết quả. Trước khi
  gửi kiểm lại: cảnh báo còn mở; người nhà còn liên kết `active`. Lỗi tạm thì thử lại giãn dần tới số lần tối đa.
- **SMS (D-34):** gửi cho nurse/doctor của nhóm điều trị và người nhận của mức mới khi cảnh báo quá T; và cho người nhận không có
  thiết bị nhận push. Trần số SMS mỗi cảnh báo là cấu hình.
- **Câu chữ (D-29):** một bảng trong `packages/core`, hàm dựng câu không nhận tham số lâm sàng.

## Success Criteria

1. Mọi tiêu chí chấp nhận của L15…L19 trong M5-BRD có test, trừ phần cần máy thật hoặc nhà cung cấp thật.
2. `PUSH_PROVIDER=expo` không khởi động được khi chưa khai báo bằng chứng G3; test không gọi ra ngoài.
3. Test quét mọi loại thông báo: payload và log không có tên, `patientId`, `alertId`, `reportId`, token hay số điện thoại.

## Boundaries

- Không merge vào `main` trước G1 (vào `develop` trước theo quyết định chủ dự án 2026-12-25). Không bật bản gửi thật trước G3, G5.
- Câu chữ, trần SMS, tuổi tối đa của token và của sự kiện là giá trị tạm, chờ chủ sở hữu (OQ-071, OQ-100, OQ-105).

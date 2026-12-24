# Spec: m5-screens — Màn nhân viên và màn gia đình trên API thật (M5-L8a…L10b) — V1

Status: in progress (chủ dự án đặt mục tiêu làm liền M5 ngày 2026-12-24; không dừng chờ duyệt từng spec)

Nguồn: [M5-BRD](../docs/01-requirements/milestones/M5-BRD.md) 1.2 mục 6 (D-04, D-06, D-13…D-22, D-33) và mục 7 (L8a…L10b);
[SPEC-m5-triage](./SPEC-m5-triage.md); FR-201…FR-206, FR-1202, FR-1702; HZ-01, HZ-03, HZ-22, HZ-40, HZ-42, HZ-52, HZ-60,
HZ-68, HZ-69, HZ-71; GAP-01, GAP-02, GAP-07, GAP-11, GAP-28, GAP-39.

## Objective

Nhân viên thấy và xử lý cảnh báo thật trên web và app; gia đình gửi báo cáo thật vào đúng hồ sơ và biết chính xác báo cáo đã
tới đâu. Chế độ demo (mock) giữ nguyên màn cũ.

## Cấu trúc

- Luật hiển thị và chữ dùng chung ở `packages/core`, có test: `alert-view.ts` (nhân viên), `report-send.ts` (gia đình). Web và
  app chỉ vẽ.
- Mỗi trang chọn theo `REAL_AUTH` / `REAL_API`: màn thật là component riêng, màn mock không sửa.

| Task | File chính                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- |
| L8a  | `apps/web/components/alerts/RealQueue.tsx`, `lib/client/alerts.ts`, `Shell.tsx` (bộ đếm, chuông, bỏ nhãn mẫu trên trang đã nối) |
| L8b  | `apps/web/app/doctor/alerts/[id]/page.tsx`, `components/alerts/AlertDetail.tsx`, `AlertBanners.tsx`, âm báo, câu trên màn khóa  |
| L9a  | `apps/mobile/src/lib/alerts/RealAlerts.tsx`, `lib/api/alerts.ts`, bộ đếm trên tab                                               |
| L9b  | `apps/mobile/src/app/staff/alerts/[id].tsx`, câu trên màn khóa                                                                  |
| L10a | `apps/mobile/src/lib/realRecord.ts` (chọn hồ sơ thật), màn khẩn cấp                                                             |
| L10b | `apps/mobile/src/lib/report/RealReport.tsx`, đường từ màn đồng ý                                                                |

## Quy tắc hiển thị

- **Hai bước tách riêng:** "Đã nhận" (ack) và "Đã xử lý" (chọn kết quả). Không có nút nào làm cả hai.
- **Không lạc quan khi ack:** nút chờ server trả lời mới đổi. Lỗi thì giữ nguyên dòng và nói rõ chưa ghi nhận.
- **Mất kết nối:** giữ dữ liệu cũ, hiện "Mất kết nối, danh sách có thể đã cũ" kèm giờ cập nhật cuối.
- **Nhãn "Dữ liệu mẫu"** không hiện trên trang đã nối API; vẫn hiện ở trang còn mock.
- **Gia đình:** chữ về mức độ chỉ theo kết quả server. "Khoa đã xem" chỉ khi `seenAt` có giá trị.

| Kết quả gửi                      | Nghĩa         | App nói                                                        |
| -------------------------------- | ------------- | -------------------------------------------------------------- |
| 200                              | Server đã lưu | "Đã gửi tới hệ thống của khoa, chưa có người xem"              |
| 400, 401, 403, 404, 503          | Chưa lưu      | "Chưa gửi được, khoa CHƯA nhận báo cáo"                        |
| Mất mạng, hết giờ, 500, 502, 504 | Không biết    | "Chưa rõ đã gửi được chưa", nút gửi lại giữ nguyên key và `at` |

Mọi trạng thái khác 200: hiện dấu hiệu gọi 115 và nút gọi khoa, giữ nội dung trong bộ nhớ. Câu chữ là đề xuất, chờ khoa (G9).

## Success Criteria

1. Test `packages/core` cho mọi luật ở trên, gồm từng mã lỗi và từng banner.
2. Đăng nhập thật trên web (390, 1024, 1440 px): thấy ca Nguy hiểm, ack, xử lý, "không liên lạc được", cảnh báo chưa cấu hình; tắt
   API thì thấy dòng mất kết nối.
3. Hai trẻ trên app: báo cáo vào đúng hồ sơ đã chọn; người chỉ xem không gửi được nhưng thấy hướng dẫn 115.
4. Chế độ demo không đổi. `pnpm typecheck && pnpm test && pnpm lint` xanh.

## Out of Scope

Hồ sơ người bệnh thật trên app nhân viên (FR-1701); ảnh, cân nặng (GAP-39: ẩn khi chạy API thật); hàng đợi offline (OQ-021).
Lịch sử báo cáo hiện ở chi tiết cảnh báo và ở mục "Báo cáo trên hệ thống" của trang hồ sơ web, vì trang hồ sơ còn mock.

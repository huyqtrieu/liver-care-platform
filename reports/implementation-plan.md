# Kế hoạch triển khai — Ghép Gan

Ngày: 19/12/2026  
Dựa trên: `liver-care-design-review.pdf` (10 trang)
Trạng thái: Đợt 1–4 đã triển khai và kiểm thử theo yêu cầu; nhánh “không dấu hiệu” cho trẻ vẫn chờ bác sĩ xác nhận.
Bản mẫu tham chiếu: `wellness-signoff-packet.pdf` (5 trang, kèm bản HTML).

## Mục tiêu

Làm giao diện người bệnh bình tĩnh, dễ đọc và dễ chạm hơn; thống nhất hệ thống nút giữa mobile và desktop; không thay đổi ngưỡng phân loại, cảnh báo nguy hiểm hay luồng cấp cứu.

## Nguyên tắc

- **An toàn trước.** Cảnh báo phân bạc màu, tam chứng nguy hiểm và luồng gọi khẩn cấp giữ nguyên thứ tự và mức độ.
- **Sửa ở primitive.** Token và component dùng chung (`@gan/ui`) quyết định kích thước; màn hình không tự đặt `height` hay `size`.
- **Không tự thêm nội dung y tế.** Mục “hôm nay không có dấu hiệu bất thường”, lời khuyên mới và thay đổi ngưỡng cần bác sĩ duyệt.
- **Đo hộp thực tế.** Tiêu chí là vùng chạm render ra, không phải prop khai báo.

## Đợt 1 — Nền tảng điều khiển

- [x] `Btn`: thay boolean `compact` bằng `size="sm"`; token theo vai trò:
  - Touch: primary/danger 48, secondary/quiet 44, sm 44.
  - Pointer: primary/danger 40, secondary/quiet 36, sm 32.
  - Đặt cả `height` và `minHeight`, padding dọc vừa line-height; không dùng `height` đơn lẻ.
- [x] Bỏ 21 override `height={48}` và 1 override `height={44}` trên mobile.
- [x] `Chip`, `Segmented`, `TabBar`: touch 44, pointer 32.
- [x] `SearchField`: touch 44; pointer 40. `TextField` giữ tối thiểu 44.
- [x] `IconButton`: touch 44, pointer 36; bỏ các override 36/40/48 và icon 20/18.
- [x] `ScreenHeader` dùng `IconButton` chung; `Stepper` ở tiền sử dùng `Btn` 44; nút đính kèm ảnh 44.
- [x] Bỏ tham chiếu `compact` còn sót và cập nhật `DESIGN.md`.

**Xong khi:** ở 360/390px mọi button, tab, checkbox, radio, input đo được ≥44×44; primary ≥48; desktop không phình; không còn `height=` trên call site.

## Đợt 2 — Tương phản và cỡ chữ

- [x] `inkSubtle`: `#98A2B3` → `#5D6E64` (5.41:1 trên trắng, 4.81:1 trên nền).
- [x] `danger`: `#DC2626` → `#B42318` (5.84:1 trên `dangerSoft`); cập nhật hover/press tương ứng.
- [x] `Caption` mặc định 13/18; nhãn tab dưới 12/15; chữ nút/nhãn lựa chọn đủ lớn trên touch.
- [x] Giữ focus-visible, aria-label và trạng thái chọn không chỉ bằng màu.

**Xong khi:** ba cặp màu lỗi trong báo cáo đạt AA; chữ thông tin trên màn hình người bệnh không dưới 13px.

## Đợt 3 — Lớp “Hôm nay” cho người bệnh

- [x] Thêm một dòng tóm tắt thật ngắn từ dữ liệu đang có: lịch hẹn kế tiếp + số liều còn lại. Không có dữ liệu thì không hiện.
- [x] Thẻ thuốc: tên thuốc + việc cần làm dẫn đầu; giờ chỉ còn là metadata nhỏ.
- [x] Đổi copy quá giờ trên trang chính: “4 liều chưa ghi hôm nay”; liên kết “Xem cả 4 liều”. Bỏ dòng “Còn 5 liều hôm nay” trùng lặp khi đã có tóm tắt.
- [x] Hạ tìm kiếm xuống sau các việc của hôm nay.
- [x] Chia lựa chọn triệu chứng thành **Thường gặp** và **Dấu hiệu nguy hiểm** theo đúng `dangerKeys` đang có; không đổi ngưỡng.
- [x] Đổi mặc định `Tài liệu hướng dẫn` sang **Chăm sóc tại nhà**; vẫn giữ tab “Dấu hiệu nguy hiểm” một chạm.

**Xong khi:** người bệnh thấy việc tiếp theo trước, cảnh báo nguy hiểm vẫn lên đầu khi có; không có dữ liệu y tế mới nào được tạo.

## Đợt 4 — Ba quyết định đã triển khai

- [x] **Care theme** cho riêng `/nguoi-benh`: `carePalette` nền ấm + pine, scope qua `<Theme name="care" forceClassName>` và bridge biến CSS trên web; web nhân viên và đăng nhập vẫn xanh như cũ; màu cảnh báo không đổi.
- [x] **“Hôm nay không có dấu hiệu bất thường”** cho người lớn: lựa chọn không mặc định, loại trừ với triệu chứng/nước tiểu/màu phân; lưu báo cáo ổn định `noSymptoms: true`, vẫn xem trong hồ sơ, không vào `triageQueue` và không tăng `openReports`.
- [x] **Thẻ bài chăm sóc** trên Hôm nay: chọn bài `dinhDuong` theo nhóm tuổi (`Ăn uống khi bị xơ gan` / `Dinh dưỡng cho trẻ bệnh gan ứ mật`), ẩn khi cảnh báo phân bạc màu đang bật, mở đúng bài trong Tài liệu.
- [ ] **Nhánh “không dấu hiệu” cho trẻ**: chưa hiển thị; cần bác sĩ chốt có phải ghi màu phân trước không.
- [ ] **Ngày rà soát nội dung**: hai bài vẫn là bản nháp trong `packages/core/src/articles.ts`; cần khoa ghi ngày duyệt/rà soát trước khi phát hành.
- [x] Không thay đổi ngưỡng, lời khuyên, cảnh báo hay luồng cấp cứu nào.

## Kết quả kiểm thử

- `pnpm typecheck`: pass (core, ui, web, mobile).
- `pnpm test`: 33/33 pass (thêm test báo cáo `noSymptoms` không vào hàng đợi và vẫn có trong hồ sơ).
- **390×844, `pointer: coarse`:** Hôm nay (người lớn và trẻ có cảnh báo), Ghi triệu chứng, Thuốc, Tài liệu — không còn control nào dưới 44px. Đo thực tế: “Đã uống” 48, “Xem cả 4 liều” 44, chip 44, segmented 44, “Gửi cho khoa” 48, chuông 44, ô tìm kiếm 44.
- **360×800:** không tràn ngang; không control nào dưới 44px ở 4 màn hình đã kiểm.
- **1440×1000, pointer:** nút compact 32px, icon 36px; bố cục tam chứng (triage) vẫn giữ độ đặc, không bị phóng to nhầm.
- Cảnh báo phân bạc màu của trẻ vẫn ở đầu trang; nội dung, thứ tự và ngưỡng không đổi.
- **Đợt 4:** Care theme áp dụng đúng (nút chính `#1F5B47` ở 390px, web nhân viên vẫn xanh); chọn “không dấu hiệu” mở nút gửi và cho kết quả “Ổn định / Đã ghi nhận”; thẻ bài chăm sóc xuất hiện cho người lớn và vắng khi cảnh báo trẻ đang bật; mục “không dấu hiệu” vắng ở form trẻ.
- `git diff --check`: sạch.

## Ngoài phạm vi đợt này

Không thêm streak, điểm thưởng, hình minh hoạ lá cây, màu cảnh báo nhạt hơn, hay nội dung y tế chưa được duyệt.

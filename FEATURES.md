# Đối chiếu chức năng

Nguồn: tài liệu "PHÂN LOẠI CHỨC NĂNG APP CHO BN VÀ NVYT.docx" và bản mô tả "App Ghép Gan".
Đối tượng: mọi người cần ghép gan, gồm trẻ em (PELD, dưới 12 tuổi) và người lớn (MELD 3.0, từ 12 tuổi).
Toàn bộ dữ liệu hiện là dữ liệu mẫu trong bộ nhớ (`packages/core/src/api.ts`); chưa có máy chủ thật.

## Mục đích chung

| Mục đích | Nơi thực hiện |
|---|---|
| Quản lý người cần ghép gan | Web: `/bac-si/benh-nhan`, tab Ghép gan; Admin: `/quan-tri` (số bệnh nhân theo từng bước ghép) |
| Cập nhật, quản lý tình hình bệnh | App: Triệu chứng, Cân nặng; Web: `/bac-si` (phân loại), Tổng quan hồ sơ |
| Quản lý hồ sơ bệnh án | Web: hồ sơ 6 tab (`/bac-si/benh-nhan/[id]`) |
| AI đọc hồ sơ bệnh án | `POST /api/ai/trich-xuat` (Claude Opus 5.5). Bác sĩ duyệt tại `/bac-si/cho-duyet` hoặc tab Kết quả. AI chỉ đọc và trích xuất, không chẩn đoán. |
| Telehealth | Tin nhắn có ảnh (app, `/bac-si/tin-nhan`); đặt lịch khám video (app) và phòng khám video (`/bac-si/lich-hen/[id]`) |

## Phía người bệnh / cha mẹ / người chăm sóc (app di động)

| Chức năng | Màn hình |
|---|---|
| Hồ sơ hành chính, liên hệ | Hồ sơ › Thông tin hành chính |
| Tiền sử: xuất huyết tiêu hóa, nội soi, nhiễm trùng đường mật, nhập viện nặng | Hồ sơ › Tiền sử |
| Ghi triệu chứng: sốt, vàng da, ngứa, nôn ói, đau/chướng bụng, phù, xuất huyết tiêu hóa, màu phân, lượng nước tiểu | Tab Triệu chứng (thẻ màu phân chỉ hiện cho trẻ em) |
| Cân nặng, chiều cao, ăn uống, dinh dưỡng | Hồ sơ › Cân nặng và dinh dưỡng |
| Thuốc, liều dùng, lịch uống | Tab Thuốc |
| Tải lên và xem xét nghiệm, siêu âm, nội soi, hướng điều trị tiếp | Hồ sơ › Kết quả (kết luận của bác sĩ hiện sau khi duyệt) |
| Dấu hiệu nguy hiểm, liên hệ bệnh viện/cấp cứu | Hồ sơ › Khi khẩn cấp; tự mở khi triệu chứng được xếp Nguy hiểm |
| Gửi câu hỏi, triệu chứng, hình ảnh | Tab Tin nhắn |
| Đăng ký nghe tư vấn ghép gan | Hồ sơ › Ghép gan |
| Theo dõi tiến độ tư vấn, chuẩn bị ghép (người nhận, người hiến, hồ sơ thiếu) | Hồ sơ › Ghép gan |
| Tài liệu: dinh dưỡng, chăm sóc tại nhà | Hồ sơ › Tài liệu |

## Phía bác sĩ / nhân viên y tế (web; app cho điều dưỡng, bác sĩ khi đi buồng)

| Chức năng | Màn hình |
|---|---|
| Hồ sơ bệnh: hành chính, bệnh sử, tiền căn, khám lâm sàng, xét nghiệm, chẩn đoán hình ảnh, nội soi, điều trị | Hồ sơ: tab Bệnh sử và khám, Kết quả, Điều trị |
| Biểu đồ diễn tiến: bilirubin, men gan, GGT, albumin, INR, công thức máu, chức năng thận, dinh dưỡng | Tab Kết quả (chọn chỉ số), Tổng quan (điểm PELD/MELD, cân nặng) |
| Tiếp nhận và phân loại triệu chứng | `/bac-si` (Cần xử lý) |
| Quản lý cảnh báo bất thường | `/bac-si`, số Nguy hiểm trên thanh điều hướng |
| Chẩn đoán, kế hoạch điều trị, đơn thuốc, đổi thuốc, lịch tái khám | Tab Bệnh sử và khám (chẩn đoán, kế hoạch), tab Điều trị (kê, đổi liều, ngừng thuốc, hẹn lịch) |
| Đánh giá mức độ, lưu PELD/MELD và nhận định chuyên môn | Tab Ghép gan › Đánh giá mức độ |
| Quy trình người nhận và người hiến: các bước, kết quả, lịch hẹn, hồ sơ thiếu, đăng ký hệ thống quốc gia | Tab Ghép gan › Quy trình, Người hiến |
| Quản lý trong thời gian chờ ghép: xét nghiệm, biến chứng, tái khám | Tab Ghép gan › Biến chứng; tab Điều trị › Lịch |
| Trao đổi với gia đình qua kênh có phân quyền | Tab Trao đổi, `/bac-si/tin-nhan` |
| Thống kê, trích xuất báo cáo | `/quan-tri` (xuất CSV có tùy chọn nâng cao) |

## Chưa làm (cần trước khi dùng thật)

- Máy chủ, cơ sở dữ liệu, đăng nhập và phân quyền theo vai trò.
- Nhà cung cấp gọi video (WebRTC). Hiện phòng khám video chỉ hiện camera của bác sĩ và trạng thái chờ.
- Thông báo đẩy (lịch hẹn, kết quả đã duyệt, tin nhắn).
- Khoa duyệt nội dung tài liệu hướng dẫn, ngưỡng phân loại triệu chứng, công thức PELD, màu thẻ phân, số điện thoại liên hệ.
- AI: thỏa thuận xử lý dữ liệu với nhà cung cấp và sự đồng ý của người bệnh trước khi gửi hồ sơ thật (Nghị định 13/2023/NĐ-CP).

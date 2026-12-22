# Đối chiếu chức năng

Nguồn: tài liệu "PHÂN LOẠI CHỨC NĂNG APP CHO BN VÀ NVYT.docx" và bản mô tả "App Ghép Gan".
Đối tượng: người chờ ghép và đã ghép gan theo dõi ngoại trú, gồm trẻ em (PELD, dưới 12 tuổi) và người bệnh từ 12 tuổi (MELD 3.0; phần lớn là vị thành niên — persona 12–17 tuổi chờ khoa/pháp chế chốt).
Định vị: công cụ hỗ trợ theo dõi ngoại trú, **không thay thế EMR/HIS**; đơn thuốc chính thức trên HIS, app chỉ ghi nhận để nhắc và theo dõi. HIS/LIS/PACS ngoài V1 (V1.1 ưu tiên LIS). Nguồn yêu cầu chuẩn: BRD/SRS bản 2.7 (SRS là chuẩn cho bản đích V1).
Toàn bộ dữ liệu hiện là dữ liệu mẫu trong bộ nhớ (`packages/core/src/api.ts`); chưa có máy chủ thật.
Cột "Màn hình" mô tả nơi chức năng nằm. Mục ghi **"đặc tả V1, prototype chưa có (GAP-xx)"** là hành vi đích chưa có trong mã nguồn; mọi sai lệch prototype ↔ đặc tả ở [`docs/04-quality/PROTOTYPE-GAPS.md`](docs/04-quality/PROTOTYPE-GAPS.md).

## Mục đích chung

| Mục đích | Nơi thực hiện |
|---|---|
| Quản lý người cần ghép gan | Web: `/doctor/patients`, tab Ghép gan; Admin: `/admin` (số bệnh nhân theo từng bước ghép) |
| Cập nhật, quản lý tình hình bệnh | App: Triệu chứng, Cân nặng; Web: `/doctor` (phân loại), Tổng quan hồ sơ |
| Quản lý hồ sơ bệnh án | Web: hồ sơ 6 tab (`/doctor/patients/[id]`) |
| AI đọc hồ sơ bệnh án | `POST /api/ai/trich-xuat` gọi **server OCR nội bộ của BV** (`OCR_SERVICE_URL`, trong mạng BV/nội địa; chưa cấu hình → 503). Nhân viên có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt tại `/doctor/review` hoặc tab Kết quả. Mọi giá trị qua chuẩn hóa đơn vị + kiểm tra miền hợp lý (FR-409). Nhập xét nghiệm thủ công (FR-408) là đường dự phòng khi OCR lỗi/không chắc. AI chỉ đọc và trích xuất, không chẩn đoán. |
| Telehealth | Tin nhắn có ảnh (app, `/doctor/messages`); đặt lịch khám video (app) và phòng khám video (`/doctor/appointments/[id]`) — LiveKit **tự host trong nước** + TURN tự host; sự cố → khám trực tiếp hoặc gọi điện |

## Phía người bệnh / cha mẹ / người chăm sóc (app di động)

| Chức năng | Màn hình |
|---|---|
| Đăng nhập lần đầu: số điện thoại → OTP → đồng ý sử dụng → chọn hồ sơ | `/login/otp`, `/login/activate` (màn **Đồng ý sử dụng** lần đầu — thông báo + đồng ý, không phải màn kích hoạt; GAP-08), `/login/select-record` |
| Hồ sơ hành chính, liên hệ | Hồ sơ › Thông tin hành chính |
| Tiền sử: xuất huyết tiêu hóa, nội soi, nhiễm trùng đường mật, nhập viện nặng | Hồ sơ › Tiền sử |
| Ghi triệu chứng (17 khóa, SRS Phụ lục 6.4): sốt, vàng da, ngứa, nôn ói, đau bụng, chướng bụng, bụng chướng căng, phù, tiểu ít, tiêu chảy, vết mổ bất thường, phân bạc màu, quên thuốc chống thải ghép; dấu hiệu gọi 115: xuất huyết tiêu hóa, lơ mơ/li bì, lú lẫn, khó thở; kèm màu phân (thẻ) và lượng nước tiểu | Tab Triệu chứng (thẻ màu phân chỉ hiện cho trẻ em; lựa chọn "Hôm nay không có dấu hiệu bất thường" (`noSymptoms`) **ẩn với trẻ em**, chỉ hiện cho nhóm từ 12 tuổi). Mức độ do server tính và lưu kèm phiên bản bộ luật (FR-209) — đặc tả V1, prototype chưa có: màn kết quả còn tính tại máy, chưa có nhãn "chờ xác nhận" (GAP-02); ngưỡng là giá trị tạm, chờ khoa ký duyệt |
| Cân nặng, chiều cao, ăn uống, dinh dưỡng | Hồ sơ › Cân nặng và dinh dưỡng |
| Thuốc, liều dùng, lịch uống | Tab Thuốc |
| Tải lên và xem xét nghiệm, siêu âm, nội soi, hướng điều trị tiếp | Hồ sơ › Kết quả (kết luận của bác sĩ hiện sau khi duyệt) |
| Dấu hiệu nguy hiểm, liên hệ bệnh viện/cấp cứu | Hồ sơ › Khi khẩn cấp; khi báo cáo xếp Nguy hiểm, màn Triệu chứng hiện khung khẩn cấp kèm nút mở màn Khi khẩn cấp (FR-206). Số "Gọi khoa ngay" hiện là placeholder — phải cấu hình số trực thật trước thí điểm M8 dùng dữ liệu thật (GAP-10, OQ-051) |
| Gửi câu hỏi, hình ảnh (tin nhắn trả lời trong giờ hành chính, không qua phân loại — dấu hiệu nặng dùng Ghi triệu chứng hoặc gọi khoa; GAP-17) | Tab Tin nhắn |
| Đăng ký nghe tư vấn ghép gan | Hồ sơ › Ghép gan |
| Theo dõi tiến độ tư vấn, chuẩn bị ghép (người nhận, người hiến, hồ sơ thiếu) | Hồ sơ › Ghép gan |
| Tài liệu: dinh dưỡng, chăm sóc tại nhà | Hồ sơ › Tài liệu |
| Quản lý người thân và liên kết hồ sơ (xem, thu hồi) | Hồ sơ › Gia đình. Thêm người nhà: prototype hướng dẫn đến quầy điều dưỡng để nhân viên xác minh; yêu cầu liên kết trong app (FR-1501) — đặc tả V1, prototype chưa có, chờ quyết định giữ quy trình tại quầy hay làm trong app (GAP-09) |
| Quản lý quyền riêng tư và đồng ý (`care`/`aiReading`; `research` để sau V1 — DEF-05) | Hồ sơ › Quyền riêng tư |
| Xem và đặt lịch hẹn | Hồ sơ › Lịch hẹn |
| Nhắc uống thuốc cục bộ (Must), thông báo khi đổi/ngừng thuốc và khi khoa đã xem báo cáo (FR-1201…FR-1208) | Thông báo đẩy/cục bộ (payload không chứa dữ liệu sức khỏe) — đặc tả V1, prototype chưa có (GAP-03); nút chuông "Thông báo" hiện mở Tin nhắn |

## Phía bác sĩ / nhân viên y tế (web; app nhân viên `/staff/*` — FR-1701…FR-1705)

| Chức năng | Màn hình |
|---|---|
| Tạo hồ sơ người bệnh, nhập danh sách BN hiện có (CSV), cấp mã hồ sơ cho gia đình (FR-109) | Web (nurse/doctor/head) |
| Nhập xét nghiệm thủ công: chỉ số, giá trị, đơn vị, ngày lấy mẫu (FR-408) | Tab Kết quả |
| Hồ sơ bệnh: hành chính, bệnh sử, tiền căn, khám lâm sàng, xét nghiệm, chẩn đoán hình ảnh, nội soi, điều trị | Hồ sơ: tab Bệnh sử và khám, Kết quả, Điều trị |
| Biểu đồ diễn tiến: bilirubin, men gan, GGT, albumin, INR, công thức máu, chức năng thận, dinh dưỡng | Tab Kết quả (chọn chỉ số), Tổng quan (điểm PELD/MELD, cân nặng) |
| Tiếp nhận và phân loại triệu chứng | `/doctor` (Cần xử lý) |
| Quản lý cảnh báo bất thường | `/doctor`, số Nguy hiểm trên thanh điều hướng; app nhân viên `/staff` (FR-1702). Prototype chỉ có nút "Đã xem" (một chạm). Xác nhận (ack) cảnh báo Nguy hiểm + leo thang theo chuỗi trực khi quá T phút + kênh SMS/ZNS (FR-1206, FR-1207; T và lịch trực chờ khoa + BGĐ) — đặc tả V1, prototype chưa có (GAP-01) |
| Chẩn đoán, kế hoạch điều trị, đơn thuốc, đổi thuốc, lịch tái khám | Tab Bệnh sử và khám (chẩn đoán, kế hoạch), tab Điều trị (kê, đổi liều, ngừng thuốc, hẹn lịch) |
| Đánh giá mức độ, lưu PELD/MELD và nhận định chuyên môn | Tab Ghép gan › Đánh giá mức độ (điểm ghép xét nghiệm theo ngày lấy mẫu, kèm ngày mẫu và nhãn "Công cụ hỗ trợ — bác sĩ quyết định cuối cùng" trên điểm cỡ lớn; nhãn ở hàng chờ, kết quả triage và màn duyệt AI — đặc tả V1, prototype chưa có (GAP-07)) |
| Quy trình người nhận và người hiến: các bước, kết quả, lịch hẹn, hồ sơ thiếu, đăng ký hệ thống quốc gia | Tab Ghép gan › Quy trình, Người hiến |
| Quản lý trong thời gian chờ ghép: xét nghiệm, biến chứng, tái khám | Tab Ghép gan › Biến chứng; tab Điều trị › Lịch |
| Trao đổi với gia đình qua kênh có phân quyền | Tab Trao đổi, `/doctor/messages` |
| Thống kê, trích xuất báo cáo | `/admin` (thống kê); xuất CSV chỉ `head` (quyền `report:export`); tùy chọn xuất nâng cao — Could |

## Chưa làm (cần trước khi dùng thật)

Danh sách việc còn lại chuẩn nằm ở **BRD mục 13.2**; checklist go-live ở DEPLOYMENT; sai lệch prototype ↔ đặc tả từng màn ở `docs/04-quality/PROTOTYPE-GAPS.md`. Tóm tắt:

- Backend nghiệp vụ, cơ sở dữ liệu, đăng nhập và phân quyền theo vai trò (prototype dùng cookie demo — không dùng cho production).
- Tích hợp server OCR nội bộ của BV (hợp đồng API, độ chính xác, đơn vị, SLA — chờ CNTT BV); nhập xét nghiệm thủ công.
- LiveKit tự host trong nước + TURN. Hiện phòng khám video chỉ hiện camera của bác sĩ và trạng thái chờ.
- Thông báo đẩy (qua Expo Push → FCM/APNs, nằm trong đánh giá chuyển dữ liệu xuyên biên giới) và nhắc cục bộ (GAP-03); xác nhận + leo thang cảnh báo Nguy hiểm (GAP-01).
- Khóa khi không thao tác cho app nhân viên mobile (GAP-04); phát hành mobile + OTA có ký mã (NFR-066, GAP-26).
- Khoa ký duyệt: nội dung tài liệu hướng dẫn, ngưỡng triage, công thức PELD, màu thẻ phân, số điện thoại trực; bộ ca kiểm thử lâm sàng độc lập (`docs/04-quality/TEST-STRATEGY.md`); nhật ký mối nguy (`docs/04-quality/HAZARD-LOG.md`).
- Đồng ý của người bệnh và DPIA trước khi xử lý hồ sơ thật (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP — cần pháp chế xác minh).

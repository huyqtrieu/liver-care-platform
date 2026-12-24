# Đề xuất phân tầng lại MoSCoW (OQ-076)

| Mục | Nội dung |
|---|---|
| Trạng thái | **Đề xuất — chờ PO + khoa duyệt (OQ-076)** |
| Ngày | 2026-12-22; cập nhật 2026-12-24 theo SRS 2.17 (video từ Must xuống Should, chủ dự án quyết định) |
| Căn cứ | SRS 3.2 (102 FR), BRD 6.0 + 13.2, `docs/04-quality/HAZARD-LOG.md`, `docs/decisions/OPEN-QUESTIONS.md` |
| Phạm vi | Chỉ đề xuất. **SRS và BRD giữ nguyên** cho tới khi đề xuất này được ký; sau khi ký, BA cập nhật cột Ưu tiên ở SRS 3.2 và bảng BRD 6.0 |

## 1. Mục đích

OQ-076: hiện 88/102 FR là Must (86%). Must quá rộng thì khi trễ tiến độ không còn gì để cắt. Mục tiêu audit là ~60% Must trước khi ký baseline. Tài liệu này đề xuất hạ tầng cho từng FR, kèm lý do và rủi ro, để PO + khoa quyết.

## 2. Tóm tắt số lượng

Đếm theo tầng đứng đầu của ô Ưu tiên (FR ghi kép như "Must (P1) / Won't (P2)" tính theo tầng đầu).

| | Must | Should | Could | Tổng | % Must |
|---|---|---|---|---|---|
| Hiện tại (SRS) | 88 | 13 | 1 | 102 | 86% |
| Đề xuất | 71 | 29 | 2 | 102 | 70% |

Hạ 18 FR: FR-107, FR-108, FR-208, FR-502, FR-506, FR-602, FR-603, FR-702, FR-802, FR-803, FR-804, FR-905, FR-1105, FR-1203, FR-1401, FR-1402, FR-1405, FR-1406.

**Khoảng cách với mục tiêu ~60% (~61 Must):** đề xuất dừng ở 71 Must (70%) vì các FR còn lại đều thuộc nhóm giữ Must ở mục 3 (an toàn, lâm sàng, bảo mật/pháp lý, toàn vẹn, quyết định đã chốt). Muốn xuống ~61 thì khoa phải chấp nhận hạ thêm nghiệp vụ lõi. Ứng viên vòng 2 (chưa đề xuất, cần khoa quyết): FR-109 phần nhập CSV, FR-701/FR-703 (tin nhắn — bù bằng gọi điện), FR-106/FR-801/FR-805 (ghép gan trên hệ thống), FR-103 (ghi chú lâm sàng — nếu HIS đã có), FR-1505.

## 3. Nguyên tắc

1. **Giữ Must** nếu FR thuộc một trong các nhóm:
   - An toàn người bệnh: triage, cảnh báo nguy hiểm (FR-206, FR-209, FR-1207, FR-1702), thông tin cấp cứu.
   - Đúng đắn lâm sàng: PELD/MELD, nhập xét nghiệm + chuẩn hóa đơn vị (FR-408, FR-409), thuốc.
   - Bảo mật / quyền riêng tư / pháp lý: xác thực, phân quyền, audit, đồng ý, xác minh liên kết, break-glass.
   - Toàn vẹn dữ liệu.
   - Quyết định đã chốt 2026-12-22: AI OCR (FR-401…FR-407) là Must. Video (FR-1301…FR-1304) không còn thuộc nhóm này: chủ dự án chuyển sang Should ngày 2026-12-24 (OQ-107).
   - Có liên kết trong HAZARD-LOG mà FR là biện pháp kiểm soát.
2. **Ứng viên hạ**: tiện ích, báo cáo/xuất, tiện ích quản trị, nội dung dinh dưỡng/giáo dục, lối vào trùng lặp, app nhân viên ngoài FR-1702, thông báo phụ, quy ước kỹ thuật nội bộ — khi không có hazard và không có yêu cầu pháp lý.
3. FR có hazard do chính tính năng tạo ra (vd. FR-208 → HZ-11, HZ-15) được phép hạ: không làm thì hazard không phát sinh; nếu làm thì biện pháp kiểm soát vẫn bắt buộc.
4. Không thêm FR mới. Không đổi Should/Could đã đặt, trừ khi hạ thêm.
5. Cột milestone theo BRD 13.2; "lõi M2–M5" là lát cắt dọc nghiệp vụ lõi. FR Should/Could **không chặn** điều kiện thoát milestone.

## 4. Bảng đề xuất (102 FR)

Ô **đậm** ở cột Đề xuất = thay đổi so với hiện tại.

| FR | Tên ngắn | Hiện tại | Đề xuất | Lý do | Milestone |
|---|---|---|---|---|---|
| FR-101 | Hồ sơ 6 tab + kiểm quyền | Must | Must | Khung hồ sơ có kiểm `record:read`; mọi tab lâm sàng dựa vào. | lõi M2–M5 |
| FR-102 | Tab Tổng quan + điểm PELD/MELD | Must | Must | Hiển thị điểm lâm sàng theo ngày lấy mẫu (HZ liên quan PELD/MELD). | lõi M2–M5 |
| FR-103 | Tab Bệnh sử và khám | Must | Must | Ghi chú lâm sàng là bản ghi y khoa cốt lõi. | lõi M2–M5 |
| FR-104 | Tab Kết quả + biểu đồ | Must | Must | Có hazard (HZ-25 cờ tham chiếu); xem xét nghiệm là lõi lâm sàng. | lõi M2–M5 |
| FR-105 | Tab Điều trị | Must | Must | Đơn thuốc/đổi liều là đúng đắn lâm sàng. | lõi M2–M5 |
| FR-106 | Tab Ghép gan | Must | Must | Nghiệp vụ trọng tâm của khoa (BR-03, BR-57). | lõi M2–M5 |
| FR-107 | Tab Trao đổi trong hồ sơ | Must | **Should** | Trùng dữ liệu với hộp thư `/doctor/messages` (FR-703); chỉ là lối vào thứ hai. | lõi M2–M5 |
| FR-108 | Hồ sơ hành chính (app) | Must | **Should** | Xem thông tin hành chính trên app là tiện ích; số liên hệ khẩn cấp đã ở FR-206. | lõi M2–M5 |
| FR-109 | Tạo hồ sơ + mã hồ sơ + nhập CSV | Must | Must | Điều kiện để liên kết gia đình; có hazard HZ-34. | M2 |
| FR-201 | Ghi báo cáo triệu chứng | Must | Must | Đầu vào triage — an toàn người bệnh. | lõi M2–M5 |
| FR-202 | Phân loại danger/caution/stable | Must | Must | Triage — an toàn người bệnh. | lõi M2–M5 |
| FR-203 | Dấu hiệu 115 / gọi khoa | Must | Must | Hướng dẫn cấp cứu — an toàn người bệnh. | lõi M2–M5 |
| FR-204 | Báo cáo "không triệu chứng" | Must | Must | Có hazard; tránh làm nhiễu hàng chờ triage. | lõi M2–M5 |
| FR-205 | Hàng chờ triage, nguy hiểm xếp đầu | Must | Must | Có hazard; nhân viên thấy ca nguy hiểm trước. | lõi M2–M5 |
| FR-206 | Khi khẩn cấp (app) | Must | Must | Thông tin cấp cứu + cảnh báo nguy hiểm — an toàn người bệnh. | lõi M2–M5 |
| FR-207 | Lớp an tâm "tóm tắt hôm nay" | Should | Should | Đã là Should; giữ nguyên. | lõi M2–M5 |
| FR-208 | Màn Tài liệu người bệnh | Must | **Should** | Nội dung giáo dục, không phải lõi; dấu hiệu nguy hiểm đã có ở FR-206. | lõi M2–M5 |
| FR-209 | Lưu severity + rulesetVersion | Must | Must | Toàn vẹn dữ liệu triage, truy vết bộ luật đã ký. | lõi M2–M5; ký M6 |
| FR-301 | Tính PELD | Must | Must | Đúng đắn lâm sàng. | lõi M2–M5; ký M6 |
| FR-302 | Tính MELD 3.0 | Must | Must | Đúng đắn lâm sàng. | lõi M2–M5; ký M6 |
| FR-303 | Lưu Assessment | Must | Must | Có hazard; lưu điểm + mức khẩn để truy vết. | lõi M2–M5 |
| FR-304 | Phân nhóm tham khảo 20/10 | Must | Must | Có hazard; ngưỡng phải khoa ký. | lõi M2–M5; ký M6 |
| FR-305 | Phiên bản công thức PELD | Must | Must | Đúng đắn lâm sàng (chốt OQ-037). | lõi M2–M5; ký M6 |
| FR-401 | Tải ảnh/PDF tài liệu | Must | Must | AI OCR giữ Must theo quyết định 2026-12-22. | M3 |
| FR-402 | API trích xuất qua OCR nội bộ | Must | Must | AI OCR giữ Must theo quyết định 2026-12-22. | M3 |
| FR-403 | AI chỉ trích xuất, kèm sourceText | Must | Must | Có hazard; chống AI suy đoán giá trị. | M3 |
| FR-404 | Duyệt trước khi vào hồ sơ | Must | Must | Có hazard; người duyệt chặn lỗi OCR. | M3 |
| FR-405 | Đánh dấu độ tin cậy < 0,8 | Must | Must | Có hazard; người duyệt chú ý giá trị yếu. | M3 |
| FR-406 | 503 khi OCR không sẵn sàng | Must (V1: 503) | Must (V1: 503) | AI OCR giữ Must; lỗi rõ ràng, chuyển nhập tay. | M3 |
| FR-407 | Chuỗi cổng bảo vệ AI | Must | Must | Bảo mật + consent `aiReading`. | M3 |
| FR-408 | Nhập xét nghiệm thủ công | Must | Must | Đường dự phòng OCR; đúng đắn lâm sàng. | M3 |
| FR-409 | Chuẩn hóa đơn vị + miền hợp lý | Must | Must | Đúng đắn lâm sàng; sai đơn vị làm sai PELD/MELD. | M3 |
| FR-501 | Danh sách thuốc | Must | Must | Có hazard; nền của đơn thuốc. | lõi M2–M5 |
| FR-502 | Ghi liều đã uống (DoseLog) | Must | **Should** | Theo dõi tuân thủ là tiện ích; quên thuốc chống thải ghép vẫn triage qua FR-504. | lõi M2–M5 |
| FR-503 | Kê/đổi/ngừng thuốc | Must | Must | Có hazard; đúng đắn lâm sàng. | lõi M2–M5 |
| FR-504 | Quên thuốc chống thải ghép = Nguy hiểm | Must | Must | Có hazard; luật triage an toàn. | lõi M2–M5 |
| FR-505 | Cân nặng/chiều cao theo ngày | Must | Must | Có hazard HZ-26; ảnh hưởng PELD. | lõi M2–M5 |
| FR-506 | Ghi nhận ăn uống/dinh dưỡng | Must | **Should** | Nội dung dinh dưỡng, không hazard, không yêu cầu pháp lý. | lõi M2–M5 |
| FR-601 | Quản lý lịch hẹn | Must | Must | Video (Should) cấp token theo lịch hẹn. | lõi M2–M5 |
| FR-602 | Người bệnh tự đặt lịch video từ app | Must | **Should** | Nhân viên vẫn tạo lịch qua FR-601; tự đặt là tiện ích. | lõi M2–M5 |
| FR-603 | Phòng khám video bản demo (P0) | Should | **Could** | Mô tả trạng thái prototype; bị thay bởi FR-1301 (P1). | M4 |
| FR-701 | Tin nhắn hai chiều theo bệnh nhân | Must | Must | Kênh trao đổi lõi BR-56; có hazard HZ-27/41 cần kiểm soát. | lõi M2–M5 |
| FR-702 | Nhiều người cùng một phía luồng | Must | **Should** | Tinh chỉnh luồng tin nhắn; V1 chạy được với một người gửi mỗi phía. | lõi M2–M5 |
| FR-703 | Hộp thư web + tab Tin nhắn app | Must | Must | Giao diện tối thiểu cho FR-701. | lõi M2–M5 |
| FR-801 | Các bước ghép người nhận | Must | Must | Nghiệp vụ trọng tâm của khoa (BR-57). | lõi M2–M5 |
| FR-802 | Quản lý người hiến | Must (trạng thái) / Should (chi tiết bước) | **Should** | Theo dõi được ngoài hệ thống ở V1; không hazard, không yêu cầu pháp lý. | lõi M2–M5 |
| FR-803 | Biến chứng thời gian chờ ghép | Must | **Should** | Ghi được trong ghi chú lâm sàng FR-103; bảng riêng là tiện ích. | lõi M2–M5 |
| FR-804 | Đăng ký quốc gia + tiến độ trên app | Must | **Should** | Theo dõi hành chính; khoa vẫn làm thủ tục ngoài hệ thống. | lõi M2–M5 |
| FR-805 | Đánh dấu đã ghép | Must | Must | Chuyển sang theo dõi sau ghép (luật thuốc chống thải ghép). | lõi M2–M5 |
| FR-901 | Quản lý nhân sự | Must | Must | Bảo mật: khóa/vô hiệu tài khoản, duyệt hai người. | M2 |
| FR-902 | Nhóm điều trị (scope teamId) | Must | Must | Phân quyền theo nhóm — bảo mật. | M2 |
| FR-903 | Phân quyền hồ sơ + AccessGrant | Must | Must | Bảo mật, break-glass. | M2 |
| FR-904 | Nhật ký audit | Must | Must | Pháp lý + bảo mật. | M2 |
| FR-905 | Tổng quan khoa + xuất CSV | Must (CSV cơ bản) / Could (nâng cao) | **Should (CSV cơ bản + cảnh báo) / Could (nâng cao)** | Báo cáo/xuất là phần mở rộng; nếu có xuất thì cảnh báo quyền riêng tư đi kèm. | lõi M2–M5 |
| FR-906 | Màn ma trận vai trò/quyền | Could | Could | Đã là Could; giữ nguyên. | lõi M2–M5 |
| FR-1001 | Đăng nhập nhân viên + MFA | Must | Must | Bảo mật. | M2 |
| FR-1002 | JWT + refresh rotation | Must | Must | Bảo mật. | M2 |
| FR-1003 | Khóa tài khoản | Must | Must | Bảo mật. | M2 |
| FR-1004 | Mời nhân viên một lần | Must | Must | Bảo mật, cam kết bảo mật. | M2 |
| FR-1005 | OTP SMS người bệnh | Must | Must | Bảo mật. | M2 |
| FR-1006 | Phân quyền can()/PERMS | Must | Must | Bảo mật; có hazard. | M2 |
| FR-1007 | Break-glass | Must | Must | Bảo mật + truy cập khẩn cấp; có hazard. | M2 |
| FR-1008 | Audit xác thực | Must | Must | Pháp lý + bảo mật. | M2 |
| FR-1009 | Idle timeout + reauth | Must | Must | Bảo mật. | M2 |
| FR-1101 | Presigned POST có giới hạn | Must | Must | Bảo mật upload. | M3 |
| FR-1102 | Luồng upload 3 bước | Must | Must | Toàn vẹn dữ liệu tài liệu. | M3 |
| FR-1103 | Scan virus trước AI | Must | Must | Bảo mật. | M3 |
| FR-1104 | Xem tài liệu qua presigned GET | Must | Must | Bảo mật, kiểm `record:read`. | M3 |
| FR-1105 | Ảnh trong tin nhắn | Must | **Should** | Tiện ích tin nhắn; tái dùng luồng FR-1101…1104 khi làm. | M3 |
| FR-1201 | Push mobile | Must | Must | Kênh chuyển cảnh báo nguy hiểm (FR-1702). | M5 |
| FR-1202 | Web push tự host | Should | Should | Đã là Should; giữ nguyên. | M5 |
| FR-1203 | Nhắc thuốc/lịch cục bộ | Must | **Should** | Thông báo tiện ích; gia đình vẫn dùng báo thức/nhắc của khoa. | M5 |
| FR-1204 | Payload push không PHI | Must | Must | Pháp lý + quyền riêng tư. | M5 |
| FR-1205 | Hàng đợi gửi + outbox | Must | Must | Toàn vẹn: không mất cảnh báo nguy hiểm. | M5 |
| FR-1206 | Kênh dự phòng SMS/Zalo | Should (→ Must khi chốt SMS) | Should (→ Must khi chốt SMS) | Đã là Should (→ Must khi chốt SMS); giữ nguyên. | M5 |
| FR-1207 | Ack + leo thang cảnh báo | Must | Must | Cảnh báo nguy hiểm — an toàn người bệnh. | M5 |
| FR-1208 | Báo gia đình đổi thuốc/đã xem | Should | Should | Đã là Should; giữ nguyên. | M5 |
| FR-1301 | Video LiveKit self-host (P1) | Should (P1) | Should (P1) | Chưa quyết định có làm video hay không (OQ-107). | M4 |
| FR-1302 | Token phòng theo lịch hẹn | Should | Should | Theo FR-1301; nếu làm video thì bắt buộc (bảo mật + audit). | M4 |
| FR-1303 | E2EE cuộc gọi | Should | Should | Theo FR-1301; nếu làm video thì bắt buộc (quyền riêng tư). | M4 |
| FR-1304 | Lộ trình video P0→P1→P2 | Should (P1) / Won't (P2) | Should (P1) / Won't (P2) | Theo FR-1301; P2 giữ Won't. | M4 |
| FR-1401 | Package contracts (zod) là nguồn chân lý | Must | **Should** | Quy ước kỹ thuật nội bộ, kiểm soát bằng ADR + DoD, không phải nghiệp vụ. | M1 |
| FR-1402 | OpenAPI sinh từ zod | Must | **Should** | Tài liệu API sinh tự động; tiện ích kỹ thuật. | M1 |
| FR-1403 | Validate mọi request | Must | Must | Kiểm tra đầu vào tại ranh giới tin cậy — bảo mật. | M1 |
| FR-1404 | Envelope lỗi chuẩn | Must | Must | Có hazard HZ-37 (409 đồng thời) — toàn vẹn dữ liệu. | M1 |
| FR-1405 | Quy ước /v1, pagination… | Must | **Should** | Quy ước kỹ thuật nội bộ; kiểm soát bằng review/DoD. | M1 |
| FR-1406 | Contract test chống drift | Must | **Should** | Thực hành kiểm thử; đưa vào TEST-STRATEGY/DoD thay vì FR. | M1 |
| FR-1501 | Gửi yêu cầu liên kết | Must | Must | Liên kết người thân — nền quyền truy cập. | lõi M2–M5 |
| FR-1502 | Nhân viên xác minh liên kết | Must | Must | Xác minh liên kết — bảo mật/pháp lý. | lõi M2–M5 |
| FR-1503 | Owner thu hồi liên kết | Must | Must | Quyền chủ thể dữ liệu — pháp lý. | lõi M2–M5 |
| FR-1504 | Mức liên kết full/view | Must | Must | Phân quyền — bảo mật. | lõi M2–M5 |
| FR-1505 | Xem danh sách người thân | Must | Must | Chủ thể dữ liệu cần thấy ai đang truy cập để thu hồi. | lõi M2–M5 |
| FR-1506 | Kiểm quyền liên kết động + audit | Must | Must | Bảo mật + pháp lý. | lõi M2–M5 |
| FR-1601 | Cấp/rút đồng ý care/aiReading | Must | Must | Pháp lý (Luật 91/2025, NĐ 356/2025). | lõi M2–M5 |
| FR-1602 | Đồng ý kênh giấy | Must | Must | Pháp lý. | lõi M2–M5 |
| FR-1603 | Đồng ý thay cho trẻ chưa thành niên | Must | Must | Pháp lý. | lõi M2–M5 |
| FR-1604 | Hiệu lực rút aiReading | Must | Must | Pháp lý; chặn AI ngay. | M3 |
| FR-1701 | Staff app: danh sách người bệnh | Should | Should | Đã là Should; giữ nguyên. | sau M5 |
| FR-1702 | Staff app: cảnh báo + ack | Must | Must | Cảnh báo nguy hiểm — an toàn người bệnh. | M5 |
| FR-1703 | Staff app: tin nhắn | Should | Should | Đã là Should; giữ nguyên. | sau M5 |
| FR-1704 | Staff app: lịch hẹn | Should | Should | Đã là Should; giữ nguyên. | sau M5 |
| FR-1705 | Staff app: quét mã liên kết | Should | Should | Đã là Should; giữ nguyên. | sau M5 |

## 5. Rủi ro nếu hạ

- **FR-107** (Tab Trao đổi trong hồ sơ): Bác sĩ phải rời hồ sơ sang hộp thư để đọc tin; chậm hơn một thao tác.
- **FR-108** (Hồ sơ hành chính (app)): Gia đình không xem được BHYT/nhóm máu trên app; vẫn có ở giấy tờ BV.
- **FR-208** (Màn Tài liệu người bệnh): Gia đình thiếu bài hướng dẫn chăm sóc tại nhà; nếu làm thì bắt buộc cổng duyệt `approvedAt` (HZ-15) và đồng bộ với FR-206 (HZ-11).
- **FR-502** (Ghi liều đã uống (DoseLog)): Khoa không thấy tuân thủ thuốc trên hệ thống; quên thuốc chống thải ghép chỉ phát hiện khi gia đình báo qua triệu chứng (FR-504).
- **FR-506** (Ghi nhận ăn uống/dinh dưỡng): Mất dữ liệu ăn uống hằng ngày; khoa hỏi trực tiếp khi tái khám.
- **FR-602** (Người bệnh tự đặt lịch video từ app): Gia đình không tự đặt lịch video; phải gọi khoa để nhân viên tạo lịch (FR-601).
- **FR-603** (Phòng khám video bản demo (P0)): Không còn màn demo P0; không ảnh hưởng vì FR-1301 thay thế.
- **FR-702** (Nhiều người cùng một phía luồng): Mỗi phía chỉ một người gửi ổn định; nhiều người thân cùng nhắn có thể khó theo dõi.
- **FR-802** (Quản lý người hiến): Thông tin người hiến theo dõi ngoài hệ thống (giấy/Excel) ở V1.
- **FR-803** (Biến chứng thời gian chờ ghép): Biến chứng nằm trong ghi chú tự do; khó lọc/thống kê.
- **FR-804** (Đăng ký quốc gia + tiến độ trên app): Tiến độ đăng ký quốc gia không hiện trên app; gia đình hỏi khoa.
- **FR-905** (Tổng quan khoa + xuất CSV): Khoa không có xuất CSV ở V1 nếu cắt; báo cáo làm thủ công. Nếu làm, cảnh báo quyền riêng tư vẫn bắt buộc.
- **FR-1105** (Ảnh trong tin nhắn): Tin nhắn chỉ có chữ; ảnh màu phân/vết thương gửi qua tải tài liệu (FR-401) thay thế.
- **FR-1203** (Nhắc thuốc/lịch cục bộ): Không nhắc thuốc/lịch cục bộ; tăng nguy cơ quên liều — cần khoa xác nhận chấp nhận được, nhất là thuốc chống thải ghép.
- **FR-1401** (Package contracts (zod) là nguồn chân lý): Nguy cơ lệch hợp đồng fe/be/mobile nếu bỏ hẳn; thực tế vẫn làm theo ADR-003 (đã xong M1 bước 1).
- **FR-1402** (OpenAPI sinh từ zod): Thiếu tài liệu API tự sinh; review hợp đồng khó hơn.
- **FR-1405** (Quy ước /v1, pagination…): Quy ước API không nhất quán nếu không có DoD kiểm.
- **FR-1406** (Contract test chống drift): Drift response so với schema có thể lọt; giảm thiểu bằng TEST-STRATEGY.

## 6. Ký duyệt

| Vai trò | Họ tên | Quyết định (Đồng ý / Đồng ý có sửa / Không đồng ý) | Ghi chú FR sửa | Ngày | Chữ ký |
|---|---|---|---|---|---|
| Product Owner (PO) | | | | | |
| Trưởng khoa Gan mật tụy & Ghép gan | | | | | |

Sau khi ký: đóng OQ-076, cập nhật SRS 3.2 + BRD 6.0, ghi vào lịch sử chỉnh sửa hai tài liệu.

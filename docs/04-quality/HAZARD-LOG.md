# Nhật ký mối nguy an toàn lâm sàng (Hazard Log)

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.1 |
| Trạng thái | Khung ban đầu — **mọi mức rủi ro chờ đánh giá**; chờ khoa cử Clinical Safety Officer |
| Khung tham khảo | ISO 14971 (quản lý rủi ro thiết bị y tế), mô hình DCB0129 (an toàn lâm sàng phía nhà sản xuất phần mềm y tế) — dùng làm khung tổ chức, không phải tuyên bố tuân thủ |
| Tham chiếu | BRD 2.7, SRS 2.7, ARCHITECTURE 1.8, DEPLOYMENT 1.3, `docs/04-quality/TEST-STRATEGY.md` 1.1, `docs/04-quality/PROTOTYPE-GAPS.md` (GAP-xx); báo cáo audit R1 (lâm sàng CLN-xx, QA QA-xx, PO PO-xx) và R2 (UX-xx, EA-xx, OPS-xx) — lưu trữ cùng biên bản review |

## Lịch sử thay đổi

| Phiên bản | Ngày | Nội dung |
|---|---|---|
| 1.0 | 2026-12-22 | Tạo mới. Áp dụng audit đa vai trò vòng 1 (2026-12-22): ghi nhận mối nguy từ CLN-01…CLN-33 và mục an toàn của QA/PO. |
| 1.1 | 2026-12-22 | Áp dụng audit đa vai trò vòng 2 (2026-12-22): thêm HZ-38…HZ-47 (F17, UX-01/04/05/06/07/08, EA-10/11/17, OPS-03); bổ sung biện pháp kiểm soát HZ-01, HZ-02, HZ-05, HZ-06, HZ-13, HZ-22 theo FR-209, FR-1206, FR-1207, NFR-066, F3, F4, F12 và trỏ tới `docs/04-quality/PROTOTYPE-GAPS.md`; HZ-17 sửa FR-501…FR-504. Phát hiện sơ đồ PNG cũ (EA-01) không phải mối nguy lâm sàng — theo dõi ở ARCHITECTURE. Ký hazard log: rà soát + ký trước UAT (vào M7) và trước thí điểm M8 dùng dữ liệu thật (F1). |

## 1. Phạm vi và vị trí pháp lý

- Hệ thống: app người chăm sóc (mobile), web nhân viên, app nhân viên `/staff/*`, API, adapter server OCR nội bộ, video tự host.
- Định vị: công cụ hỗ trợ theo dõi ngoại trú, không thay thế EMR/HIS. Triage và điểm PELD/MELD là công cụ hỗ trợ — bác sĩ quyết định cuối cùng.
- Phân loại phần mềm là thiết bị y tế (SaMD): **chưa kết luận — cần pháp chế xác minh** (NĐ 98/2021/NĐ-CP và văn bản liên quan). Kết quả phân loại có thể làm thay đổi yêu cầu quản lý rủi ro và hồ sơ kiểm chứng.
- Log này không chứa ngưỡng lâm sàng. Mọi ngưỡng do khoa quyết định và ký.

## 2. Vai trò

| Vai trò | Ai | Trách nhiệm |
|---|---|---|
| Clinical Safety Officer (CSO) | Bác sĩ lâm sàng **do khoa cử** (chưa cử) | Sở hữu log; chủ trì đánh giá rủi ro; ký báo cáo an toàn lâm sàng trước UAT, thí điểm M8 (dữ liệu thật), go-live, mỗi lần đổi bộ luật triage và mỗi bản OTA thay đổi nội dung an toàn (NFR-066) |
| Trưởng khoa | Trưởng khoa Gan mật tụy & Ghép gan | Phê duyệt quy trình quản lý rủi ro; chấp nhận rủi ro tồn dư |
| BGĐ | Ban giám đốc | Quyết định nguồn lực trực, chuỗi leo thang, chấp nhận rủi ro tồn dư mức cao |
| Pháp chế BV | | Phân loại SaMD, căn cứ pháp lý |
| PO / BA | Nhóm dự án | Chuyển biện pháp kiểm soát thành FR/NFR, theo dõi trạng thái |
| Trưởng nhóm kỹ thuật | Nhóm dự án | Hiện thực biện pháp kiểm soát kỹ thuật |
| QA Lead | Nhóm dự án | Bằng chứng kiểm chứng (mã ca kiểm thử, `docs/04-quality/TEST-STRATEGY.md`) |

## 3. Ma trận rủi ro (đề xuất — chờ CSO + khoa chốt)

Mức độ nghiêm trọng (S):

| S | Tên | Mô tả |
|---|---|---|
| 1 | Không đáng kể | Bất tiện, không ảnh hưởng chăm sóc |
| 2 | Nhẹ | Chậm trễ nhỏ, không gây hại |
| 3 | Đáng kể | Có thể gây hại tạm thời, cần can thiệp |
| 4 | Nghiêm trọng | Có thể gây hại kéo dài hoặc nhập viện |
| 5 | Thảm khốc | Có thể gây tử vong hoặc mất ghép |

Khả năng xảy ra (L): 1 Rất hiếm · 2 Hiếm · 3 Thỉnh thoảng · 4 Có khả năng · 5 Thường xuyên (định nghĩa tần suất chờ CSO chốt).

| L \ S | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 5 | Trung bình | Cao | Cao | Không chấp nhận | Không chấp nhận |
| 4 | Thấp | Trung bình | Cao | Cao | Không chấp nhận |
| 3 | Thấp | Trung bình | Trung bình | Cao | Cao |
| 2 | Chấp nhận | Thấp | Trung bình | Trung bình | Cao |
| 1 | Chấp nhận | Chấp nhận | Thấp | Thấp | Trung bình |

Quy tắc đề xuất: "Không chấp nhận" → không phát hành; "Cao" → phải có biện pháp kiểm soát đã kiểm chứng và Trưởng khoa + BGĐ chấp nhận tồn dư; "Trung bình" → CSO chấp nhận có ghi lý do.

## 4. Quy trình

1. Ghi nhận mối nguy mới (từ audit, lỗi S1, sự cố, thay đổi yêu cầu) → trạng thái **Mở**.
2. CSO đánh giá rủi ro ban đầu (S × L).
3. Chọn biện pháp kiểm soát → gắn FR/NFR → hiện thực → QA kiểm chứng (mã ca kiểm thử).
4. Đánh giá rủi ro tồn dư → **Đã kiểm soát** hoặc **Chấp nhận tồn dư** (có người ký).
5. Rà soát log trước mỗi phát hành (gồm bản OTA — NFR-066) và mỗi khi đổi `rulesetVersion` (FR-209).
6. Sai lệch giữa prototype và biện pháp kiểm soát được ghi ở `docs/04-quality/PROTOTYPE-GAPS.md`; một mối nguy chỉ chuyển **Đã kiểm soát** khi GAP liên quan đã đóng và có ca kiểm chứng.

Trạng thái: Mở · Đang xử lý · Đã kiểm soát · Chấp nhận tồn dư · Đóng.

## 5. Danh mục mối nguy

Mức rủi ro ban đầu: **chờ đánh giá** cho mọi dòng. Trạng thái: **Mở** cho mọi dòng.

| ID | Mối nguy | Nguyên nhân | Hậu quả | Biện pháp kiểm soát hiện có / đề xuất | Yêu cầu liên quan | Mức rủi ro ban đầu | Chủ sở hữu | Trạng thái | Nguồn |
|---|---|---|---|---|---|---|---|---|---|
| HZ-01 | Báo cáo Nguy hiểm không ai xử lý kịp | Chỉ có sắp xếp + bộ đếm; không SLA ack, không leo thang, không chủ sở hữu ngoài giờ; push nhân viên có thể lỗi | Dấu hiệu nặng bị bỏ sót nhiều giờ | Đề xuất: ack + leo thang theo chuỗi (người phụ trách → bác sĩ trực → trưởng khoa) khi quá T phút; cảnh báo đi chuỗi lâm sàng, không đi kênh IT; KPI thời gian đến ack; quyền `alert:ack`; tách "Đã nhận (ack)" khỏi "Đã xử lý" (kèm kết quả: đã gọi gia đình / hướng dẫn đến viện / không liên lạc được); kênh SMS/ZNS khi push không khả dụng **hoặc** chưa ack sau T phút (FR-1206, F3). Prototype: một chạm "Đã xem" đưa báo cáo khỏi hàng chờ, chưa có ack (GAP-01). T, lịch trực, chủ sở hữu ngoài giờ chờ khoa + BGĐ (OQ-032) | FR-205, FR-1206, FR-1207, FR-1702, NFR-035, NFR-061 | Chờ đánh giá | Trưởng khoa + BGĐ | Mở | CLN-03, PO-01, QA-24 |
| HZ-02 | Nút "Gọi khoa ngay" gọi số không hoạt động | Số trong `labels.ts` là placeholder; chưa xác định ai trực máy | Gia đình không liên lạc được lúc nguy cấp | Hiện có: dự phòng "không gọi được → cấp cứu gần nhất"; số khoa trên màn Khi khẩn cấp đã ≥ 16 px, đậm, nút ghi kèm số. Đề xuất: số trực thật trong cấu hình (GAP-10, OQ-051, trước M8); cổng phát hành fail khi còn placeholder, hiện giờ trực, kiểm thử trong UAT, mục checklist go-live | FR-206, DEPLOYMENT 8.5 | Chờ đánh giá | Khoa / BV | Mở | CLN-07 |
| HZ-03 | Thông điệp hứa hẹn sai thời gian phản hồi | "Khoa sẽ xem trong ngày" mâu thuẫn "Trả lời trong giờ hành chính" | Gia đình chờ đợi thay vì đi khám | Đề xuất: thông điệp khớp SLA FR-1207 / giờ trực; khoa duyệt câu chữ | FR-206, FR-1207 | Chờ đánh giá | Khoa + PO | Mở | CLN-08 |
| HZ-04 | Điểm PELD/MELD ghép xét nghiệm khác ngày | Ghép theo vị trí mảng, không theo ngày lấy mẫu | Điểm sai trên Tổng quan, không cảnh báo | Đề xuất: ghép theo ngày lấy mẫu (cửa sổ chờ khoa), hiện ngày mẫu, thiếu chỉ số → "thiếu dữ liệu"; bảng `LabResult` chuẩn hóa | FR-102, FR-301, FR-302 | Chờ đánh giá | Trưởng nhóm kỹ thuật; khoa chốt cửa sổ | Mở | CLN-01, QA-06 |
| HZ-05 | Sai đơn vị / sai thập phân đi vào hồ sơ và điểm | Đơn vị trên phiếu không được kiểm; không có miền hợp lý; kẹp giá trị âm thầm | Giá trị bất thường hiển thị như bình thường; xu hướng gây yên tâm sai | Đề xuất: quy đổi mg/dL ↔ µmol/L, g/dL ↔ g/L có audit; chặn ≤ 0/NaN; cảnh báo ngoài miền sinh lý (ngưỡng chờ khoa); hiện và cho chọn "đơn vị trên phiếu" khi duyệt, giá trị ngoài miền phải xác nhận lại mới lưu (prototype chưa có — GAP-06) | FR-404, FR-408, FR-409 | Chờ đánh giá | Trưởng nhóm kỹ thuật; khoa/lab chốt đơn vị | Mở | CLN-02, QA-08 |
| HZ-06 | OCR trích sai giá trị với độ tin cậy cao | Ngưỡng 0,8 chưa hiệu chỉnh; server OCR nội bộ chưa có số liệu độ chính xác | Giá trị sai được duyệt nhanh | Đề xuất: luôn tô sáng đầu vào điểm; bộ phiếu chuẩn đo độ chính xác theo trường; tiêu chí chấp nhận chờ khoa + CNTT; nhập thủ công làm dự phòng; dòng độ tin cậy thấp và đầu vào điểm không được chọn sẵn khi duyệt (GAP-06) | FR-405, FR-408, NFR-071 | Chờ đánh giá | Khoa + CNTT BV | Mở | CLN-25, QA-25 |
| HZ-07 | Một người duyệt duy nhất cho giá trị đưa vào điểm | Nhân viên có `document:approve` (bác sĩ, điều dưỡng) duyệt một mình | Không có kiểm tra thứ hai | Đề xuất: đồng ký của bác sĩ cho đầu vào điểm / giá trị nguy hiểm, hoặc khoa chấp nhận rủi ro bằng văn bản; người nhập ≠ người duyệt nếu khoa yêu cầu | FR-404, FR-408 | Chờ đánh giá | Trưởng khoa | Mở | CLN-26 |
| HZ-08 | Không đánh giá nguy cơ sốt theo nhóm người bệnh | Sốt chỉ danger khi nhập nhiệt độ ≥ ngưỡng; không dùng mốc Kasai/ghép; không tách nhũ nhi | Bỏ sót viêm đường mật, nhiễm trùng khi ức chế miễn dịch (cần khoa xác minh) | Đề xuất: luật sốt theo nhóm (sau Kasai, sau ghép, nhũ nhi), "sốt không đo" — ngưỡng chờ khoa; bộ luật có phiên bản | FR-202, FR-209 | Chờ đánh giá | Khoa | Mở | CLN-05, E8 |
| HZ-09 | Đau bụng đơn lẻ xếp "ổn định" | Không có nhánh `dauBung` trong triage | Yên tâm sai sau ghép (cần khoa xác minh) | Đề xuất: khoa quyết luật đau bụng sau ghép/sau Kasai; không đổi code trước khi ký | FR-202 | Chờ đánh giá | Khoa | Mở | CLN-06 |
| HZ-10 | Thiếu dấu hiệu quan trọng trong bộ triệu chứng | Không có co giật, xuất huyết ngoài tiêu hóa, bú kém, mất nước, hạ thân nhiệt, nôn không uống được tacrolimus | Phân loại thấp hơn thực tế | Đề xuất: rà soát bộ triệu chứng theo nhóm (BA trước/sau Kasai, người bệnh ≥ 12 tuổi, sau ghép); thêm khóa + luật tổ hợp | FR-201, FR-202 | Chờ đánh giá | Khoa | Mở | CLN-10, E8 |
| HZ-11 | Tài liệu giáo dục và luật triage hướng dẫn khác nhau | Hai nguồn nội dung độc lập (bài viết vs `triage.ts`) | Gia đình làm theo hướng dẫn yếu hơn | Đề xuất: một danh sách dấu hiệu nguy hiểm đã ký làm nguồn chung; rà soát cùng lúc | FR-206, FR-208 | Chờ đánh giá | Khoa | Mở | CLN-09 |
| HZ-12 | Thẻ màu phân trên màn hình gây yên tâm sai | Màu xấp xỉ, phụ thuộc màn hình/độ sáng; không có luật xu hướng; bỏ trống không được nhắc | Bỏ sót thất bại Kasai | Hiện có: thẻ chỉ cho trẻ em; `noSymptoms` ẩn với trẻ em. Đề xuất: thẻ in làm chuẩn, nhắc khi bỏ trống, luật xu hướng (chờ khoa) | FR-201, SRS 6.5 | Chờ đánh giá | Khoa | Mở | CLN-11 |
| HZ-13 | Mức độ báo cáo thay đổi hồi tố / app và server khác nhau | Severity không lưu, tính lại mỗi lần đọc; app tính riêng | Không tái hiện được gia đình đã được dặn gì; app cũ báo "ổn định" khi server báo nguy hiểm | Đề xuất: server tính và lưu `severity` + `rulesetVersion` khi nộp; app hiển thị kết quả server; offline: kết quả tạm theo bộ luật đã ký cache sẵn, xem HZ-45 (F12). Prototype còn tính tại máy (GAP-02) | FR-209, NFR-033 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở | CLN-12, PO-33 |
| HZ-14 | Ngưỡng/công thức/nội dung chưa ký vẫn được phát hành | Ký duyệt nằm ngoài hệ thống; placeholder `shortcut:` trong code | Logic chưa kiểm chứng đến người bệnh | Đề xuất: biên bản ký theo phát hành; cổng CI fail khi còn placeholder lâm sàng; bộ ca lâm sàng độc lập do khoa ký | FR-202, FR-209, NFR-063 | Chờ đánh giá | CSO + QA Lead | Mở | CLN-13, QA-02, QA-04 |
| HZ-15 | Bài viết chưa duyệt đến tay gia đình | Kiểu `Article` không có `status`/`approvedAt`; màn hiện mọi bài | Lời khuyên y khoa chưa kiểm duyệt | Đề xuất: trường duyệt + lọc ở API; chặn phát hành khi còn bản nháp; người phụ trách nội dung | FR-208 | Chờ đánh giá | Khoa | Mở | CLN-14, PO-17 |
| HZ-16 | Giá trị xét nghiệm nguy hiểm không sinh cảnh báo | Duyệt xét nghiệm chỉ gắn cờ trong hồ sơ | Dấu hiệu thải ghép / giá trị nguy hiểm chờ đến lần khám sau | Đề xuất: danh sách critical values (chờ khoa) sinh việc cho nhân viên; luật xu hướng sau ghép | FR-409, FR-1207 | Chờ đánh giá | Khoa | Mở | CLN-15, E8 |
| HZ-17 | Không theo dõi nồng độ và tuân thủ thuốc chống thải ghép | Không có chỉ số trough; `DoseLog` không tự cảnh báo; quên liều chỉ khi gia đình tự báo | Thải ghép muộn (cần khoa xác minh) | Đề xuất: thêm chỉ số nồng độ khoa dùng; đánh dấu thuốc ức chế miễn dịch; quy tắc liều chưa ghi → nhắc/việc nhân viên (chờ khoa) | FR-501…FR-504 | Chờ đánh giá | Khoa | Mở | CLN-16, PO-27, E8 |
| HZ-18 | Kết quả gán nhầm người bệnh (anh chị em cùng mẹ) | Đối chiếu danh tính chỉ khớp tên mẹ "CON BÀ …" | Kết quả của trẻ này vào hồ sơ trẻ khác | Hiện có: chặn khi lệch tên/ngày sinh/mã. Đề xuất: chỉ khớp tên mẹ → bắt buộc ngày sinh hoặc mã; cảnh báo khi cùng người chăm sóc | FR-403 | Chờ đánh giá | Trưởng nhóm kỹ thuật; khoa xác nhận | Mở | CLN-17 |
| HZ-19 | Điểm dùng tuổi hôm nay thay vì tuổi tại ngày lấy mẫu | `scoreAt` dùng ngày hiện tại | Sai điểm ở biên 12 tháng / 12 tuổi; trộn PELD và MELD | Đề xuất: tuổi và loại điểm theo ngày lấy mẫu; ngắt biểu đồ tại điểm chuyển | FR-301 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở | CLN-18, QA-05 |
| HZ-20 | MELD thấp hơn thực tế ở người bệnh lọc máu | Không ghi nhận lọc máu | Đánh giá mức độ thấp | Đề xuất: ghi `dialysis` khi nhập/duyệt xét nghiệm; hiện "lọc máu" cạnh điểm | FR-302, FR-408 | Chờ đánh giá | Khoa | Mở | CLN-19, QA-07 |
| HZ-21 | Hiểu sai điểm do phiên bản công thức, dải màu, giá trị âm | PELD 2002 và MELD 3.0 khác thế hệ; dải màu chung; PELD âm; không giới hạn trên | So sánh sai, nhầm lẫn | Đề xuất: khoa chọn phiên bản PELD; ghi phiên bản cạnh điểm; dải màu riêng hoặc bỏ; quy tắc hiển thị âm/trần (chờ khoa) | FR-301, FR-304, FR-305 | Chờ đánh giá | Khoa | Mở | CLN-20, CLN-21, CLN-33, QA-09 |
| HZ-22 | Điểm/triage được coi là quyết định chứ không phải hỗ trợ | Thiếu nhãn "công cụ hỗ trợ — bác sĩ quyết định cuối cùng" trên UI | Quá tin vào công cụ | Hiện có: nhãn trên điểm cỡ lớn (`ScoreValue` large/hero). Đề xuất: nhãn bắt buộc cả ở hàng chờ phân loại, kết quả triage, màn duyệt AI (GAP-07); test kiểm nhãn | FR-202, FR-301, FR-404 | Chờ đánh giá | PO | Mở | CLN-22, E6 |
| HZ-23 | Trường `urgency` bị hiểu là ưu tiên phân bổ tạng | Đặt cạnh điểm ở tab Ghép gan | Dùng sai cho phân bổ (BR-52 cấm) | Đề xuất: đổi tên, tách khỏi điểm, ghi "không dùng cho phân bổ tạng" | FR-303 | Chờ đánh giá | Khoa + PO | Mở | CLN-23 |
| HZ-24 | Mức độ người bệnh bị báo cáo sau ghi đè | Mức độ BN = báo cáo mới nhất | Báo cáo danger chưa xem bị che bởi báo cáo "ổn định" | Đề xuất: mức độ BN = báo cáo nặng nhất chưa xem; danger giữ đến khi ack | FR-205, FR-1207 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở | CLN-24 |
| HZ-25 | Cờ ↑/↓ sai theo khoảng tham chiếu dự phòng | Một bộ "trẻ em" 0–12 tuổi, không theo tuổi/giới | Lo lắng hoặc yên tâm sai | Đề xuất: gia đình chỉ thấy cờ in trên phiếu; nhân viên dùng khoảng theo tuổi hoặc không dùng (chờ khoa/lab) | FR-104 | Chờ đánh giá | Khoa / lab | Mở | CLN-27 |
| HZ-26 | Z-score tăng trưởng cũ, cân nặng nhập sai thành cân nặng hồ sơ | `growthZ` tĩnh; gia đình ghi đè `weightKg` | Sai số hạng PELD; nguy cơ dùng cân sai cho liều | Đề xuất: tính z-score từ dữ liệu có ngày với chuẩn được nêu tên (chờ khoa); tách cân do gia đình báo và cân nhân viên xác minh; kiểm chênh lệch | FR-301, FR-505 | Chờ đánh giá | Khoa | Mở | CLN-28 |
| HZ-27 | Nội dung nguy hiểm gửi qua tin nhắn không được phân loại | Tin nhắn tự do đọc trong giờ hành chính | Dấu hiệu nặng chờ lâu | Hiện có: cảnh báo đầu màn tin nhắn. Đề xuất: nhắc mở form triệu chứng trước khi gửi; tùy chọn từ khóa (khoa duyệt câu chữ) | FR-701 | Chờ đánh giá | Khoa + PO | Mở | CLN-29 |
| HZ-28 | Báo cáo nguy hiểm bị từ chối hoặc bị loại khỏi hàng chờ | Contract yêu cầu ≥ 1 khóa (từ chối báo cáo chỉ có thẻ phân/nước tiểu); `noSymptoms:true` kèm dấu hiệu khác lọt khỏi hàng chờ | Báo cáo phân bạc màu / vô niệu không đến nhân viên | Đề xuất: chấp nhận báo cáo chỉ có thẻ phân/nước tiểu; từ chối `noSymptoms:true` kèm dấu hiệu khác; test contract | FR-201, FR-204 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở | QA-10, E17 |
| HZ-29 | Cảnh báo quên thuốc quá nhạy gây mệt mỏi cảnh báo | Mọi lần quên thuốc chống thải ghép → danger + gọi khoa | Báo cáo thật sự nguy hiểm bị chìm | Đề xuất: hỏi thuốc + thời điểm quên; hướng dẫn uống bù do khoa viết; điều chỉnh mức độ (chờ khoa) | FR-202 | Chờ đánh giá | Khoa | Mở | CLN-31 |
| HZ-30 | Hiểu khác nhau về "rất ít hoặc không tiểu" | Không có khung thời gian, không quy đổi số tã cho nhũ nhi | Kết quả triage không nhất quán | Đề xuất: khoa viết câu chữ có khung thời gian và số tã | FR-201 | Chờ đánh giá | Khoa | Mở | CLN-32 |
| HZ-31 | Báo cáo nguy hiểm lúc offline bị chậm / thời gian sai | Phạm vi offline chưa chốt; ghi sau thắng phụ thuộc đồng hồ máy | Cảnh báo chậm, lịch sử liều sai | Đề xuất: hướng dẫn 115/khoa hiện ngay trên máy; kết quả tạm "chờ xác nhận"; thời điểm nhận do server ghi; nhật ký liều/triệu chứng chỉ thêm | FR-206, FR-209, NFR-033 | Chờ đánh giá | Khoa + PO | Mở | QA-23, PO-14 |
| HZ-32 | Gia đình dùng liều cũ sau khi đổi/ngừng thuốc | Không thông báo khi đơn thuốc thay đổi | Sai liều tại nhà | Đề xuất: thông báo đổi/ngừng thuốc (payload không chứa dữ liệu sức khỏe); đơn chính thức vẫn trên HIS | FR-503, FR-1208 | Chờ đánh giá | PO; khoa duyệt câu chữ | Mở | PO-11 |
| HZ-33 | Hàng chờ phình to gây bỏ sót mục nguy hiểm | Không có vòng đời đóng báo cáo `stable` | Mệt mỏi cảnh báo | Đề xuất: vòng đời báo cáo (mới → đã xem → đã xử lý), quy tắc đóng (chờ khoa) | FR-205 | Chờ đánh giá | Khoa + PO | Mở | PO-30 |
| HZ-34 | Gửi nhắc thuốc/lịch cho hồ sơ đã đóng hoặc người bệnh đã mất | Vòng đời hồ sơ chỉ có trước/sau ghép | Tổn thương gia đình; số liệu lệch | Đề xuất: trạng thái hồ sơ (đang theo dõi / chuyển viện / đóng / tử vong), tắt mọi thông báo khi đóng | FR-109 (mở rộng — chờ PO) | Chờ đánh giá | Khoa | Mở | PO-18 |
| HZ-35 | Gia đình hiểu sai triệu chứng do câu chữ khó | Không có yêu cầu mức đọc, hình minh họa, cỡ chữ hệ thống | Triage sai đầu vào | Đề xuất: kiểm thử khả dụng với gia đình thật; minh họa cho mỗi khóa; hỗ trợ phóng chữ | NFR-020, NFR-021, NFR-040 | Chờ đánh giá | PO | Mở | PO-15 |
| HZ-36 | Mất sự kiện cảnh báo/thông báo | Hàng đợi lỗi, worker dừng giữa chừng | Cảnh báo không đến nhân viên | Đề xuất: transactional outbox, `jobId` idempotent, retry/backoff; giám sát | NFR-031, NFR-035 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở | E13, QA-24 |
| HZ-37 | Mất cập nhật trên hồ sơ lâm sàng khi sửa đồng thời | Không có kiểm soát đồng thời | Ghi chú/thuốc/giá trị bị ghi đè âm thầm | Đề xuất: `version` + 409 cho tài nguyên lâm sàng thay đổi được | FR-1404, NFR-032 | Chờ đánh giá | Trưởng nhóm kỹ thuật | Mở | QA-22, E7 |
| HZ-38 | Sốt ở trẻ sau Kasai được hướng dẫn mâu thuẫn giữa hai màn | Màn khẩn cấp ghi "Đã mổ Kasai mà sốt: gọi khoa ngay"; triage xếp "Sốt" không nhập nhiệt độ hoặc < 38,5 °C là Cần chú ý → "Khoa sẽ xem trong ngày" | Chậm xử trí viêm đường mật sau Kasai (cần khoa xác minh) | Đề xuất: luật sốt theo nhóm (sau Kasai, sau ghép) do khoa ký trong bộ luật có phiên bản; màn khẩn cấp và triage sinh từ một danh sách đã ký; **không đổi code triage trước khi ký** (GAP-16) | FR-202, FR-206, FR-209 | Chờ đánh giá | Khoa (CSO) | Mở | UX-01; OQ-042(a), OQ-041 |
| HZ-39 | "Co giật" không ghi được trong form báo cáo | Màn khẩn cấp ghi co giật → gọi 115, nhưng form không có khóa co giật | Gia đình chỉ ghi được ở ghi chú → báo cáo "ổn định"; khoa không thấy dấu hiệu | Đề xuất: thêm khóa (nhóm 115) hoặc băng cố định trên form "Co giật, nôn máu, khó thở: gọi 115 ngay, không cần ghi"; một danh sách dấu hiệu đã ký (GAP-13) | FR-201, FR-202 | Chờ đánh giá | Khoa (CSO) | Mở | UX-07; OQ-042(b), OQ-041 |
| HZ-40 | Gia đình tin khoa đã nhận báo cáo khi gửi lỗi | Gửi lỗi vẫn hiện tiêu đề "Khoa sẽ xem trong ngày" / "Đã ghi nhận", chỉ có thông báo nhỏ; báo cáo chỉ nằm trong bộ nhớ, đóng app là mất | Báo cáo Cần chú ý/Nguy hiểm không đến khoa, gia đình không gọi | Đề xuất: tiêu đề lỗi "Chưa gửi được — khoa CHƯA nhận báo cáo" + nút "Gọi khoa" cho mức Cần chú ý/Nguy hiểm; hàng đợi lưu trên máy, nhãn "chưa gửi", tự gửi lại; hướng dẫn 115/khoa của mức Nguy hiểm vẫn hiện tại máy (GAP-11) | NFR-033, FR-206 | Chờ đánh giá | Khoa + PO | Mở | UX-04; OQ-042(c), OQ-021 |
| HZ-41 | Kênh tin nhắn (giờ hành chính) được dùng cho dấu hiệu nặng ngoài giờ | Đầu màn tin nhắn chỉ nhắc 115, không nhắc số khoa trực 24 giờ; ô trống mời gửi dấu hiệu bất thường, ảnh màu phân | Dấu hiệu nặng chờ đến giờ hành chính (bổ sung HZ-03, HZ-27) | Đề xuất: câu chữ "Tin nhắn trả lời trong giờ hành chính. Dấu hiệu nặng: dùng Ghi triệu chứng hoặc gọi khoa (24 giờ) {số}; cấp cứu 115" do khoa duyệt; hướng dấu hiệu sang form (GAP-17) | FR-701, FR-206, FR-1207 | Chờ đánh giá | Khoa + PO | Mở | UX-05; OQ-042(d), OQ-032 |
| HZ-42 | Ghi chú tự do không được phân loại nhưng tạo cảm giác đã được đọc | Ghi chú không qua triage; câu dẫn "Khoa đọc mọi báo cáo"; ví dụ ghi chú mô tả dấu hiệu có thể nặng ở nhũ nhi (bú ít, ngủ nhiều) | Yên tâm sai; dấu hiệu nặng chỉ nằm trong ghi chú | Đề xuất: ví dụ trung tính; chú thích "Ghi chú không được phân loại tự động — dấu hiệu nặng hãy chọn ở trên hoặc gọi khoa"; câu chữ khớp SLA; khoa cân nhắc thêm khóa bú kém (HZ-10) (GAP-12) | FR-201, FR-202 | Chờ đánh giá | Khoa (CSO) | Mở | UX-06; OQ-042(e) |
| HZ-43 | Đồng hồ leo thang bị mất hoặc chuỗi leo thang hết cấp mà không ai ack | Leo thang chỉ dựa job trễ trong hàng đợi (Valkey/BullMQ); sự cố/chuyển đổi hàng đợi làm mất job; chưa định nghĩa hành vi khi cấp cuối không ack | Cảnh báo Nguy hiểm đang mở ngừng leo thang âm thầm | Đề xuất (F4, ADR-012): `DangerAlert.escalateAt` lưu DB + bộ quét định kỳ mỗi phút là nguồn chuẩn, BullMQ chỉ tăng tốc; outbox (NFR-035); hành vi khi hết chuỗi (đề xuất: lặp cấp cuối + SMS — chờ CSO); test kill Valkey khi cảnh báo đang mở (TEST-STRATEGY mục 2) | FR-1207, FR-1206, NFR-035 | Chờ đánh giá | Trưởng nhóm kỹ thuật; CSO (hành vi hết chuỗi) | Mở | EA-10, OPS-13 |
| HZ-44 | Bác sĩ trực khác nhóm nhận cảnh báo leo thang nhưng không mở được hồ sơ | Phạm vi theo `teamId`; đường duy nhất là break-glass (lý do ≥ 15 ký tự, giới hạn, rà soát) | Chuỗi leo thang gãy ở cấp 2 vào ban đêm, hoặc mọi lần leo thang thành break-glass | Đề xuất (F4): quyền tạm thời `onCall` giới hạn đúng BN bị cảnh báo, hết hiệu lực khi cảnh báo đóng, có audit; hoặc lịch trực chỉ lấy từ nhóm của BN — chờ khoa | FR-1207, FR-1007, FR-1006 | Chờ đánh giá | Khoa + BGĐ; trưởng nhóm kỹ thuật | Mở | EA-11; OQ-033 |
| HZ-45 | Triage offline dùng bộ luật cũ hoặc không có bộ luật | Kết quả tạm offline cần luật tại máy; phiên bản luật trên máy có thể lệch server | App báo "ổn định" offline cho báo cáo mà bộ luật hiện hành xếp Nguy hiểm | Đề xuất (F12): app lưu bộ luật đã duyệt mới nhất (chữ ký + phiên bản) tải từ server; kết quả offline ghi "tạm tính theo bộ luật vX — chờ xác nhận"; không có bộ luật cache → hướng dẫn an toàn tĩnh (dấu hiệu gọi 115 + gọi khoa) — fail-safe; server đè kết quả khi đồng bộ, báo lại nếu nặng hơn (GAP-02) | FR-209, NFR-033, FR-206 | Chờ đánh giá | CSO + khoa (quy tắc fail-safe); trưởng nhóm kỹ thuật | Mở | EA-17 |
| HZ-46 | Bản cập nhật OTA thay đổi nội dung an toàn hoặc logic lâm sàng không qua kiểm duyệt | EAS Update đẩy JS bundle tới mọi máy, không qua store review; chưa có ký mã, `runtimeVersion`, phát hành theo giai đoạn, rollback | Thông điệp cảnh báo/hướng dẫn khẩn cấp hoặc luật bị đổi âm thầm trên mọi máy | Đề xuất (NFR-066, F7, ADR-016): OTA có ký mã; chính sách `runtimeVersion`; phát hành theo giai đoạn + rollback; thay đổi nội dung an toàn cần CSO ký; logic triage không nằm trong OTA (server là chuẩn, FR-209); test phát hành OTA (TEST-STRATEGY mục 12) (GAP-26) | NFR-066, FR-209 | Chờ đánh giá | CSO + trưởng nhóm kỹ thuật | Mở | OPS-03 |
| HZ-47 | Cảnh báo phân bạc màu trên màn Hôm nay hướng dẫn "ghi" thay vì "gọi" | Hành động chính của thẻ cảnh báo là "Ghi màu phân hôm nay để khoa xem ngay"; ba cách diễn đạt cho cùng dấu hiệu; ngưỡng 2/3 ngày chưa ký | Chậm liên hệ khoa khi Kasai thất bại (bổ sung HZ-12) | Đề xuất: hành động chính "Gọi khoa {số}", phụ "Ghi màu phân hôm nay"; một câu chữ đã ký; ngưỡng do khoa chốt (GAP-14) | FR-206, FR-208, FR-201 | Chờ đánh giá | Khoa | Mở | UX-08 |

## 6. Câu hỏi mở cho khoa / BV

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Các câu liên quan tài liệu này: OQ-003, OQ-021, OQ-024, OQ-025, OQ-032, OQ-033, OQ-034, OQ-036, OQ-037, OQ-041, OQ-042, OQ-043, OQ-051, OQ-052, OQ-073 (trước đây #1…#4; HZ-43 → OQ-032, HZ-46 → OQ-073).

# Phiếu đánh giá an toàn: đường báo tin Nguy hiểm (HZ-48…HZ-53)

**Trạng thái: chờ khoa đánh giá.** Phiên bản 1.0 · 2026-12-24 · Cổng G1 của milestone M5 (OQ-003).
Người ký: Trưởng khoa Gan mật tụy & Ghép gan hoặc người được ủy quyền. Mục nào khoa xếp mức **Cao** thì cần thêm chữ ký Ban giám đốc.

## Vì sao cần phiếu này

Khi gia đình gửi báo cáo có dấu hiệu nguy hiểm, phần mềm báo cho nhóm điều trị. Không ai bấm "Đã nhận" trong thời gian khoa quy định thì báo lên bác sĩ trực, rồi trưởng khoa. Sáu phiếu dưới đây là sáu cách đường báo tin đó có thể hỏng.

Phần tự gửi thông báo và tin nhắn tới điện thoại nhân viên **đã viết xong nhưng chưa đưa vào dùng**, chờ khoa đánh giá sáu mục này. Nhóm kỹ thuật chỉ mô tả; **mức nguy hiểm và việc chấp nhận hay không là của khoa**.

Cách điền: S là mức nghiêm trọng (1 nhẹ nhất, 5 nặng nhất), L là khả năng xảy ra (1 rất hiếm, 5 thường xuyên). Bảng tra mức rủi ro ở `HAZARD-LOG.md` mục 3, cũng đang chờ khoa chốt.

**Điều chưa ai kiểm:** điện thoại Android và iPhone thật, tin nhắn SMS thật, thông báo đẩy thật, máy tính tại khoa, số trực thật. Mọi thử nghiệm tới nay dùng dữ liệu giả trên máy phát triển.

## 1. Tin báo bị mất trên đường đi (HZ-48)

**Chuyện gì có thể xảy ra với trẻ:** Báo cáo đã lưu nhưng tin báo đầu tiên không tới ai. Nhóm điều trị không biết, trẻ chờ ít nhất hết thời gian quy định mới được báo lên mức sau.

**Đã có:**
- Báo cáo và cảnh báo được lưu cùng lúc, không phụ thuộc đường gửi tin. Danh sách chờ trên máy của khoa vẫn hiện đúng.
- Hết thời gian mà không ai nhận thì tự báo lên mức sau, kể cả khi đường gửi tin hỏng.
- App của gia đình: quá 10 phút mà máy chưa thấy khoa nhận thì nhắc lại phải gọi 115 hay gọi khoa.
- Điện thoại gia đình tự nhắc, không cần mạng (chưa thử trên máy thật).

**Đề xuất, chưa dùng:**
- Tự tạo lại tin báo bị mất (đã viết, chờ phiếu này).

**Rủi ro mới do biện pháp này:** Nhiều gia đình có thể cùng gọi số trực một lúc (HZ-72).

**Còn sót:** Hệ thống không biết nhân viên có thật sự đọc tin hay không.

| S (1–5) | L (1–5) | Mức rủi ro theo bảng |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Biện pháp đủ  ☐ Chưa đủ, cần thêm: ..............................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |

## 2. Tin báo trùng, hoặc báo cho cảnh báo đã có người nhận (HZ-49)

**Chuyện gì có thể xảy ra với trẻ:** Nhân viên bị làm phiền bởi tin thừa, dần dần bỏ qua cả tin thật.

**Đã có:**
- Khoa bấm "Đã nhận" thì cảnh báo không lên mức nữa.
- Hai máy chủ cùng chạy vẫn chỉ báo lên mức một lần (có kiểm thử tự động).

**Đề xuất, chưa dùng:**
- Trước khi gửi đi, kiểm lại cảnh báo còn chờ hay không; mỗi người một tin cho mỗi lần báo (đã viết, chờ phiếu này).

**Rủi ro mới do biện pháp này:** Không có.

**Còn sót:** Máy chủ tắt đúng lúc vừa gửi xong thì một người có thể nhận hai tin giống nhau. Nhóm kỹ thuật chọn gửi dư hơn là gửi thiếu.

| S (1–5) | L (1–5) | Mức rủi ro theo bảng |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Biện pháp đủ  ☐ Chưa đủ, cần thêm: ..............................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |

## 3. Một tin lỗi làm nghẽn các tin phía sau (HZ-50)

**Chuyện gì có thể xảy ra với trẻ:** Các tin báo sau đó bị kẹt mà không ai biết.

**Đã có:**
- Tin lỗi được tách riêng, các tin sau vẫn đi tiếp.
- Việc báo lên mức chạy bằng đường riêng, không bị kẹt theo.
- Có địa chỉ để máy khác của bệnh viện kiểm tra đường báo tin còn chạy không.
- App và điện thoại của gia đình tự nhắc, như HZ-48.

**Đề xuất, chưa dùng:**
- Báo khi nhà mạng hoặc dịch vụ gửi tin từ chối (đã viết, chờ phiếu này).

**Rủi ro mới do biện pháp này:** Không có.

**Còn sót:** Chưa có ai được giao nhận báo động kỹ thuật ngoài giờ (chờ CNTT, OQ-081, OQ-049).

| S (1–5) | L (1–5) | Mức rủi ro theo bảng |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Biện pháp đủ  ☐ Chưa đủ, cần thêm: ..............................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |

## 4. Quyền xem hồ sơ hoặc sự đồng ý đã rút nhưng có hiệu lực chậm (HZ-51)

**Chuyện gì có thể xảy ra với trẻ:** Người không còn quyền vẫn xem được hồ sơ, hoặc phiếu xét nghiệm vẫn được đọc tự động sau khi gia đình rút đồng ý.

**Đã có:**
- Mỗi lần mở hồ sơ đều kiểm quyền lại từ đầu; thu hồi là có hiệu lực ngay ở lần mở kế tiếp.
- Trước khi đọc phiếu và trước khi lưu kết quả đều kiểm lại sự đồng ý.

**Đề xuất, chưa dùng:**
- Không có.

**Rủi ro mới do biện pháp này:** Không có. Đợt giảm rủi ro này không thêm biện pháp nào cho mục này.

**Còn sót:** Người đang trong cuộc gọi video khi bị thu hồi quyền vẫn ở lại phòng tới khi cuộc gọi kết thúc. Gia đình chưa có nút tự rút đồng ý trên app.

| S (1–5) | L (1–5) | Mức rủi ro theo bảng |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Biện pháp đủ  ☐ Chưa đủ, cần thêm: ..............................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |

## 5. Máy chủ báo tin ngừng chạy mà không ai biết (HZ-52)

**Chuyện gì có thể xảy ra với trẻ:** Không tin nào đi, không báo lên mức, có thể nhiều giờ. Gia đình tưởng đang được theo dõi.

**Đã có:**
- Chạy được hai máy cùng lúc; một máy chết, kể cả mất điện, thì máy kia làm tiếp sau tối đa khoảng 1 phút cộng một lượt quét.
- Biết được khi chỉ còn một trong hai máy.
- Có địa chỉ để máy khác của bệnh viện kiểm tra; không trả lời cũng là báo động.
- App gia đình luôn ghi phải gọi ngay, không viết rằng khoa theo dõi 24/7.
- App và điện thoại của gia đình tự nhắc, như HZ-48.

**Đề xuất, chưa dùng:**
- Không có.

**Rủi ro mới do biện pháp này:** Android có thể nhắc trễ hơn một giờ nếu gia đình không cho phép báo thức; gia đình có thể hiểu nhầm không nhắc là ổn (HZ-74). App nói rõ khi máy không nhắc được.

**Còn sót:** Cả cơ sở dữ liệu ngừng thì khoa không thấy gì, chỉ còn cuộc gọi của gia đình. Chưa có hai máy thật và chưa có người nhận báo động (chờ CNTT + BGĐ).

| S (1–5) | L (1–5) | Mức rủi ro theo bảng |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Biện pháp đủ  ☐ Chưa đủ, cần thêm: ..............................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |

## 6. Kẻ xấu cố nhập sai mật khẩu để khóa tài khoản người trực (HZ-53)

**Chuyện gì có thể xảy ra với trẻ:** Bác sĩ trực hoặc trưởng khoa không vào được để nhận cảnh báo.

**Đã có:**
- Người bị khóa không được tính là người nhận: cảnh báo đi tiếp tới người khác.
- Không còn ai nhận được thì ghi lại, thử lại mỗi lượt, và báo ngay khi có người mở khóa.
- App gia đình nhắc gọi khoa, như HZ-48.

**Đề xuất, chưa dùng:**
- Không có.

**Rủi ro mới do biện pháp này:** Không có.

**Còn sót:** **Hiện nay khóa tài khoản sẽ cắt luôn phiên đang làm việc của người trực.** Đổi được, nhưng khi đó phiên đã bị người khác chiếm cũng không tự ngắt. Cần khoa, PO và CNTT chọn (OQ-078).

| S (1–5) | L (1–5) | Mức rủi ro theo bảng |
|---|---|---|
| &nbsp; | &nbsp; | &nbsp; |

☐ Biện pháp đủ  ☐ Chưa đủ, cần thêm: ..............................................................................

| Họ tên | Chức danh | Ngày | Chữ ký |
|---|---|---|---|
| &nbsp; | &nbsp; | &nbsp; | &nbsp; |

## Câu hỏi cần khoa trả lời

Con số ở cột giữa chỉ dùng để chạy thử, **chưa ai duyệt**. Phần mềm chưa mở cho gia đình thật khi chưa có câu trả lời.

| Câu hỏi | Đang tạm dùng | Khoa trả lời |
|---|---|---|
| Bao lâu không ai nhận thì báo lên mức sau (T)? (OQ-032) | Không có số tạm | &nbsp; |
| Sau bao lâu thì app bảo gia đình gọi lại? Ngắn thì số trực nhận nhiều cuộc gọi hơn; dài thì trẻ chờ lâu hơn. Ngắn hơn T thì gia đình gọi trước cả khi báo lên mức sau. (OQ-108) | 10 phút | &nbsp; |
| Chưa chắc báo cáo đã tới khoa thì điện thoại nhắc sau bao lâu? (OQ-108) | 2 phút | &nbsp; |
| Báo cáo cũ quá bao lâu thì app thôi báo đỏ? (OQ-108) | 24 giờ | &nbsp; |
| Khoa đã bấm "Đã nhận" nhưng chưa ghi kết quả: app nên nói gì với gia đình? (OQ-098) | "Chưa ai gọi lại thì gọi khoa"; dấu hiệu 115 thì vẫn bảo gọi 115 | &nbsp; |
| Báo cáo mức "Cần chú ý" có nhắc gia đình không? (OQ-108, OQ-035) | Không | &nbsp; |
| Số trực thật, và ai bắt máy 24/7? (OQ-051, OQ-032) | Số giả | &nbsp; |
| Có gửi SMS cùng lúc với thông báo đẩy ngay lần đầu không? Mỗi cảnh báo hiện gửi tối đa 30 SMS; gửi sớm thì nhóm đông người có thể dùng hết trước khi tới lượt trưởng khoa. (OQ-105) | Không, chỉ gửi SMS khi quá T | &nbsp; |

## Câu chữ gia đình sẽ thấy

| Trường hợp | Câu đề xuất | Khoa sửa |
|---|---|---|
| Dấu hiệu 115, chưa thấy khoa nhận | Chưa thấy khoa nhận báo cáo. Không chờ khoa: gọi 115 hoặc đến cấp cứu ngay. | &nbsp; |
| Dấu hiệu 115, khoa đã bấm nhận | Khoa đã xem lúc …. Vẫn gọi 115 hoặc đến cấp cứu ngay. | &nbsp; |
| Dấu hiệu gọi khoa, chưa thấy khoa nhận | Chưa thấy khoa nhận báo cáo. Gọi khoa ngay. Không gọi được thì đến cấp cứu gần nhất. | &nbsp; |
| Dấu hiệu gọi khoa, khoa đã bấm nhận | Khoa đã xem lúc …. Chưa ai gọi lại thì gọi khoa. | &nbsp; |
| Chưa phân loại được | Khoa chưa xử lý báo cáo này. Dấu hiệu nặng: gọi 115. Không thì gọi khoa. | &nbsp; |
| Báo cáo quá 24 giờ | Báo cáo lúc … chưa có kết quả xử lý. Dấu hiệu nặng: gọi 115 ngay. Còn dấu hiệu khác thì gọi khoa hoặc gửi báo cáo mới. | &nbsp; |
| Màn hình khóa, chưa chắc đã gửi được | Báo cáo có thể CHƯA tới khoa. Dấu hiệu nặng: gọi 115 ngay. Không thì gọi khoa. | &nbsp; |
| Màn hình khóa, đã gửi | Dấu hiệu nặng: gọi 115 ngay. Khoa chưa gọi lại về báo cáo thì gọi khoa. | &nbsp; |

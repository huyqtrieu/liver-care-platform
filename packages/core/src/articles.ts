import type { Article } from './types'

// shortcut: draft patient-education copy written for the demo; the department must review and replace it before release.
// shortcut: no post-transplant articles yet; add once the department writes them (Patient.transplantedAt can filter).

export const articles: Article[] = [
  {
    id: 'nh1',
    topic: 'nguyHiem',
    audience: 'tatCa',
    title: 'Khi nào cần đến bệnh viện ngay',
    summary: 'Những dấu hiệu không được chờ đến buổi tái khám.',
    body: [
      'Gọi 115 hoặc đến cấp cứu gần nhất ngay khi có một trong các dấu hiệu: nôn ra máu, đi cầu phân đen hoặc có máu; lú lẫn, nói nhảm, lơ mơ hoặc li bì, khó đánh thức; co giật; khó thở.',
      'Gọi khoa ngay khi: sốt từ 38,5 °C; tiểu rất ít trong 12 giờ; với trẻ: phân bạc màu (thẻ màu phân số 1 đến 3), hoặc trẻ đã mổ Kasai mà sốt. Báo khoa trong ngày khi: vàng da tăng nhanh; bụng chướng to nhanh.',
      'Khi đi cấp cứu, mang theo sổ khám, danh sách thuốc đang dùng và báo bác sĩ trực người bệnh đang theo dõi bệnh gan tại khoa (nói rõ nếu đang chờ ghép hoặc đã ghép gan).',
    ],
  },
  {
    id: 'nh2',
    topic: 'nguyHiem',
    audience: 'tre',
    title: 'Cách dùng thẻ màu phân',
    summary: 'So màu phân của bé với thẻ mỗi ngày, dưới ánh sáng ban ngày.',
    body: [
      'Đặt tã cạnh thẻ màu phân, nhìn dưới ánh sáng tự nhiên, không dùng đèn vàng.',
      'Số 1 đến 3 là phân bạc màu: báo khoa ngay trong ngày, kể cả khi bé vẫn bú tốt.',
      'Số 4 đến 7 là phân có màu bình thường. Vẫn ghi lại mỗi ngày trong mục Triệu chứng để bác sĩ theo dõi xu hướng.',
    ],
  },
  {
    id: 'dd1',
    topic: 'dinhDuong',
    audience: 'tre',
    title: 'Dinh dưỡng cho trẻ bệnh gan ứ mật',
    summary: 'Trẻ cần nhiều năng lượng hơn trẻ khỏe mạnh cùng tuổi.',
    body: [
      'Trẻ bệnh gan ứ mật hấp thu chất béo kém, nên thường được chỉ định sữa có MCT (chất béo chuỗi trung bình).',
      'Chia nhỏ bữa, cho ăn 6 đến 8 lần mỗi ngày. Không tự ý pha đặc sữa khi chưa hỏi bác sĩ.',
      'Bổ sung vitamin A, D, E, K đúng liều được kê. Cân bé mỗi tuần và ghi trong mục Cân nặng.',
    ],
  },
  {
    id: 'dd2',
    topic: 'dinhDuong',
    audience: 'nguoiLon',
    title: 'Ăn uống khi bị xơ gan',
    summary: 'Đủ đạm, ít muối, có bữa phụ trước khi ngủ.',
    body: [
      'Ăn đủ đạm (thịt, cá, trứng, sữa, đậu). Không kiêng đạm trừ khi bác sĩ chỉ định.',
      'Giảm muối khi có báng bụng hoặc phù: không chấm thêm nước mắm, hạn chế đồ hộp, dưa muối.',
      'Ăn một bữa phụ trước khi ngủ để tránh cơ thể tự phân hủy cơ trong đêm. Tuyệt đối không uống rượu bia.',
    ],
  },
  {
    id: 'cs1',
    topic: 'chamSoc',
    audience: 'tatCa',
    title: 'Dùng thuốc đúng giờ',
    summary: 'Ghi nhận mỗi liều trong app để khoa biết người bệnh đã uống đủ.',
    body: [
      'Bấm nút xác nhận đã uống ngay sau mỗi liều. Nếu quên một liều, không uống gấp đôi ở liều sau; nhắn khoa để được hướng dẫn.',
      'Không tự mua thêm thuốc giảm đau, thuốc nam hoặc thực phẩm chức năng: nhiều loại gây hại gan.',
    ],
  },
  {
    id: 'gg1',
    topic: 'ghepGan',
    audience: 'tatCa',
    title: 'Quy trình chuẩn bị ghép gan',
    summary: 'Bảy bước từ tư vấn đến lên lịch phẫu thuật, và người bệnh, gia đình cần làm gì ở mỗi bước.',
    body: [
      'Tư vấn: bác sĩ giải thích lợi ích, nguy cơ và chi phí. Người bệnh hoặc gia đình có thể đăng ký tư vấn ngay trong app.',
      'Xác định người hiến: người thân khỏe mạnh, cùng hoặc tương thích nhóm máu. Nếu không có người hiến sống, người bệnh được đăng ký chờ gan từ người chết não.',
      'Bilan người nhận và người hiến: các xét nghiệm, chụp chiếu, khám chuyên khoa. App hiển thị bước nào đã xong, hồ sơ nào còn thiếu.',
      'Hội đồng ghép duyệt, đăng ký hệ thống ghép quốc gia và lên lịch phẫu thuật.',
    ],
  },
]

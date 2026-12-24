# Tài liệu Yêu cầu Nghiệp vụ (BRD)

**Dự án:** Nền tảng quản lý người bệnh suy gan giai đoạn cuối và ghép gan
**Đơn vị:** Khoa Gan mật tụy & Ghép gan – Bệnh viện Nhi Đồng 2 (Việt Nam)
**Đối tượng:** trẻ em < 12 tuổi (PELD) và người bệnh ≥ 12 tuổi (MELD 3.0)
**Chuẩn tài liệu:** BABOK v3 — mô tả sản phẩm đích V1

> Tài liệu này mô tả **sản phẩm đích V1**, không còn là bản bàn giao (handover) prototype. Nguồn căn cứ: `FEATURES.md`, `README.md`, `DESIGN.md`, `docs/01-requirements/SRS.md`, `docs/02-architecture/TECH-STACK.md`, các ADR tại `docs/02-architecture/ARCHITECTURE.md` mục 10 (nghiên cứu ban đầu đã gỡ khỏi repo — chỉ là lịch sử, xem `git show 7f3a3bd:docs/archive/<tệp>`), `packages/core/src/{types,access,triage,peld,meld}.ts`. Hiện trạng prototype được tóm tắt tại mục 13 (Phụ lục). **Mã nguồn hiện tại là prototype, không phải chuẩn của bản đích:** đặc tả đích V1 là SRS (gồm SRS 6.7 — bảng quyền đích); sai lệch giữa prototype và đặc tả ghi vào `docs/04-quality/PROTOTYPE-GAPS.md`.
>
> Lưu ý: một số nguồn dẫn từng trích dẫn Nghị định 13/2023/NĐ-CP (đã hết hiệu lực từ 01/01/2026) — đã đồng bộ sang Luật 91/2025/QH15 + Nghị định 356/2025/NĐ-CP ngày 2026-12-20; kiểm tra `grep '13/2023'` (mọi kết quả phải kèm cụm "đã hết hiệu lực") là bước nghiệm thu định kỳ, xem NFR-070 (SRS).

---

## 0. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| Tên tài liệu | Tài liệu Yêu cầu Nghiệp vụ (BRD) — Liver Care Platform |
| Phiên bản | 2.13 |
| Ngày | 2026-12-24 |
| Người soạn | Nhóm phân tích nghiệp vụ |
| Trạng thái | Chờ phê duyệt |
| Chuẩn tham chiếu | BABOK v3 |

### 0.1 Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 (bàn giao) | trước 2026-12-19 | Nhóm phát triển prototype | Bản bàn giao: mô tả đúng hiện trạng chức năng đã dựng và phần chưa triển khai. |
| 1.0-chuẩn hóa | 2026-12-19 | Nhóm phân tích nghiệp vụ | Chuẩn hóa theo BABOK v3 thành BRD cho sản phẩm đích V1: bổ sung tóm tắt quản lý, KPI/thước đo, ma trận quyền cấp cao, yêu cầu nghiệp vụ theo chủ đề (BR-50…BR-59), quy trình nghiệp vụ (BR-60…BR-65), rủi ro (BR-70…BR-75), tiêu chí thành công phần đích (BR-80…BR-83), vết truy, kế hoạch phê duyệt, phụ lục và câu hỏi mở; cập nhật pháp lý theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP. |
| 2.0-chuẩn hóa | 2026-12-19 | Nhóm phân tích nghiệp vụ (hội đồng review vòng 1) | Áp dụng fix-list review vòng 1 (biên bản review — đã lưu trữ, không còn trong repo): thống nhất phiên bản 2.0-chuẩn hóa với SRS; chốt mô hình phân quyền theo mã nguồn (chỉ `head` xuất CSV, `head` không dùng break-glass, nhân viên ghi nhận liên kết/đồng ý theo quyết định của chủ thể dữ liệu); cập nhật vết truy theo SRS mục 5.1; bổ sung quy trình BR-66…BR-69, bảng stakeholder, Milestone V1, cột baseline/mốc đo cho KPI và câu hỏi mở mới; chuyển đồng bộ trích dẫn pháp lý thành điều kiện tiên quyết trước buổi ký duyệt (BR-45). |
| 2.1 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Nhúng sơ đồ ngữ cảnh hệ thống C4 L1 (PNG) vào mục 2 — chi tiết kiến trúc tại `docs/02-architecture/ARCHITECTURE.md`. |
| 2.2 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Delta AI: thay API trích xuất AI của vendor nước ngoài bằng dịch vụ AI trích xuất nội bộ — OCR tự train, tự host nội địa (ai-extractor) — theo chỉ đạo người dùng. |
| 2.3 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Áp dụng fix-list review Delta AI (biên bản review — đã lưu trữ, không còn trong repo, F-003/F-005/F-007/F-010/F-012): thống nhất danh sách vendor nước ngoài cần đánh giá xuyên biên giới thành "LiveKit / Expo Push / EAS" (S3/AWS là phương án đổi provider dự phòng — NFR-064); sửa số đếm hệ thống ngoài ở caption sơ đồ thành 10 hệ thống ngoài + dịch vụ AI nội bộ; bổ sung vận hành model OCR nội bộ vào BR-74; làm rõ cổng `AI_DPA_SIGNED` chỉ thuộc prototype; đổi tiêu đề roadmap 13.2 #7 (bỏ tên vendor khỏi tiêu đề). |
| 2.4 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Cập nhật tham chiếu kiến trúc sau tách HLD/Deployment (chỉ đạo người dùng 2026-12-20): mọi chỗ trỏ `docs/02-architecture/ARCHITECTURE.md` ghi `docs/02-architecture/ARCHITECTURE.md` (HLD phần mềm) + `docs/02-architecture/DEPLOYMENT.md` (kiến trúc triển khai); caption ảnh C4 L1 giữ nguyên tên tệp ảnh, bổ sung trỏ đúng tài liệu chủ. |
| 2.5 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng review tài liệu 2026-12-22: người duyệt AI = nhân viên có `document:approve` (bác sĩ, điều dưỡng); kích hoạt trích xuất sau scan virus sạch bởi worker (danh tính dịch vụ); thuật ngữ tuổi "nhóm MELD (≥ 12)"/"thành niên (≥ 18)"; `noSymptoms` cho mọi lứa tuổi theo code; offline chỉ Must cho nhắc thuốc cục bộ; SMS/Zalo dự phòng = Should (Must khi chốt nhà cung cấp, kèm phụ thuộc OTP); ranh giới dữ liệu `admin`; uptime NFR-034; ID BR-25…BR-28 cho 4 NFR bổ sung; sửa route theo code, tham chiếu SRS/ARCH, vết truy BR-45/M2/M3; gộp câu hỏi mở 13.3 vào mục 14; ghi nhận rủi ro BR-76 (phân loại tự động sai/thiếu nhạy — đã có ở mục 9.2 và vết truy mục 11 từ vòng trước nhưng chưa ghi lịch sử). |
| 2.6 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng audit đa vai trò vòng 1 (2026-12-22): AI OCR giữ Must, `ai-extractor` = adapter gọi **server OCR nội bộ sẵn có của BV** (bỏ "tự train"), route prototype bỏ SDK AI nước ngoài; video **LiveKit self-host trong nước** từ V1 (bỏ LiveKit Cloud Singapore khỏi danh sách xuyên biên giới; DEF-02 chuyển vào V1); bổ sung FCM/APNs + push service trình duyệt vào danh sách đánh giá xuyên biên giới; sửa `noSymptoms` chỉ cho nhóm ≥ 12 tuổi (theo `isChild` trong code — bản 2.5 ghi sai "mọi lứa tuổi"); BR mới BR-16/BR-17 (KPI xác nhận cảnh báo), BR-29 (NFR an toàn & tuân thủ vận hành), BR-77…BR-79 (rủi ro), BR-90…BR-92 (tiếp nhận người bệnh, nhập & chuẩn hóa xét nghiệm, app nhân viên mobile); vết truy FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1208, FR-1701…FR-1705, NFR-018/019/035/076; định vị "công cụ hỗ trợ, không thay thế EMR/HIS"; SaMD "chưa kết luận"; Clinical Safety Officer + hazard log; break-glass và phân tách nhiệm vụ `admin`/`head`; tái phân tầng MoSCoW (mục 6.0); milestone M7 UAT, M8 pilot, M9 go-live; điều kiện tiên quyết go-live (DPIA, ATTT, pentest, số trực thật…); câu hỏi mở #19…#34, đóng #13, mở lại #3. |
| 2.7 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng audit đa vai trò vòng 2 (2026-12-22): sinh lại vết truy mục 11 từ SRS 5.1 (nguồn chuẩn), gồm BR mới đưa vào SRS (BR-16/17/79 ↔ FR-209/FR-1207, BR-29 ↔ NFR-018/019/035/076, BR-77, BR-78, BR-90 ↔ FR-109, BR-91 ↔ FR-408/409, BR-92 ↔ FR-1701…FR-1705); thí điểm M8 dùng dữ liệu thật → mọi điều kiện dữ liệu thật (DPIA, kết luận SaMD, hazard log đã ký, pentest, hồ sơ ATTT, ký duyệt bộ luật triage, số trực thật) phải xong **trước M8**; kênh dự phòng SMS/ZNS kích hoạt khi push không khả dụng **hoặc** cảnh báo Nguy hiểm chưa ack sau T phút (SRS FR-1206 là chuẩn); RPO ≤ 1 giờ (PITR) là mục tiêu đề xuất, RTO 4 h xung đột ngân sách downtime (OQ-014/OQ-015); uptime 24/7 phụ thuộc quyết định mô hình vận hành (OQ-048); quyền mới `patient:create`, `alert:ack`, `ruleset:approve`, `staff:approve`, `access:review` (tổng 33 quyền); SRS là đặc tả đích, code hiện tại là prototype — khoảng cách ghi tại `docs/04-quality/PROTOTYPE-GAPS.md`; sprint 0, định nghĩa M1 thống nhất, SMS brandname trước M2, nhân sự từ M1 (OQ-001); thống nhất cách đo baseline BR-43; câu hỏi mở dẫn chiếu OQ-xxx. |
| 2.8 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Audit sẵn sàng phát triển (2026-12-22): bỏ tham chiếu TRD (chuyển contract-first/OQ), research chuyển docs/archive, SRS 6.8 là nguồn hằng số duy nhất, envelope lỗi `code` bắt buộc + NOT_FOUND/VERSION_CONFLICT/INVALID_TRANSITION/INTERNAL_ERROR. |
| 2.9 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22), khớp SRS 2.9, ARCHITECTURE 1.12, DEPLOYMENT 1.6, HAZARD-LOG 1.2, OPEN-QUESTIONS 1.4: 13.2 dòng M1 cập nhật — F1 nền api, E1 khung module + event envelope (ADR-017), event bus tối thiểu (outbox + relay + `processed_events`) làm sau kết luận spike S2, checkpoint có cổng quyết định kiến trúc, kiểm tra local thay "CI xanh" cho tới khi bật CI (OQ-060); 9.2 thêm dẫn chiếu rủi ro event bus tới HAZARD-LOG HZ-48…HZ-53; mục 11 sinh lại từ SRS 5.1 bản 2.9 (NFR-036, NFR-077). |
| 2.10 | 2026-12-23 | Nhóm phân tích nghiệp vụ | Gỡ `docs/archive/` (5 khảo sát cũ) khỏi repo 2026-12-23, không đổi yêu cầu; bản cũ xem `git show 7f3a3bd:docs/archive/<tệp>`. |
| 2.11 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Đồng bộ SRS 2.13 (GAP-21, chủ dự án duyệt thay BA): nhân viên ghi nhận liên kết/đồng ý bằng quyền riêng `link:record`/`consent:record`; break-glass không gồm bốn quyền liên kết/đồng ý; M2 13.2: 35 quyền. Cùng ngày: Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 2.12 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Đồng bộ SRS 2.16 (ADR-019), chủ dự án duyệt thay PO 2026-12-24: yêu cầu video ghi "nền tảng video self-host trong nước" thay cho tên LiveKit (gồm BR-62, BR-70, BR-72, BR-74, BR-82, mục 13.2). Không đổi phạm vi, mức ưu tiên hay tiêu chí. |
| 2.13 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Đồng bộ SRS 2.17 theo quyết định của chủ dự án 2026-12-24 (thay PO): chưa chọn có làm video call hay không, nên video từ Must xuống **Should** (mục 4 dòng "Gọi video", 6.0, BR-55, BR-82, dòng M4 mục 13.2); thay quyết định 2026-12-22. Người bệnh tự đặt lịch video (FR-602) cũng là Should; quản lý lịch hẹn (FR-601) vẫn là Must. OQ-107. |

### 0.2 Quy ước ID

Giữ nguyên các ID hiện có: **BR-01…BR-04** (mục đích), **BR-10…BR-15** (mục tiêu), **BR-20…BR-24** (NFR cấp cao), **BR-30…BR-35** (ràng buộc/giả định), **BR-40…BR-45** (tiêu chí thành công); **BR-25…BR-28** là NFR cấp cao bổ sung (vòng review 2026-12-22). BR bổ sung theo nhóm số tiếp theo: **BR-5x** phạm vi/chủ đề, **BR-6x** quy trình nghiệp vụ, **BR-7x** rủi ro, **BR-8x** tiêu chí thành công bổ sung cho phần đích, **BR-9x** yêu cầu nghiệp vụ bổ sung sau audit vòng 1 (nhóm BR-5x đã dùng hết). Bản 2.6 thêm **BR-16, BR-17** (KPI kết quả), **BR-29** (NFR cấp cao), **BR-77…BR-79** (rủi ro), **BR-90…BR-92**. Các FR/NFR bổ sung (FR-10xx…FR-17xx, NFR-0x0 theo nhóm: NFR-01x bảo mật … NFR-06x vận hành, NFR-07x pháp lý — dải thực tế NFR-001…NFR-076) đã được đặc tả và lập vết truy tại SRS mục 5.1; ID mới sau audit vòng 1: FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1208, FR-1701…FR-1705, NFR-018, NFR-019, NFR-035, NFR-076.

---

## 1. Tóm tắt quản lý

Liver Care Platform là nền tảng thông tin y tế của Khoa Gan mật tụy & Ghép gan – Bệnh viện Nhi Đồng 2, quản lý người bệnh suy gan giai đoạn cuối và ghép gan ở hai nhóm tuổi với hai công cụ chấm điểm: nhóm PELD (< 12 tuổi — đề xuất mặc định công thức UNOS 2002 cổ điển, chờ khoa chốt, OQ-037) và nhóm MELD (≥ 12 tuổi, MELD 3.0 — OPTN 2023). V1 là sản phẩm đích hoàn thiện từ prototype hiện có: toàn bộ luồng nghiệp vụ đã được chứng minh trên dữ liệu mẫu sẽ chuyển sang nền tảng thật — backend NestJS với hợp đồng API chuẩn (`/v1`), cơ sở dữ liệu nội địa, xác thực và phân quyền đầy đủ, tải tài liệu an toàn, khám video mã hóa đầu cuối (nền tảng video self-host trong nước) và thông báo đẩy — đồng thời được thiết kế để tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP (mức độ tuân thủ cần pháp chế xác minh qua DPIA — NFR-076).

**Định vị sản phẩm:** công cụ **hỗ trợ theo dõi ngoại trú**, **không thay thế EMR/HIS** của bệnh viện. Đơn thuốc chính thức nằm trên HIS; app chỉ ghi nhận để nhắc uống và theo dõi. Thông tư 13/2025/TT-BYT là tài liệu **tham chiếu khi tích hợp EMR**, không tuyên bố "tuân thủ từ đầu". Tích hợp HIS/LIS/PACS ngoài V1 (mục 4.2). Việc nền tảng có thuộc phần mềm thiết bị y tế (SaMD) hay không **chưa kết luận — cần pháp chế xác minh** (BR-77, OQ-052).

Giá trị chính:

- **Một hồ sơ 6 tab duy nhất** tập trung mọi dữ liệu lâm sàng của người bệnh, dẫn đầu bằng điểm PELD/MELD — bác sĩ ra quyết định nhanh, đúng ngữ cảnh.
- **Tự động phân loại và ưu tiên xử lý**: mỗi báo cáo triệu chứng được xếp `danger` / `caution` / `stable` (sắp xếp danger → caution → stable), kèm hướng dẫn gọi 115 hoặc gọi khoa ngay theo từng nhóm dấu hiệu — giảm bỏ sót dấu hiệu nguy hiểm.
- **AI đọc hồ sơ có kiểm soát**: AI chỉ đọc và trích xuất, nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị trước khi vào hồ sơ; giá trị độ tin cậy < 0,8 được đánh dấu và buộc đối chiếu nguồn trước khi duyệt — giảm công nhập liệu, giữ quyền quyết định cuối cho con người. AI là adapter gọi server OCR nội bộ sẵn có của BV; khi OCR lỗi hoặc không chắc, nhân viên nhập xét nghiệm thủ công (BR-91).
- **Minh bạch tiến trình ghép gan**: gia đình theo dõi tiến độ chuẩn bị (người nhận, người hiến, hồ sơ thiếu) ngay trên app, không phải hỏi lại khoa.
- **Hai mặt sử dụng đúng vai trò**: app di động cho người bệnh/cha mẹ/người chăm sóc (và nhân viên khi đi buồng), web cho điều dưỡng/bác sĩ/trưởng khoa/quản trị.
- **Chủ động về pháp lý dữ liệu sức khỏe**: dữ liệu lưu nội địa, video self-host trong nước có E2EE, payload push không chứa thông tin sức khỏe (PHI), đánh giá chuyển dữ liệu xuyên biên giới cho từng nhà cung cấp nước ngoài.
- **Quản trị minh bạch**: nhật ký audit đầy đủ (cho phép/từ chối), báo cáo và trích xuất CSV phục vụ quản lý khoa.
- **Cảnh báo có người nhận trách nhiệm**: cảnh báo Nguy hiểm phải được xác nhận (ack) và tự leo thang khi quá hạn (FR-1207) — app không thay thế cấp cứu 115.

---

## 2. Bối cảnh và bài toán

### 2.1 Đặc thù của Khoa Gan mật tụy & Ghép gan

Bệnh nhân suy gan giai đoạn cuối (end-stage liver disease) cần theo dõi sát các chỉ số lâm sàng, triệu chứng báo động và tiến trình chuẩn bị ghép gan. Đặc thù của khoa:

- **Hai nhóm tuổi với hai công cụ đánh giá khác nhau:** nhóm PELD (< 12 tuổi) dùng PELD, nhóm MELD (≥ 12 tuổi) dùng MELD 3.0 — cùng một nền tảng phải phục vụ đúng công cụ cho đúng đối tượng.
- **Người bệnh là trẻ em:** người ghi nhận chính là cha mẹ/người chăm sóc; một hồ sơ có thể do nhiều người thân theo dõi, đòi hỏi mô hình liên kết người dùng–bệnh nhân có phân quyền (`PatientLink`).
- **Nhiều nguồn dữ liệu lâm sàng:** triệu chứng chủ quan, xét nghiệm, chẩn đoán hình ảnh, nội soi, đơn thuốc, lịch hẹn — cần tập trung về một hồ sơ thống nhất thay vì rải rác nhiều nơi.
- **Quy trình ghép phức tạp:** chuẩn bị người nhận, đánh giá người hiến, theo dõi biến chứng trong thời gian chờ, đăng ký hệ thống quốc gia, và theo dõi sau ghép.
- **Rủi ro pháp lý về dữ liệu sức khỏe:** Luật Bảo vệ dữ liệu cá nhân (91/2025/QH15) và Nghị định 356/2025/NĐ-CP (thay thế Nghị định 13/2023/NĐ-CP — đã hết hiệu lực từ 01/01/2026; song song còn có Luật Dữ liệu 60/2024/QH15) yêu cầu căn cứ pháp lý trước khi xử lý dữ liệu thật (căn cứ cho khám chữa bệnh có thể khác với sự đồng ý `care` — cần pháp chế xác minh, OQ-026) và sự đồng ý của người bệnh cho các mục đích cần đồng ý — đặc biệt khi xử lý dữ liệu sức khỏe bằng phương tiện tự động (AI), hoặc khi sử dụng nhà cung cấp nước ngoài (đánh giá chuyển dữ liệu xuyên biên giới).

### 2.2 Bài toán nghiệp vụ cần giải

1. Giảm bỏ sót dấu hiệu nguy hiểm bằng phân loại tự động và xếp ưu tiên. *(Baseline: chưa có số liệu hiện trạng — đề xuất cần duyệt.)*
2. Tập trung hồ sơ để bác sĩ ra quyết định nhanh, đúng ngữ cảnh. *(Baseline: chưa có số liệu hiện trạng — đề xuất cần duyệt.)*
3. Minh bạch tiến độ ghép cho gia đình, giảm câu hỏi lặp lại cho khoa. *(Baseline: chưa có số liệu hiện trạng — đề xuất cần duyệt.)*
4. Giảm tải thủ công khi nhập kết quả xét nghiệm (nhờ AI) nhưng vẫn giữ quyền quyết định cuối cho nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng). *(Baseline: chưa có số liệu hiện trạng — đề xuất cần duyệt.)*
5. Tạo nguồn dữ liệu thống nhất phục vụ báo cáo và trích xuất. *(Baseline: chưa có số liệu hiện trạng — đề xuất cần duyệt.)*

### 2.3 Hiện trạng prototype và cơ hội

Tính đến 2026-12-19, prototype đã chứng minh đầy đủ luồng nghiệp vụ trên dữ liệu mẫu: web (bác sĩ/quản trị) và app di động chạy trên mock trong bộ nhớ (`packages/core/src/api.ts` — reset khi tải lại trang, có nút "Giả lập mất mạng" để kiểm thử cuộn lại optimistic); backend NestJS `apps/api` mới có `GET /health`, `GET /patients`, `GET /patients/:id`; chưa có cơ sở dữ liệu thật, xác thực thật, gọi video thật và thông báo đẩy thật; các ngưỡng phân loại triệu chứng là giá trị tạm và màu thẻ phân là xấp xỉ — đều chờ khoa phê duyệt. Kiến trúc đích đã được nghiên cứu và chốt đề xuất tại `docs/02-architecture/TECH-STACK.md`. **Cơ hội:** nhờ monorepo dùng chung một ngôn ngữ TypeScript và thư viện thành phần duy nhất (`@liver-care/ui`), chi phí chuyển prototype thành sản phẩm V1 tập trung vào việc hiện thực lại đúng ngữ nghĩa các hàm mock ở backend — không phải viết lại giao diện. Các điểm prototype còn lệch đặc tả V1 (ví dụ chưa có UI ack/leo thang, app hiển thị triage cục bộ thay vì kết quả server, app chưa có push/local notification, app nhân viên chưa khóa khi rảnh, demo cookie, API scaffold `GET /patients` không xác thực) được theo dõi tại `docs/04-quality/PROTOTYPE-GAPS.md` kèm milestone xử lý.

---

![Sơ đồ ngữ cảnh hệ thống C4 L1 — 5 vai trò người dùng + vận hành IT bệnh viện + 11 hệ thống ngoài (gồm server OCR nội bộ BV qua VPN) + adapter ai-extractor (container riêng) (chi tiết tại docs/02-architecture/ARCHITECTURE.md — HLD phần mềm; kiến trúc triển khai tại docs/02-architecture/DEPLOYMENT.md)](../02-architecture/diagrams/01-system-context.png)

> **Lưu ý sơ đồ:** ảnh PNG trên là bản cũ, đang vẽ lại theo ARCHITECTURE.md (LiveKit self-host trong nước, server OCR nội bộ BV là hệ thống ngoài thứ 11, `ai-extractor` là adapter). Khi ảnh và văn bản lệch, văn bản ARCHITECTURE.md là chuẩn; ảnh phải được render lại trước buổi ký baseline.

## 3. Mục tiêu nghiệp vụ

### 3.1 Mục đích (BR-01 … BR-04)

| ID | Mục đích | KPI / thước đo định lượng | Baseline (hiện trạng) | Mốc đo |
|---|---|---|---|---|
| BR-01 | Cung cấp một nền tảng số duy nhất để **theo dõi, phân loại và quản lý người bệnh cần ghép gan** — nhóm PELD (< 12 tuổi) và nhóm MELD (≥ 12 tuổi) — trong suốt hành trình từ theo dõi ngoại trú, chờ ghép đến sau ghép. | 1 nền tảng duy nhất phục vụ toàn hành trình; 100% người bệnh trong diện quản lý của khoa có hồ sơ trên nền tảng (đề xuất cần duyệt). Cách đo: tỷ lệ = số hồ sơ trên nền tảng / số người bệnh trong danh sách quản lý của khoa (đối chiếu thủ công, ngoài hệ thống). | Chưa có số liệu — khoa cung cấp số người bệnh hiện quản lý, đếm thủ công trong 4 tuần trước go-live (đề xuất cần duyệt). | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-02 | Hai mặt sử dụng: **phía người bệnh / cha mẹ / người chăm sóc** (ứng dụng di động) ghi nhận triệu chứng, cân nặng, uống thuốc, xem kết quả, trao đổi với khoa; **phía bác sĩ / điều dưỡng / trưởng khoa / quản trị** (web) tiếp nhận, phân loại, xử lý và quản lý hồ sơ. | 2 mặt sử dụng (app + web) phục vụ đủ 5 vai trò `caregiver` / `nurse` / `doctor` / `head` / `admin`; kiểm thử chấp nhận: từng vai trò hoàn thành luồng thao tác chính trên đúng mặt sử dụng (app/web). | Prototype mock — chưa đo | Tại kiểm thử chấp nhận (UAT) |
| BR-03 | Hỗ trợ chấm điểm mức độ bệnh: **PELD** (dưới 12 tuổi, công thức UNOS 2002 cổ điển — đề xuất mặc định, chờ khoa chốt OQ-037) và **MELD 3.0** (từ 12 tuổi, OPTN 2023), phục vụ nhận định chuyên môn, không phải quy tắc phân bổ tạng. | 2 công cụ chấm điểm áp dụng đúng theo tuổi (< 12 / ≥ 12); 100% lượt đánh giá lưu kèm loại điểm, mức khẩn và nhận định chuyên môn. | Chưa có dữ liệu thật | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-04 | Hỗ trợ **AI đọc hồ sơ bệnh án** (trích xuất kết quả từ ảnh/PDF bằng **dịch vụ AI trích xuất nội bộ `ai-extractor` — adapter gọi server OCR nội bộ sẵn có của BV, chạy trong mạng BV/nội địa; hợp đồng API, độ chính xác, SLA chờ CNTT BV, OQ-009**; khi OCR lỗi/không chắc: nhập thủ công FR-408) với **nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị** trước khi dữ liệu vào hồ sơ; AI chỉ đọc và trích xuất, không chẩn đoán. | 100% giá trị AI trích xuất ở trạng thái chờ duyệt; 0 giá trị vào hồ sơ khi chưa được duyệt; giới hạn 20 MB/tệp; rate limit dự kiến 30 yêu cầu/người dùng/giờ (đề xuất cần duyệt). | Chức năng mới (chưa dùng dữ liệu thật) | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |

**Nơi thực hiện (đối chiếu `FEATURES.md`)**

| Mục đích | Nơi thực hiện |
|---|---|
| Quản lý người cần ghép gan | Web: `/doctor/patients`, tab Ghép gan; Admin: `/admin` (số bệnh nhân theo từng bước ghép) |
| Cập nhật, quản lý tình hình bệnh | App: Triệu chứng, Cân nặng; Web: `/doctor` (phân loại), Tổng quan hồ sơ |
| Quản lý hồ sơ bệnh án | Web: hồ sơ 6 tab (`/doctor/patients/[id]`) |
| AI đọc hồ sơ bệnh án | Prototype: `POST /api/ai/trich-xuat` (đã bỏ SDK AI nước ngoài — gọi server OCR nội bộ qua `OCR_SERVICE_URL`, không cấu hình → 503; cookie demo chỉ là cơ chế prototype, không dùng cho production); bản đích: sau khi tài liệu scan virus sạch và có đồng ý `aiReading`, worker (danh tính dịch vụ) tự tạo job gọi **ai-extractor (adapter server OCR nội bộ của BV)** qua endpoint NestJS dưới tiền tố `/v1` — tên route chính xác chốt theo OQ-008. Nhân viên có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt tại `/doctor/review/[id]` hoặc tab Kết quả |
| Telehealth | Tin nhắn có ảnh (app, `/doctor/messages`); đặt lịch khám video (app) và phòng khám video (`/doctor/appointments/[id]`) |

### 3.2 Mục tiêu đo lường (BR-10 … BR-15)

| ID | Mục tiêu | Thước đo dự kiến / KPI | Baseline (hiện trạng) | Mốc đo |
|---|---|---|---|---|
| BR-10 | Mọi báo cáo triệu chứng nguy hiểm được phân loại và đưa lên đầu hàng chờ xử lý | 100% báo cáo "Nguy hiểm" xếp đầu hàng chờ `/doctor` (sắp xếp danger → caution → stable); số "Nguy hiểm" chưa xử lý hiển thị nổi bật trên `/doctor` và thanh điều hướng | Chưa đo (mock) | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-11 | Một hồ sơ bệnh án duy nhất, 6 tab, cho mọi dữ liệu lâm sàng | 6/6 tab hiển thị đúng tại `/doctor/patients/[id]?tab=…`; điểm PELD/MELD là số liệu dẫn đầu tab Tổng quan | Chưa đo (mock) | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-12 | Gia đình chủ động ghi nhận hằng ngày và nhận cảnh báo kịp thời | 100% lượt ghi nhận hằng ngày (triệu chứng/cân nặng/thuốc) lưu được trên app; báo cáo `noSymptoms` lưu ổn định nhưng **không** vào hàng chờ | Chưa đo (mock) | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-13 | AI giảm công nhập liệu kết quả xét nghiệm nhưng nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) giữ quyền quyết định cuối | 100% giá trị AI ở trạng thái chờ duyệt tại `/doctor/review` / tab Kết quả; giá trị confidence < 0,8 được đánh dấu đối chiếu nguồn | Chưa có dữ liệu thật | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-14 | Minh bạch tiến trình ghép gan cho gia đình và khoa | 100% bước ghép có trạng thái (`done`/`active`/`todo`) và danh sách hồ sơ thiếu; gia đình xem được tiến độ tại Hồ sơ › Ghép gan (app) và tab Ghép gan › Quy trình / Người hiến (web) | Chưa đo (mock) | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-15 | Báo cáo, trích xuất nhanh phục vụ quản lý khoa | Xuất CSV thành công tại `/admin` bởi người có quyền `report:export` (head); khi chọn xuất số điện thoại phải hiện cảnh báo quyền riêng tư | Chưa đo (mock) | Sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-16 | Rút ngắn thời gian phản hồi cảnh báo Nguy hiểm (KPI kết quả) | Thời gian từ lúc nộp báo cáo Nguy hiểm đến lúc nhân viên xác nhận (ack — FR-1207): trung vị và P90, tách trong/ngoài giờ trực; nguồn: sự kiện audit trong hệ thống | Chưa có số liệu — đo trong thí điểm (M8) trước khi đặt chỉ tiêu; chỉ tiêu chờ khoa + BGĐ chốt (OQ-032) | Thí điểm (M8); sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |
| BR-17 | Mọi cảnh báo Nguy hiểm được xác nhận trong thời hạn T (KPI kết quả) | Tỉ lệ cảnh báo Nguy hiểm được ack trong T phút; số lượt leo thang theo từng cấp (T chờ khoa + BGĐ chốt) | Chưa có số liệu — đo trong thí điểm (M8) | Thí điểm (M8); sau go-live 1 tháng và 3 tháng (đề xuất cần duyệt) |

> **Kế hoạch đo baseline:** BR-10…BR-15 chủ yếu kiểm chứng chức năng; BR-16/BR-17 và BR-43 là KPI kết quả. Baseline của mọi KPI kết quả (BR-16, BR-17, BR-43) đo ngay khi có dữ liệu thí điểm (M8), không đợi "4 tuần trước go-live" (đề xuất, chờ khoa + PO, OQ-054). Các KPI kết quả khác (tỉ lệ ngày có ghi nhận, tỉ lệ ghi liều, thời gian nhập xét nghiệm/tài liệu) — đề xuất, chờ khoa + PO chốt chỉ tiêu (OQ-054). Analytics sản phẩm không chứa PHI.

---

## 4. Phạm vi

### 4.1 Trong phạm vi

#### 4.1.1 Phía người bệnh / cha mẹ / người chăm sóc (ứng dụng di động)

| Chức năng | Màn hình | Ghi chú |
|---|---|---|
| Hồ sơ hành chính, liên hệ | Hồ sơ › Thông tin hành chính | — |
| Tiền sử: xuất huyết tiêu hóa, nội soi, nhiễm trùng đường mật, nhập viện nặng | Hồ sơ › Tiền sử | — |
| Ghi triệu chứng: sốt, vàng da, ngứa, nôn ói, đau/chướng bụng, phù, xuất huyết tiêu hóa, lơ mơ, lú lẫn, khó thở, quên thuốc chống thải ghép (sau ghép), màu phân, lượng nước tiểu — đủ 17 khóa `SymptomKey`, xem SRS Phụ lục 6.4 | Tab Triệu chứng (`/patient/symptoms`) | Thẻ màu phân chỉ hiện cho trẻ em (trẻ em không có khóa `phanBac` riêng); `luLan` ẩn với trẻ < 36 tháng; lựa chọn `noSymptoms` chỉ hiện với nhóm ≥ 12 tuổi |
| Cân nặng, chiều cao, ăn uống, dinh dưỡng | Hồ sơ › Cân nặng và dinh dưỡng | — |
| Thuốc, liều dùng, lịch uống | Tab Thuốc | — |
| Tải lên và xem xét nghiệm, siêu âm, nội soi, hướng điều trị tiếp | Hồ sơ › Kết quả | Kết luận của bác sĩ hiện sau khi duyệt |
| Dấu hiệu nguy hiểm, liên hệ bệnh viện/cấp cứu | Hồ sơ › Khi khẩn cấp | Khi triệu chứng xếp Nguy hiểm: hiện khung khẩn cấp nổi bật kèm nút mở màn Khi khẩn cấp và nút gọi 115/khoa (FR-206) |
| Gửi câu hỏi, triệu chứng, hình ảnh | Tab Tin nhắn | — |
| Đăng ký nghe tư vấn ghép gan | Hồ sơ › Ghép gan | — |
| Theo dõi tiến độ tư vấn, chuẩn bị ghép (người nhận, người hiến, hồ sơ thiếu) | Hồ sơ › Ghép gan | — |
| Tài liệu: dinh dưỡng, chăm sóc tại nhà | Hồ sơ › Tài liệu | Chỉ hiển thị bài viết đã duyệt (có ngày duyệt) — FR-208 (SRS) |
| Quản lý người thân và liên kết hồ sơ (thêm, xác minh, thu hồi) | Hồ sơ › Gia đình | Căn cứ liên kết + mức `full`/`view`; xem FR-1501…FR-1506 (SRS) |
| Quản lý quyền riêng tư và đồng ý (`care`/`aiReading`) | Hồ sơ › Quyền riêng tư | Xem FR-1601…FR-1604 (SRS) |
| Xem và đặt lịch hẹn | Hồ sơ › Lịch hẹn | — |
| Nhận thông báo khi đổi/ngừng thuốc và khi khoa đã xem báo cáo | Thông báo đẩy / app | FR-1208 (Should) — payload không chứa PHI |

> Trải nghiệm người bệnh có "lớp an tâm" (wellness layer): tóm tắt hôm nay từ dữ liệu thật (lịch hẹn kế tiếp, số liều còn lại), lựa chọn "Hôm nay không có dấu hiệu bất thường" **chỉ cho nhóm không phải trẻ em** (nhóm MELD, ≥ 12 tuổi — theo `isChild` trong code; trẻ em dùng thẻ màu phân; mở `noSymptoms` cho trẻ em chờ khoa duyệt mẫu), và cảnh báo phân bạc màu thay thế màn mở đầu ở trẻ em. Đặc tả chi tiết (AC) tại SRS: FR-207 (lớp an tâm — hạ **Should**, mục 6.0), FR-208 (màn Tài liệu — bài viết chỉ hiển thị khi đã duyệt nội dung, có ngày duyệt).
>
> Ghi chú: nhắc thuốc cục bộ chạy cả khi offline (Must). Ghi nhận offline + đồng bộ đầy đủ (cân nặng, tin nhắn…) là **Won't** cho V1; riêng hàng đợi offline cho **báo cáo triệu chứng + ghi liều** (hiện rõ "chưa gửi"; kết quả phân loại trên máy chỉ là tạm, đánh dấu "chờ xác nhận" — FR-209) là đề xuất **Should**, chờ khoa xác nhận (OQ-021; NFR-033, SRS).

#### 4.1.2 Phía bác sĩ / nhân viên y tế (web; app cho điều dưỡng, bác sĩ khi đi buồng)

| Chức năng | Màn hình / route |
|---|---|
| Hồ sơ bệnh: hành chính, bệnh sử, tiền căn, khám lâm sàng, xét nghiệm, chẩn đoán hình ảnh, nội soi, điều trị | Hồ sơ `/doctor/patients/[id]`: tab Bệnh sử và khám, Kết quả, Điều trị |
| Biểu đồ diễn tiến: bilirubin, men gan, GGT, albumin, INR, công thức máu, chức năng thận, dinh dưỡng | Tab Kết quả (chọn chỉ số); Tổng quan (điểm PELD/MELD, cân nặng) |
| Tiếp nhận và phân loại triệu chứng | `/doctor` (Cần xử lý) |
| Quản lý cảnh báo bất thường | `/doctor`; số Nguy hiểm trên thanh điều hướng |
| Chẩn đoán, kế hoạch điều trị, đơn thuốc, đổi thuốc, lịch tái khám | Tab Bệnh sử và khám (chẩn đoán, kế hoạch); tab Điều trị (kê, đổi liều, ngừng thuốc, hẹn lịch) |
| Đánh giá mức độ, lưu PELD/MELD và nhận định chuyên môn | Tab Ghép gan › Đánh giá mức độ |
| Quy trình người nhận và người hiến: các bước, kết quả, lịch hẹn, hồ sơ thiếu, đăng ký hệ thống quốc gia | Tab Ghép gan › Quy trình, Người hiến |
| Quản lý trong thời gian chờ ghép: xét nghiệm, biến chứng, tái khám | Tab Ghép gan › Biến chứng; tab Điều trị › Lịch |
| Trao đổi với gia đình qua kênh có phân quyền | Tab Trao đổi, `/doctor/messages` |
| AI đọc hồ sơ bệnh án (trích xuất, nhân viên có quyền `document:approve` — bác sĩ, điều dưỡng — duyệt) | Prototype `POST /api/ai/trich-xuat` (gọi server OCR nội bộ qua `OCR_SERVICE_URL`); duyệt tại `/doctor/review`, `/doctor/review/[id]` hoặc tab Kết quả; bản đích: worker (danh tính dịch vụ, sau scan virus sạch + đồng ý `aiReading`) gọi ai-extractor (adapter server OCR nội bộ của BV) qua endpoint NestJS dưới `/v1` (tên route chính xác chốt theo OQ-008) |
| Thống kê, trích xuất báo cáo | `/admin` (xuất CSV bởi người có quyền `report:export` — `head`; tùy chọn xuất nâng cao kèm cảnh báo quyền riêng tư khi chọn số điện thoại đã triển khai trong prototype — FR-905) |
| Quản lý nhân sự, nhóm điều trị, vai trò | `/admin/staff` |
| Tạo hồ sơ người bệnh, nhập danh sách người bệnh hiện có (CSV), cấp mã hồ sơ cho gia đình (FR-109) | Web (route xác định trong SRS) |
| Nhập xét nghiệm thủ công (FR-408), chuẩn hóa đơn vị và kiểm tra miền hợp lý (FR-409) | Tab Kết quả |
| Xác nhận (ack) cảnh báo Nguy hiểm và leo thang khi quá hạn (FR-1207) | `/doctor`; app nhân viên (FR-1702) |
| App nhân viên mobile: danh sách người bệnh theo nhóm, cảnh báo + ack, tin nhắn, lịch hẹn, quét mã liên kết/xác minh (FR-1701…FR-1705) | App `/staff/*` |

#### 4.1.3 Phạm vi đích V1 bổ sung (hiện chưa triển khai — xem mục 13)

| Nhóm | Phạm vi đích V1 |
|---|---|
| Xác thực & phân quyền | Backend thật NestJS: JWT access 15 phút + refresh rotation; mật khẩu argon2id; MFA TOTP cho nhân viên; OTP SMS cho người bệnh; mời nhân viên qua lời mời dùng một lần (72 giờ); khóa tài khoản 5 lần sai/15 phút (lần khóa tự động thứ 3 trong 24 giờ chỉ admin mở); phân quyền `can()`/`PERMS` với phạm vi `teamId` đẩy xuống câu truy vấn; break-glass có lý do, thời hạn, rà soát, **không** gồm `consent:manage`/`link:manage`; `admin` mời tài khoản lâm sàng / gán nhóm / reset MFA cần `head` phê duyệt (hai người — `staff:approve`) |
| Hợp đồng API | Package `@liver-care/contracts` (zod) là nguồn chân lý duy nhất cho fe/be/mobile; prefix `/v1` (trừ `/health`); envelope lỗi duy nhất `{statusCode, message, error, code, details?}` (`code` máy đọc được, ví dụ `AUTH_REQUIRED`, `CONSENT_REQUIRED` — ADR-010); pagination page-based; ngày giờ ISO 8601; camelCase; contract-first — diff `openapi.json` là điểm hội tụ review; contract test parse response bằng đúng schema |
| Tải tài liệu (upload) | Presigned POST 60 giây (policy giới hạn dung lượng) cả 3 phía (VNG vStorage ở production / MinIO ở dev); MIME allowlist + server kiểm tra nội dung tệp sau upload, tên tệp UUID, bucket private, scan virus trước khi vào hàng đợi AI; tài liệu chưa scan sạch không xem/tải được; tạo tài liệu không cần đồng ý `aiReading` (đồng ý chỉ là cổng cho bước AI) |
| Gọi video | **Should — chưa quyết định có làm hay không (OQ-107).** Nếu làm: **nền tảng video self-host trong nước ngay từ V1** (VM cloud VN ở phương án A, on-prem ở phương án B) kèm TURN tự host — không dùng dịch vụ video thuê ngoài; nhà cung cấp chính thức chưa chọn (OQ-107), video không thuộc danh sách chuyển dữ liệu xuyên biên giới; token phòng họp cấp theo lịch hẹn và quyền `video:join`; lộ trình P0 (demo hiện tại) → P1 (1:1 E2EE, V1) → P2 (hội chẩn/ghi hình có đồng ý, bản ghi lưu MinIO/vStorage nội địa); thiết kế phân phối khóa E2EE chốt theo OQ-029 (chưa chứng minh "server chỉ thấy ciphertext"); fallback khi sự cố: khám trực tiếp hoặc gọi điện thoại |
| Thông báo đẩy | Mobile: `expo-notifications` + Expo Push Service (đi qua FCM/APNs); Web: Web Push tự host (VAPID + service worker, đi qua push service của trình duyệt) — Should (mục 6.0); payload **không chứa PHI** (cảnh báo cho nhân viên là thông báo hiển thị với nội dung chung đã duyệt); worker gửi qua hàng đợi BullMQ (API không gửi trực tiếp), sự kiện cảnh báo/thông báo không mất nhờ transactional outbox (NFR-035); kênh dự phòng SMS/Zalo ZNS cho cảnh báo "Nguy hiểm" (kích hoạt khi push không khả dụng **hoặc** cảnh báo chưa ack sau T phút — FR-1206) — Should, nâng thành Must khi chốt nhà cung cấp; trước đó điều dưỡng trực gọi điện thủ công (iOS Safari chỉ nhận push khi PWA cài màn hình chính) |
| Dữ liệu & hạ tầng | PostgreSQL 18 nội địa (VNG vDB / FPT Cloud / self-host) + Drizzle 0.45 (+ drizzle-zod); hàng đợi BullMQ 6.9 + Redis/Valkey 8 (dự phòng khi mất Redis: chuyển thủ công theo runbook — ADR-008; spike xác minh backend PostgreSQL ở M1); observability nestjs-pino (không log dữ liệu lâm sàng) |

| Bảo mật di động | Theo OWASP MASVS (L1 tối thiểu; L2 cho dữ liệu sức khỏe — đề xuất): SecureStore, khóa app khi ở nền > 5 phút, ẩn nội dung nhạy cảm trên thông báo màn hình khóa (NFR-019) |

> Các nhóm phạm vi đích trên được đặc tả thành yêu cầu nghiệp vụ tại mục 6 (BR-55, BR-59, BR-90…BR-92) và mục 7 (NFR cấp cao, BR-29).

### 4.2 Ngoài phạm vi V1 (MVP+)

| ID hoãn | Hạng mục | Lý do / giai đoạn dự kiến |
|---|---|---|
| DEF-01 | Hội chẩn nhiều bên và ghi hình cuộc gọi (có đồng ý; bản ghi lưu MinIO/vStorage nội địa) | Lộ trình video P2 — sau V1 |
| DEF-02 | ~~Self-host LiveKit nội địa~~ | **Đã chuyển vào V1** (quyết định 2026-12-22): LiveKit self-host trong nước từ V1 — giữ ID để truy vết |
| DEF-03 | Kênh email | Được ghi nhận là kênh tương lai (interface `Notifier`); chưa có yêu cầu nghiệp vụ cho V1 |
| DEF-04 | Tracing phân tán (OpenTelemetry) | Tương lai, chưa cần cho V1 |
| DEF-05 | Sử dụng dữ liệu cho nghiên cứu | Mô hình đã có loại đồng ý `research`; chưa có yêu cầu nghiệp vụ cụ thể cho V1 — chờ khoa xác nhận |
| DEF-06 | Tích hợp HIS/LIS/PACS/EMR | **Ngoài phạm vi V1** — lý do: V1 là công cụ hỗ trợ theo dõi ngoại trú chạy bên cạnh HIS/EMR, chưa khảo sát giao diện HIS/LIS/PACS của BV; V1 dùng OCR + nhập tay (BR-91). Lộ trình **V1.1 ưu tiên nhập xét nghiệm một chiều từ LIS** (và định danh người bệnh từ HIS) — chờ CNTT BV khảo sát (OQ-057); nếu phát sinh giữa chừng phải đánh giá lại tác động lên mô hình dữ liệu (SRS mục 4) và quy trình contract-first |

### 4.3 Ranh giới giai đoạn

| Giai đoạn | Mô tả |
|---|---|
| Hiện tại (prototype) | Toàn bộ nghiệp vụ chạy trên mock trong bộ nhớ; phòng video chỉ hiện camera bác sĩ + trạng thái chờ; backend chỉ có 3 endpoint đọc; không dùng cho dữ liệu thật. |
| **V1 (sản phẩm đích)** | Backend/DB thật với hợp đồng `/v1`; xác thực & phân quyền thật; tiếp nhận người bệnh; nhập xét nghiệm thủ công + AI OCR nội bộ; xác nhận/leo thang cảnh báo Nguy hiểm; upload presigned; khám video 1:1 E2EE (P1, self-host trong nước); push thật + kênh dự phòng; hoàn tất phê duyệt lâm sàng và điều kiện pháp lý trước khi dùng dữ liệu thật. Triển khai qua M7 (UAT + ký duyệt lâm sàng) → M8 (thí điểm) → M9 (go-live) — mục 13.2. |
| Sau V1 (MVP+) | V1.1: tích hợp LIS (ưu tiên). Sau đó: hội chẩn/ghi hình (P2), kênh email, tracing, các mở rộng theo nhu cầu khoa. |

> Ánh xạ trục lộ trình: pha video P1 = V1, P2 = sau V1; các mốc M1…M9 (mục 13.2) là kế hoạch thực hiện V1; phương án hạ tầng A/B/C xem `docs/02-architecture/DEPLOYMENT.md`.

---

## 5. Đối tượng và vai trò

### 5.1 Bảng vai trò

| Vai trò (`Role`) | Trách nhiệm chính | Mặt sử dụng chính |
|---|---|---|
| Người bệnh / cha mẹ / người chăm sóc (`caregiver`) | Ghi triệu chứng, cân nặng, uống thuốc; xem kết quả và hướng điều trị; trao đổi; theo dõi tiến độ ghép | Ứng dụng di động |
| Điều dưỡng (`nurse`) | Tiếp nhận và phân loại triệu chứng, cập nhật điều trị, theo dõi liều thuốc, duyệt kết quả AI (`document:approve`), trao đổi với gia đình | Web; app khi đi buồng |
| Bác sĩ (`doctor`) | Chẩn đoán, kế hoạch điều trị, đơn thuốc, đánh giá PELD/MELD, duyệt kết quả AI, quyết định quy trình ghép | Web; app khi đi buồng |
| Trưởng khoa (`head`) | Giám sát cảnh báo, cấp cuối của chuỗi leo thang (FR-1207), rà soát mọi break-glass trong 72 giờ (`access:review`; đề xuất; không tự dùng break-glass), phê duyệt thao tác nhạy cảm của `admin` trên tài khoản lâm sàng (mời tài khoản lâm sàng, gán nhóm, reset MFA — `staff:approve`), duyệt phiên bản bộ luật triage đã được khoa ký (`ruleset:approve`, FR-209), xuất CSV, báo cáo; phê duyệt ngưỡng/nội dung lâm sàng (buổi ký duyệt) vẫn là quy trình ngoài hệ thống | Web |
| Quản trị (`admin`) | Quản lý nhân sự, nhóm điều trị, vai trò, nhật ký audit, xem báo cáo tổng quan; mời tài khoản lâm sàng / gán nhóm / reset MFA cần `head` phê duyệt; không truy cập dữ liệu lâm sàng, không xuất CSV | Web |

> **Persona người bệnh** (BV nhi — nhóm ≥ 12 tuổi phần lớn là vị thành niên): (1) cha mẹ/người chăm sóc trẻ < 12 tuổi; (2) cha mẹ + người bệnh vị thành niên 12–17 tuổi — ai thao tác app, vị thành niên có tài khoản riêng hay không: chờ khoa + pháp chế (OQ-019); (3) người bệnh thành niên (≥ 18, căn cứ `self`) nếu khoa còn theo dõi chuyển tiếp — chờ khoa.
>
> **Vai trò ngoài hệ thống:** **Trưởng khoa** (hoặc người được ủy quyền) — giữ hazard log (`docs/04-quality/HAZARD-LOG.md`), ký bộ ca kiểm thử lâm sàng và xác nhận an toàn lâm sàng trước M7 và trước M8 (thí điểm dùng dữ liệu thật).

### 5.2 Ma trận quyền cấp cao (căn cứ SRS Phụ lục 6.7 — bảng quyền đích; prototype `packages/core/src/access.ts` — `can()` / `PERMS` / `grants`)

| Nhóm chức năng | `caregiver` | `nurse` | `doctor` | `head` | `admin` |
|---|---|---|---|---|---|
| Xem hồ sơ người bệnh (`record:read`) | Xem (hồ sơ có `PatientLink` hoạt động) | Xem (nhóm điều trị) | Xem (nhóm điều trị) | Xem (toàn khoa) | — |
| Xem ghi chú lâm sàng (`note:read`) | — | Xem | Xem | Xem | — |
| Sửa hồ sơ lâm sàng (`record:edit`) | — | Ghi | Ghi | Ghi | — |
| Sửa thông tin (`profile:edit`) | Ghi (hồ sơ liên kết) | Ghi | Ghi | Ghi | — |
| Ghi báo cáo triệu chứng (`symptom:report`) | Ghi | — | — | — | — |
| Tiếp nhận, duyệt triệu chứng (`symptom:review`) | — | Duyệt | Duyệt | Duyệt | — |
| Ghi nhận liều đã uống (`med:log`) | Ghi | — | — | — | — |
| Kê đơn, đổi liều, ngừng thuốc (`med:prescribe`) | — | — | Ghi | Ghi | — |
| Tải tài liệu (`document:upload`) | Ghi | Ghi | Ghi | Ghi | — |
| Duyệt kết quả AI (`document:approve`) | — | Duyệt (quyết định phân quyền đã ghi nhận; audit lưu người duyệt) | Duyệt | Duyệt | — |
| Đánh giá PELD/MELD (`assessment:write`) | — | — | Ghi | Ghi | — |
| Quy trình ghép (`transplant:edit`) | — | Ghi | Ghi | Ghi | — |
| Lịch hẹn (`appointment:request` / `appointment:manage`) | Đặt | Quản lý | Quản lý | Quản lý | — |
| Tham gia phòng video (`video:join`) | Tham gia | Tham gia | Tham gia | Tham gia | — |
| Tin nhắn (`message:send`) | Gửi | Gửi | Gửi | Gửi | — |
| Liên kết người thân (`link:manage` chủ thể; `link:record` nhân viên) | Quản lý (owner-only) | Ghi nhận theo quyết định chủ thể (đối chiếu giấy tờ) | Ghi nhận theo quyết định chủ thể (đối chiếu giấy tờ) | Ghi nhận theo quyết định chủ thể (đối chiếu giấy tờ) | — |
| Đồng ý (`consent:manage` chủ thể; `consent:record` nhân viên) | Quản lý (owner-only) | Ghi nhận theo quyết định chủ thể (đối chiếu giấy tờ) | Ghi nhận theo quyết định chủ thể (đối chiếu giấy tờ) | Ghi nhận theo quyết định chủ thể (đối chiếu giấy tờ) | — |
| Truy cập khẩn cấp ngoài nhóm (`access:breakGlass`) | — | Có | Có | — | — |
| Rà soát lượt break-glass (`access:review`) | — | — | — | Có | — |
| Phân bệnh nhân về nhóm (`patient:assign`) | — | — | — | Có | — |
| Tạo hồ sơ người bệnh, nhập CSV, cấp mã hồ sơ (`patient:create` — FR-109) | — | Có | Có | Có | — |
| Xác nhận (ack) cảnh báo Nguy hiểm (`alert:ack` — FR-1207, FR-1702) | — | Có (nhóm điều trị) | Có (nhóm điều trị) | Có | — |
| Duyệt phiên bản bộ luật triage (`ruleset:approve` — FR-209) | — | — | — | Có | — |
| Phê duyệt thao tác admin trên tài khoản lâm sàng (`staff:approve`) | — | — | — | Có | — |
| Báo cáo (`report:view` / `report:export`) | — | — | — | Xem / Xuất | Xem |
| Nhân sự (`user:read` / `user:manage`) | — | — | — | Xem | Quản lý |
| Tài khoản & nhóm điều trị (`account:manage`, `team:manage`) | — | — | — | — | Quản lý |
| Nhật ký audit (`audit:read`) | — | — | — | Xem | Xem |
| Đăng ký tư vấn ghép (`consult:request`) | Có | — | — | — | — |

> Ghi chú: quyền của `caregiver` chỉ có hiệu lực trên hồ sơ có `PatientLink` trạng thái hoạt động; liên kết mức `view` chỉ được các quyền xem (`record:read`, `video:join`); liên kết theo căn cứ `authorised` không được `link:manage`/`consent:manage` — chỉ người bệnh đã thành niên / người giám hộ / người đại diện pháp lý quyết định ai được xem hồ sơ. Nhân viên (`nurse`/`doctor`/`head`) được **thao tác ghi nhận** liên kết/đồng ý với căn cứ `staff` kèm `verifiedBy` sau khi đối chiếu giấy tờ; quyết định cuối thuộc chủ thể dữ liệu. Bản đích V1 (quyết định 2026-12-22): quyền break-glass **không** bao gồm `consent:manage`/`link:manage`; grant đã thu hồi hoặc hết hạn không có hiệu lực; `can()` trả `false` cho quyền gắn người bệnh khi không xác định được người bệnh (FR-1006). Tổng số quyền: **33** (`PERMS`), gồm 5 quyền bổ sung ở bản 2.7: `patient:create`, `alert:ack`, `ruleset:approve`, `staff:approve`, `access:review`. Chuẩn của bản đích là SRS Phụ lục 6.7; code hiện tại là prototype, mọi sai lệch ghi tại `docs/04-quality/PROTOTYPE-GAPS.md`. Chi tiết ma trận quyền và phạm vi: **SRS mục 3 và Phụ lục 6.7**; mã nguồn (`authPolicy` trong `packages/core`) phải dùng đúng các bảng này (bảng trên chỉ là mức cao cấp).

### 5.3 Phạm vi truy cập hồ sơ

Nhân viên chỉ xem/ghi hồ sơ thuộc nhóm điều trị được phân công (`teamId`); truy cập ngoài nhóm (cấp cứu) qua cơ chế cấp quyền khẩn cấp có lý do, thời hạn và được rà soát (`AccessGrant` — break-glass; `head` rà soát mọi lượt trong 72 giờ — đề xuất; giới hạn số lần/ngày — đề xuất, chờ khoa chốt, OQ-045). `head` xem được toàn khoa; `admin` **không truy cập dữ liệu lâm sàng** — chỉ thấy: tài khoản (số điện thoại, trạng thái, lần đăng nhập) qua `account:manage`, số liệu tổng hợp qua `report:view`, nhật ký qua `audit:read`; `admin` không xuất CSV (403); `admin` mời tài khoản lâm sàng, gán nhóm điều trị hoặc reset MFA phải được `head` phê duyệt (nguyên tắc hai người) để không tự cấp quyền lâm sàng gián tiếp. Ở backend đích, kiểm tra quyền chạy trên mọi endpoint trừ danh sách công khai (`/health`, đăng nhập, gửi/xác minh OTP, kích hoạt lời mời) và phạm vi được đẩy xuống chính câu truy vấn dữ liệu.

---

## 6. Yêu cầu nghiệp vụ chi tiết

> Tổ chức theo nhóm chủ đề. Tiêu chí chấp nhận ở mức **nghiệp vụ, kiểm chứng được** — không trùng với đặc tả FR chi tiết tại SRS mục 3. ID mới theo nhóm BR-5x (chủ đề) và BR-9x (bổ sung sau audit vòng 1); các mục đích/mục tiêu tương ứng vẫn là BR-01…BR-04, BR-10…BR-17.

### 6.0 Phân tầng MoSCoW V1 (audit vòng 1)

> Mục tiêu: Must chỉ gồm phần lõi để còn có cái để cắt khi trễ tiến độ. AI OCR giữ **Must** theo quyết định 2026-12-22; video là **Should** theo quyết định của chủ dự án 2026-12-24 (OQ-107). Phân tầng do PO đề xuất, **chờ khoa duyệt** (OQ-004); FR chi tiết cập nhật tại SRS.

| Hạng mục | Trước | V1 (đề xuất) | Ghi chú |
|---|---|---|---|
| AI trích xuất qua server OCR nội bộ (BR-53) | Must | **Must** | Rủi ro go-live (BR-78); dự phòng nhập tay FR-408 (Must) |
| Video P1 self-host trong nước (BR-55) | Must | **Should** | Chưa quyết định có làm hay không (OQ-107); thay bằng khám trực tiếp/gọi điện |
| Tạo hồ sơ người bệnh (FR-109), nhập xét nghiệm thủ công + chuẩn hóa (FR-408, FR-409), triage server + phiên bản luật (FR-209), ack + leo thang (FR-1207) | — | **Must** | Mới sau audit |
| Thông báo cho gia đình đổi/ngừng thuốc, khoa đã xem (FR-1208) | — | **Should** | Mới sau audit |
| App nhân viên mobile `/staff/*` (FR-1701, FR-1703…FR-1705) | Trong phạm vi, chưa có FR | **Should** (FR-1702 cảnh báo + ack: **Must**) | BR-92 |
| Web Push tự host (FR-1202) | Must | **Should** | Web dùng badge/âm báo in-app |
| Màn ma trận vai trò/quyền `/admin/roles` (FR-906) | Must | **Could** | Thông tin tĩnh |
| Xuất CSV nâng cao chọn cột (FR-905 phần nâng cao) | Must | **Could** | Giữ CSV cơ bản + cảnh báo số điện thoại (Must) |
| Lớp an tâm "tóm tắt hôm nay" (FR-207) | Must | **Should** | Không chặn giá trị lõi |
| Quản lý người hiến chi tiết (FR-802 bước đã/chưa) | Must | **Should** | V1 tối thiểu trạng thái người hiến |
| Ghi offline + đồng bộ đầy đủ (NFR-033) | Có điều kiện | **Won't** cho V1, trừ hàng đợi offline báo cáo triệu chứng + ghi liều (Should — chờ khoa, OQ-021) | Chi phí kiến trúc cao |
| Kênh dự phòng SMS/Zalo cho cảnh báo Nguy hiểm (FR-1206) | Should | **Should** — nâng Must khi chốt nhà cung cấp | Trước đó: điều dưỡng trực gọi điện + leo thang FR-1207 |
| Đồng ý `research` | Mâu thuẫn tài liệu | **Won't** cho V1 | DEF-05 |

### 6.1 BR-50 — Theo dõi hằng ngày và phân loại triệu chứng (triage)

**Mô tả nghiệp vụ:** người chăm sóc ghi nhận hằng ngày trên app (17 khóa triệu chứng `SymptomKey`, nhiệt độ, màu phân cho trẻ em, lượng nước tiểu, ăn uống, ghi chú, ảnh). Hệ thống phân loại từng báo cáo thành `danger` / `caution` / `stable` bằng luật ưu tiên lâm sàng (sắp xếp danger → caution → stable) và đưa báo cáo nguy hiểm lên đầu hàng chờ của nhân viên y tế. Kết quả phân loại chỉ hỗ trợ ưu tiên xử lý, không phải chẩn đoán và không thay thế đánh giá lâm sàng.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `caregiver` (được phản hồi kịp thời, an tâm); `nurse`/`doctor` (không bỏ sót dấu hiệu báo động); `head` (giám sát cảnh báo chưa xử lý) |
| Tiêu chí chấp nhận | 1. 100% báo cáo có triệu chứng được phân loại tự động theo ngưỡng đã được khoa phê duyệt và hiển thị đúng thứ tự ưu tiên. 2. Báo cáo chứa dấu hiệu 115 (xuất huyết tiêu hóa, lơ mơ, lú lẫn, khó thở — các khóa `xuatHuyet`/`lomo`/`luLan`/`khoTho`, xem SRS Phụ lục 6.4) hiển thị hướng dẫn **gọi 115**; dấu hiệu nguy hiểm còn lại (phân bạc màu thẻ 1–3 hoặc khóa `phanBac` — hiện xếp `danger` bất kể thẻ; sốt ≥ 38,5 °C; gần như không tiểu; quên thuốc chống thải ghép — chỉ khi người chăm sóc tự báo trong báo cáo triệu chứng, `DoseLog` không tự kích hoạt) hiển thị hướng dẫn **gọi khoa ngay**. Hành vi hiện tại `dauBung`/`ngua` báo đơn lẻ → `stable` — **cần khoa duyệt**: đề xuất `dauBung` ≥ `caution`, cân nhắc ngưỡng sốt 38,0 °C cho trẻ sau Kasai/ức chế miễn dịch (đề xuất, chờ khoa chốt — danh sách ký duyệt BR-33/BR-71). 3. Báo cáo "không có triệu chứng hôm nay" (`noSymptoms` — chỉ nhóm ≥ 12 tuổi) được lưu ổn định trong hồ sơ và **không** xuất hiện trong hàng chờ phân loại, không tính vào số cảnh báo chưa xử lý. 4. Số báo cáo "Nguy hiểm" chưa xử lý hiển thị nổi bật trên `/doctor` và thanh điều hướng; khi báo cáo xếp Nguy hiểm, app hiện khung khẩn cấp nổi bật kèm nút mở màn Khi khẩn cấp và nút gọi 115/khoa. 5. Mức phân loại tính ở **server là chuẩn** và lưu `severity` + `rulesetVersion` cùng báo cáo tại thời điểm nộp; bộ luật triage là cấu hình có phiên bản (đổi ngưỡng đã ký duyệt không cần phát hành app); offline chỉ hiện kết quả tạm "chờ xác nhận" (FR-209). 6. Mỗi cảnh báo Nguy hiểm phải được nhân viên xác nhận (ack); quá T phút chưa ack thì tự leo thang theo chuỗi cấu hình (người phụ trách → bác sĩ trực → trưởng khoa), ghi audit; cảnh báo "chưa xử lý" đi chuỗi lâm sàng, không gửi kênh giám sát IT (FR-1207 — T, lịch trực, chủ sở hữu ngoài giờ chờ khoa + BGĐ chốt, OQ-032). 7. App ghi rõ "app không thay thế cấp cứu — khi nguy hiểm gọi 115/khoa"; mọi thông điệp về thời gian khoa xem báo cáo phải khớp giờ trực/SLA của FR-1207 (chờ khoa); gia đình được báo khi khoa đã xem báo cáo (FR-1208, Should). |
| Ưu tiên (MoSCoW) | **Must** (FR-1208: Should) |
| Tham chiếu | FR-201…FR-206, FR-209, FR-504, FR-1207, FR-1208; NFR-035; BR-10, BR-12, BR-16, BR-17 |

### 6.2 BR-51 — Hồ sơ bệnh án 6 tab

**Mô tả nghiệp vụ:** mọi dữ liệu lâm sàng của một người bệnh tập trung về một hồ sơ duy nhất gồm 6 tab — Tổng quan, Bệnh sử và khám, Kết quả, Điều trị, Ghép gan, Trao đổi — tại `/doctor/patients/[id]?tab=…` (giá trị query: `tong-quan`, `benh-su`, `ket-qua`, `dieu-tri`, `transplant`, `trao-doi`).

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `doctor`/`nurse`/`head` (ra quyết định nhanh, đúng ngữ cảnh); `caregiver` (xem kết quả, hướng điều trị trên app) |
| Tiêu chí chấp nhận | 1. Hồ sơ luôn hiển thị đủ 6 tab đúng tên. 2. Tab Tổng quan dẫn đầu bằng điểm PELD/MELD và cân nặng, kèm biểu đồ diễn tiến chính. 3. Mỗi loại dữ liệu (tiền căn, bệnh sử, khám, xét nghiệm, hình ảnh, nội soi, điều trị, ghép gan, trao đổi) tìm thấy đúng tab. 4. Truy cập hồ sơ chỉ thành công với người có quyền trên hồ sơ đó (nhóm điều trị / liên kết / break-glass). 5. Giá trị xét nghiệm vào hồ sơ qua duyệt kết quả AI (BR-53) hoặc nhập thủ công (BR-91); hồ sơ chỉ được tạo bởi nhân viên (BR-90). Hồ sơ trên nền tảng là hồ sơ theo dõi hỗ trợ, không thay thế hồ sơ bệnh án chính thức trên HIS/EMR. |
| Ưu tiên (MoSCoW) | **Must** |
| Tham chiếu | FR-101…FR-108; BR-11 |

### 6.3 BR-52 — Chấm điểm mức độ bệnh (PELD / MELD 3.0)

**Mô tả nghiệp vụ:** đánh giá mức độ bệnh theo đúng công cụ của từng nhóm tuổi — **PELD** (công thức UNOS 2002 cổ điển — đề xuất mặc định, chờ khoa chốt OQ-037) cho bệnh nhân dưới 12 tuổi; **MELD 3.0** (OPTN 2023; Kim WR et al., Gastroenterology 2021;161(6):1887–1895) cho bệnh nhân từ 12 tuổi; tuổi tính tại ngày lấy mẫu xét nghiệm — với đơn vị theo cách phòng xét nghiệm Việt Nam báo: bilirubin µmol/L, albumin g/L, creatinine µmol/L, natri mmol/L, INR. Kết quả đánh giá được lưu kèm nhận định chuyên môn, phục vụ nhận định của khoa, không phải quy tắc phân bổ tạng.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `doctor`/`head` (căn cứ chuyên môn); khoa (số liệu thống nhất) |
| Tiêu chí chấp nhận | 1. Với cùng một bộ chỉ số đầu vào, điểm tính đúng công thức được khoa chốt: PELD theo **UNOS 2002 cổ điển** (đề xuất mặc định — khoa phải chọn một bản vì OPTN đã đổi công thức từ 2023-07-13, OQ-037), MELD 3.0 theo OPTN 2023, kể cả quy tắc lọc máu: lọc máu ≥ 2 lần trong 7 ngày trước hoặc CVVHD ≥ 24 giờ → creatinine = 3,0 (đầu vào `dialysis`). 2. Điểm hiển thị đúng đơn vị quy ước; số lâm sàng dùng số bảng (tabular-nums), thập phân dấu phẩy. 3. 100% lượt đánh giá lưu kèm loại điểm, mức khẩn (`theoDoi`/`som`/`khan`) và nhận định chuyên môn. 4. Phân nhóm tham khảo (≥ 20 cao, ≥ 10 trung bình, còn lại thấp) áp dụng chung cho cả PELD và MELD 3.0 — đề xuất, chờ khoa duyệt; nhãn nhóm cao hiển thị "Mức cao (tham khảo nội bộ)"; không được trình bày như quy tắc phân bổ tạng. 5. Điểm chỉ tính từ các chỉ số **cùng lần lấy mẫu** (ghép theo ngày lấy mẫu; cửa sổ ghép đề xuất ≤ 24 giờ — chờ khoa, OQ-025), tuổi tính tại ngày lấy mẫu; điểm hiển thị kèm ngày mẫu; thiếu chỉ số trong cửa sổ → không tính, hiện "thiếu dữ liệu"; `dialysis` ghi nhận khi nhập/duyệt xét nghiệm. 6. Màn điểm luôn có nhãn "công cụ hỗ trợ — bác sĩ quyết định cuối cùng". |
| Ưu tiên (MoSCoW) | **Must** |
| Tham chiếu | FR-106, FR-301…FR-305, FR-409; BR-03, BR-91 |

### 6.4 BR-53 — AI đọc hồ sơ bệnh án (trích xuất có kiểm soát)

**Mô tả nghiệp vụ:** tài liệu lâm sàng (ảnh/PDF xét nghiệm, siêu âm, nội soi, toa thuốc) được AI trích xuất thành giá trị kèm độ tin cậy và văn bản nguồn; **AI chỉ đọc và trích xuất, không chẩn đoán, không suy đoán giá trị thiếu**. Mọi giá trị chỉ vào hồ sơ **sau khi nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị**; giá trị có độ tin cậy < 0,8 được đánh dấu và buộc đối chiếu nguồn trước khi duyệt. **Kích hoạt:** tài liệu (do `caregiver` hoặc nhân viên tải lên; tạo tài liệu không cần đồng ý `aiReading`) được scan virus (`scanStatus: pending → clean | infected | failed` (quá thời gian)); tài liệu chưa scan sạch không xem/tải được; chỉ khi `scanStatus = clean` và đồng ý `aiReading` còn hiệu lực, worker tự tạo job trích xuất dưới danh tính dịch vụ (service identity) và ghi audit; tài liệu nhiễm virus giữ `scanStatus: infected`, không vào AI; nếu đồng ý bị rút khi job đang chờ, job bị hủy. Duyệt từng phần được phép (giá trị chưa duyệt giữ trạng thái đã trích xuất). `ai-extractor` là adapter gọi **server OCR nội bộ sẵn có của BV** (trong mạng BV/nội địa, không tự train model); khi OCR lỗi hoặc không chắc, nhân viên nhập thủ công (BR-91). Việc xử lý tài liệu thật bằng AI chỉ được phép khi dịch vụ hoạt động bình thường (cờ vận hành), đủ điều kiện pháp lý và có sự đồng ý của người bệnh.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `doctor`/`nurse` (giảm công nhập liệu); `caregiver` (nhận kết quả nhanh hơn); khoa (dữ liệu chuẩn hóa) |
| Tiêu chí chấp nhận | 1. 100% giá trị AI trích xuất ở trạng thái chờ duyệt; 0 giá trị vào hồ sơ khi chưa được duyệt từng giá trị; audit ghi rõ người duyệt. 2. Giá trị confidence < 0,8 được đánh dấu để người duyệt đối chiếu nguồn gốc. 3. Giới hạn 20 MB/tệp; rate limit dự kiến 30 yêu cầu/người dùng/giờ (đề xuất cần duyệt). 4. Chuỗi cổng bảo vệ được thực thi đúng thứ tự: thông tin xác thực dịch vụ ai-extractor (khóa dịch vụ nội bộ) + ai-extractor hoạt động (cờ vận hành) → phiên nhân viên (gọi trực tiếp route) **hoặc** job hệ thống do worker tạo sau scan sạch → phạm vi người bệnh → đồng ý đọc AI (`aiReading`); vi phạm trả lỗi theo thứ tự: thiếu khóa dịch vụ / ai-extractor chưa sẵn sàng → 503; không có phiên nhân viên và không phải job hệ thống → 401; phạm vi người bệnh → 403 (`scope`); đồng ý đọc AI → 403 (`consent`). 5. Không xử lý tài liệu thật khi chưa hoàn tất điều kiện pháp lý (đồng ý người bệnh + quy trình vận hành tích hợp server OCR nội bộ — NFR-071); bản đích là endpoint NestJS dưới tiền tố `/v1` — tên route chính xác chốt theo OQ-008 (không tự đặt tên endpoint mới tại tài liệu này). |
| Ưu tiên (MoSCoW) | **Must** (giữ Must theo quyết định 2026-12-22; là rủi ro go-live — spike tích hợp server OCR ở M1, BR-78; phần dùng dữ liệu thật phụ thuộc NFR-071 và đồng ý `aiReading` — BR-67; AI nội bộ nên không phụ thuộc đánh giá xuyên biên giới BR-70) |
| Tham chiếu | FR-104, FR-401…FR-408; FR-1601, FR-1602, FR-1604; NFR-071, NFR-072; BR-04, BR-13, BR-67, BR-91 |

### 6.5 BR-54 — Thuốc và lịch uống

**Mô tả nghiệp vụ:** quản lý danh sách thuốc (tên, liều, giờ uống, ghi chú, ngày bắt đầu/ngừng) — đơn thuốc chính thức nằm trên HIS, app chỉ ghi nhận để nhắc uống và theo dõi; người chăm sóc ghi nhận liều đã uống theo ngày–giờ; bác sĩ kê đơn, đổi liều, ngừng thuốc và mọi thay đổi phản ánh lên app; **quên thuốc chống thải ghép được xếp Nguy hiểm** (gọi khoa ngay) — chỉ khi người chăm sóc tự báo trong báo cáo triệu chứng (khóa `quenThuoc`, chỉ hiện sau ghép); `DoseLog` thiếu liều không tự kích hoạt cảnh báo (tự động phát hiện từ `DoseLog` là đề xuất, chờ khoa chốt).

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `caregiver` (uống thuốc đúng giờ); `doctor`/`nurse` (tuân thủ điều trị) |
| Tiêu chí chấp nhận | 1. 100% thay đổi đơn thuốc của bác sĩ phản ánh lên app của người bệnh; gia đình nhận thông báo khi đổi/ngừng thuốc (FR-1208, Should). 2. Liều chưa ghi nhận trong ngày hiển thị rõ trạng thái "chưa ghi hôm nay". 3. Báo cáo quên thuốc chống thải ghép (người chăm sóc tự báo trong báo cáo triệu chứng) được xếp `danger` kèm hướng dẫn gọi khoa ngay. 4. Nhắc thuốc theo giờ chạy cục bộ trên thiết bị, kể cả khi offline (Must); hàng đợi offline cho ghi liều + báo cáo triệu chứng là Should (chờ khoa, OQ-021), đồng bộ offline đầy đủ là Won't cho V1 (NFR-033, SRS). |
| Ưu tiên (MoSCoW) | **Must** (AC4: Must chỉ cho nhắc thuốc cục bộ; FR-1208: Should) |
| Tham chiếu | FR-105, FR-501…FR-504, FR-1203, FR-1208; BR-12 |

### 6.6 BR-55 — Lịch hẹn và khám video

**Mô tả nghiệp vụ:** quản lý lịch hẹn (loại `taiKham`/`tuVanGhep`/`bilan`/`xetNghiem`, hình thức `trucTiep`/`video`, trạng thái `choXacNhan`/`daXacNhan`/`hoanTat`/`huy`). Người bệnh đặt lịch khám video từ app; bác sĩ xem danh sách tại `/doctor/appointments` và vào phòng khám tại `/doctor/appointments/[id]`. Bản đích V1 chạy trên **nền tảng video self-host trong nước** (kèm TURN tự host): cuộc gọi 1:1 mã hóa đầu cuối, token phòng họp do backend cấp theo đúng lịch hẹn và quyền `video:join`. Khi sự cố: khám trực tiếp hoặc gọi điện thoại.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `caregiver` (khám từ xa, đỡ di chuyển); `doctor`/`nurse` (quản lý lịch, khám video khi cần) |
| Tiêu chí chấp nhận | 1. 100% lịch hẹn có trạng thái đi theo ma trận chuyển trạng thái hợp lệ (đặc tả tại SRS); lịch quá giờ chưa xác nhận, hủy/đổi lịch, vắng mặt được xử lý theo chính sách khoa (chờ khoa, OQ-030). 2. Người bệnh đặt được lịch từ app; bác sĩ xem và xác nhận tại `/doctor/appointments`. 3. Cuộc gọi video V1 là 1:1 mã hóa đầu cuối (E2EE); token phòng họp chỉ cấp cho người có quyền `video:join` trên đúng lịch hẹn, trong cửa sổ 10 phút trước đến 60 phút sau giờ hẹn. 4. Nhắc lịch hẹn tới người bệnh qua thông báo (push/cục bộ). |
| Ưu tiên (MoSCoW) | **Must** (lịch hẹn — FR-601); **Should** (người bệnh tự đặt lịch video — FR-602; video 1:1 E2EE self-host trong nước — chưa quyết định có làm hay không, OQ-107); hội chẩn nhiều bên/ghi hình (P2) — **Won't now** cho V1 |
| Tham chiếu | FR-601…FR-603; FR-1203; FR-1301…FR-1303; BR-14 |

### 6.7 BR-56 — Tin nhắn trao đổi hai chiều

**Mô tả nghiệp vụ:** kênh trao đổi `caregiver ↔ nhân viên y tế` theo từng bệnh nhân, hỗ trợ gửi hình ảnh; nhiều người thân/nhân viên có thể cùng chia sẻ một phía của luồng; web dùng hộp thư `/doctor/messages` và tab Trao đổi, app dùng tab Tin nhắn.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `caregiver` (trao đổi nhanh với khoa); `nurse`/`doctor` (tiếp nhận câu hỏi, triệu chứng, hình ảnh) |
| Tiêu chí chấp nhận | 1. Mọi tin nhắn gắn đúng hồ sơ bệnh nhân và chỉ người có quyền trên hồ sơ đó đọc được. 2. Gửi được hình ảnh kèm tin nhắn; trạng thái đang chờ gửi (`pending`) phản ánh đúng. 3. Tin nhắn mới có thông báo (payload push không chứa PHI — xem BR-59). |
| Ưu tiên (MoSCoW) | **Must** |
| Tham chiếu | FR-107, FR-701…FR-703, FR-1105 |

### 6.8 BR-57 — Quy trình ghép gan (người nhận + người hiến)

**Mô tả nghiệp vụ:** theo dõi các bước ghép của người nhận (trạng thái `done`/`active`/`todo`, ngày, hồ sơ thiếu, tiêu đề dễ hiểu cho app), đánh giá người hiến (`dangDanhGia`/`phuHop`/`khongPhuHop`), ghi nhận biến chứng trong thời gian chờ, theo dõi đăng ký hệ thống quốc gia và lịch hẹn; khi ghi nhận thời điểm đã ghép (`transplantedAt`), hồ sơ chuyển sang theo dõi sau ghép ("Sau ghép · ngày thứ N").

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `caregiver` (minh bạch tiến độ, giảm hỏi lặp lại); `doctor`/`head` (điều phối quy trình) |
| Tiêu chí chấp nhận | 1. 100% bước ghép có trạng thái và ngày; danh sách hồ sơ thiếu liệt kê rõ ràng. 2. Gia đình theo dõi được tiến độ (người nhận, người hiến, hồ sơ thiếu) trên app mà không cần hỏi lại khoa. 3. Biến chứng trong thời gian chờ được ghi nhận và đánh dấu đã giải quyết. 4. Sau khi ghi nhận đã ghép, hồ sơ chuyển sang chế độ theo dõi sau ghép đúng quy ước. Thông tin người hiến (chủ thể dữ liệu riêng) hiển thị cho gia đình ở mức nào — chờ pháp chế + khoa (OQ-044). |
| Ưu tiên (MoSCoW) | **Must**; quản lý người hiến chi tiết (các bước đã/chưa — FR-802) hạ **Should** (V1 tối thiểu trạng thái người hiến) |
| Tham chiếu | FR-106, FR-801…FR-805; BR-14 |

### 6.9 BR-58 — Quản trị và báo cáo khoa

**Mô tả nghiệp vụ:** quản trị nhân sự (vai trò, chức danh, nhóm điều trị, trạng thái `invited`/`active`/`locked`/`deactivated`, MFA, lần đăng nhập cuối), nhóm điều trị, nhật ký audit, tổng quan khoa và xuất báo cáo CSV tại `/admin`.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `admin` (vận hành tài khoản/nhóm); `head` (giám sát, rà soát audit, báo cáo) |
| Tiêu chí chấp nhận | 1. Quản trị quản lý được vai trò, nhóm điều trị và trạng thái nhân sự; không ai tự sửa vai trò/trạng thái/nhóm/MFA của chính mình; mời tài khoản lâm sàng, gán nhóm điều trị, reset MFA cần `head` phê duyệt (hai người). 2. Nhật ký audit ghi đủ nhóm hành động (`category`: `auth`/`view`/`edit`/`document`/`export`/`admin`/`alert`/`access`) với kết quả `ok`/`denied`; `detail` chỉ chứa tên trường/số lượng — **không** chứa giá trị lâm sàng hay nội dung tin nhắn. 3. Xuất CSV thành công; khi chọn xuất số điện thoại phải có cảnh báo quyền riêng tư. 4. Tổng quan khoa hiển thị số bệnh nhân theo từng bước ghép và cảnh báo chưa xử lý. |
| Ưu tiên (MoSCoW) | **Must**; màn ma trận vai trò `/admin/roles` (FR-906) và xuất CSV nâng cao chọn cột (FR-905 phần nâng cao) hạ **Could**; CSV cơ bản + cảnh báo số điện thoại giữ Must |
| Tham chiếu | FR-901…FR-906; NFR-012; BR-15 |

### 6.10 BR-59 — Nền tảng đích: xác thực, phân quyền, tải tài liệu và thông báo

**Mô tả nghiệp vụ:** V1 chạy trên nền tảng thật thay cho mock: (a) **xác thực** — đăng nhập nhân viên 2 bước (mật khẩu + MFA TOTP), JWT access 15 phút + refresh rotation, mật khẩu argon2id, khóa 5 lần sai/15 phút, OTP SMS cho người bệnh; (b) **phân quyền** — `can()`/`PERMS` với phạm vi `teamId` trong câu truy vấn, break-glass có lý do (≥ 15 ký tự), thời hạn (4 giờ), không gồm `consent:manage`/`link:manage`, `head` rà soát trong 72 giờ (đề xuất); (c) **tải tài liệu** — presigned POST 60 giây có giới hạn dung lượng (VNG vStorage ở production / MinIO ở dev), bucket private, scan virus; (d) **thông báo** — mobile qua `expo-notifications` + Expo Push Service (qua FCM/APNs), web qua Web Push tự host (VAPID + service worker — Should), payload không chứa PHI, worker gửi qua hàng đợi BullMQ, kênh dự phòng SMS/Zalo ZNS cho cảnh báo "Nguy hiểm".

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | Toàn bộ 5 vai trò (nền tảng tin cậy); khoa (an toàn thông tin, tuân thủ) |
| Tiêu chí chấp nhận | 1. 100% endpoint nằm dưới tiền tố `/v1` (trừ `/health`), yêu cầu xác thực trừ danh sách công khai (`/health`, đăng nhập, gửi/xác minh OTP, kích hoạt lời mời), validate bằng hợp đồng `@liver-care/contracts` và trả envelope lỗi chuẩn `{statusCode, message, error, code, details?}` (ADR-010). 2. Đăng nhập sai 5 lần khóa 15 phút; lần khóa tự động thứ 3 trong 24 giờ chỉ admin mở được; JWT access hết hạn sau 15 phút (tuyệt đối); nhân viên không hoạt động 15 phút phải xác thực lại (reauth — mật khẩu + TOTP). 3. Truy cập ngoài nhóm điều trị chỉ qua break-glass có lý do, thời hạn, rà soát; hết hạn tự động thu hồi; `admin` không đọc được dữ liệu lâm sàng (chỉ tài khoản, số liệu tổng hợp, nhật ký — mục 5.3). 4. 100% tài liệu lâm sàng tải qua presigned URL (bucket private, tên UUID, MIME allowlist, ≤ 20 MB) và được scan virus trước khi vào hàng đợi AI; tài liệu chưa scan sạch không xem/tải được. 5. Payload thông báo đẩy không chứa thông tin sức khỏe (PHI); cảnh báo "Nguy hiểm" đến được người nhận — `nurse`/`doctor` của nhóm điều trị (bắt buộc) và `caregiver` (xác nhận đã gửi) — qua ít nhất một kênh dự phòng khi push không khả dụng (iOS Safari cần PWA cài màn hình chính); trước khi chốt nhà cung cấp SMS/Zalo, kênh dự phòng là điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo Nguy hiểm. Kênh dự phòng kích hoạt khi **push không khả dụng HOẶC cảnh báo Nguy hiểm chưa được ack sau T phút** (FR-1206, FR-1207 — SRS là chuẩn); sự kiện cảnh báo không bị mất (transactional outbox — NFR-035). |
| Ưu tiên (MoSCoW) | **Must**; Web Push tự host (FR-1202) hạ **Should**; kênh SMS/Zalo ZNS cho cảnh báo "Nguy hiểm" là **Should — nâng thành Must khi chốt nhà cung cấp** (trước khi chốt: điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo Nguy hiểm — OQ-006) |
| Tham chiếu | FR-1001…FR-1009; FR-1101…FR-1105; FR-1201, FR-1202, FR-1204…FR-1207; FR-1401…FR-1406; NFR-013…NFR-017, NFR-019, NFR-035 |

### 6.11 BR-90 — Tiếp nhận người bệnh và mã hồ sơ

**Mô tả nghiệp vụ:** nhân viên (`nurse`/`doctor`/`head`) tạo hồ sơ người bệnh mới và nhập danh sách người bệnh đang quản lý (tệp CSV) để đạt KPI BR-01; hệ thống sinh **mã hồ sơ** cấp cho gia đình, dùng khi gia đình yêu cầu liên kết hồ sơ (FR-1501, BR-66). Người chăm sóc không tự tạo hồ sơ.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | Khoa (đưa người bệnh lên nền tảng); `caregiver` (có mã để liên kết) |
| Tiêu chí chấp nhận | 1. Chỉ `nurse`/`doctor`/`head` tạo được hồ sơ; mọi lượt tạo/nhập ghi audit. 2. Nhập CSV báo rõ dòng lỗi/dòng trùng, không ghi đè hồ sơ đã có. 3. Mỗi hồ sơ có một mã hồ sơ để cấp cho gia đình. 4. Trường bắt buộc, quy tắc chống trùng/mã người bệnh của BV và vòng đời hồ sơ (chuyển viện, ngừng theo dõi, tử vong — tắt mọi thông báo khi đóng hồ sơ) — đề xuất, chờ khoa chốt (OQ-022). |
| Ưu tiên (MoSCoW) | **Must** |
| Tham chiếu | FR-109, FR-1501; BR-01, BR-66 |

### 6.12 BR-91 — Nhập xét nghiệm thủ công và chuẩn hóa đơn vị

**Mô tả nghiệp vụ:** đường nhập xét nghiệm không phụ thuộc AI: nhân viên chọn chỉ số, nhập giá trị, **đơn vị**, **ngày lấy mẫu**, đính kèm ảnh phiếu để đối chiếu (tùy chọn). Mọi giá trị xét nghiệm — từ OCR hay nhập tay — đều được chuẩn hóa đơn vị (ví dụ mg/dL ↔ µmol/L cho bilirubin, creatinine; g/dL ↔ g/L cho albumin) và kiểm tra miền hợp lý trước khi dùng cho biểu đồ và điểm PELD/MELD.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `doctor`/`nurse` (vẫn có dữ liệu khi OCR lỗi); khoa (điểm PELD/MELD tính được, dữ liệu chuẩn hóa) |
| Tiêu chí chấp nhận | 1. Nhân viên nhập được kết quả xét nghiệm có đơn vị và ngày lấy mẫu; lưu kèm nguồn (OCR/nhập tay), người nhập, người duyệt; ghi audit. 2. Giá trị ≤ 0 hoặc không phải số bị chặn; giá trị ngoài miền sinh lý được cảnh báo (ngưỡng chờ khoa, OQ-025). 3. Giá trị ở đơn vị khác được quy đổi về đơn vị chuẩn trước khi lưu/tính điểm. 4. Yêu cầu người nhập khác người duyệt — áp dụng nếu khoa yêu cầu (chờ khoa, OQ-025). |
| Ưu tiên (MoSCoW) | **Must** |
| Tham chiếu | FR-408, FR-409; FR-104, FR-301…FR-305; BR-51, BR-52, BR-53 |

### 6.13 BR-92 — App nhân viên trên di động

**Mô tả nghiệp vụ:** điều dưỡng, bác sĩ dùng app `/staff/*` khi đi buồng: xem danh sách người bệnh theo nhóm điều trị (FR-1701), nhận cảnh báo và xác nhận ack (FR-1702, nối FR-1207), tin nhắn (FR-1703), lịch hẹn (FR-1704), quét mã liên kết/xác minh (FR-1705). Dữ liệu sức khỏe trên thiết bị nhân viên được bảo vệ theo NFR-019.

| Thành phần | Nội dung |
|---|---|
| Người hưởng lợi | `nurse`/`doctor` (xử lý cảnh báo khi không ngồi máy tính); `caregiver` (cảnh báo được xử lý nhanh hơn) |
| Tiêu chí chấp nhận | 1. Nhân viên ack được cảnh báo Nguy hiểm từ app; ack đồng bộ với web và ghi audit. 2. App chỉ hiện người bệnh trong phạm vi quyền (nhóm điều trị / break-glass). 3. App khóa khi ở nền > 5 phút; thông báo trên màn hình khóa không hiện tên thuốc/chẩn đoán (NFR-019). 4. Chính sách thiết bị (BV cấp hay thiết bị cá nhân, quản lý thiết bị, xóa từ xa) — chờ CNTT BV (OQ-046). |
| Ưu tiên (MoSCoW) | **Should** (FR-1702 cảnh báo + ack: **Must**) |
| Tham chiếu | FR-1701…FR-1705, FR-1207; NFR-019 |

---

## 7. Yêu cầu phi chức năng cấp cao

> Bảng gọn ở mức nghiệp vụ; chi tiết đo lường tại SRS mục 3.3–3.6. Các NFR bổ sung (NFR-06x vận hành, NFR-07x pháp lý) đã được đặc tả tại SRS mục 3.5.7 (NFR-060…NFR-063), 3.5.4 (NFR-064) và 3.6 (NFR-070…NFR-076); NFR bổ sung sau audit vòng 1: NFR-018, NFR-019, NFR-035 (gắn BR-29).

| ID | Nhóm | Yêu cầu (cấp cao) | Tham chiếu NFR (SRS) |
|---|---|---|---|
| BR-20 | Bảo mật & quyền riêng tư | Tuân thủ **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** và **Nghị định 356/2025/NĐ-CP** (thay thế Nghị định 13/2023/NĐ-CP — đã hết hiệu lực từ 01/01/2026; song song áp dụng Luật Dữ liệu 60/2024/QH15): mọi xử lý dữ liệu sức khỏe phải có căn cứ pháp lý và phạm vi cho phép; trước khi xử lý hồ sơ thật bằng AI (dịch vụ ai-extractor nội bộ) cần **sự đồng ý của người bệnh** (đồng ý đọc AI `aiReading` — xử lý dữ liệu sức khỏe bằng phương tiện tự động) và quy trình vận hành model nội bộ (NFR-071); nhà cung cấp nước ngoài (Expo Push và FCM/APNs mà Expo Push đi qua, push service của trình duyệt cho Web Push, EAS…) phải được đánh giá chuyển dữ liệu xuyên biên giới; video self-host trong nước nên không thuộc danh sách này. S3/AWS chỉ là phương án đổi provider dự phòng (NFR-064) — không phải vendor nước ngoài hiện hành. | NFR-010 (cập nhật), NFR-070 (đề xuất) |
| BR-21 | Bảo mật & quyền riêng tư | Truy cập hồ sơ theo **nhóm điều trị** (`teamId`); ngoài nhóm phải qua cơ chế **break-glass** (`AccessGrant`: có lý do, hết hạn, được rà soát). | NFR-011 |
| BR-22 | Khả dụng | Giao diện tiếng Việt (đầy đủ dấu), chữ số lâm sàng dùng số bảng (tabular-nums); ngôn ngữ và mật độ điều khiển phù hợp thiết bị cảm ứng lẫn máy tính. | NFR-040, NFR-021 |
| BR-23 | Hiệu năng & tin cậy | Tương tác mượt; ghi dữ liệu theo mô hình **optimistic UI** (áp dụng trước, cuộn lại khi lỗi khi đang online, có thông báo đã hoàn tác); khả dụng ≥ 99,5%/tháng 24/7 cho API + web + mobile backend, loại trừ bảo trì có báo trước ngoài giờ hành chính (đề xuất cần duyệt). Mục tiêu 24/7 phụ thuộc mô hình vận hành (hiện 1 IT kiêm nhiệm): BGĐ chọn (a) 99,5% trong giờ hành chính + best-effort ngoài giờ, hoặc (b) thuê dịch vụ giám sát/trực 24/7 — chưa quyết (OQ-048). | NFR-001, NFR-030, NFR-034 (đề xuất) |
| BR-24 | Khả dụng | Đạt chuẩn truy cập **WCAG 2.2 AA** (độ tương phản văn bản, vòng focus rõ, hỗ trợ giảm chuyển động). | NFR-020 |
| BR-25 | Hiệu năng & tài nguyên | AI: giới hạn 20 MB/tệp, rate limit dự kiến 30 yêu cầu/người dùng/giờ (đề xuất cần duyệt); thông báo gửi bất đồng bộ qua hàng đợi (BullMQ) để không chặn luồng chính. | NFR-002, NFR-060 (đề xuất) |
| BR-26 | Vận hành & dự phòng | Backend có health check (`/health` + readiness); backup mã hóa, khôi phục dữ liệu nội địa với mục tiêu đề xuất **RPO ≤ 1 giờ** (PITR/WAL) và RTO 4 h — RTO 4 h xung đột với ngân sách downtime tháng (~3,6 h ở 99,5%), chờ CNTT BV + BGĐ (OQ-014); xác minh VNG vDB hỗ trợ PITR (OQ-015); log theo cấu trúc có request-id và **không bao giờ log dữ liệu lâm sàng** hay nội dung tin nhắn; audit có chuỗi băm chống sửa (đề xuất); khi mất Redis, hàng đợi chuyển thủ công theo runbook (ADR-008); biến môi trường được validate khi khởi động. | NFR-017 (RPO/RTO — đề xuất cần duyệt), NFR-060, NFR-061 |
| BR-27 | Khả dụng & trải nghiệm | Vùng chạm tối thiểu 44×44 cho điều khiển cảm ứng; văn bản hướng dẫn/trạng thái ≥ 13px; số thập phân dùng dấu phẩy theo vi-VN. | NFR-020, NFR-021, NFR-040 |
| BR-28 | Pháp lý & đồng ý | Hồ sơ đồng ý (`care`/`aiReading` ở V1; `research` giữ trong mô hình dữ liệu, dành cho sau V1 — DEF-05) kèm phiên bản thông báo và căn cứ liên kết; quyền của chủ thể dữ liệu (sửa/xóa/ẩn danh hóa khi hết mục đích; dữ liệu thuộc nghĩa vụ lưu bệnh án và audit không xóa, chỉ hạn chế xử lý/ẩn danh — NFR-074) và thời hạn lưu trữ hồ sơ bệnh án (Luật Khám bệnh chữa bệnh 15/2023/QH15); đánh giá chuyển dữ liệu xuyên biên giới cho từng vendor nước ngoài trước khi dùng thật; ưu tiên hạ tầng nội địa. | NFR-070 (đề xuất), NFR-074, NFR-075 (đề xuất), NFR-010 (cập nhật) |
| BR-29 | An toàn & tuân thủ vận hành | DPIA (đánh giá tác động xử lý dữ liệu cá nhân) hoàn tất **trước M8** (thí điểm dùng dữ liệu thật), phân vai bên kiểm soát / bên xử lý (BV / nhà thầu / nhà cung cấp hạ tầng), có đầu mối bảo vệ dữ liệu — cần pháp chế xác minh căn cứ; quy trình ứng phó sự cố và thông báo vi phạm dữ liệu (đầu mối, thời hạn thông báo — cần pháp chế xác minh); bảo mật app di động theo OWASP MASVS; không mất sự kiện cảnh báo/thông báo (transactional outbox, idempotent, retry). | NFR-018, NFR-019, NFR-035, NFR-076 |

---

## 8. Quy trình nghiệp vụ

> Mười luồng nghiệp vụ chính, trình bày theo bảng bước. ID mới theo nhóm BR-6x (quy trình).

### 8.1 BR-60 — Theo dõi hằng ngày → phân loại → xử lý

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Ghi nhận | `caregiver` | Ghi báo cáo triệu chứng hằng ngày trên app (17 khóa triệu chứng, nhiệt độ, màu phân nếu trẻ em, nước tiểu, ăn uống, ảnh) hoặc chọn "không có triệu chứng hôm nay" (chỉ nhóm ≥ 12 tuổi; trẻ em dùng thẻ màu phân, mẫu `noSymptoms` cho trẻ em chờ khoa duyệt). |
| 2 | Phân loại | Hệ thống (server) | Phân loại `danger`/`caution`/`stable` theo bộ luật có phiên bản; server là chuẩn, lưu `severity` + `rulesetVersion` (FR-209); offline app chỉ hiện kết quả tạm "chờ xác nhận"; `noSymptoms` lưu ổn định, **không** vào hàng chờ. |
| 3 | Hướng dẫn khẩn | Hệ thống (app) | Báo cáo Nguy hiểm hiện khung khẩn cấp nổi bật kèm nút mở màn "Khi khẩn cấp" và nút gọi 115/khoa: dấu hiệu 115 (xuất huyết tiêu hóa, lơ mơ, lú lẫn, khó thở — SRS Phụ lục 6.4) → gọi 115; dấu hiệu còn lại (phân bạc màu thẻ 1–3, sốt ≥ 38,5 °C, gần như không tiểu, quên thuốc chống thải ghép do người chăm sóc tự báo) → gọi khoa ngay. |
| 4 | Xếp hàng chờ | Hệ thống (web) | Báo cáo vào `/doctor`, báo cáo nguy hiểm xếp đầu; số nguy hiểm chưa xử lý hiển thị trên thanh điều hướng. |
| 5 | Xác nhận & leo thang | `nurse`/`doctor` → bác sĩ trực → `head` | Người phụ trách xác nhận (ack) cảnh báo Nguy hiểm; quá T phút chưa ack → tự leo thang lên bác sĩ trực, rồi trưởng khoa; ghi audit (FR-1207 — T, lịch trực, chủ sở hữu ngoài giờ chờ khoa + BGĐ, OQ-032). |
| 6 | Xử lý | `nurse`/`doctor` | Xem xét, đánh dấu đã xem, phản hồi hoặc điều chỉnh điều trị; hành động được ghi audit; gia đình được báo "khoa đã xem" (FR-1208, Should). |
| 7 | Giám sát | `head` | Theo dõi cảnh báo chưa xử lý, thời gian ack (BR-16/BR-17) và rà soát chất lượng phân loại. |

### 8.2 BR-61 — AI trích xuất → nhân viên có quyền `document:approve` duyệt → vào hồ sơ

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Tải tài liệu | `caregiver`/nhân viên | Tải ảnh/PDF xét nghiệm, siêu âm, nội soi, toa thuốc (≤ 20 MB) vào hồ sơ › Kết quả. Tạo tài liệu không cần đồng ý `aiReading`. Hệ thống scan virus (`scanStatus`: `pending` → `clean`, `infected` hoặc `failed` khi quá thời gian); tài liệu chưa `clean` không xem/tải được và không vào AI. |
| 2 | Kiểm tra cổng | Hệ thống (worker, danh tính dịch vụ) | Khi `scanStatus = clean` và đồng ý `aiReading` còn hiệu lực, worker tự tạo job trích xuất (ghi audit). Thực thi chuỗi cổng theo thứ tự: khóa dịch vụ + dịch vụ ai-extractor hoạt động (cờ vận hành) → phiên nhân viên (gọi trực tiếp route) hoặc job hệ thống do worker tạo sau scan sạch → phạm vi người bệnh → đồng ý `aiReading`; vi phạm trả 503/401/403 tương ứng. (Prototype: `POST /api/ai/trich-xuat`; bản đích: endpoint NestJS dưới `/v1` — tên chốt theo OQ-008.) |
| 3 | Trích xuất | AI nội bộ (ai-extractor — adapter gọi server OCR nội bộ sẵn có của BV) | Trả về `labs[]` (giá trị + độ tin cậy 0–1 + `sourceText` + dải tham chiếu/đơn vị/cờ), `findings`, `identity`, `sheetDate`, `quality`; không chẩn đoán, không suy đoán giá trị thiếu. |
| 4 | Chờ duyệt | Hệ thống | Kết quả ở trạng thái chờ tại `/doctor/review` hoặc tab Kết quả; giá trị confidence < 0,8 được đánh dấu đối chiếu nguồn. |
| 5 | Duyệt | Nhân viên lâm sàng có quyền `document:approve` (`doctor`, `nurse`) | Duyệt/hủy **từng giá trị** (giá trị confidence < 0,8 buộc đối chiếu nguồn trước khi duyệt; được duyệt từng phần); giá trị được chuẩn hóa đơn vị + kiểm tra miền hợp lý (FR-409); giá trị đã duyệt mới vào hồ sơ; audit ghi người duyệt. |
| 6 | Công bố | Hệ thống | Kết luận đã duyệt hiển thị cho gia đình. |
| 7 | Dự phòng | `nurse`/`doctor` | Khi OCR lỗi, không chắc hoặc server OCR ngừng: nhập xét nghiệm thủ công (FR-408, BR-91). |

### 8.3 BR-62 — Đặt lịch → khám video (nền tảng video self-host trong nước)

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Đặt lịch | `caregiver` | Đặt lịch từ app (loại `taiKham`/`tuVanGhep`/`bilan`/`xetNghiem`, hình thức `trucTiep`/`video`). |
| 2 | Xác nhận | `nurse`/`doctor` | Xem tại `/doctor/appointments`, xác nhận (`choXacNhan` → `daXacNhan`); người bệnh nhận nhắc lịch (push/cục bộ). |
| 3 | Vào phòng | `caregiver` + `doctor` | Đến giờ: bác sĩ mở `/doctor/appointments/[id]`, người bệnh vào phòng video trên app; backend cấp token phòng họp theo quyền `video:join` và đúng lịch hẹn, trong cửa sổ 10 phút trước đến 60 phút sau giờ hẹn (nền tảng video self-host trong nước, 1:1 E2EE ở V1). Sự cố: chuyển khám trực tiếp hoặc gọi điện thoại. |
| 4 | Kết thúc | Hệ thống | Ghi nhận `hoanTat` (hoặc `huy`); ghi hình/hội chẩn thuộc P2, ngoài V1. |

### 8.4 BR-63 — Kê đơn → nhắc thuốc (push/cục bộ)

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Kê đơn | `doctor` | Kê/đổi liều/ngừng thuốc tại tab Điều trị. |
| 2 | Đồng bộ | Hệ thống | Đơn thuốc phản ánh lên app (tab Thuốc) kèm lịch uống. |
| 3 | Nhắc giờ | Hệ thống (app) | Nhắc uống thuốc cục bộ đúng giờ (local notification), chạy cả khi offline. |
| 4 | Ghi nhận | `caregiver` | Ghi liều đã uống (`DoseLog`); liều chưa ghi hiển thị "chưa ghi hôm nay". |
| 5 | Cảnh báo quên thuốc | Hệ thống | Chỉ khi người chăm sóc tự báo quên thuốc chống thải ghép trong báo cáo triệu chứng (`DoseLog` không tự kích hoạt) → xếp Nguy hiểm → hướng dẫn gọi khoa ngay. Tự phát hiện từ `DoseLog` — đề xuất, chờ khoa chốt. |

### 8.5 BR-64 — Chuẩn bị ghép (người nhận/người hiến) → sau ghép

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Mở quy trình | Khoa | Thiết lập các bước ghép của người nhận (`done`/`active`/`todo`); tiếp nhận đăng ký tư vấn của gia đình (`consultRequest`). |
| 2 | Đánh giá người hiến | Khoa | Ghi nhận người hiến (quan hệ, nhóm máu, tuổi, trạng thái `dangDanhGia`/`phuHop`/`khongPhuHop`, các bước hoàn thành). |
| 3 | Theo dõi chờ ghép | Khoa | Cập nhật hồ sơ thiếu, lịch hẹn, đăng ký hệ thống quốc gia; ghi nhận biến chứng trong thời gian chờ. |
| 4 | Theo dõi gia đình | `caregiver` | Xem tiến độ trên app (Hồ sơ › Ghép gan), không cần hỏi lại khoa. |
| 5 | Sau ghép | Hệ thống | Khi ghi nhận `transplantedAt`, hồ sơ chuyển sang theo dõi sau ghép ("Sau ghép · ngày thứ N": xét nghiệm, biến chứng, tái khám). |

### 8.6 BR-65 — Break-glass (truy cập khẩn cấp ngoài nhóm)

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Phát sinh nhu cầu | `nurse`/`doctor` | Cần truy cập hồ sơ ngoài nhóm điều trị vì tình huống cấp cứu. |
| 2 | Xin cấp quyền | `nurse`/`doctor` | Gửi yêu cầu `AccessGrant` kèm lý do (≥ 15 ký tự). |
| 3 | Cấp có thời hạn | Hệ thống | Cấp quyền trong thời hạn 4 giờ (không gồm `consent:manage`/`link:manage`/`consent:record`/`link:record`); giới hạn số lần/ngày — đề xuất, chờ khoa (OQ-045); ghi audit `access.breakGlass`. |
| 4 | Sử dụng | `nurse`/`doctor` | Xem/ghi trong phạm vi quyền; quyền được kiểm tra động mỗi request, tự hết hiệu lực khi hết hạn. |
| 5 | Rà soát sau | `head` | Rà soát từng lượt cấp trong 72 giờ (đề xuất) (`reviewedBy` + `reviewNote`); trường hợp không hợp lệ xử lý theo quy trình khoa. |

### 8.7 BR-66 — Đăng ký tài khoản người bệnh (OTP) → liên kết hồ sơ

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 0 | Tiếp nhận | `nurse`/`doctor`/`head` | Tạo hồ sơ người bệnh (hoặc nhập từ danh sách CSV) và cấp **mã hồ sơ** cho gia đình (FR-109, BR-90). |
| 1 | Đăng ký tài khoản | `caregiver` | Nhập số điện thoại trên app; hệ thống gửi OTP qua SMS để xác minh. |
| 2 | Xác minh OTP | Hệ thống | Đối chiếu OTP (TTL 300 giây, sai 5 lần hủy mã); tạo tài khoản `caregiver`. |
| 3 | Yêu cầu liên kết | `caregiver` | Gửi yêu cầu liên kết hồ sơ bệnh nhân bằng mã hồ sơ kèm thông tin quan hệ. |
| 4 | Đối chiếu giấy tờ | `nurse`/`doctor`/`head` | Đối chiếu giấy tờ chứng minh quan hệ; ghi nhận căn cứ liên kết (`self`/`guardian`/`legalRep`/`authorised`) kèm `verifiedBy`; người chưa thành niên (< 18 tuổi) dùng căn cứ `guardian` (quy tắc tuổi — chờ khoa chốt, xem OQ-018); liên kết `guardian` tự chuyển `reconfirm` khi người bệnh đủ 18 tuổi. |
| 5 | Kích hoạt liên kết | Hệ thống | Liên kết chuyển trạng thái hoạt động với mức `full`/`view`; `caregiver` xem/ghi theo quyền trên hồ sơ liên kết. |

> Ghi chú: lần đăng nhập đầu tiên trên app đi theo thứ tự số điện thoại → OTP → đồng ý sử dụng lần đầu (thông báo + đồng ý, màn `/login/activate`) → chọn hồ sơ → màn Hôm nay. Hành trình khôi phục tài khoản (đổi/mất số điện thoại, điện thoại dùng chung trong gia đình — nhân viên đối chiếu giấy tờ rồi liên kết lại) và trạng thái "đang chờ khoa xác minh" khi liên kết chưa duyệt — đề xuất, chờ PO + khoa.

### 8.8 BR-67 — Thu thập và quản lý đồng ý `care`/`aiReading`

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Giải thích | Nhân viên y tế | Giải thích mục đích, phạm vi và quyền rút đồng ý cho từng loại (`care`/`aiReading`). Căn cứ xử lý cho khám chữa bệnh không đồng nhất với đồng ý `care` — cần pháp chế xác minh (OQ-026). |
| 2 | Thu thập trên app | Chủ thể dữ liệu | Người bệnh thành niên / người giám hộ / đại diện pháp lý tự xác nhận đồng ý trên app. |
| 3 | Ghi nhận trên giấy | `nurse`/`doctor`/`head` | Với kênh giấy: nhân viên ghi nhận vào hệ thống với căn cứ `staff` kèm `verifiedBy` (đối chiếu phiếu đồng ý đã ký). |
| 4 | Trẻ em | Người giám hộ | Đồng ý do cha mẹ/người giám hộ thực hiện thay cho trẻ; ghi nhận ý kiến của trẻ (`childAgreed`) bắt buộc hay không — chờ pháp chế (OQ-026). |
| 5 | Lưu trữ và thu hồi | Hệ thống | Lưu phiên bản thông báo, thời điểm và căn cứ; chủ thể rút đồng ý bất cứ lúc nào (lý do không bắt buộc — `withdrawnAt`, `withdrawReason`), hiệu lực ngay; rút `aiReading` khi job AI đang chờ thì job bị hủy; hệ quả của việc rút `care` — chờ pháp chế (OQ-026). |

### 8.9 BR-68 — Đăng ký nghe tư vấn ghép → xử lý `consultRequest`

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Đăng ký | `caregiver` | Đăng ký nghe tư vấn ghép gan từ app (Hồ sơ › Ghép gan) — tạo `consultRequest`. |
| 2 | Tiếp nhận | Khoa | Xem danh sách đăng ký; phân công xử lý. |
| 3 | Sắp lịch | `nurse`/`doctor` | Sắp lịch tư vấn (`tuVanGhep`, hình thức `trucTiep`/`video`) và xác nhận với gia đình. |
| 4 | Theo dõi | `caregiver` | Theo dõi trạng thái đăng ký và tiến độ chuẩn bị ghép trên app. |

### 8.10 BR-69 — Xuất báo cáo CSV + rà soát nhật ký audit

| # | Bước | Chủ thể | Nội dung |
|---|---|---|---|
| 1 | Tạo báo cáo | `head` | Mở `/admin`, chọn phạm vi báo cáo tổng quan khoa. |
| 2 | Xuất CSV | Hệ thống | Xuất CSV cho người có quyền `report:export` (head); chọn xuất số điện thoại phải hiện cảnh báo quyền riêng tư. |
| 3 | Ghi audit | Hệ thống | Mọi lượt xuất được ghi audit nhóm `export` (kết quả `ok`/`denied`); `detail` không chứa giá trị lâm sàng. |
| 4 | Rà soát | `head` | Rà soát nhật ký audit định kỳ (`audit:read`) theo quy trình khoa. |

---

## 9. Ràng buộc, giả định và rủi ro nghiệp vụ

### 9.1 Ràng buộc và giả định

| ID | Loại | Nội dung |
|---|---|---|
| BR-30 | Ràng buộc | Dữ liệu hiện là **dữ liệu mẫu trong bộ nhớ** (`packages/core/src/api.ts`), có độ trễ mạng giả lập và **reset khi tải lại trang**; chưa có máy chủ/cơ sở dữ liệu thật. (Đúng cho prototype đến 2026-12-19; V1 thay thế bằng backend thật.) |
| BR-31 | Ràng buộc | Backend **NestJS `apps/api`** mới chỉ là scaffold: có `GET /health`, `GET /patients`, `GET /patients/:id` (seed trong bộ nhớ); chưa có DB thật, xác thực thật, validation/DTO theo hợp đồng, WebRTC thật, push thật. |
| BR-32 | Ràng buộc (hiện trạng prototype) | Chưa có nhà cung cấp gọi video WebRTC — phòng khám video hiện chỉ hiện camera bác sĩ và trạng thái chờ. Chưa có thông báo đẩy (lịch hẹn, kết quả đã duyệt, tin nhắn). |
| BR-33 | Ràng buộc | Các ngưỡng phân loại triệu chứng trong `packages/core/src/triage.ts` là **ngưỡng tạm**, cần khoa phê duyệt trước khi dùng thật. |
| BR-34 | Giả định | Quy ước tuổi: **PELD cho dưới 12 tuổi, MELD 3.0 từ 12 tuổi** theo quy tắc tuổi của OPTN. Công thức PELD đề xuất mặc định bản **UNOS 2002 cổ điển** (chờ khoa chốt — OQ-037); OPTN đổi công thức từ 2023-07-13 nên khoa phải chọn một bản (xem Phụ lục SRS). Tuổi tính tại ngày lấy mẫu xét nghiệm; [cần xác minh OPTN] hạng tử tuổi 0,436 có kéo dài tới 24 tháng cho trẻ được đưa vào danh sách chờ trước 1 tuổi hay không (OQ-038). |
| BR-35 | Giả định | Khoa sẽ duyệt nội dung tài liệu hướng dẫn, màu thẻ phân (hiện là màu xấp xỉ trên màn hình, cần hiệu chỉnh theo thẻ in của khoa), số điện thoại liên hệ và mẫu "không triệu chứng hôm nay" cho trẻ em trước khi phát hành. |

### 9.2 Rủi ro nghiệp vụ

| ID | Rủi ro | Khả năng | Ảnh hưởng | Biện pháp giảm thiểu |
|---|---|---|---|---|
| BR-70 | **Pháp lý chuyển dữ liệu xuyên biên giới**: dùng Expo Push (đi qua FCM/APNs), push service của trình duyệt, EAS khi chưa đủ căn cứ theo Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP. | Trung | Cao | Ưu tiên hạ tầng nội địa (PostgreSQL VNG/FPT/self-host, vStorage/MinIO, ai-extractor gọi server OCR nội bộ, nền tảng video self-host trong nước từ V1); ban pháp chế đánh giá từng vendor trước khi dùng thật; payload push không chứa PHI; kênh dự phòng SMS/Zalo ZNS nội địa; AI chạy dịch vụ nội bộ — không có egress AI ra nước ngoài; chỉ xử lý dữ liệu thật khi có đồng ý người bệnh + dịch vụ vận hành nội bộ. |
| BR-71 | **Phê duyệt lâm sàng chưa hoàn tất**: ngưỡng triage (gồm `dauBung`/`ngua` đơn lẻ → `stable`, `phanBac` → `danger` bất kể thẻ, ngưỡng sốt 38,5 vs 38,0 °C), công thức PELD (UNOS 2002 vs OPTN 2023), màu thẻ phân, số điện thoại, mẫu `noSymptoms` cho trẻ em vẫn là giá trị tạm/xấp xỉ. | Cao | Cao | Tổ chức buổi ký duyệt với khoa trước khi dùng thật; mọi giá trị tạm ghi rõ "đề xuất cần duyệt"; hiệu chỉnh màu thẻ theo thẻ in; không vận hành dữ liệu thật khi chưa duyệt. |
| BR-72 | **Phụ thuộc nhà cung cấp nước ngoài**: Expo Push Service (không SLA) và FCM/APNs phía sau. | Trung | Trung | nền tảng video self-host trong nước từ V1; dịch vụ ngoài đi qua adapter, đổi nhà cung cấp không đổi nghiệp vụ (ADR-019); nhắc thuốc/lịch hẹn chạy cục bộ offline; Web Push tự host cho web; kênh dự phòng SMS/Zalo ZNS cho cảnh báo Nguy hiểm; giao thức chuẩn S3-compatible để đổi provider không đổi code. |
| BR-73 | **Chủ thể dữ liệu là trẻ em**: đồng ý phải do cha mẹ/người giám hộ; dữ liệu sức khỏe trẻ em đặc biệt nhạy cảm; liên kết hồ sơ nhiều người thân. | Cao | Cao | `PatientLink` với căn cứ `guardian`/`legalRep` và xác minh quan hệ (`verifiedBy`); đồng ý do người giám hộ thực hiện; chỉ chủ thể có căn cứ `self`/`guardian`/`legalRep` quản lý liên kết/đồng ý; thu thập tối thiểu; payload push không chứa PHI; audit mọi truy cập. |
| BR-74 | **Đội nhận bàn giao chưa quen stack** (Drizzle, contract-first, Expo native modules, tích hợp server OCR nội bộ, nền tảng video self-host…); bên nhận bàn giao vận hành chưa được chỉ định. | Trung | Trung | Tài liệu hóa đầy đủ (BRD/SRS, ADR, contract `packages/contracts`); phương án B Prisma 7 nếu đội chỉ quen Prisma; contract-first cho phép 3 team làm song song; đào tạo + hỗ trợ chuyển giao; vận hành adapter OCR và nền tảng video self-host kèm bus factor ≥ 2 người đào tạo chéo (ARCHITECTURE.md mục 11, RK-10 — đề xuất cần duyệt); BGĐ/CNTT chỉ định bên nhận bàn giao, mô hình vận hành và helpdesk (OQ-047). |
| BR-75 | **Hạ tầng bệnh viện hạn chế**: mạng ra ngoài không ổn định, ngân sách giới hạn, có thể không có Redis. | Trung | Trung | Môi trường dev tự chủ offline (Docker Compose); khi mất Redis, hàng đợi chuyển thủ công theo runbook (ADR-008); optimistic UI + hoạt động cục bộ (nhắc thuốc offline); kế hoạch khôi phục theo RTO 4 h, RPO đề xuất ≤ 1 giờ cho dữ liệu lâm sàng (chờ CNTT BV); hạ tầng nội địa chi phí hợp lý. |
| BR-76 | **Phân loại tự động sai/thiếu nhạy** (triage chỉ hỗ trợ, không thay thế đánh giá lâm sàng). | Trung | Cao | Khoa ký duyệt ngưỡng trước khi dùng thật; bộ luật có phiên bản, lưu `rulesetVersion` (FR-209); các điểm triage còn mở ghi vào hazard log (OQ-041); mọi báo cáo được `nurse`/`doctor` xử lý; `head` giám sát cảnh báo chưa xử lý; audit đầy đủ. |
| BR-77 | **Phân loại thiết bị y tế (SaMD) chưa kết luận**: triage hướng dẫn hành động cho gia đình và điểm PELD/MELD có thể bị xếp là phần mềm thiết bị y tế. | Chưa rõ | Cao | Ghi "chưa kết luận — cần pháp chế xác minh" (OQ-052); hazard log do Trưởng khoa ký (`docs/04-quality/HAZARD-LOG.md`); nhãn "công cụ hỗ trợ" trên UI; đưa kết luận pháp chế vào điều kiện tiên quyết trước M8 (thí điểm dùng dữ liệu thật). |
| BR-78 | **Tích hợp server OCR nội bộ chậm hoặc không đạt** (hợp đồng API, độ chính xác, đơn vị trả về, SLA chưa rõ). | Trung | Cao | Spike tích hợp ở M1; nhập xét nghiệm thủ công FR-408 (Must) làm đường dự phòng; chuẩn hóa đơn vị FR-409; điều kiện AI chỉ chặn chức năng AI, không chặn go-live toàn hệ thống. |
| BR-79 | **Cảnh báo Nguy hiểm ngoài giờ không có người nhận** (gia đình nghĩ app được theo dõi 24/7). | Trung | Cao | Ack + leo thang FR-1207; lịch trực do khoa + BGĐ chốt (OQ-032); app ghi rõ "không thay thế cấp cứu"; số trực thật trước M8; KPI BR-16/BR-17. |

> **Rủi ro event bus (ADR-017, review kiến trúc CP1 2026-12-22):** sự kiện mất khi Valkey mất dữ liệu, trùng/đảo thứ tự, poison message/DLQ, nhất quán sau làm trễ thu hồi quyền/đồng ý, worker chết làm mất mọi đường giao thông báo, lockout bị lạm dụng khóa nhân viên trực — theo dõi tại `docs/04-quality/HAZARD-LOG.md` **HZ-48…HZ-53** (đề xuất, chờ khoa; OQ-003). Bản thân `DangerAlert` tạo cùng giao dịch với báo cáo, không phụ thuộc hàng đợi (SRS FR-1207, HZ-01). Không chép lại chi tiết ở đây.

---

## 10. Tiêu chí thành công

1. **BR-40** — Người chăm sóc ghi nhận được triệu chứng/cân nặng/thuốc mỗi ngày, và một triệu chứng "Nguy hiểm" xuất hiện ngay ở đầu hàng chờ của bác sĩ với lý do phân loại rõ ràng.
2. **BR-41** — Bác sĩ mở một hồ sơ và thấy đủ 6 tab (Tổng quan, Bệnh sử và khám, Kết quả, Điều trị, Ghép gan, Trao đổi) với điểm PELD/MELD là số liệu dẫn đầu ở tab Tổng quan.
3. **BR-42** — Một kết quả xét nghiệm do AI trích xuất chỉ vào hồ sơ **sau khi nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị**; giá trị có độ tin cậy < 0,8 được đánh dấu và buộc đối chiếu nguồn trước khi duyệt; khi OCR lỗi/không chắc, nhân viên nhập tay được kết quả có đơn vị và ngày lấy mẫu (BR-91).
4. **BR-43** — Số câu hỏi lặp lại về tiến độ ghép qua kênh tin nhắn giảm ≥ 50% so với baseline (đề xuất cần duyệt) — cách đo: baseline đo thủ công trong thí điểm (M8), thống nhất với kế hoạch đo baseline ở mục 3.2 (đề xuất, chờ khoa + PO, OQ-054); sau đó nhân viên gắn thẻ chủ đề "tiến độ ghép" cho tin nhắn để đếm (đo ngoài hệ thống nếu chưa có chức năng gắn thẻ; phương án thay thế dựa trên sự kiện — lượt xem màn Ghép gan so với số tin nhắn hỏi tiến độ — đề xuất, chờ khoa + PO chốt, OQ-054); gia đình theo dõi được tiến độ chuẩn bị ghép (người nhận, người hiến, hồ sơ thiếu) trên app mà không cần hỏi lại khoa.
5. **BR-44** — Trưởng khoa xuất được báo cáo CSV từ `/admin` phục vụ báo cáo nội bộ.
6. **BR-45** — Các chức năng đánh dấu "Chưa làm" (máy chủ/DB thật, xác thực, WebRTC, push, phê duyệt ngưỡng/công thức/thẻ phân/số liên hệ, quy trình vận hành tích hợp server OCR nội bộ, liên kết hồ sơ và đồng ý, DPIA, hazard log được Trưởng khoa ký, số trực thật thay số placeholder) được hoàn tất **trước khi đưa vào sử dụng thật**, không xem là đã hoàn thiện. Bước nghiệm thu định kỳ: `grep '13/2023'` trên repo — mọi kết quả phải kèm cụm "(đã hết hiệu lực)" (NFR-070).
7. **BR-80** — Xác thực & phân quyền thật: 100% endpoint trừ danh sách công khai (`/health`, đăng nhập, gửi/xác minh OTP, kích hoạt lời mời) yêu cầu xác thực (JWT access 15 phút + refresh rotation, MFA TOTP cho nhân viên) và kiểm tra `can()` với phạm vi `teamId` ngay trong câu truy vấn; nhập sai mật khẩu 5 lần khóa 15 phút; kiểm thử xác nhận `admin` không đọc được dữ liệu lâm sàng và bị từ chối xuất CSV (403).
8. **BR-81** — Upload thật: 100% tài liệu lâm sàng tải qua presigned URL (bucket private, MIME allowlist, ≤ 20 MB/tệp) và được scan virus trước khi vào hàng đợi AI.
9. **BR-82** — Video thật (chỉ áp dụng nếu làm video, OQ-107): 100% cuộc khám video ở V1 chạy trên nền tảng video self-host trong nước, 1:1 E2EE (khi sự cố, lịch hẹn chuyển khám trực tiếp/gọi điện theo phương án dự phòng — không tính là vi phạm tiêu chí); token phòng họp chỉ cấp cho người có quyền `video:join` trên đúng lịch hẹn; phòng khám không còn ở trạng thái "chỉ hiện camera bác sĩ + chờ".
10. **BR-83** — Push thật: 100% sự kiện lịch hẹn, kết quả đã duyệt, tin nhắn mới và cảnh báo "Nguy hiểm" được gửi qua kênh thông báo với payload không chứa PHI; cảnh báo "Nguy hiểm" có kênh dự phòng kích hoạt khi push không khả dụng hoặc cảnh báo chưa ack sau T phút (FR-1206) — SMS/Zalo ZNS (Should, nâng thành Must khi chốt nhà cung cấp); trước khi chốt: điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo Nguy hiểm; mọi cảnh báo "Nguy hiểm" được ack hoặc leo thang theo FR-1207.

---

## 11. Vết truy (traceability)

> **Nguồn chuẩn: SRS mục 5.1.** Bảng dưới đây là ánh xạ ngược BR → FR/NFR **sinh lại từ SRS 5.1** (bản 2.9, 2026-12-22 — bổ sung NFR-036 → BR-10, BR-16, BR-23, BR-29, BR-79 và NFR-077 → BR-20, BR-28, BR-29; dải FR/NFR liền nhau được gộp bằng "…"); khi lệch, SRS 5.1 thắng và bảng này phải sinh lại — không sửa tay. Bao gồm các BR bổ sung đưa vào SRS ở bản 2.7: FR-109 → BR-90; FR-408, FR-409 → BR-91; FR-1701…FR-1705 → BR-92; FR-209, FR-1207 → BR-16, BR-17, BR-79; NFR-018, NFR-019, NFR-035, NFR-076 → BR-29; hazard log/SaMD → BR-77; rủi ro OCR → BR-78. Ánh xạ FR-1208 ↔ BR-50/BR-60 và FR-1207 ↔ BR-59/BR-83 theo SRS 5.1 (bản 2.6 của BRD ghi khác — đã bỏ).

| BR-ID | Nội dung tóm tắt | Nhóm FR/NFR (SRS) | Ghi chú |
|---|---|---|---|
| BR-01 | Nền tảng duy nhất toàn hành trình | FR-101, FR-109, FR-202 | Nền tảng chung |
| BR-02 | Hai mặt sử dụng cho 5 vai trò | FR-108, FR-201, FR-207, FR-208, FR-505, FR-506, FR-703, FR-1501…FR-1503, FR-1505, FR-1705; NFR-050 | — |
| BR-03 | Chấm điểm PELD/MELD 3.0 | FR-102, FR-106, FR-301…FR-305, FR-409 | — |
| BR-04 | AI đọc hồ sơ có duyệt | FR-401…FR-409; NFR-002 | — |
| BR-10 | Báo cáo nguy hiểm lên đầu hàng chờ | FR-202…FR-206, FR-209, FR-504, FR-1207, FR-1702; NFR-035, NFR-036, NFR-061 | — |
| BR-11 | Hồ sơ 6 tab duy nhất | FR-101…FR-109, FR-1701 | — |
| BR-12 | Gia đình ghi nhận hằng ngày + cảnh báo | FR-201, FR-204, FR-207, FR-208, FR-501…FR-503, FR-505, FR-506, FR-1208 | — |
| BR-13 | AI giảm nhập liệu, nhân viên có `document:approve` quyết định cuối | FR-401…FR-408 | — |
| BR-14 | Minh bạch tiến trình ghép | FR-601, FR-602, FR-801…FR-805, FR-1704 | — |
| BR-15 | Báo cáo, trích xuất | FR-901…FR-906 | — |
| BR-16 | KPI thời gian từ báo cáo Nguy hiểm đến ack | FR-209, FR-1207; NFR-036 | Mới (2.6) |
| BR-17 | KPI tỉ lệ cảnh báo được ack trong T | FR-209, FR-1207 | Mới (2.6) |
| BR-20 | NFR cấp cao — bảo mật & quyền riêng tư | FR-407, FR-904, FR-1008, FR-1204, FR-1506, FR-1601…FR-1603; NFR-010, NFR-012, NFR-016…NFR-019, NFR-060, NFR-070, NFR-072, NFR-074…NFR-077 | Xem mục 7 |
| BR-21 | NFR cấp cao — nhóm điều trị & break-glass | FR-902, FR-903, FR-1006, FR-1007, FR-1104; NFR-011 | Xem mục 7 |
| BR-22 | NFR cấp cao — khả dụng | NFR-020, NFR-021, NFR-040 | Xem mục 7 |
| BR-23 | NFR cấp cao — hiệu năng, tài nguyên & khả dụng (uptime) | NFR-001…NFR-008, NFR-030…NFR-036 | Xem mục 7 |
| BR-24 | NFR cấp cao — truy cập WCAG 2.2 AA | NFR-020, NFR-021 | Xem mục 7 |
| BR-25 | NFR cấp cao — hiệu năng & tài nguyên AI/hàng đợi | NFR-002, NFR-060 | Xem mục 7 |
| BR-26 | NFR cấp cao — vận hành & dự phòng | NFR-017, NFR-060, NFR-061 | Xem mục 7 |
| BR-27 | NFR cấp cao — khả dụng & trải nghiệm cảm ứng | NFR-020, NFR-021, NFR-040 | Xem mục 7 |
| BR-28 | NFR cấp cao — pháp lý & đồng ý | NFR-010, NFR-018, NFR-070, NFR-074…NFR-077 | Xem mục 7 |
| BR-29 | NFR cấp cao — an toàn & tuân thủ vận hành | NFR-018, NFR-019, NFR-035, NFR-036, NFR-066, NFR-076, NFR-077 | Mới (2.6) — xem mục 7 |
| BR-30…BR-35 | Ràng buộc & giả định | BR-31 → FR-406, FR-603; BR-32 → FR-603; BR-33 → FR-203; BR-34 → FR-301, FR-305; BR-30, BR-35 → — (không tạo FR; căn cứ hiện trạng repo) | — |
| BR-40…BR-45 | Tiêu chí thành công | BR-40 → FR-201…FR-206, FR-209, FR-1207, FR-1702; BR-41 → FR-101…FR-108, FR-408; BR-42 → FR-404, FR-405; BR-43 → FR-801…FR-805; BR-44 → FR-905; BR-45 → FR-1001…FR-1406, FR-1501…FR-1604, FR-305; NFR-070, NFR-071 (theo ghi chú cuối SRS 5.1; điều kiện trước khi dùng dữ liệu thật đầy đủ tại mục 13.2, gồm NFR-076) | Mỗi tiêu chí đo được |
| BR-50 | Theo dõi & triage | FR-201…FR-206, FR-209, FR-504, FR-1207, FR-1702 | — |
| BR-51 | Hồ sơ 6 tab | FR-101…FR-109, FR-408, FR-1701 | — |
| BR-52 | Chấm điểm | FR-106, FR-301…FR-305, FR-409 | — |
| BR-53 | AI đọc hồ sơ | FR-104, FR-401…FR-409, FR-1601, FR-1602, FR-1604; NFR-071, NFR-072 | — |
| BR-54 | Thuốc & lịch uống | FR-105, FR-501…FR-504, FR-1203, FR-1208 | — |
| BR-55 | Lịch hẹn & video | FR-601…FR-603, FR-1203, FR-1301…FR-1303, FR-1704 | — |
| BR-56 | Tin nhắn | FR-107, FR-701…FR-703, FR-1105, FR-1703 | — |
| BR-57 | Quy trình ghép | FR-106, FR-801…FR-805 | — |
| BR-58 | Quản trị & báo cáo | FR-901…FR-906; NFR-012 | — |
| BR-59 | Nền tảng đích (auth/upload/push) | FR-1001…FR-1009, FR-1101…FR-1105, FR-1201, FR-1202, FR-1204…FR-1206, FR-1401…FR-1406, FR-1701; NFR-013…NFR-017, NFR-019 | — |
| BR-60…BR-69 | Quy trình nghiệp vụ | BR-60 → FR-201…FR-206, FR-209, FR-1207, FR-1702; BR-61 → FR-401…FR-408; BR-62 → FR-601…FR-603, FR-1301…FR-1304, FR-1704; BR-63 → FR-501…FR-504; BR-64 → FR-801…FR-805; BR-65 → FR-903, FR-1007; NFR-011; BR-66 → FR-109, FR-1005, FR-1501…FR-1506, FR-1705; BR-67 → FR-1601…FR-1604; NFR-072; BR-68 → FR-804; BR-69 → FR-904, FR-905 | — |
| BR-70…BR-79 | Rủi ro | BR-70 → FR-1206, FR-1304; NFR-070, NFR-073, NFR-076; BR-71 → FR-202, FR-203, FR-209, FR-301, FR-305; BR-72 → FR-1203, FR-1206, FR-1304, FR-1401; NFR-064, NFR-073; BR-73 → FR-1501…FR-1506, FR-1601, FR-1603, FR-1604, FR-1705; NFR-010, NFR-011, NFR-072, NFR-074…NFR-076; BR-74 → NFR-062, NFR-063, NFR-066; BR-75 → FR-1205; NFR-017, NFR-031…NFR-033, NFR-035, NFR-060…NFR-063; BR-76 → FR-202, FR-205, FR-209, FR-904, FR-1207; BR-77 → FR-202, FR-301…FR-305; BR-78 → FR-401…FR-409; BR-79 → FR-209, FR-1207; NFR-036 | — |
| BR-80…BR-83 | Tiêu chí thành công phần đích | BR-80 → FR-1001…FR-1009; NFR-011, NFR-013…NFR-015; BR-81 → FR-1101…FR-1105; BR-82 → FR-603, FR-1301…FR-1304; BR-83 → FR-1201…FR-1206, FR-1208 | Mỗi tiêu chí đo được |
| BR-90 | Tiếp nhận người bệnh & mã hồ sơ | FR-109 | Mới (2.6) |
| BR-91 | Nhập xét nghiệm thủ công & chuẩn hóa đơn vị | FR-408, FR-409 | Mới (2.6) |
| BR-92 | App nhân viên mobile | FR-1701…FR-1705 | Mới (2.6) |

---

### 11.1 Phân tích stakeholder (BABOK v3)

| Vai trò | Quan tâm chính | Mức ảnh hưởng | Kênh trao đổi | Mức tham gia phê duyệt |
|---|---|---|---|---|
| Người bệnh và gia đình/người giám hộ | Theo dõi bệnh, an tâm, quyền riêng tư, đồng ý | Cao | App di động; tin nhắn; buổi tư vấn | Đồng ý dữ liệu (`care`/`aiReading`); phản hồi trải nghiệm |
| Bác sĩ, điều dưỡng, trưởng khoa | Chất lượng lâm sàng, giảm tải thủ công, giám sát | Cao | Web; họp khoa; buổi ký duyệt lâm sàng | Ký duyệt ngưỡng/công thức/thẻ phân/nội dung |
| Trưởng khoa (an toàn lâm sàng) | An toàn lâm sàng của triage/điểm, hazard log | Cao | Hazard log (`docs/04-quality/HAZARD-LOG.md`); buổi ký duyệt lâm sàng | Ký hazard log và bộ ca kiểm thử lâm sàng (M7) |
| Quản trị CNTT | Vận hành tài khoản, hạ tầng, an toàn thông tin, server OCR nội bộ | Trung | Web; trao đổi kỹ thuật định kỳ | Phê duyệt hạ tầng và chính sách vận hành; cung cấp hợp đồng API/SLA server OCR |
| Ban giám đốc bệnh viện | Chỉ đạo, ngân sách, tuân thủ | Cao | Báo cáo định kỳ; cuộc họp ban | Phê duyệt chủ trương và ngân sách (ký mục 12) |
| Pháp chế bệnh viện | Tuân thủ Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP, chuyển dữ liệu xuyên biên giới | Cao | Hồ sơ pháp lý; buổi làm việc chuyên đề | Ký duyệt pháp lý trước khi dùng dữ liệu thật |
| Nhà cung cấp (Expo/FCM/APNs, nhà cung cấp cloud nội địa, SMS/Zalo) | Hợp đồng, SLA, an toàn dữ liệu | Trung | Đánh giá vendor; hợp đồng/DPA | Được đánh giá pháp lý; không tham gia phê duyệt nội bộ |
| Cơ quan quản lý (Sở Y tế, hệ thống quốc gia) | Quy định ngành, báo cáo | Thấp (giám sát) | Văn bản; báo cáo định kỳ | Tham chiếu quy định — không ký duyệt tài liệu này |
| Đội nhận bàn giao (chưa chỉ định — chờ BGĐ/CNTT, OQ-047) | Hiểu stack (Drizzle, contract-first, Expo), vận hành sau bàn giao, helpdesk cho gia đình | Trung | Đào tạo; tài liệu BRD/SRS/ADR; hỗ trợ chuyển giao | Ký biên bản nhận bàn giao |

---

## 12. Kế hoạch phê duyệt

Tài liệu có hiệu lực sau khi được các bên liên quan phê duyệt theo bảng dưới đây:

| Vai trò | Họ tên | Chữ ký | Ngày |
|---|---|---|---|
| Đại diện Ban giám đốc bệnh viện (chủ trương, ngân sách) | | | |
| Trưởng khoa Gan mật tụy & Ghép gan | | | |
| Đại diện CNTT / đơn vị triển khai | | | |
| Đại diện pháp chế bệnh viện | | | |
| Đại diện QA/UAT (biên bản UAT theo `docs/04-quality/TEST-STRATEGY.md`, mốc M7) | | | |

> Sau khi ký, bản 2.7 là baseline đóng băng (commit + tag trong repo ở sprint 0 — OQ-002); mọi thay đổi phạm vi sau đó đi qua yêu cầu thay đổi (change request).
>
> Đi kèm tài liệu này: danh sách **Câu hỏi mở cho phê duyệt** ([OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md)) cần các bên trả lời trước hoặc trong buổi ký duyệt.

---

## 13. Phụ lục

### 13.1 Hiện trạng prototype (đúng tới 2026-12-19)

> Ghi chú: các nguồn research đã đối chiếu số liệu 2026-12-19; khi lệch, lấy TECH-STACK/BRD/SRS làm chuẩn.

| Hạng mục | Hiện trạng | Ghi chú |
|---|---|---|
| `apps/web` (Next.js 16 + Tamagui) | Đầy đủ màn hình bác sĩ/quản trị: `/doctor` (triage), hồ sơ 6 tab, `/doctor/review`, lịch hẹn, tin nhắn, `/admin/*` | Chạy trên mock trong bộ nhớ |
| `apps/mobile` (Expo SDK 58 + Expo Router) | Màn người bệnh (`/patient`, `/patient/symptoms`, `/patient/medications`, `/patient/messages`, 12 màn `/patient/record/*`) + màn nhân viên (`/staff/*`) + `/video-call/[id]` (demo) | Chạy trên mock; video chỉ hiện camera bác sĩ + trạng thái chờ |
| `packages/core` | Types, PELD/MELD, luật triage (ngưỡng tạm), `access.ts` (can/PERMS), mock `api.ts` | Mock reset khi reload; nút "Giả lập mất mạng" kiểm thử optimistic rollback |
| `packages/contracts` | Đã tồn tại: zod schema (common, patients: symptom-report, registry), tsup build + watch; `dist/`, `openapi/openapi.json` đã tạo + build (chưa commit — sẽ commit theo PR contract) — khớp SRS mục 1.4 | Contract đầu tiên: `POST /v1/patients/{id}/symptoms` |
| `packages/ui` | Thư viện thành phần duy nhất (Tamagui 3), token theo `DESIGN.md` | Đúng DESIGN.md |
| `apps/api` (NestJS 11) | `GET /health`, `GET /patients`, `GET /patients/:id` (seed trong bộ nhớ), cổng 3200 | Chưa có DB thật, auth thật, validation theo hợp đồng |
| AI đọc hồ sơ | Prototype `POST /api/ai/trich-xuat` (Next.js route handler) — theo quyết định 2026-12-22 đã bỏ SDK AI nước ngoài, gọi server OCR nội bộ của BV qua `OCR_SERVICE_URL`; không cấu hình → 503 | **Không còn egress AI ra nước ngoài. Cookie demo của prototype không dùng cho production.** Bản đích: worker gọi ai-extractor qua endpoint NestJS dưới `/v1` (tên chốt theo OQ-008). Cổng `AI_DPA_SIGNED` chỉ tồn tại ở prototype — bản đích bỏ, thay bằng cờ vận hành ai-extractor; chuỗi cổng đích xem FR-407 |
| Định tuyến | Web: `/login`, `/activate/[token]`, `/doctor`, `/doctor/patients`, `/doctor/patients/[id]`, `/doctor/review`, `/doctor/review/[id]`, `/doctor/appointments`, `/doctor/appointments/[id]`, `/doctor/messages`, `/admin`, `/admin/staff`, `/admin/staff/new`, `/admin/staff/[id]`, `/admin/roles`, `/admin/audit-log`, `/admin/teams`, `/admin/patient-accounts`. Mobile: `/` (đăng nhập), `/login/otp`, `/login/staff`, `/login/activate`, `/login/select-record`, `/patient`, `/patient/symptoms`, `/patient/medications`, `/patient/messages`, `/patient/record` (+ `administrative`, `appointments`, `emergency`, `family`, `history`, `nutrition`, `privacy`, `results`, `transplant`, `upload`, `articles`, `articles/[id]`), `/staff/*` (`patients`, `patients/scan`, `messages`, `appointments`, …), `/video-call/[id]`. Query params: `?tab=tong-quan\|benh-su\|ket-qua\|dieu-tri\|transplant\|trao-doi`, `?ho-so=`, `?trang-thai=`, `?xem-xet=` | Giữ nguyên ở V1 |
| Chưa triển khai | DB thật, xác thực & phân quyền thật, WebRTC thật, push thật | Điều kiện tiên quyết trước khi dùng thật (BR-45) |
| Khoảng cách prototype ↔ đặc tả V1 | Danh sách chi tiết (ID GAP-xx, vị trí trong code, hệ quả, milestone xử lý) tại `docs/04-quality/PROTOTYPE-GAPS.md` — gồm route AI prototype `POST /api/ai/trich-xuat` bị bỏ ở V1 (không cấu hình `OCR_SERVICE_URL` ở tầng web production) | SRS là chuẩn; code prototype không phải oracle |
| Chờ khoa duyệt | Ngưỡng triage (gồm `dauBung`/`ngua`, ngưỡng sốt, `phanBac` + thẻ 4–7), công thức PELD (UNOS 2002 cổ điển — khoa chọn bản), màu thẻ phân (xấp xỉ, cần hiệu chỉnh theo thẻ in), số điện thoại liên hệ, mẫu `noSymptoms` cho trẻ em | BR-33…BR-35 |

### 13.2 Roadmap nhóm "chưa làm" (cập nhật theo TECH-STACK mục 11)

**Roadmap kỹ thuật (thứ tự ticket gợi ý):**

> Ghi chú: roadmap lấy từ TECH-STACK mục 11; trạng thái theo repo (Đã xong / đang dở) ghi ngay trong cột Nội dung — khi lệch với TECH-STACK, lấy trạng thái tại bảng này.

| # | Bước | Nội dung |
|---|---|---|
| 1 | Package hợp đồng | **Đã xong:** tạo `packages/contracts` (`@liver-care/contracts`) + tsup build + watch script; đã thêm zod cho `apps/mobile` và `apps/api`. |
| 2 | Contract tiếp theo | `GET /v1/patients`, `GET /v1/patients/:id`, `PATCH /v1/patients/:id/profile` (thay `patient.interface.ts` tự định nghĩa ở `apps/api`) — **đang dở**. |
| 3 | Nền tảng mobile native | Bổ sung `app.json` (android.package, ios.bundleIdentifier, extra.eas.projectId) + `expo-dev-client`. |
| 4 | Hợp nhất nền tảng | Dồn util trùng lặp về `@liver-care/core` (fold/daysSince/stamp/num/todayKey) + hardening UI token. |
| 5 | Upload MVP | Presigned upload (api + web + mobile) theo luồng đã chốt (mục 4.1.3). |
| 6 | Đồng bộ trích dẫn pháp lý trong tài liệu | **Đã hoàn tất 2026-12-20** (chỉ là đồng bộ trích dẫn — các việc pháp lý thực chất như DPIA, đánh giá xuyên biên giới, mẫu đồng ý, SaMD vẫn mở, xem "Điều kiện tiên quyết"): đồng bộ trích dẫn pháp lý (Luật 91/2025/QH15 + Nghị định 356/2025/NĐ-CP) tại FEATURES.md, README.md, route.ts, docs/archive/backend-architecture.md, docs/archive/web-native-features.md; kiểm tra `grep '13/2023'` (mọi kết quả phải kèm cụm "đã hết hiệu lực") là bước nghiệm thu định kỳ (BR-45). |
| 7 | Thay dịch vụ trích xuất ngoài của prototype bằng ai-extractor nội bộ | Route prototype đã bỏ SDK AI nước ngoài, gọi server OCR nội bộ qua `OCR_SERVICE_URL`. Bản đích: worker BullMQ gọi **ai-extractor — adapter tới server OCR nội bộ sẵn có của BV** qua HTTP/gRPC nội bộ (giao thức chốt theo OQ-008); NFR-071 là quy trình vận hành tích hợp server OCR (phiên bản, đánh giá chất lượng định kỳ); không có egress AI ra nước ngoài. |

**Milestone V1 (gắn với BR-45):**

| Giai đoạn | Kết quả đầu ra | Phụ thuộc | Điều kiện hoàn thành |
|---|---|---|---|
| Sprint 0 — Khởi động (trước M1) | Commit baseline tài liệu + mã nguồn và gắn tag bản đem ký; chốt đội dự án có tên người (OQ-001); backlog từ FR của SRS + Definition of Ready/Done + nhịp sprint (OQ-002); gửi yêu cầu chính thức spec API server OCR cho CNTT BV (OQ-009); chọn vendor SMS và nộp hồ sơ brandname (OQ-006); duyệt phân tầng MoSCoW (OQ-004) | — | Có tag baseline; đội và backlog sẵn sàng cho sprint 1; yêu cầu spec OCR và hồ sơ brandname đã gửi |
| M1 — Nền móng: repo + contracts + nền api + khung module/event + DB + auth nhân viên khung + spike | Repo + kiểm tra local (`pnpm typecheck && pnpm test && pnpm lint`) trước mỗi commit, CI bật khi chốt OQ-060; Docker Compose chạy local; `@liver-care/contracts` hoàn chỉnh cho M1; **F1 nền api** (env validate bằng zod, kết nối DB + Valkey, `ZodValidationPipe`, prefix `/v1`, khóa JWT từ env); **E1 khung module + event envelope** (modular monolith hướng sự kiện — ADR-017); schema PostgreSQL/Drizzle 0.45 + migration đầu tiên; khung xác thực nhân viên; **event bus tối thiểu** (outbox + relay + `processed_events`; không dựng bus tổng quát; `DangerAlert` không đi qua bus — SRS FR-1207); spike tích hợp server OCR nội bộ (BR-78); spike xác minh backend hàng đợi PostgreSQL (S2 — ADR-008). Staging dựng khi chốt phương án hạ tầng (OQ-012) — không là điều kiện thoát M1 | Sprint 0; event bus làm **sau kết luận spike S2**; HZ-48…HZ-53 đã ghi hazard log và chờ khoa đánh giá trước event bus (OQ-003) | Kiểm tra local xanh (thay "CI xanh" cho tới khi bật CI — OQ-060); build contracts sạch; `openapi/openapi.json` được commit; migration chạy được trên Docker Compose local; mỗi checkpoint M1 có **cổng quyết định kiến trúc** (vd. CP1: chốt các điểm thiết kế chặn của review kiến trúc trước khi làm schema; trước event bus: kết luận S2 + hazard log cập nhật) — chưa qua cổng thì không làm task phụ thuộc; có kết luận spike OCR (hợp đồng API, đơn vị trả về) — nếu CNTT BV chưa cấp spec: adapter chạy với mock theo spec giả định, spike thật dời sang M3 (đề xuất) |
| M2 — Xác thực & phân quyền (FR-1001…FR-1009, khớp BR-59/BR-80) | Đăng nhập 2 bước, JWT/refresh, OTP SMS, khóa tài khoản, `can()`/`PERMS` (35 quyền) với scope `teamId`; tạo hồ sơ người bệnh (FR-109) | M1; **đăng ký SMS brandname + vendor SMS sẵn sàng trước M2** để kiểm thử OTP end-to-end (OQ-006) — không để tới go-live | 100% endpoint trừ danh sách công khai (`/health`, đăng nhập, gửi/xác minh OTP, kích hoạt lời mời) yêu cầu xác thực; kiểm thử phân quyền khớp bảng grants (SRS 6.7) |
| M3 — Upload + AI chuỗi cổng + nhập tay (FR-1101…FR-1105, FR-407, FR-408, FR-409; khớp BR-59/BR-81/BR-91) | Presigned POST/GET 60 giây, scan virus (`scanStatus`), worker tạo job trích xuất sau scan sạch, chuỗi cổng AI, duyệt kết quả; nhập xét nghiệm thủ công + chuẩn hóa đơn vị | M2 | Upload presigned hoạt động cả 3 phía; chuỗi cổng kiểm thử đủ 503/401/403 |
| M4 — Video P1 self-host trong nước (FR-1301…FR-1304 — Should, OQ-107) | Cuộc gọi 1:1 E2EE trên nền tảng video + TURN tự host; token cấp theo lịch hẹn | M2 | Gọi video thật hoạt động theo lịch hẹn (quyền `video:join`) |
| M5 — Push + kênh dự phòng + ack/leo thang (FR-1201…FR-1207, FR-1702) | Push mobile/web (worker gửi qua BullMQ); kênh dự phòng SMS/Zalo ZNS (Should — Must khi chốt nhà cung cấp; kích hoạt khi push không khả dụng hoặc chưa ack sau T phút); ack + leo thang cảnh báo Nguy hiểm (`alert:ack`) | M2; giá trị T + lịch trực tạm (cấu hình được) chốt trước khi bắt đầu M5 (OQ-032) | Cảnh báo "Nguy hiểm" đến được `nurse`/`doctor` nhóm điều trị qua ≥ 1 kênh (trước khi chốt nhà cung cấp: điều dưỡng trực gọi điện thủ công); ack/leo thang kiểm thử được; payload không chứa PHI |
| M6 — Ký duyệt lâm sàng & pháp lý | Ngưỡng/công thức/thẻ phân/số liên hệ (bộ luật có phiên bản được duyệt — FR-209, `ruleset:approve`); quy trình vận hành tích hợp server OCR + đồng ý người bệnh; DPIA; kết luận SaMD; hồ sơ ATTT; pentest | — (chạy song song từ đầu dự án; riêng phần AI phụ thuộc M3) | Đủ "Điều kiện tiên quyết trước khi dùng dữ liệu thật" dưới đây — là cổng vào M8 |
| M7 — UAT + ký duyệt lâm sàng | UAT theo vai trò (5 vai trò × luồng chính) theo `docs/04-quality/TEST-STRATEGY.md`; bộ ca kiểm thử lâm sàng độc lập (không lấy code làm oracle) do khoa ký; hazard log được Trưởng khoa ký | M2…M6 | Biên bản UAT và biên bản ký duyệt lâm sàng (mục 12); ngày: chờ kế hoạch dự án |
| M8 — Thí điểm (pilot) **dùng dữ liệu thật** | Chạy với một nhóm điều trị và một số gia đình, song song quy trình hiện tại; đào tạo nhân viên, hướng dẫn gia đình; đo baseline BR-16/BR-17/BR-43 | M7 + **đủ "Điều kiện tiên quyết trước khi dùng dữ liệu thật"** (DPIA, kết luận SaMD, hazard log đã ký, pentest, hồ sơ ATTT được phê duyệt, bộ luật triage đã ký duyệt, số trực thật) | Tiêu chí thoát thí điểm do khoa + PO chốt trước M7; ngày, quy mô: chờ kế hoạch dự án (OQ-005) |
| M9 — Go-live | Mở rộng toàn khoa; helpdesk gia đình và bên nhận bàn giao vận hành sẵn sàng | M8 (điều kiện tiên quyết đã đạt từ trước M8 và còn hiệu lực) | Quyết định go/no-go của BGĐ + khoa; ngày: chờ kế hoạch dự án |

> Nghiệp vụ lõi (triệu chứng/triage server + phiên bản luật FR-209, ack FR-1207, tiếp nhận người bệnh FR-109, hồ sơ, nhập xét nghiệm FR-408/409, thuốc, lịch hẹn, tin nhắn, ghép gan, liên kết/đồng ý — tái hiện ngữ nghĩa các hàm mock ở backend) được làm theo lát cắt dọc song song M2–M5; thứ tự release, ước lượng và ngày mục tiêu chờ PO + BGĐ (OQ-005).
>
> **Nhân sự (đề xuất, chờ nhà thầu + BGĐ — OQ-001):** từ M1 cần tech lead, backend, web frontend, mobile, DevOps, QA, PO/PM (bán thời gian) — không chỉ hạ tầng kỹ thuật nền.

**Điều kiện tiên quyết trước khi dùng dữ liệu thật — phải đạt trước M8 (thí điểm dùng dữ liệu thật), không phải M9 (không phải việc kỹ thuật thuần túy):**

| Mục | Nội dung |
|---|---|
| Khoa ký duyệt | Bộ luật triage có phiên bản được khoa ký và `head` duyệt trong hệ thống (FR-209, `ruleset:approve`); ngưỡng phân loại triệu chứng (gồm `dauBung`/`ngua`, ngưỡng sốt 38,5 vs 38,0 °C, `phanBac` + thẻ 4–7), công thức PELD, ngưỡng phân nhóm 20/10, màu thẻ phân (hiệu chỉnh theo thẻ in), số điện thoại liên hệ, mẫu `noSymptoms` cho trẻ em, nội dung tài liệu hướng dẫn |
| Pháp lý AI | Quy trình vận hành tích hợp server OCR nội bộ (phiên bản, đánh giá chất lượng định kỳ — NFR-071) + sự đồng ý của người bệnh (đồng ý đọc AI `aiReading`) theo Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP. **Chỉ chặn chức năng AI**, không chặn dùng dữ liệu thật cho phần còn lại (nhập tay FR-408 thay thế) |
| Đánh giá vendor | Đánh giá chuyển dữ liệu xuyên biên giới cho Expo Push (qua FCM/APNs), push service của trình duyệt, EAS (ban pháp chế); SMS/Zalo ZNS bổ sung khi chọn vendor ngoài. Video self-host trong nước — không thuộc danh sách |
| DPIA & sự cố | DPIA hoàn tất trước M8 (OQ-053); phân vai bên kiểm soát / bên xử lý; đầu mối bảo vệ dữ liệu; quy trình ứng phó sự cố và thông báo vi phạm (NFR-076, NFR-018 — cần pháp chế xác minh căn cứ) |
| An toàn lâm sàng | hazard log rà soát + ký (trước UAT M7, còn hiệu lực tại M8); kết luận SaMD của pháp chế (BR-77, OQ-052); số trực thật cấu hình thay số placeholder ("Gọi khoa ngay" — OQ-051) |
| Thủ tục & vận hành | Đấu thầu/hợp đồng; hồ sơ an toàn thông tin cấp độ 3 được phê duyệt (chốt cấp độ trước M2 — OQ-013); pentest; tài khoản App Store/Google Play đứng tên BV (khởi động sớm vì cần cho UAT mobile M7 — đề xuất); SMS brandname đã đăng ký **từ trước M2** (OQ-006) + Zalo OA; đào tạo; helpdesk cho gia đình; bên nhận bàn giao vận hành — checklist chi tiết tại `docs/02-architecture/DEPLOYMENT.md` mục 8.5 |

### 13.3 Câu hỏi mở từ TECH-STACK mục 10

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Các câu liên quan tài liệu này: OQ-006, OQ-007, OQ-009, OQ-023, OQ-031, OQ-059 (trước đây là bảng ánh xạ TECH-STACK mục 10).

---

## 14. Câu hỏi mở cho phê duyệt

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Các câu liên quan tài liệu này: OQ-001, OQ-002, OQ-003, OQ-004, OQ-005, OQ-006, OQ-007, OQ-008, OQ-009, OQ-012, OQ-013, OQ-014, OQ-015, OQ-018, OQ-019, OQ-020, OQ-021, OQ-022, OQ-023, OQ-024, OQ-025, OQ-026, OQ-030, OQ-031, OQ-032, OQ-034, OQ-035, OQ-036, OQ-037, OQ-038, OQ-039, OQ-040, OQ-041, OQ-044, OQ-045, OQ-046, OQ-047, OQ-048, OQ-050, OQ-051, OQ-052, OQ-053, OQ-054, OQ-055, OQ-057, OQ-058, OQ-059.

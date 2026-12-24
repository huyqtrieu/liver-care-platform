# Đặc tả Yêu cầu Phần mềm (SRS)

**Dự án:** Nền tảng quản lý người bệnh suy gan giai đoạn cuối và ghép gan
**Đơn vị:** Khoa Gan mật tụy & Ghép gan – Bệnh viện Nhi Đồng 2 (Việt Nam)
**Đối tượng:** trẻ em < 12 tuổi (PELD) và người bệnh ≥ 12 tuổi (MELD 3.0)
**Chuẩn tài liệu:** IEEE 830-1998 — mô tả **sản phẩm đích V1**
**Phiên bản:** 2.18
**Ngày:** 2026-12-24
**Trạng thái:** Chờ phê duyệt

> Tài liệu này mô tả **sản phẩm đích V1**, không còn là bản bàn giao (handover) prototype. Nguồn căn cứ: `docs/01-requirements/BRD.md` (chuẩn hóa BABOK v3), `FEATURES.md`, `README.md`, `DESIGN.md`, `docs/02-architecture/TECH-STACK.md`, các ADR tại `docs/02-architecture/ARCHITECTURE.md` mục 10 (nghiên cứu ban đầu đã chuyển `docs/archive/` — chỉ là lịch sử, không dùng để triển khai), `packages/core/src/{types,access,triage,peld,meld}.ts`, `packages/contracts/`, `apps/api/`. Các phần chưa triển khai của bản đích được ghi rõ là "chưa triển khai / roadmap" kèm ID yêu cầu tương ứng.
>
> **Nguồn chân lý:** tài liệu này là **đặc tả đích V1** (gồm Phụ lục 6.7 — bảng quyền đích). Mã nguồn hiện tại là **prototype**, không phải chuẩn của bản đích: mọi sai lệch giữa prototype và đặc tả được ghi vào [`docs/04-quality/PROTOTYPE-GAPS.md`](../04-quality/PROTOTYPE-GAPS.md) kèm milestone xử lý, và mã nguồn sửa theo đặc tả (không sửa đặc tả theo mã nguồn).

---

## 0. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| Tên tài liệu | Đặc tả Yêu cầu Phần mềm (SRS) — Liver Care Platform |
| Phiên bản | 2.18 |
| Ngày | 2026-12-24 |
| Người soạn | Nhóm phân tích nghiệp vụ |
| Trạng thái | Chờ phê duyệt |
| Chuẩn tham chiếu | IEEE 830-1998 |

### 0.1 Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 (bàn giao) | trước 2026-12-19 | Nhóm phát triển prototype | Bản bàn giao: đặc tả đúng hiện trạng mã nguồn; FR-101…FR-905, NFR-001…NFR-050; phần chưa triển khai ghi "chưa triển khai / roadmap". |
| 2.0-chuẩn hóa | 2026-12-19 | Nhóm phân tích nghiệp vụ | Chuẩn hóa theo IEEE 830-1998 thành SRS cho sản phẩm đích V1: bổ sung mục đích/phạm vi, thuật ngữ, tổng quan tài liệu; mô tả tổng thể (kiến trúc đích, đặc điểm người dùng, ràng buộc, giả định, phân bổ yêu cầu); tái cấu trúc yêu cầu cụ thể gồm giao diện ngoài (người dùng/phần cứng/phần mềm), FR-101…FR-905 giữ nguyên ID và nghĩa với đủ 7 cột đặc tả (vào/xử lý/ra/tiêu chí chấp nhận/vai trò/ưu tiên/nguồn BR); bổ sung FR-10xx…FR-14xx (xác thực & phân quyền, tài liệu & upload, thông báo, gọi video, hợp đồng API & nền tảng); hiệu năng có số cụ thể (ghi "đề xuất cần duyệt" cho số mới); ràng buộc thiết kế theo TECH-STACK; thuộc tính chất lượng; pháp lý cập nhật theo **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** và **Nghị định 356/2025/NĐ-CP** (thay thế Nghị định 13/2023/NĐ-CP — đã hết hiệu lực từ 01/01/2026; song song có Luật Dữ liệu 60/2024/QH15); mô hình dữ liệu; ma trận vết FR/NFR→BR theo BRD chuẩn hóa; nội dung phụ lục bản cũ (8.1…8.5) được giữ, đánh số lại 6.1–6.7; bổ sung bảng route + tóm tắt quyền. |
| 2.0.1-chuẩn hóa (review vòng 1) | 2026-12-19 | Nhóm phân tích nghiệp vụ (hội đồng review vòng 1) | Áp dụng fix-list review vòng 1 (biên bản review — đã lưu trữ, không còn trong repo): thống nhất quy ước phiên bản 2.0-chuẩn hóa với BRD; chốt mô hình phân quyền theo mã nguồn (chỉ `head` xuất CSV, `head` chỉ rà soát — không dùng break-glass, nhân viên ghi nhận liên kết/đồng ý theo quyết định của chủ thể dữ liệu); bổ sung FR-207…FR-208, FR-505…FR-506, FR-906, FR-1009, FR-1105, FR-1501…FR-1506, FR-1601…FR-1604 và NFR-033, NFR-064, NFR-074, NFR-075; thống nhất thời hạn lưu audit ≥ 10 năm (đề xuất cần duyệt), shape phân trang `{data, pagination}` / `{data, nextCursor}` (`?limit=50`), bảng hằng số bảo mật dùng chung (Phụ lục 6.8), bảng sự thật triage (Phụ lục 6.4), ca tính sẵn PELD/MELD (Phụ lục 6.1–6.2), làm rõ vòng đời upload tài liệu và vòng đời token video; cập nhật ma trận vết mục 5.1 và ghi chú kiểm thử mục 5.2. |
| 2.1 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Nhúng sơ đồ kiến trúc container C4 L2 (PNG) vào mục 2.1 — chi tiết kiến trúc tại `docs/02-architecture/ARCHITECTURE.md`. |
| 2.2 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Delta AI: thay API trích xuất AI của vendor nước ngoài bằng dịch vụ AI trích xuất nội bộ — OCR tự train, tự host nội địa (ai-extractor) — theo chỉ đạo người dùng. |
| 2.3 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Áp dụng fix-list review Delta AI (biên bản review — đã lưu trữ, không còn trong repo, F-005/F-008/F-009/F-010): thống nhất danh sách vendor nước ngoài cần đánh giá xuyên biên giới thành "LiveKit / Expo Push / EAS" (S3/AWS là phương án đổi provider dự phòng — NFR-064); bỏ tham số "(effort medium)" khỏi NFR-005, thay bằng SLA inference theo hạ tầng model nội bộ; tách ai-extractor khỏi bảng "Các hệ thống ngoài" 3.1.3(c) thành bảng "Dịch vụ nội bộ"; bổ sung giả định AI nội bộ (framework/model/dữ liệu huấn luyện/GPU/SLA inference) vào 2.5. |
| 2.4 | 2026-12-20 | Nhóm phân tích nghiệp vụ | Cập nhật tham chiếu kiến trúc sau tách HLD/Deployment (chỉ đạo người dùng 2026-12-20): mọi chỗ trỏ `docs/02-architecture/ARCHITECTURE.md` ghi `docs/02-architecture/ARCHITECTURE.md` (HLD phần mềm) + `docs/02-architecture/DEPLOYMENT.md` (kiến trúc triển khai); caption ảnh C4 L2 cập nhật số đếm đúng chuẩn C4 (8 container nền tảng + 5 hệ thống ngoài), giữ nguyên tên tệp ảnh. |
| 2.5 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng review tài liệu 2026-12-22: duyệt AI theo quyền `document:approve` (bác sĩ, điều dưỡng); kích hoạt AI sau scan virus (`scanStatus`) dưới danh tính dịch vụ; quy tắc lọc máu MELD 3.0; ghi tường minh hành vi triage `dauBung`/`ngua`/`phanBac`/sốt (chờ khoa duyệt); thuật ngữ tuổi nhóm MELD/PELD/thành niên; `research` ngoài V1; NFR-034 khả dụng; ma trận vai trò 2.6 khớp grants 6.7; route theo mã nguồn; bổ sung hằng số 6.8; mô hình dữ liệu (`Consent`, `AuditEvent.category`, `Document.scanStatus`, `Article`); đồng bộ vết truy 2.2/3.2 với 5.1 và bổ sung BR-40/41/43, BR-60…64, BR-80, BR-81. |
| 2.6 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng audit đa vai trò vòng 1 (2026-12-22): AI OCR giữ Must, `ai-extractor` = adapter gọi **server OCR nội bộ của BV** (không còn "tự train từ đầu"); route AI prototype gọi `OCR_SERVICE_URL` (không cấu hình → 503); video LiveKit **self-host trong nước** kèm TURN tự host ngay từ V1 (bỏ khỏi danh sách chuyển dữ liệu xuyên biên giới); bổ sung FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1208, nhóm 3.2.19 FR-1701…FR-1705 (app nhân viên di động) và NFR-018, NFR-019, NFR-035, NFR-076; sửa `noSymptoms`: chỉ hiện cho nhóm MELD, ẩn với nhóm PELD (`isChild`); mô hình dữ liệu `LabResult`, `TriageRuleset`, `DangerAlert`/`AlertEscalation`, `scanStatus`/`ai` có `failed`, `SymptomReport.severity` + `rulesetVersion`; máy trạng thái (mục 4.1); trường `code` máy đọc được trong envelope lỗi; cửa sổ vào phòng video −10/+60 phút, token video min(2 giờ, hết cửa sổ + 60 phút); presigned POST có `content-length-range`; định vị "công cụ hỗ trợ, không thay thế EMR/HIS"; SaMD "chưa kết luận — cần pháp chế xác minh"; tái phân tầng MoSCoW (FR-207, FR-802, FR-1202 → Should; FR-906 → Could; NFR-033 thu hẹp); bổ sung mục 2.5.1 Mục chờ chốt. |
| 2.7 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng audit đa vai trò vòng 2 (2026-12-22): nguồn chân lý — SRS là đặc tả đích, mã nguồn là prototype, sai lệch ghi `docs/04-quality/PROTOTYPE-GAPS.md` (bỏ câu "mọi sai lệch lấy mã nguồn làm chuẩn"); Phụ lục 6.7 lên **33 quyền**: `patient:create` (FR-109), `alert:ack` (FR-1207, FR-1702), `ruleset:approve` (FR-209), `staff:approve` (head phê duyệt thao tác nhạy cảm của admin), `access:review` (rà soát break-glass) — cập nhật 2.3, ma trận 2.6 và cột vai trò FR; grant break-glass không gồm `consent:manage`/`link:manage`, grant đã thu hồi/hết hạn không có hiệu lực, `can()` trả `false` cho quyền gắn người bệnh khi thiếu người bệnh (`hasPerm()` cho điều hướng); vết truy BR-16, BR-17, BR-29, BR-77, BR-78, BR-79, BR-90, BR-91, BR-92 vào 5.1, 3.2, 2.2 và 0.2 (5.1 là chuẩn, BRD mục 11 sinh lại từ 5.1); FR-1206 kích hoạt khi push không khả dụng **hoặc** quá T phút chưa ack; FR-1207 leo thang bền vững (`DangerAlert.escalateAt` + bộ quét mỗi phút) và quyền tạm thời `onCall` (đề xuất — OQ-033); NFR-017 RPO ≤ 1 giờ (PITR) là mục tiêu đề xuất thống nhất, RTO 4 h xung đột ngân sách downtime (OQ-014, OQ-015), log runtime 90 ngày (đề xuất); NFR-034 phụ thuộc OQ-048; thêm **NFR-066** quản trị phát hành mobile & OTA; FR-1009 chỉ request do người dùng tương tác gia hạn phiên (`X-Activity: passive` cho request nền), app nhân viên mobile có khóa idle; triage offline fail-safe (FR-209, NFR-033); thêm mã lỗi `ACCOUNT_LOCKED`, `OTP_EXPIRED`, `VIDEO_WINDOW_CLOSED`, `DOCUMENT_NOT_CLEAN`, `LINK_RECONFIRM_REQUIRED` (FR-1404); điều kiện dữ liệu thật (DPIA, pentest, diễn tập ứng phó sự cố) hoàn tất **trước thí điểm M8**; trạng thái hằng số 6.8 (TTL token video, challenge MFA: đề xuất cần duyệt); `/login/activate` là màn đồng ý lần đầu; server OCR nội bộ BV là hệ thống ngoài, `ai-extractor` container riêng, LiveKit ở DMZ; chú thích ảnh C4 theo sơ đồ vẽ lại (L2: 9 container + 7 hệ thống ngoài; L1: 11 hệ thống ngoài); `DangerAlert.escalatedAt` đổi thành `escalateAt` (thời điểm leo thang kế tiếp), thời điểm leo thang thực tế ghi ở `AlertEscalation.notifiedAt`. |
| 2.8 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Audit sẵn sàng phát triển (2026-12-22): bỏ tham chiếu TRD (chuyển contract-first/OQ), research chuyển docs/archive, SRS 6.8 là nguồn hằng số duy nhất, envelope lỗi `code` bắt buộc + NOT_FOUND/VERSION_CONFLICT/INVALID_TRANSITION/INTERNAL_ERROR. |
| 2.9 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng review kiến trúc CP1 đa vai trò (2026-12-22), khớp ARCHITECTURE 1.12 (ADR-017, ADR-012), DEPLOYMENT 1.6, HAZARD-LOG 1.2, OPEN-QUESTIONS 1.4: FR-1207/FR-205/FR-209 — `DangerAlert` tạo **cùng giao dịch** với `SymptomReport` (triage đồng bộ ở server), chỉ thông báo phát qua outbox (quyết định người dùng U1; đề xuất, chờ CSO + khoa xác nhận qua hazard log HZ-01); NFR-035/FR-1205 — chống trùng phía consumer bằng `processed_events(consumer, eventId)`, phía producer bằng ràng buộc duy nhất + `Idempotency-Key`, `jobId` BullMQ chỉ là tối ưu, sự kiện đã commit được phát lại từ outbox khi Redis/worker gián đoạn; FR-1009/FR-1404/danh mục mã — mọi 401 về phiên dùng `AUTH_REQUIRED` kèm `details.reason` (`accessExpired`/`idle`/`sessionMax`/`refreshReused`), `MFA_REQUIRED` chỉ cho bước 2 TOTP đang chờ, header `X-Activity` khai trong contract, phản hồi token có `idleExpiresAt` + `sessionExpiresAt` (FR-1002); FR-1001 — giới hạn thử TOTP theo challenge (OQ-077), bỏ 403 `ACCOUNT_LOCKED` ở bước TOTP tới khi đóng OQ-070; FR-1003 — phạm vi đếm lockout (OQ-078, HZ-53); FR-1006/`NOT_FOUND` — 403 hay 404 cho tài nguyên ngoài phạm vi (OQ-083); mục 4.1 — chuyển trạng thái không hợp lệ do hệ thống/consumer bỏ qua + audit; thêm **NFR-036** ngân sách độ trễ "báo cáo Nguy hiểm → thông báo đầu tiên" (chưa có số — OQ-079) và **NFR-077** phân loại + thời hạn lưu dữ liệu hàng đợi (OQ-080); 6.8 thêm 2 hằng số chưa chốt (thử TOTP, lưu dữ liệu hàng đợi); NFR-061 thêm cảnh báo vận hành độ trễ outbox/DLQ; bỏ dòng `INTERNAL_ERROR` trùng và ghi chú `errorCodeSchema` đã lỗi thời (BA-15); cập nhật 5.1 cho NFR-036, NFR-077. FR-1204: data push chỉ mang id thông báo mờ + điều hướng, không `patientId` thật (SEC-13; loại sự kiện chờ OQ-031). |
| 2.10 | 2026-12-22 | Nhóm phân tích nghiệp vụ | Áp dụng code review M1 (2026-12-22): danh mục `code` FR-1404 thêm `BAD_REQUEST` (4xx khác — 413/415…), 17 mã; envelope không phản chiếu thông điệp framework/thư viện (SEC-11). Khớp ARCHITECTURE 1.13, HAZARD-LOG 1.3. |
| 2.11 | 2026-12-23 | Nhóm phân tích nghiệp vụ | M1-L16a (đồng bộ hiện trạng, không đổi yêu cầu): ghi chú mục 4 về `patient.interface.ts` cập nhật — `apps/api` đã đọc/trả người bệnh theo contract từ bảng `patients` (M1-L10); bảng thuộc tính khớp phiên bản ở dòng tiêu đề (trước đó ghi 2.9). |
| 2.12 | 2026-12-23 | Nhóm phân tích nghiệp vụ | Gỡ `docs/archive/` (5 khảo sát cũ) khỏi repo 2026-12-23, không đổi yêu cầu; bản cũ xem `git show 7f3a3bd:docs/archive/<tệp>`. |
| 2.13 | 2026-12-24 | Nhóm phân tích nghiệp vụ | GAP-21 (M2-L7), chủ dự án duyệt thay BA 2026-12-24: Phụ lục 6.7 lên **35 quyền** — thêm `link:record`, `consent:record` cho `nurse`/`doctor`/`head` (nhân viên ghi nhận quyết định của chủ thể, đối chiếu giấy tờ — NFR-072); nhân viên không còn `link:manage`/`consent:manage` (chỉ chủ thể quyết định); grant break-glass không gồm cả bốn quyền liên kết/đồng ý (FR-1007, mục 5.2); FR-906 hiển thị 35 quyền. Pháp chế xác nhận phạm vi: chờ. Cùng ngày: Bỏ vai trò cán bộ an toàn lâm sàng riêng (quyết định chủ dự án 2026-12-24; OQ-003 đóng): ký duyệt an toàn lâm sàng do khoa — Trưởng khoa hoặc người được ủy quyền. Không đổi yêu cầu khác. |
| 2.14 | 2026-12-24 | Nhóm phân tích nghiệp vụ | AF-06 (audit 2026-12-24): FR-1004 thêm câu về gửi lại liên kết đã gửi mà chưa dùng (SMS lỗi hoặc hết hạn), giới hạn như OTP ở FR-1005 (60 giây, 5 lần/giờ) — đề xuất, chờ PO. |
| 2.15 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Audit code M4: FR-1302 ghi token break-glass không sống quá thời hạn grant — đề xuất, chờ PO (OQ-090). |
| 2.16 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Yêu cầu mô tả năng lực thay vì tên nhà cung cấp (ADR-019), chủ dự án duyệt thay PO 2026-12-24: FR-603, FR-1201, FR-1205, FR-1301…FR-1304 bỏ tên LiveKit, Expo, BullMQ. Mọi nền tảng video phải self-host trong nước. FR-1205 bỏ số "lô ≤ 100" vì đó là giới hạn riêng của Expo; các con số, quyền và mức ưu tiên khác giữ nguyên. Nhà cung cấp video chính thức: OQ-107. |
| 2.17 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Chủ dự án quyết định 2026-12-24 (thay PO): chưa chọn có làm video call hay không, nên FR-602, FR-603 và FR-1301…FR-1304 (P1) từ Must xuống **Should**; thay quyết định 2026-12-22 giữ video ở Must. FR-602 (người bệnh tự đặt lịch video) đổi theo vì phụ thuộc video; nhân viên vẫn tạo lịch qua FR-601 (Must). FR-603 đổi theo vì được kiểm thử theo FR-1301…FR-1304. Tiêu chí chấp nhận, quyền và mọi con số giữ nguyên. Câu hỏi có làm hay không: OQ-107. |
| 2.18 | 2026-12-24 | Nhóm phát triển | Giảm rủi ro đường cảnh báo Nguy hiểm, chủ dự án duyệt làm 2026-12-24; nội dung lâm sàng là **đề xuất, chờ khoa + PO** (OQ-108): FR-206 thêm báo cáo chưa ai nhận, FR-1203 thêm lời nhắc sau khi gửi báo cáo, NFR-061 và FR-1006 thêm `/health/alerts`. Không thêm mã FR/NFR, không đổi MoSCoW, ngưỡng triage hay quyền. |

### 0.2 Quy ước ID

- Giữ nguyên các ID hiện có: **FR-101…FR-905** (chức năng), **NFR-001…NFR-077** (phi chức năng — dải thực tế xem dưới). FR bổ sung về sau được chèn vào dải cũ khi cùng nhóm (FR-109, FR-207…FR-209, FR-408…FR-409, FR-505…FR-506, FR-906, FR-1207…FR-1208). BR-ID căn cứ theo `docs/01-requirements/BRD.md` chuẩn hóa: **BR-01…BR-04, BR-10…BR-17, BR-20…BR-29, BR-30…BR-35, BR-40…BR-45** và bổ sung **BR-50…BR-59, BR-60…BR-69, BR-70…BR-79, BR-80…BR-83, BR-90…BR-92**.
- FR bổ sung theo nhóm số: **FR-10xx** xác thực & phân quyền, **FR-11xx** tài liệu & upload, **FR-12xx** thông báo, **FR-13xx** gọi video, **FR-14xx** hợp đồng API & nền tảng, **FR-15xx** liên kết người thân (`PatientLink`), **FR-16xx** đồng ý người bệnh (`Consent`), **FR-17xx** app nhân viên di động (`/staff/*` — FR-1701…FR-1705).
- NFR đánh số theo nhóm hàng chục (dải thực tế trong tài liệu): **NFR-001…NFR-008** hiệu năng, **NFR-010…NFR-019** bảo mật, **NFR-020…NFR-021** khả dụng, **NFR-030…NFR-036** tin cậy, **NFR-040** quốc tế hóa, **NFR-050** tương thích, **NFR-060…NFR-064, NFR-066** vận hành & vòng đời (NFR-064 đặt tại 3.5.4 Khả chuyển; NFR-066 quản trị phát hành mobile & OTA — bổ sung v2.7; NFR-065 chưa dùng), **NFR-070…NFR-077** pháp lý.

---

## 1. Giới thiệu

### 1.1 Mục đích

Tài liệu này đặc tả đầy đủ các yêu cầu của **sản phẩm đích V1** — nền tảng quản lý người bệnh suy gan giai đoạn cuối và ghép gan của Khoa Gan mật tụy & Ghép gan, Bệnh viện Nhi Đồng 2 — gồm: yêu cầu chức năng (FR) với tiêu chí chấp nhận kiểm thử được, yêu cầu phi chức năng (NFR) với số đo cụ thể, giao diện ngoài (người dùng, phần cứng, phần mềm), mô hình dữ liệu, ràng buộc thiết kế, thuộc tính chất lượng, yêu cầu pháp lý & tuân thủ, và ma trận vết yêu cầu. Tài liệu làm căn cứ cho:

- Đội kỹ thuật (web/mobile/backend) hiện thực theo hợp đồng API và ràng buộc thiết kế;
- Đội QA viết test case từ tiêu chí chấp nhận tại mục 3.2;
- Khoa và pháp chế phê duyệt các giá trị lâm sàng, ngưỡng và điều kiện pháp lý trước khi dùng dữ liệu thật;
- Quản trị dự án lập vết truy và đánh giá tiến độ.

### 1.2 Phạm vi

**Trong phạm vi V1:** toàn bộ nền tảng hai mặt sử dụng — ứng dụng di động (người bệnh/cha mẹ/người chăm sóc `caregiver`; điều dưỡng `nurse` và bác sĩ `doctor` khi đi buồng) và web (điều dưỡng, bác sĩ, trưởng khoa `head`, quản trị `admin`) — gồm: hồ sơ 6 tab, theo dõi hằng ngày & phân loại triệu chứng (triage), chấm điểm PELD/MELD 3.0, tài liệu & AI đọc hồ sơ (adapter gọi server OCR nội bộ của BV, trích xuất có duyệt) + nhập xét nghiệm thủ công (FR-408), thuốc & lịch uống, lịch hẹn & khám video (LiveKit self-host trong nước, 1:1 E2EE), tin nhắn, quy trình ghép gan, quản trị & báo cáo, xác thực & phân quyền thật, upload presigned, thông báo đẩy + xác nhận/leo thang cảnh báo Nguy hiểm (FR-1207), app nhân viên di động (FR-1701…FR-1705), và hợp đồng API `/v1` contract-first (chi tiết tại BRD mục 4.1).

**Định vị sản phẩm:** công cụ **hỗ trợ theo dõi ngoại trú**, **không thay thế EMR/HIS** của bệnh viện. Đơn thuốc chính thức nằm trên HIS; app chỉ ghi nhận đơn để nhắc uống và theo dõi. TT 13/2025/TT-BYT là tài liệu **tham chiếu khi tích hợp EMR** (không tuyên bố tuân thủ từ đầu). Phân loại triệu chứng và điểm PELD/MELD là công cụ hỗ trợ — bác sĩ quyết định cuối cùng; việc phần mềm có thuộc diện thiết bị y tế (SaMD) hay không: **chưa kết luận — cần pháp chế xác minh** (OQ-052).

**Chưa triển khai — thuộc bản đích V1 (roadmap):** backend/DB thật thay mock trong bộ nhớ, xác thực & phân quyền thật, upload presigned, gọi video thật, thông báo đẩy thật — được đặc tả đầy đủ trong tài liệu này (FR-10xx…FR-14xx; cùng các FR Must bổ sung FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1702) và là điều kiện tiên quyết trước khi dùng dữ liệu thật (BR-45).

**Ngoài phạm vi V1 (MVP+):** hội chẩn nhiều bên & ghi hình cuộc gọi (lộ trình video P2), kênh email, tracing phân tán (OpenTelemetry), sử dụng dữ liệu cho nghiên cứu — xem BRD mục 4.2. **Tích hợp HIS/LIS/PACS — ngoài phạm vi V1** (lý do: chưa có đặc tả giao diện của BV và cần hợp đồng/thủ tục riêng; V1 dùng OCR + nhập tay — FR-402, FR-408); roadmap V1.1 **ưu tiên tích hợp LIS** (DEF-06); nếu phát sinh giữa chừng phải đánh giá lại tác động lên mô hình dữ liệu (mục 4) và quy trình contract-first (OQ-057).

### 1.2.1 Phân bổ yêu cầu cho phiên bản sau (IEEE 830-1998 mục 5.2)

| ID hoãn | Hạng mục | Lý do hoãn | Tham chiếu | Phiên bản dự kiến |
|---|---|---|---|---|
| DEF-01 | Hội chẩn nhiều bên & ghi hình cuộc gọi (có đồng ý) | Lộ trình video P2; cần đồng ý ghi hình riêng; bản ghi lưu MinIO/vStorage nội địa | BRD mục 4.2; FR-1304 | Sau V1 (P2) |
| DEF-02 | ~~Self-host LiveKit nội địa~~ — **rút khỏi danh sách hoãn ở v2.6**: self-host trong nước là phương án của V1 | Quyết định người dùng 2026-12-22 (không dùng LiveKit Cloud Singapore) | FR-1301, FR-1304 | V1 |
| DEF-03 | Kênh email | Interface `Notifier` đã ghi nhận; chưa có yêu cầu nghiệp vụ cho V1 | BRD mục 4.2 | Sau V1 |
| DEF-04 | Tracing phân tán (OpenTelemetry) | Chưa cần cho V1 | BRD mục 4.2 | Sau V1 |
| DEF-05 | Sử dụng dữ liệu cho nghiên cứu | Mô hình đã có loại đồng ý `research`; chưa có yêu cầu cụ thể cho V1 — chờ khoa xác nhận; API V1 từ chối `kind: research` (400 `VALIDATION_FAILED`) | BRD mục 4.2; NFR-010 | Sau V1 |
| DEF-06 | Tích hợp HIS/LIS/PACS | Chưa có đặc tả giao diện của BV; V1 dùng OCR + nhập tay | Mục 1.2; FR-408 | V1.1 (ưu tiên LIS) |

### 1.3 Định nghĩa & viết tắt

| Từ viết tắt / thuật ngữ | Nghĩa |
|---|---|
| PELD | Pediatric End-Stage Liver Disease — thang điểm cho nhóm PELD (< 12 tuổi); bản đang dùng trong mã nguồn: UNOS 2002 cổ điển — **đề xuất mặc định, chờ khoa chốt (OQ-037)** |
| MELD 3.0 | Model for End-Stage Liver Disease 3.0 — thang điểm cho nhóm MELD (≥ 12 tuổi), OPTN 2023 |
| Nhóm PELD / nhóm MELD / thành niên | Thuật ngữ tuổi: "nhóm PELD (< 12 tuổi)" và "nhóm MELD (≥ 12 tuổi)" dùng cho chấm điểm và giao diện theo tuổi; "thành niên (≥ 18 tuổi)" dùng cho căn cứ pháp lý (liên kết, đồng ý). Tài liệu không dùng thuật ngữ tuổi chung chung ngoài ba nhóm này để tránh mơ hồ |
| OPTN | Organ Procurement and Transplantation Network |
| UNOS | United Network for Organ Sharing |
| INR | International Normalized Ratio (đông máu) |
| PHI | Protected Health Information — thông tin sức khỏe được bảo vệ; payload push/log/audit không được chứa PHI |
| DPA | Data Processing Agreement — thỏa thuận xử lý dữ liệu (chỉ còn cho vendor nước ngoài như Expo Push — chuyển tiếp qua FCM/APNs — và EAS; LiveKit self-host trong nước và server OCR nội bộ của BV không cần DPA vendor nước ngoài) |
| MFA / TOTP | Multi-Factor Authentication / Time-based One-Time Password (RFC 6238, `otplib`) — xác thực 2 bước của nhân viên |
| OTP | One-Time Password — mã dùng một lần qua SMS cho người bệnh |
| JWT | JSON Web Token — access 15 phút + refresh rotation |
| E2EE | End-to-End Encryption — mã hóa đầu cuối (video LiveKit) |
| PWA | Progressive Web App — iOS Safari chỉ nhận Web Push khi PWA được cài lên màn hình chính |
| VAPID | Voluntary Application Server Identification — chuẩn xác thực Web Push tự host |
| EAS | Expo Application Services — build/submit app Expo (projectId bắt buộc cho push token) |
| Presigned URL | URL/policy ký trước cho phép client tải tệp thẳng lên S3 trong thời hạn ngắn (60 giây); upload dùng **presigned POST policy có `content-length-range`**, xem dùng presigned GET |
| Break-glass | Cơ chế cấp quyền truy cập khẩn cấp ngoài nhóm điều trị (`AccessGrant`: lý do, thời hạn, người rà soát) |
| RPO / RTO | Recovery Point Objective / Recovery Time Objective — mục tiêu khôi phục dữ liệu/dịch vụ (mục tiêu đề xuất RPO ≤ 1 giờ bằng PITR/WAL cho dữ liệu lâm sàng; RTO 4 h — chờ CNTT BV + BGĐ chốt; NFR-017, OQ-014) |
| Optimistic UI | Giao diện áp dụng thay đổi trước, tự cuộn lại khi ghi thất bại |
| BullMQ | Hàng đợi công việc bất đồng bộ (6.9) trên Redis/Valkey 8; fallback backend PostgreSQL |
| LiveKit | Nền tảng gọi video mã nguồn mở, E2EE built-in; **self-host trong nước ngay từ V1** (VM cloud VN ở phương án A, on-prem BV ở phương án B) kèm TURN tự host — không dùng LiveKit Cloud. Đang dùng để phát triển, thay được, chưa phải lựa chọn chính thức (ADR-019, OQ-107) |
| S3 | Giao thức lưu trữ đối tượng S3-compatible: VNG vStorage (production) / MinIO (dev) |
| ISO 8601 | Chuẩn ngày giờ cho mọi trường thời gian của API (`z.iso.*`) |
| WCAG 2.2 AA | Chuẩn truy cập giao diện |
| LCP | Largest Contentful Paint — chỉ số tải trang web |
| MoSCoW | Thứ tự ưu tiên: Must / Should / Could / Won't now |
| SaMD | Software as a Medical Device — phần mềm là thiết bị y tế; việc nền tảng (triage, điểm PELD/MELD) có thuộc diện này hay không: **chưa kết luận — cần pháp chế xác minh** |
| Hazard log | Sổ đăng ký mối nguy lâm sàng (`docs/04-quality/HAZARD-LOG.md`) — mối nguy, biện pháp kiểm soát, người chịu trách nhiệm, trạng thái |
| DPIA | Đánh giá tác động xử lý dữ liệu cá nhân — hoàn tất trước thí điểm M8 dùng dữ liệu thật (NFR-076) |
| OWASP MASVS | Mobile Application Security Verification Standard — chuẩn kiểm chứng bảo mật ứng dụng di động (NFR-019) |
| Transactional outbox | Mẫu ghi sự kiện vào bảng `outbox` trong cùng giao dịch với dữ liệu nghiệp vụ rồi relay sang hàng đợi — chống mất sự kiện (NFR-035) |
| BFF | Backend-for-Frontend — Next.js route handler giữ token trong cookie `httpOnly; Secure; SameSite=Strict` và proxy tới API |
| Ack / leo thang | Xác nhận đã nhận cảnh báo Nguy hiểm; quá T phút chưa ack thì chuyển mức kế tiếp của chuỗi trực (FR-1207) |
| Luật 91/2025/QH15 | Luật Bảo vệ dữ liệu cá nhân, thông qua 26/6/2025, hiệu lực 01/01/2026 |
| NĐ 356/2025/NĐ-CP | Nghị định quy định chi tiết Luật 91/2025, thay thế Nghị định 13/2023/NĐ-CP (đã hết hiệu lực từ 01/01/2026) |
| Luật Dữ liệu 60/2024/QH15 | Luật Dữ liệu — áp dụng song song |
| `@liver-care/ui` | Thư viện thành phần dùng chung duy nhất của nền tảng (Tamagui 3) |
| `@liver-care/contracts` | Package hợp đồng API (zod schema + types) — nguồn chân lý duy nhất cho fe/be/mobile |
| `@liver-care/core` | Package logic dùng chung: kiểu dữ liệu, PELD/MELD, luật triage, `can()`/`PERMS`, format, mock API |

### 1.4 Tài liệu tham chiếu

| Tài liệu | Vai trò |
|---|---|
| `docs/01-requirements/BRD.md` (BABOK v3, bản chuẩn hóa) | Nguồn BR-ID và tiêu chí nghiệp vụ cho ma trận vết mục 5 |
| `FEATURES.md` | Bản đồ chức năng → màn hình (nguồn khách hàng) |
| `README.md` | Kiến trúc, route web, pipeline AI, lệnh chạy |
| `DESIGN.md` | Hệ thống thiết kế, token, 8 nguyên tắc thiết kế |
| `docs/02-architecture/TECH-STACK.md` | Ma trận stack đích + quy trình contract-first (nguồn mục 2.1, 2.4, 3.4) |
| `docs/02-architecture/ARCHITECTURE.md` mục 10 (ADR-002, ADR-010) | Contract-first `@liver-care/contracts`, convention `/v1`, envelope lỗi |
| `docs/02-architecture/ARCHITECTURE.md` (ADR-003, ADR-004, ADR-008, ADR-011, ADR-012) | Kiến trúc NestJS, DB/ORM, auth & phân quyền, queue, storage, observability |
| `docs/02-architecture/TECH-STACK.md`, ADR-006/ADR-009/ADR-016/ADR-019 | Push/upload/video trên web (Next 16) và mobile (Expo 58) |
| `docs/02-architecture/TECH-STACK.md` | Quy tắc dùng thư viện thay tự viết, không moment/lodash |
| `packages/core/src/types.ts` | Mô hình miền (nguồn mục 4) |
| `packages/core/src/{triage,peld,meld}.ts` | Logic phân loại và chấm điểm (nguồn Phụ lục 6.1–6.4) |
| `packages/core/src/access.ts` | Ma trận quyền `can()`/`PERMS`/`grants` — hiện thực prototype; Phụ lục 6.7 là chuẩn |
| `packages/contracts/` | Hợp đồng API hiện có (common, patients, registry, openapi) |
| `apps/api/` | Backend NestJS hiện trạng (scaffold: `/health`, `/patients`) |
| `apps/web/app/api/ai/trich-xuat/route.ts` | Endpoint AI trích xuất prototype — gọi server OCR nội bộ của BV qua `OCR_SERVICE_URL`; không cấu hình → 503; không có egress AI ra nước ngoài |
| `docs/04-quality/HAZARD-LOG.md` | Sổ mối nguy lâm sàng (do Trưởng khoa quản lý) — nơi theo dõi các điểm triage/lâm sàng còn mở |
| `docs/04-quality/TEST-STRATEGY.md` | Chiến lược kiểm thử: cấp kiểm thử, cổng CI, bộ ca kiểm thử lâm sàng độc lập do khoa ký, RTM mở rộng FR/NFR → test case |

> Ghi chú: các nguồn research đã đối chiếu số liệu 2026-12-19; khi lệch, lấy TECH-STACK/BRD/SRS làm chuẩn.
>
> Cảnh báo: một số nguồn dẫn (`FEATURES.md`, `README.md`, `route.ts`, `docs/archive/backend-architecture.md`…) từng trích dẫn Nghị định 13/2023/NĐ-CP (đã hết hiệu lực) như văn bản còn hiệu lực — đã đồng bộ sang Luật 91/2025/QH15 + Nghị định 356/2025/NĐ-CP ngày 2026-12-20; kiểm tra `grep '13/2023'` là bước nghiệm thu định kỳ, xem NFR-070.

### 1.5 Tổng quan tài liệu

- **Mục 1** — Giới thiệu: mục đích, phạm vi, thuật ngữ, tham chiếu.
- **Mục 2** — Mô tả tổng thể: kiến trúc đích, nhóm chức năng, đặc điểm người dùng, ràng buộc chung, giả định & phụ thuộc, phân bổ yêu cầu theo vai trò.
- **Mục 3** — Yêu cầu cụ thể: giao diện ngoài (3.1), yêu cầu chức năng (3.2), yêu cầu hiệu năng (3.3), ràng buộc thiết kế (3.4), thuộc tính chất lượng (3.5), yêu cầu pháp lý & tuân thủ (3.6).
- **Mục 4** — Mô hình dữ liệu.
- **Mục 5** — Ma trận vết FR/NFR → BR.
- **Mục 6** — Phụ lục: công thức PELD/MELD, thứ hạng mức độ, khóa triệu chứng, thẻ màu phân, bảng route, tóm tắt quyền, hằng số bảo mật dùng chung.

> Ghi chú ánh xạ chuẩn IEEE 830-1998: mục 4 tương ứng mục 3.4 của chuẩn IEEE 830 (Logical database requirements); yêu cầu cụ thể tổ chức theo nhóm FR tại mục 3.2 (tương ứng mục 3.7 của chuẩn).

---

## 2. Mô tả tổng thể

### 2.1 Góc nhìn sản phẩm

Kiến trúc đích theo `docs/02-architecture/TECH-STACK.md`: monorepo pnpm với **3 app + 3 package**, toàn bộ một ngôn ngữ **TypeScript**, hợp đồng API **contract-first** (`@liver-care/contracts` là nguồn chân lý duy nhất cho fe/be/mobile):

```
┌─ apps/web (Next.js 16.5.1 + Tamagui) ──────────── bác sĩ / điều dưỡng / trưởng khoa / quản trị
┌─ apps/mobile (Expo SDK 58 + Expo Router + Tamagui) caregiver + nhân viên đi buồng
│
├─ packages/ui         thư viện thành phần DUY NHẤT (Tamagui 3, token DESIGN.md)
├─ packages/core       types, PELD/MELD, triage, format, can()/PERMS, mock api.ts
└─ packages/contracts  zod schema + z.infer types (tsup → ESM+CJS+d.ts; zod peer dep)
                       └── sinh openapi/openapi.json — diff là điểm hội tụ review

        web / mobile ──HTTP REST /v1──► apps/api (NestJS 11 + Express, cổng 3200)
                                        │  ├─ PostgreSQL 18 nội địa (Drizzle 0.45 + drizzle-zod)
                                        │  ├─ Redis/Valkey 8 + BullMQ 6.9 (fallback: queue PostgreSQL)
                                        │  ├─ S3-compatible presigned URL (VNG vStorage prod / MinIO dev)
                                        │  ├─ LiveKit self-host trong nước (E2EE) + TURN tự host — token theo lịch hẹn
                                        │  ├─ Expo Push Service / Web Push (VAPID) — gửi qua BullMQ
                                        │  └─ ai-extractor (adapter gọi server OCR nội bộ của BV) — worker gọi qua chuỗi cổng, chỉ khi đủ điều kiện
```

- **Web** (cổng `:3100`): Next.js 16.5.1 App Router + Tamagui 3.3.3 — dashboard bác sĩ/quản trị; dùng **BFF**: route handler Next.js giữ token trong cookie `httpOnly; Secure; SameSite=Strict` và proxy tới API (trình duyệt không cầm token). Mobile dùng bearer token lưu trong SecureStore.
- **Mobile**: Expo SDK 58 (RN 0.88.2, **New Architecture bắt buộc**) + Expo Router — app người chăm sóc và nhân viên đi buồng.
- **API** (cổng `:3200`): NestJS 11 + TypeScript 5.7.3, prefix `/v1` (trừ `/health`), validate bằng `nestjs-zod`, sinh OpenAPI bằng `@asteasolutions/zod-to-openapi` + `@nestjs/swagger ^11.4.8` (không dùng 12.x).
- **Dữ liệu**: PostgreSQL 18 nội địa (VNG vDB / FPT Cloud / self-host) + Drizzle 0.45; hàng đợi BullMQ 6.9 + Redis/Valkey 8; storage presigned S3.
- Hiện trạng prototype (đúng tới 2026-12-19): web + mobile chạy trên mock trong bộ nhớ `packages/core/src/api.ts` (reset khi reload, nút "Giả lập mất mạng"); `apps/api` mới có `GET /health`, `GET /patients`, `GET /patients/:id`; chưa có DB thật/auth thật/WebRTC thật/push thật; route AI trích xuất prototype gọi server OCR nội bộ của BV qua `OCR_SERVICE_URL` (không cấu hình → 503; không có egress AI ra nước ngoài); cookie demo của prototype **không dùng cho production** (BRD mục 13.1).

![Sơ đồ kiến trúc container C4 L2 — 9 container nền tảng (gồm ai-extractor và LiveKit + TURN self-host là container riêng) + 7 hệ thống ngoài; sơ đồ ngữ cảnh C4 L1 có 11 hệ thống ngoài (gồm server OCR nội bộ BV + VPN; LiveKit không phải hệ thống ngoài) — chi tiết tại docs/02-architecture/ARCHITECTURE.md — HLD phần mềm; kiến trúc triển khai tại docs/02-architecture/DEPLOYMENT.md](../02-architecture/diagrams/02-containers.png)

### 2.2 Chức năng sản phẩm

| # | Nhóm chức năng | Tóm tắt | FR liên quan | BR nguồn |
|---|---|---|---|---|
| 1 | Hồ sơ bệnh án 6 tab & tạo hồ sơ | Tạo hồ sơ/nhập CSV (FR-109); Tổng quan, Bệnh sử và khám, Kết quả, Điều trị, Ghép gan, Trao đổi tại `/doctor/patients/[id]?tab=…` | FR-101…FR-109 | BR-01, BR-02, BR-03, BR-11, BR-41, BR-51, BR-52, BR-53, BR-54, BR-56, BR-57, BR-66, BR-90 |
| 2 | Theo dõi hằng ngày & phân loại triệu chứng | 17 khóa triệu chứng → `danger`/`caution`/`stable`, hàng chờ `/doctor`, hướng dẫn gọi 115/gọi khoa ngay; `severity` + `rulesetVersion` lưu tại server (FR-209) | FR-201…FR-206, FR-209 | BR-01, BR-02, BR-10, BR-12, BR-16, BR-17, BR-33, BR-40, BR-50, BR-60, BR-71, BR-76, BR-77, BR-79 |
| 3 | Chấm điểm PELD / MELD 3.0 | PELD (UNOS 2002 — đề xuất mặc định, chờ khoa chốt OQ-037) < 12 tuổi; MELD 3.0 (OPTN 2023) ≥ 12 tuổi; lưu kèm mức khẩn + nhận định | FR-301…FR-305 | BR-03, BR-34, BR-52, BR-71, BR-77 |
| 4 | Tài liệu, xét nghiệm & AI đọc hồ sơ | Tải ảnh/PDF → AI trích xuất qua server OCR nội bộ của BV (chỉ đọc, không chẩn đoán) → nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị → `LabResult`; nhập xét nghiệm thủ công + chuẩn hóa đơn vị (FR-408, FR-409) | FR-401…FR-409, FR-1101…FR-1104 | BR-03, BR-04, BR-13, BR-20, BR-21, BR-31, BR-41, BR-42, BR-51, BR-52, BR-53, BR-59, BR-61, BR-78, BR-81, BR-91 |
| 5 | Thuốc & lịch uống | Ghi nhận đơn thuốc (đơn chính thức trên HIS) để nhắc/theo dõi, đổi liều, ngừng thuốc, ghi liều đã uống, nhắc cục bộ offline | FR-501…FR-504 | BR-10, BR-12, BR-50, BR-54, BR-63 |
| 6 | Lịch hẹn & khám video | Đặt/xác nhận lịch (máy trạng thái mục 4.1), phòng khám video self-host trong nước 1:1 E2EE, token theo lịch hẹn | FR-601…FR-603, FR-1301…FR-1304 | BR-14, BR-31, BR-32, BR-55, BR-62, BR-70, BR-72, BR-82 |
| 7 | Tin nhắn | Trao đổi hai chiều theo bệnh nhân, hỗ trợ hình ảnh (luồng presigned — FR-1105) | FR-701…FR-703, FR-1105 | BR-02, BR-56, BR-59, BR-81 |
| 8 | Quy trình ghép gan | Các bước người nhận/người hiến, biến chứng, đăng ký quốc gia, chuyển sau ghép | FR-801…FR-805 | BR-14, BR-43, BR-57, BR-64, BR-68 |
| 9 | Quản trị & báo cáo | Nhân sự, nhóm điều trị, nhật ký audit, tổng quan khoa, xuất CSV, ma trận vai trò/quyền | FR-901…FR-906 | BR-15, BR-20, BR-21, BR-44, BR-58, BR-65, BR-69, BR-76 |
| 10 | Xác thực & phân quyền | JWT + argon2id, MFA TOTP, lockout, refresh rotation, idle reauth, `can()`/`PERMS`, break-glass, audit | FR-1001…FR-1009 | BR-20, BR-21, BR-59, BR-65, BR-66, BR-80 |
| 11 | Thông báo & cảnh báo | Push mobile/web, nhắc cục bộ offline, payload không PHI, kênh dự phòng SMS/Zalo ZNS, ack + leo thang cảnh báo Nguy hiểm, thông báo đổi thuốc/khoa đã xem | FR-1201…FR-1208 | BR-10, BR-12, BR-16, BR-17, BR-20, BR-40, BR-50, BR-54, BR-55, BR-59, BR-60, BR-70, BR-72, BR-75, BR-76, BR-79, BR-83 |
| 12 | Hợp đồng API & nền tảng | Contract-first, diff `openapi.json`, `ZodValidationPipe`, envelope lỗi, pagination, ISO 8601, contract test | FR-1401…FR-1406 | BR-59, BR-72 |
| 13 | Cân nặng & dinh dưỡng | Ghi nhận cân nặng/chiều cao và ăn uống hằng ngày; biểu đồ ở tab Tổng quan | FR-505…FR-506 | BR-02, BR-12 |
| 14 | Lớp an tâm & Tài liệu người bệnh | Tóm tắt hôm nay từ dữ liệu thật; bài viết chỉ hiển thị khi đã duyệt | FR-207…FR-208 | BR-02, BR-12 |
| 15 | Liên kết người thân & đồng ý | `PatientLink` (căn cứ, mức `full`/`view`, xác minh, thu hồi); `Consent` `care`/`aiReading` (`research` dành cho sau V1 — DEF-05) | FR-1501…FR-1506, FR-1601…FR-1604 | BR-02, BR-20, BR-53, BR-66, BR-67, BR-73 |
| 16 | App nhân viên di động | `/staff/*`: danh sách người bệnh theo nhóm, cảnh báo + ack, tin nhắn, lịch hẹn, quét mã liên kết/xác minh | FR-1701…FR-1705 | BR-02, BR-10, BR-11, BR-14, BR-40, BR-50, BR-51, BR-55, BR-56, BR-59, BR-60, BR-62, BR-66, BR-73, BR-92 |

### 2.3 Đặc điểm người dùng

| Vai trò (`Role`) | Trình độ / đặc điểm | Mặt sử dụng & môi trường |
|---|---|---|
| `caregiver` — người bệnh / cha mẹ / người chăm sóc | Không chuyên kỹ thuật; người bệnh là trẻ em nên người ghi nhận chính là cha mẹ/người giám hộ; có thể nhiều người thân cùng theo dõi một hồ sơ | Ứng dụng di động (iOS/Android, Expo SDK 58); sử dụng hằng ngày, kể cả offline (nhắc thuốc cục bộ) |
| `nurse` — điều dưỡng | Chuyên môn y tế, tin học văn phòng cơ bản | Web (chính) + app nhân viên khi đi buồng (FR-1701…FR-1705); tiếp nhận, tạo hồ sơ (`patient:create` — FR-109), phân loại triệu chứng, ack cảnh báo (`alert:ack` — FR-1207) |
| `doctor` — bác sĩ | Chuyên môn lâm sàng; quyết định chẩn đoán, điều trị, duyệt kết quả AI (`document:approve` — điều dưỡng cũng có quyền này); tạo hồ sơ (`patient:create`), ack cảnh báo (`alert:ack`) | Web (chính) + app nhân viên khi đi buồng (FR-1701…FR-1705) |
| `head` — trưởng khoa | Quản lý lâm sàng; phân nhóm điều trị (`patient:assign`), xem/xuất báo cáo CSV, rà soát break-glass trong **72 giờ** (`access:review`; đề xuất; không dùng break-glass), phê duyệt các thao tác nhạy cảm của `admin` (mời tài khoản lâm sàng, gán team, reset MFA — hai người; `staff:approve`); mức cuối của chuỗi leo thang cảnh báo (FR-1207, `alert:ack`); việc ký duyệt ngưỡng/nội dung là quy trình của khoa (Trưởng khoa ký), kết quả do `head` ghi nhận vào hệ thống bằng quyền `ruleset:approve` qua `TriageRuleset.approvedBy/approvedAt` (FR-209) | Web |
| `admin` — quản trị | Nhân sự CNTT bệnh viện | Web; **không truy cập dữ liệu lâm sàng**; chỉ thấy: tài khoản (SĐT, trạng thái, lần đăng nhập) qua `account:manage`/`user:read`, số liệu tổng hợp qua `report:view`, nhật ký qua `audit:read`; không xuất CSV (403); mời tài khoản lâm sàng / gán team / reset MFA cần **head phê duyệt** (hai người — `staff:approve`). Tài khoản admin đầu tiên tạo bằng lệnh seed/CLI khi triển khai, bắt buộc MFA |

- Nhân viên (`StaffRole` = `nurse | doctor | head | admin`) dùng trình duyệt hiện đại trên máy bàn/laptop; mật khẩu theo chính sách ≥ 12 ký tự + MFA TOTP bắt buộc.
- **An toàn lâm sàng:** Trưởng khoa (hoặc người được ủy quyền) quản lý `docs/04-quality/HAZARD-LOG.md`, ký duyệt phiên bản bộ luật triage/công thức trước khi kích hoạt (FR-209); phê duyệt được `head` ghi nhận vào hệ thống bằng quyền `ruleset:approve`.
- **Người bệnh vị thành niên 12–17 tuổi** (nhóm MELD nhưng chưa thành niên): ai thao tác app (người bệnh tự báo cáo hay cha mẹ), cha mẹ còn thấy gì — **chờ khoa/pháp chế chốt** (OQ-019).
- Giao diện tiếng Việt đầy đủ dấu cho mọi vai trò; người chăm sóc được ưu tiên lớp "an tâm" (wellness layer) với cảnh báo lâm sàng nổi bật (DESIGN.md).

### 2.4 Ràng buộc chung

| Ràng buộc | Nội dung |
|---|---|
| Ngôn ngữ | Toàn bộ nền tảng dùng **TypeScript** (api 5.7.3; web/mobile ~6.0.3) |
| Hợp đồng API | Mọi DTO lấy từ `@liver-care/contracts` (zod peer `^4.0.0`, dev pin `^4.6.7` — đúng 1 instance cho 3 app); backend không tự định nghĩa lại DTO |
| Prefix API | `/v1` (`setGlobalPrefix`), trừ `GET /health`; v1 chỉ thay đổi additive |
| Định vị sản phẩm | Công cụ hỗ trợ theo dõi ngoại trú, **không thay thế EMR/HIS**; đơn thuốc chính thức trên HIS (mục 1.2) |
| Quy ước API | Envelope lỗi duy nhất `{statusCode, code, message, error, details?}` (theo ADR-010, bổ sung `code` máy đọc được — danh mục tại mục 3.2.14); pagination page-based (`{data, pagination}`) và cursor cho feed append-only (`{data, nextCursor}`); ngày giờ ISO 8601; camelCase (chi tiết FR-14xx) |
| Giao diện | `@liver-care/ui` (Tamagui 3) là thư viện thành phần **duy nhất**; không thêm bộ kit thứ hai |
| Thư viện | **Không dùng moment/lodash**: giữ `Intl` native (`fmt`); khi cần utility → `es-toolkit` |
| Monorepo | pnpm workspaces; `apps/api` (CommonJS) không import TypeScript thô xuyên package → `packages/contracts` **và** `packages/core` build bằng tsup (→ `dist/`, ESM+CJS+d.ts); CI chạy bước build package trước `typecheck` api |
| Mobile | Expo SDK 58, New Architecture bắt buộc; feature native (push/upload/video) cần dev build (`expo-dev-client`) |
| Runtime | Node theo `docs/02-architecture/TECH-STACK.md` (Node 24 LTS ≥ 24.23 hoặc Node 26 LTS ≥ 26.15; production khuyến nghị 24 LTS); API cổng 3200, web dev 3100 |
| Múi giờ | Ngày lâm sàng (liều trong ngày, "chưa ghi hôm nay", cửa sổ lịch hẹn, "Sau ghép · ngày thứ N", tuổi) tính theo `Asia/Ho_Chi_Minh` ở server; timestamp lưu UTC (`timestamptz`), trường chỉ-ngày lưu `date` — **đề xuất, chờ khoa xác nhận** |
| Log/audit | Không bao giờ log giá trị lâm sàng hay nội dung tin nhắn (chỉ tên trường/số lượng) |
| Tên endpoint | Không tự đặt tên endpoint mới ngoài các endpoint đã có trong research docs; endpoint mới ra đời qua quy trình contract-first (diff `openapi.json`) |

### 2.5 Giả định & phụ thuộc

| Giả định / phụ thuộc | Nội dung |
|---|---|
| Mock → thật | Hiện trạng dữ liệu mẫu trong bộ nhớ (`packages/core/src/api.ts`); V1 thay bằng backend/DB thật, backend phải tái hiện đúng ngữ nghĩa **79 phương thức async** của đối tượng `api` trong mock (đếm 2026-12-19 từ `packages/core/src/api.ts`) để web/mobile đổi mock → HTTP không phải viết lại UI; con số phải đối chiếu lại, kèm danh sách hàm — chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead |
| Khoa ký duyệt | Ngưỡng triage (tạm — gồm `dauBung`/`ngua` đơn lẻ, ngưỡng sốt, `phanBac` + thẻ 4–7, xem Phụ lục 6.4), công thức PELD (UNOS 2002 cổ điển — đề xuất mặc định, chờ khoa chốt OQ-037, vì OPTN đổi từ 2023-07-13), màu thẻ phân (xấp xỉ, hiệu chỉnh theo thẻ in), số điện thoại liên hệ (số trực thật thay placeholder — checklist go-live), việc có mở `noSymptoms` cho nhóm PELD hay không (hiện ẩn), nội dung tài liệu hướng dẫn — trước khi dùng thật (BR-33…BR-35, BR-71); bộ luật triage được ghi nhận thành `TriageRuleset` có phiên bản + người duyệt (FR-209); các điểm triage lâm sàng còn mở theo dõi tại hazard log (Phụ lục 6.4) |
| Quy ước tuổi | PELD < 12 tuổi, MELD 3.0 ≥ 12 tuổi theo quy tắc tuổi OPTN (BR-34) |
| Pháp lý vendor nước ngoài | Expo Push Service (**chuyển tiếp qua FCM của Google và APNs của Apple**), EAS và push service của trình duyệt (Web Push) cần ban pháp chế đánh giá chuyển dữ liệu xuyên biên giới trước khi dùng thật (BR-70, NFR-073); S3/AWS chỉ là phương án đổi provider dự phòng (NFR-064); SMS/Zalo ZNS bổ sung khi chọn vendor ngoài. **Không** thuộc danh sách: LiveKit (self-host trong nước) và AI (server OCR nội bộ của BV — không có egress AI ra nước ngoài). Khi LiveKit gặp sự cố: phương án thay thế là khám trực tiếp hoặc gọi điện thoại; ghi hình (P2) lưu MinIO/vStorage nội địa và cần đồng ý riêng |
| ORM | **Đã chốt kỹ thuật** Drizzle 0.45 trong TECH-STACK (khớp contract-first qua `drizzle-zod`) — **chờ hội đồng dự án xác nhận**; Prisma 7 là phương án dự phòng theo độ quen thuộc đội nhận bàn giao |
| Mobile | Giữ Expo (không đổi Kotlin/KMP) — **đã chốt kỹ thuật** trong TECH-STACK, chờ hội đồng dự án xác nhận |
| Kênh dự phòng | Nhà cung cấp SMS/Zalo ZNS cho cảnh báo "Nguy hiểm" cần được chọn (OQ-006) — cùng nhà cung cấp SMS là phụ thuộc của OTP đăng nhập người bệnh (FR-1005, Must); trước khi chốt, điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo Nguy hiểm; phương án dự phòng cho OTP: kích hoạt tài khoản do nhân viên hỗ trợ tại khoa (đề xuất, chờ duyệt) |
| Tên endpoint AI đích | Endpoint NestJS dưới `/v1` — tên route chính xác và giao thức gọi ai-extractor (HTTP/gRPC nội bộ) chốt theo OQ-008 (`docs/decisions/OPEN-QUESTIONS.md`), không tự đặt tại tài liệu này |
| AI nội bộ (ai-extractor) | BV **đã có server OCR nội bộ** (trong mạng BV/nội địa); `ai-extractor` là adapter gọi server này — nền tảng không tự train model. Còn chờ CNTT BV: hợp đồng API, độ chính xác, đơn vị trả về, SLA (OQ-009, OQ-023). AI là rủi ro go-live → spike tích hợp server OCR ở M1; đường dự phòng là nhập tay FR-408 |
| Tích hợp BV | HIS/LIS/PACS ngoài V1 (mục 1.2, DEF-06); roadmap V1.1 ưu tiên LIS |
| Kế hoạch nghiệp vụ | Bổ sung milestone M7 UAT + ký duyệt lâm sàng, M8 thí điểm (pilot), M9 go-live — ngày cụ thể **chờ kế hoạch dự án** (BRD) |

#### 2.5.1 Mục chờ chốt (bổ sung v2.6)

Câu hỏi mở được quản lý tập trung tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md). Các câu liên quan tài liệu này: OQ-009, OQ-010, OQ-011, OQ-013, OQ-014, OQ-017, OQ-018, OQ-019, OQ-022, OQ-023, OQ-025, OQ-026, OQ-027, OQ-029, OQ-030, OQ-032, OQ-034, OQ-039, OQ-041, OQ-044, OQ-045, OQ-051, OQ-052, OQ-053; bổ sung v2.7: OQ-006, OQ-015 (PITR), OQ-033 (quyền tạm thời `onCall`), OQ-046 (thiết bị app nhân viên), OQ-047 (tài khoản store/bí mật đứng tên BV), OQ-048 (mục tiêu khả dụng) (trước đây O-01…O-23). Yêu cầu liên quan ghi giá trị tạm hoặc "chờ … chốt"; không FR Must nào có giá trị chưa ký được đưa vào UAT (mục 5.2).

### 2.6 Phân bổ yêu cầu (ma trận vai trò × nhóm FR)

| Nhóm FR | `caregiver` | `nurse` | `doctor` | `head` | `admin` |
|---|---|---|---|---|---|
| FR-101…FR-109 — Hồ sơ 6 tab & tạo hồ sơ | ✓ (app: FR-108 xem; liên kết `full` sửa địa chỉ/BHYT/người liên hệ — `profile:edit`) | ✓ (tạo hồ sơ/nhập CSV — FR-109, `patient:create`) | ✓ (tạo hồ sơ/nhập CSV — FR-109, `patient:create`) | ✓ (tạo hồ sơ/nhập CSV — FR-109, `patient:create`) | — |
| FR-201…FR-206, FR-209 — Triệu chứng & triage | ✓ (ghi nhận) | ✓ (tiếp nhận, duyệt) | ✓ (tiếp nhận, duyệt) | ✓ (giám sát; ghi nhận duyệt/kích hoạt bộ luật triage — `ruleset:approve`, FR-209) | — |
| FR-301…FR-305 — PELD/MELD | — | — | ✓ | ✓ | — |
| FR-401…FR-409 — AI đọc hồ sơ & xét nghiệm | ✓ (tải tài liệu) | ✓ (duyệt — `document:approve`; nhập tay FR-408) | ✓ (duyệt — `document:approve`; nhập tay FR-408) | ✓ | — |
| FR-501…FR-504 — Thuốc | ✓ (xem, ghi liều) | ✓ (xem) | ✓ (kê/đổi/ngừng) | ✓ (kê/đổi/ngừng) | — |
| FR-505…FR-506 — Cân nặng & dinh dưỡng | ✓ (ghi nhận) | ✓ (xem) | ✓ (xem) | ✓ (xem) | — |
| FR-207…FR-208 — Lớp an tâm & Tài liệu | ✓ | — | — | — | — |
| FR-601…FR-603, FR-1301…FR-1304 — Lịch hẹn & video | ✓ | ✓ | ✓ | ✓ | — |
| FR-701…FR-703 — Tin nhắn | ✓ | ✓ | ✓ | ✓ | — |
| FR-801…FR-805 — Ghép gan | ✓ (xem tiến độ) | ✓ | ✓ | ✓ | — |
| FR-901…FR-906 — Quản trị & báo cáo | — | — | — | ✓ (xem, phân nhóm `patient:assign`, xuất CSV `report:export`, xem audit) | ✓ (quản lý nhân sự/nhóm/tài khoản, xem tổng quan & audit; **không** xuất CSV — 403) |
| FR-1001…FR-1009 — Xác thực & phân quyền | ✓ (OTP SMS) | ✓ (MFA) | ✓ (MFA) | ✓ (MFA, rà soát break-glass — `access:review`, phê duyệt thao tác nhạy cảm của admin — `staff:approve`) | ✓ (mở khóa, quản lý; mời tài khoản lâm sàng/gán team/reset MFA cần head phê duyệt — `staff:approve`) |
| FR-1101…FR-1105 — Tài liệu & upload | ✓ | ✓ | ✓ | ✓ | — |
| FR-1201…FR-1208 — Thông báo & cảnh báo | ✓ (nhận; FR-1208 đổi thuốc/khoa đã xem) | ✓ (nhận, ack — FR-1207, `alert:ack`) | ✓ (nhận, ack — FR-1207, `alert:ack`) | ✓ (nhận, ack — `alert:ack`, mức leo thang cuối) | ✓ (vận hành kênh; không nhận cảnh báo lâm sàng) |
| FR-1401…FR-1406 — Hợp đồng API | — (kỹ thuật nội bộ: fe/be/mobile) | — | — | — | — |
| FR-1501…FR-1506 — Liên kết người thân | ✓ (quản lý, owner) | ✓ (xác minh) | ✓ (xác minh) | ✓ (xác minh) | — |
| FR-1601…FR-1604 — Đồng ý người bệnh | ✓ (cấp/rút) | ✓ (ghi nhận giấy) | ✓ (ghi nhận giấy) | ✓ (ghi nhận giấy) | — |
| FR-1701…FR-1705 — App nhân viên di động | — | ✓ (gồm ack FR-1702 — `alert:ack`) | ✓ (gồm ack FR-1702 — `alert:ack`) | ✓ (gồm ack FR-1702 — `alert:ack`) | — |

---

## 3. Yêu cầu cụ thể

### 3.1 Giao diện ngoài

#### 3.1.1 Giao diện người dùng

> Các màn hình chính theo route hiện tại trong mã nguồn (đã Anh hóa; giữ nguyên ở V1). Query params giữ tiếng Việt: `?tab=tong-quan|benh-su|ket-qua|dieu-tri|transplant|trao-doi` (ngoại lệ: `transplant` là giá trị tiếng Anh, giữ nguyên theo mã nguồn), `?ho-so=`, `?trang-thai=`, `?xem-xet=1` (lọc lượt truy cập khẩn cấp chờ rà soát tại `/admin/audit-log`).

**Web (`apps/web` — bác sĩ/quản trị):**

| Route | Màn hình |
|---|---|
| `/login` | Đăng nhập nhân viên (bản đích: mật khẩu + MFA TOTP) |
| `/activate/[token]` | Kích hoạt tài khoản nhân viên từ lời mời dùng một lần (72 giờ) |
| `/doctor` | Hàng chờ phân loại (Cần xử lý) + đăng ký tư vấn ghép |
| `/doctor/patients` | Danh sách người bệnh (tìm kiếm + lọc nhóm máu) |
| `/doctor/patients/[id]?tab=…` | Hồ sơ 6 tab: Tổng quan, Bệnh sử và khám, Kết quả, Điều trị, Ghép gan, Trao đổi |
| `/doctor/review` | Kết quả AI chờ duyệt |
| `/doctor/review/[id]` | Duyệt từng giá trị AI của một tài liệu |
| `/doctor/appointments` | Danh sách lịch hẹn |
| `/doctor/appointments/[aid]` | Phòng khám video (bản đích: video 1:1 E2EE) |
| `/doctor/messages` | Hộp thư trao đổi |
| `/admin` | Tổng quan khoa + xuất báo cáo CSV |
| `/admin/staff` | Quản lý nhân sự (vai trò, nhóm, trạng thái, MFA) |
| `/admin/staff/new` | Mời nhân viên mới |
| `/admin/staff/[id]` | Chi tiết / chỉnh sửa một nhân viên |
| `/admin/audit-log` | Nhật ký audit |
| `/admin/teams` | Nhóm điều trị |
| `/admin/patient-accounts` | Tài khoản người bệnh |
| `/admin/roles` | Ma trận vai trò và quyền (`PERMS`/`grants` — màn "Vai trò và quyền") |

**Mobile (`apps/mobile` — caregiver + nhân viên đi buồng):**

| Route | Màn hình |
|---|---|
| `/` | Đăng nhập (chọn người bệnh / nhân viên; bản đích: OTP SMS cho người bệnh) |
| `/login/otp`, `/login/staff`, `/login/activate`, `/login/select-record` | Nhập OTP; đăng nhập nhân viên 2 bước; `/login/activate` = **đồng ý sử dụng lần đầu** (thông báo + đồng ý — FR-1601…FR-1604; tên route giữ theo mã nguồn, không phải màn kích hoạt tài khoản); chọn hồ sơ khi một tài khoản liên kết nhiều hồ sơ |
| `/patient` | Lớp an tâm — tóm tắt hôm nay (FR-207) |
| `/patient/symptoms`, `/patient/medications`, `/patient/messages` | Báo cáo triệu chứng (thẻ màu phân cho nhóm PELD; `noSymptoms` chỉ cho nhóm MELD); thuốc & ghi liều; tin nhắn |
| `/patient/record` (+ `administrative`, `appointments`, `emergency`, `family`, `history`, `nutrition`, `privacy`, `results`, `transplant`, `upload`, `articles`, `articles/[id]`) | Hồ sơ người bệnh: Thông tin hành chính, Lịch hẹn, Khi khẩn cấp, Gia đình, Tiền sử, Cân nặng và dinh dưỡng, Quyền riêng tư, Kết quả, Ghép gan, Tải tài liệu, Tài liệu người bệnh |
| `/staff` (+ `patients`, `patients/[id]`, `patients/scan`, `messages`, `messages/[id]`, `appointments`) | App nhân viên di động (FR-1701…FR-1705): danh sách người bệnh theo nhóm, cảnh báo + ack, quét mã liên kết/xác minh, lịch hẹn, tin nhắn |
| `/video-call/[id]` | Phòng gọi video (demo ở prototype; phòng video thật ở bản đích) |

#### 3.1.2 Giao diện phần cứng

| Thiết bị | Yêu cầu |
|---|---|
| Máy bàn / laptop nhân viên | Trình duyệt hiện đại (Chrome/Edge/Safari/Firefox phiên bản mới); không yêu cầu phần cứng đặc biệt |
| Điện thoại thông minh người bệnh | iOS/Android trong vùng hỗ trợ của Expo SDK 58; có camera để chụp ảnh tài liệu/xét nghiệm; nhắc thuốc/lịch hẹn chạy cục bộ kể cả offline |
| Điện thoại/tablet nhân viên đi buồng | Như trên; dùng app `staff/*` (FR-1701…FR-1705); bảo mật thiết bị theo NFR-019 |
| Máy quét / máy in của bệnh viện | **Tùy hạ tầng BV**: tài liệu giấy (xét nghiệm, toa thuốc) được scan hoặc chụp ảnh từ điện thoại rồi tải lên qua luồng upload presigned; V1 không bắt buộc tích hợp driver máy quét chuyên dụng |

#### 3.1.3 Giao diện phần mềm

**a) REST API `/v1` — NestJS 11 (Express, cổng 3200).** Các nhóm endpoint đã xuất hiện trong research docs (không tự đặt tên endpoint mới; các nhóm còn lại được đặc tả qua quy trình contract-first — diff `openapi.json` — khi mở ticket):

| Nhóm / endpoint | Mô tả | Nguồn |
|---|---|---|
| `GET /health` | Kiểm tra trạng thái dịch vụ (liveness) — **ngoài** prefix `/v1` | `apps/api` + backend-architecture |
| `GET /v1/patients`, `GET /v1/patients/:id`, `PATCH /v1/patients/:id/profile` | Danh sách / chi tiết / cập nhật hồ sơ (theo scope vai trò) | backend-architecture §3.4 |
| `POST /v1/patients/:id/symptoms` | **Template hợp đồng mẫu**: gửi báo cáo triệu chứng hằng ngày (params/query/body/response + `superRefine` luật `noSymptoms`↔`symptoms`) | api-contracts §6 |
| `POST /v1/patients/:id/access-grant` | Break-glass: cấp quyền khẩn cấp (lý do ≥ 15 ký tự, 4 giờ) | backend-architecture §6.4 |
| `POST /v1/auth/staff/login`, `POST /v1/auth/staff/mfa`, `POST /v1/auth/refresh`, `POST /v1/auth/reauth`, `POST /v1/auth/staff/activate` | Xác thực nhân viên 2 bước, refresh rotation, mở khóa idle, kích hoạt tài khoản; đăng xuất (thu hồi refresh + xóa push token) và đăng ký Expo push token cần endpoint riêng — viết contract trước, tên chốt qua diff `openapi.json` | backend-architecture §6.1 |
| `POST /v1/auth/patient/otp`, `POST /v1/auth/patient/verify` | Đăng nhập người bệnh bằng OTP SMS | backend-architecture §6.1 |
| `POST /v1/users/:id/invite` | Mời nhân viên (token dùng một lần, 72 giờ) | backend-architecture §6.1 |
| `POST /v1/documents/upload-url`, `POST /v1/documents/:documentId/complete` | Upload presigned: `upload-url` trả `{documentId, uploadUrl, fields, expiresAt}` (presigned **POST** policy có `content-length-range`) → client POST thẳng storage → `complete` cho `:documentId` (server dùng object key đã gắn với `documentId`, bỏ qua key do client gửi) → tạo `MedicalDocument` (`scanStatus: pending`, `ai: none`) | backend-architecture §7.1 (đã đối chiếu: 60 giây) |
| `POST /v1/push/subscriptions` | Lưu subscription Web Push `{endpoint, keys, deviceLabel}` — `userId` lấy từ JWT, không nhận từ body | web-native-features §3 |
| `POST /v1/appointments/:aid/video-token` | Cấp vé vào phòng video theo lịch hẹn (guard `video:join` + scope + audit) | web-native-features §5 |
| Nhóm module còn lại (`medications`, `appointments`, `messages`, `transplant`, `links`, `consents`, `audit`, `storage`, `notifications`, `admin`, `teams`, `users`) | Endpoint cụ thể được viết contract trước (zod schema → `openapi.json` → review) khi mở ticket — không đặt tên tại tài liệu này | backend-architecture §3.2 |

**b) AI trích xuất tài liệu.** Bản đích: worker BullMQ gọi **ai-extractor — adapter gọi server OCR nội bộ của BV** (trong mạng BV/nội địa; hợp đồng API do CNTT BV cung cấp — OQ-009) sau chuỗi cổng FR-407; kết quả trả về qua endpoint NestJS dưới tiền tố `/v1` — **tên route chính xác chốt theo OQ-008** (không tự đặt tên tại tài liệu này). Prototype hiện dùng `POST /api/ai/trich-xuat` (Next.js route handler) gọi server OCR nội bộ qua biến `OCR_SERVICE_URL`; không cấu hình → 503; không có egress AI ra nước ngoài — xem FR-402, FR-406, FR-407. OCR lỗi/không chắc → nhập tay FR-408.

**c) Các hệ thống ngoài:**

| Giao diện | Giao thức / công nghệ | Ghi chú |
|---|---|---|
| S3-compatible presigned URL | `@aws-sdk/client-s3` + `s3-request-presigner` | VNG vStorage (production) / MinIO (dev); presigned POST (policy `content-length-range`) / GET 60 giây; bucket private |
| Expo Push Service | `expo-server-sdk` 8 (api), `expo-notifications` ~58.1.x (mobile) | Chuyển tiếp qua **FCM (Google) / APNs (Apple)** — thuộc danh sách đánh giá xuyên biên giới (NFR-073); gửi qua BullMQ; payload không chứa dữ liệu sức khỏe. Đang dùng, thay được (ADR-019). |
| Web Push | `web-push` 4, VAPID + service worker (tự host) | Đi qua push service của trình duyệt (thuộc danh sách đánh giá xuyên biên giới — NFR-073); iOS Safari cần PWA cài màn hình chính |
| SMS / Zalo ZNS | Nhà cung cấp cần duyệt (OQ-006) | Kênh dự phòng cho cảnh báo "Nguy hiểm" (FR-1206) |
| Server OCR nội bộ của BV | HTTP/gRPC theo hợp đồng API do CNTT BV cung cấp (OQ-009); phương án cloud đi qua **VPN site-to-site** cloud ↔ mạng BV | Hệ thống ngoài do CNTT BV sở hữu, SLA riêng (OQ-023); chỉ `ai-extractor` gọi tới; có PHI, đi trong mạng nội địa |

**Dịch vụ nội bộ (nằm trong nền tảng — không phải hệ thống ngoài):**

| Dịch vụ | Giao thức / công nghệ | Ghi chú |
|---|---|---|
| ai-extractor — adapter gọi server OCR nội bộ của BV | HTTP/gRPC nội bộ (giao thức theo hợp đồng API của server OCR — chốt theo OQ-008/OQ-009); hợp đồng đầu ra zod (`@liver-care/contracts`) | **Container riêng** (adapter — tính trong 9 container của C4 L2); worker gọi sau chuỗi cổng; chỉ xử lý dữ liệu thật khi đủ cổng pháp lý (FR-407, NFR-071) |
| LiveKit self-host trong nước + TURN tự host | WebRTC + SDK LiveKit (`livekit-server-sdk` api, `@livekit/components-react` web, `@livekit/react-native` 3.1.0 mobile) | VM cloud VN (phương án A) / on-prem BV (phương án B); container riêng của nền tảng (không phải hệ thống ngoài), đặt ở **DMZ** (cổng media công khai); E2EE built-in (thiết kế phân phối khóa chốt theo OQ-029); token do `apps/api` cấp. Đang dùng, thay được (ADR-019). |

### 3.2 Yêu cầu chức năng

> Quy ước bảng: **FR-101…FR-905** giữ nguyên ID và nghĩa từ SRS 1.0 (bản giao); **FR-10xx…FR-17xx** và các ID chèn dải (FR-109, FR-209, FR-408, FR-409, FR-1207, FR-1208) là yêu cầu mới của bản đích. Mã lỗi trong tiêu chí chấp nhận (`SCOPE_DENIED`, `VALIDATION_FAILED`…) là trường `code` của envelope lỗi (mục 3.2.14). Ưu tiên theo MoSCoW. "Nguồn BR" căn cứ `docs/01-requirements/BRD.md` bản chuẩn hóa. Tiêu chí chấp nhận phải kiểm thử được (QA viết test case từ cột này — xem mục 5.2).

#### 3.2.1 Hồ sơ bệnh nhân — 6 tab (FR-101…FR-108)

Route: `/doctor/patients/[id]?tab=…` (giá trị tab tiếng Việt; ngoại lệ `transplant`).

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-101 | Hệ thống hiển thị hồ sơ bệnh nhân gồm 6 tab: **Tổng quan, Bệnh sử và khám, Kết quả, Điều trị, Ghép gan, Trao đổi**. | Vào: id bệnh nhân + quyền `record:read`. Xử lý: tải hồ sơ theo scope (teamId/link/grant). Ra: 6 tab đúng tên. | Mở hồ sơ thấy đủ 6 tab đúng tên; tab không hợp lệ → về tab mặc định Tổng quan; không có quyền → 403 với thông báo từ chối. | doctor, nurse, head | Must | BR-01, BR-11, BR-41, BR-51 |
| FR-102 | Tab **Tổng quan**: điểm PELD/MELD (số liệu dẫn đầu), cân nặng, biểu đồ diễn tiến chính và thông tin hành chính/liên hệ. | Vào: dữ liệu hồ sơ, `LabResult` đã duyệt. Xử lý: ghép xét nghiệm theo **ngày lấy mẫu** (cùng lần lấy mẫu; cửa sổ ghép đề xuất ≤ 24 giờ — chờ khoa, OQ-025); tuổi và loại điểm (PELD/MELD) tính **tại ngày lấy mẫu**. Ra: điểm dẫn đầu kèm ngày mẫu, cân nặng, biểu đồ. | Điểm hiển thị đầu tiên, kèm **ngày lấy mẫu**, đúng công thức theo tuổi tại ngày lấy mẫu (< 12 PELD / ≥ 12 MELD 3.0); thiếu chỉ số trong cửa sổ ghép → không tính, hiện "thiếu dữ liệu"; không ghép giá trị từ các lần lấy mẫu khác nhau ngoài cửa sổ; nhãn "công cụ hỗ trợ — bác sĩ quyết định cuối cùng" luôn hiện trên UI điểm; cân nặng mới nhất; biểu đồ vẽ từ dữ liệu hồ sơ. | doctor, nurse, head | Must | BR-03, BR-11, BR-41, BR-51 |
| FR-103 | Tab **Bệnh sử và khám**: quản lý tiền căn, bệnh sử, khám lâm sàng, chẩn đoán và kế hoạch điều trị (ghi chú lâm sàng `benhSu / khamLamSang / chanDoan / keHoach`). | Vào: ghi chú lâm sàng. Xử lý: lưu theo `NoteKind` kèm tác giả/thời điểm. Ra: danh sách ghi chú theo loại. | Thêm/sửa ghi chú đúng loại; chỉ người có `note:read`/`record:edit` xem/ghi; ghi chú gắn đúng hồ sơ. | doctor (ghi mọi `NoteKind`), nurse (mã nguồn hiện cho ghi mọi `NoteKind` qua `record:edit`; giới hạn không ghi `chanDoan`/`keHoach` là **đề xuất chờ khoa chốt** — OQ-020), head (xem/ghi) | Must | BR-11, BR-41, BR-51 |
| FR-104 | Tab **Kết quả**: xét nghiệm, chẩn đoán hình ảnh, nội soi, siêu âm; chọn chỉ số để vẽ biểu đồ diễn tiến (bilirubin, men gan, GGT, albumin, INR, công thức máu, chức năng thận, dinh dưỡng); kết quả AI chờ duyệt. | Vào: `LabResult` (nguồn `ocr`/`manual`), tài liệu, kết quả AI. Xử lý: nhóm theo chỉ số/ngày lấy mẫu. Ra: biểu đồ diễn tiến + danh sách chờ duyệt. | Chọn chỉ số → biểu đồ vẽ đúng chuỗi thời gian; giá trị ngoài dải tham chiếu được đánh dấu; mục chờ duyệt hiển thị đúng trạng thái. | doctor, nurse, head | Must | BR-11, BR-41, BR-51, BR-53 |
| FR-105 | Tab **Điều trị**: đơn thuốc, đổi liều, ngừng thuốc, lịch tái khám, quản lý trong thời gian chờ ghép. Đơn thuốc chính thức nằm trên HIS; app ghi nhận lại để nhắc uống và theo dõi (mục 1.2). | Vào: đơn thuốc, lịch hẹn. Xử lý: kê/đổi/ngừng theo quyền `med:prescribe`. Ra: danh sách thuốc + lịch tái khám. | Kê/đổi liều/ngừng thuốc thành công và phản ánh lên app người bệnh (BR-54); lịch tái khám lưu đúng. | doctor, head | Must | BR-11, BR-41, BR-51, BR-54 |
| FR-106 | Tab **Ghép gan**: đánh giá mức độ, quy trình người nhận/người hiến, biến chứng. | Vào: đánh giá PELD/MELD, bước ghép, biến chứng. Xử lý: lưu theo `Assessment`/`TransplantStep`/`Complication`. Ra: tóm tắt tiến trình ghép. | Mỗi loại dữ liệu tìm thấy đúng chỗ; 100% bước ghép có trạng thái (`done`/`active`/`todo`). | doctor, nurse, head | Must | BR-03, BR-11, BR-41, BR-51, BR-52, BR-57 |
| FR-107 | Tab **Trao đổi**: kênh trao đổi với gia đình có phân quyền (chung dữ liệu với `/doctor/messages`). | Vào: tin nhắn. Xử lý: lọc theo bệnh nhân + quyền. Ra: luồng trao đổi. | Cùng luồng dữ liệu hiển thị ở tab Trao đổi và `/doctor/messages`; chỉ người có quyền trên hồ sơ đọc được. | doctor, nurse, head | Must | BR-11, BR-41, BR-51, BR-56 |
| FR-108 | Hồ sơ hành chính (app): mã hồ sơ, họ tên, ngày sinh, giới tính, địa chỉ, số BHYT, nhóm máu, chẩn đoán, người chăm sóc, liên hệ khẩn cấp. | Vào: dữ liệu hành chính của hồ sơ. Xử lý: đọc theo `PatientLink` hoạt động. Ra: màn Thông tin hành chính. | Hiển thị đủ các trường; caregiver chỉ xem được hồ sơ có `PatientLink` trạng thái `active`; caregiver liên kết mức `full` sửa được địa chỉ, số BHYT, người liên hệ (`profile:edit`); liên kết mức `view` không sửa được. | caregiver (xem; sửa địa chỉ/BHYT/người liên hệ khi liên kết `full`), nurse, doctor, head (sửa — `profile:edit`) | Must | BR-02, BR-11, BR-41, BR-51 |
| FR-109 | **Tạo hồ sơ người bệnh & nhập danh sách người bệnh hiện có (CSV)**; hệ thống sinh **mã hồ sơ** cấp cho gia đình để gửi yêu cầu liên kết (FR-1501). | Vào: thông tin hành chính tối thiểu (họ tên, ngày sinh, giới tính, chẩn đoán, nhóm điều trị; mã người bệnh của BV nếu có) hoặc tệp CSV theo mẫu. Xử lý: guard quyền `patient:create` (nurse, doctor, head — Phụ lục 6.7); validate từng dòng; kiểm tra trùng; sinh mã hồ sơ duy nhất; gán `teamId`; ghi audit. Ra: hồ sơ mới + mã hồ sơ; báo cáo nhập CSV (dòng thành công / dòng lỗi kèm lý do). | Tạo hồ sơ thành công sinh mã hồ sơ duy nhất; thiếu trường bắt buộc → 400 `VALIDATION_FAILED`; nghi trùng → cảnh báo, không tự tạo bản ghi trùng; nhập CSV: dòng lỗi không chặn dòng hợp lệ và được liệt kê lý do; không có quyền `patient:create` (vd. `admin`, `caregiver`) → 403 `SCOPE_DENIED`; mỗi lần tạo/nhập ghi audit; mã hồ sơ dùng được ở FR-1501. Trường bắt buộc, quy tắc chống trùng, mẫu CSV — chờ khoa chốt (OQ-022). | nurse, doctor, head | Must | BR-01, BR-11, BR-51, BR-66, BR-90 |

#### 3.2.2 Báo cáo & phân loại triệu chứng (FR-201…FR-206)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-201 | Người dùng ghi báo cáo triệu chứng gồm tập `SymptomKey` (17 khóa), nhiệt độ, màu phân (nhóm PELD), lượng nước tiểu, ăn uống, ghi chú, số ảnh. | Vào: biểu mẫu triệu chứng. Xử lý: validate theo contract (`noSymptoms` ↔ mọi dấu hiệu). Ra: `SymptomReport` đã lưu (kèm `severity` — FR-209). | Báo cáo hợp lệ lưu được; báo cáo **chỉ có thẻ màu phân hoặc chỉ có lượng nước tiểu** (không tick khóa nào) được chấp nhận (200) và đi qua triage; `noSymptoms=true` thì `symptoms` rỗng **và** không kèm `stoolColor`/`urine`/`temperature` — vi phạm → 400 `VALIDATION_FAILED`; payload `{noSymptoms:true, symptoms:[], photoCount:0}` nhận 200, payload `{noSymptoms:true, symptoms:[...]}` hoặc `{noSymptoms:true, symptoms:[], stoolColor:2}` nhận 400; báo cáo rỗng hoàn toàn (không dấu hiệu, không `noSymptoms`) → 400; thẻ màu phân chỉ hiện cho nhóm PELD (< 12 tuổi). | caregiver | Must | BR-02, BR-12, BR-40, BR-50, BR-60 |
| FR-202 | Hệ thống phân loại từng báo cáo thành `danger / caution / stable` bằng luật ưu tiên lâm sàng trong `triage.ts`. | Vào: báo cáo triệu chứng. Xử lý: luật `triage()` (thứ tự kiểm tra = ưu tiên lâm sàng) chạy ở **server** theo `TriageRuleset` đang hiệu lực (FR-209). Ra: mức độ + danh sách lý do. | Bảng sự thật (truth table — Phụ lục 6.4) các tổ hợp đầu vào → đúng mức độ theo ngưỡng đã được khoa phê duyệt; thứ tự ưu tiên `danger` (cao nhất) → `caution` → `stable` (Phụ lục 6.3); kết quả phân loại chỉ hỗ trợ ưu tiên xử lý, không phải chẩn đoán và không thay thế đánh giá lâm sàng; các điểm triage còn mở theo dõi ở hazard log (OQ-041); phân loại SaMD chưa kết luận (OQ-052). | Hệ thống (hiển thị cho nurse/doctor) | Must | BR-01, BR-10, BR-40, BR-50, BR-60, BR-71, BR-76, BR-77 |
| FR-203 | Các dấu hiệu 115 (xuất huyết tiêu hóa, lơ mơ, lú lẫn, khó thở) → gọi cấp cứu 115; các dấu hiệu nguy hiểm còn lại (phân bạc màu thẻ 1–3 hoặc chọn `phanBac`, sốt ≥ 38,5 °C, gần như không tiểu, quên thuốc chống thải ghép) → gọi khoa ngay. Ngưỡng sốt 38,5 °C là giá trị hiện tại của mã nguồn — **cần khoa duyệt** (cân nhắc 38,0 °C cho trẻ sau Kasai/ức chế miễn dịch; BR-33/BR-71). | Vào: kết quả phân loại `danger`. Xử lý: tách nhóm dấu hiệu 115 / nhóm gọi khoa. Ra: hướng dẫn đúng nhóm. | Báo cáo chứa 1 trong 4 dấu hiệu 115 → hướng dẫn gọi 115; chỉ chứa dấu hiệu còn lại → hướng dẫn gọi khoa ngay (`callNow`); số "Gọi khoa ngay" lấy từ cấu hình số trực thật — số placeholder phải được thay trước go-live (OQ-051). | caregiver (nhận hướng dẫn), nurse, doctor | Must | BR-10, BR-33, BR-40, BR-50, BR-60, BR-71 |
| FR-204 | Báo cáo "không có triệu chứng hôm nay" (`noSymptoms`) được lưu ổn định trong hồ sơ nhưng **không** đưa vào hàng chờ phân loại; lựa chọn này **chỉ hiển thị cho nhóm MELD (≥ 12 tuổi)** — mã nguồn ẩn với nhóm PELD (`!child`, `isChild` = nhóm PELD < 12 tuổi tại `apps/mobile/src/lib/who.ts`; `apps/mobile/src/app/patient/symptoms.tsx`); nhóm PELD dùng thẻ màu phân. Mở lựa chọn này cho nhóm PELD cần khoa ký duyệt (OQ-039). | Vào: chọn "không có triệu chứng". Xử lý: lưu `noSymptoms: true`. Ra: báo cáo ổn định trong hồ sơ. | Báo cáo `noSymptoms` không xuất hiện ở hàng chờ `/doctor`, không tính vào số cảnh báo chưa xử lý, vẫn thấy trong hồ sơ; màn báo cáo của hồ sơ nhóm PELD không có lựa chọn `noSymptoms`. | caregiver | Must | BR-10, BR-12, BR-40, BR-50, BR-60 |
| FR-205 | Hàng chờ `/doctor` liệt kê báo cáo cần xử lý, báo cáo nguy hiểm xếp đầu; số nguy hiểm chưa xử lý hiển thị trên thanh điều hướng. | Vào: danh sách báo cáo `new`. Xử lý: sắp theo `severity` đã lưu (FR-209) bằng `severityRank`. Ra: hàng chờ + bộ đếm. | Báo cáo `danger` luôn xếp trước `caution` trước `stable`; bộ đếm nguy hiểm chưa xử lý khớp số mục thực tế; mỗi báo cáo `danger` có cảnh báo cần ack theo FR-1207, tồn tại ngay khi báo cáo được lưu (`DangerAlert` tạo cùng giao dịch — không chờ hàng đợi); bộ đếm đọc đồng bộ từ dữ liệu nguồn, không dựng từ sự kiện. | nurse, doctor, head | Must | BR-10, BR-40, BR-50, BR-60, BR-76 |
| FR-206 | Hồ sơ › Khi khẩn cấp (app) hiển thị dấu hiệu nguy hiểm và số liên hệ bệnh viện/cấp cứu; khi báo cáo xếp Nguy hiểm, app hiện khung khẩn cấp nổi bật kèm nút mở màn Khi khẩn cấp và nút gọi 115/khoa. | Vào: kết quả phân loại sau khi gửi báo cáo. Xử lý: nếu `danger` → hiện khung khẩn cấp. Ra: khung khẩn cấp + nút mở màn Khi khẩn cấp (số liên hệ đã khoa duyệt) + nút gọi 115/khoa. | Gửi báo cáo xếp `danger` → khung khẩn cấp nổi bật hiện ngay kèm nút mở màn Khi khẩn cấp và nút gọi 115/khoa; nút gọi thao tác được bằng 1 chạm, kể cả khi offline (dùng kết quả tạm hoặc hướng dẫn an toàn tĩnh — FR-209); báo cáo `caution`/`stable` → không hiện khung khẩn cấp. **Báo cáo chưa ai nhận (đề xuất, chờ khoa + PO — OQ-108):** báo cáo `danger` hoặc chưa phân loại quá mốc chờ mà máy chưa thấy khoa nhận → app nói rõ điều đó và lặp lại đúng hướng dẫn của nhóm dấu hiệu (FR-203), trên mọi màn của gia đình sau khi đồng ý, cho mọi hồ sơ liên kết, kể cả khi đang mất mạng; khoa bấm "Đã nhận" **không** gỡ hướng dẫn gọi 115; hết khi khoa đã ghi kết quả xử lý. | caregiver | Must | BR-10, BR-40, BR-50, BR-60 |
| FR-209 | Lưu **`severity` + `rulesetVersion`** (kèm `reasons`, `callNow`) cùng báo cáo triệu chứng tại thời điểm nộp; triage tính ở **server là chuẩn**; bộ luật triage là **cấu hình có phiên bản** (`TriageRuleset`) — đổi ngưỡng không cần phát hành app; app chỉ hiển thị kết quả server (offline: kết quả tạm tính theo bản bộ luật đã duyệt mới nhất lưu trên thiết bị, đánh dấu "chờ xác nhận"; không có bộ luật cache → hướng dẫn an toàn tĩnh — fail-safe). | Vào: báo cáo triệu chứng hợp lệ (FR-201). Xử lý: server áp `TriageRuleset` đang hiệu lực (có `approvedBy`/`approvedAt`; ghi nhận duyệt + kích hoạt cần quyền `ruleset:approve` — `head`) → lưu `severity`, `reasons`, `callNow`, `rulesetVersion` vào `SymptomReport`; `severity = danger` → tạo `DangerAlert` trong **cùng giao dịch** (FR-1207). App tải bản bộ luật đã duyệt mới nhất (có phiên bản + chữ ký) từ server để dùng khi offline; logic triage không phát hành qua OTA (NFR-066). Ra: kết quả phân loại do server trả về. | Mỗi `SymptomReport` lưu `severity` + `rulesetVersion` tại thời điểm nộp; kích hoạt phiên bản bộ luật mới không đổi `severity` của báo cáo cũ và không cần phát hành app; hàng chờ sắp theo `severity` đã lưu (không tính lại khi đọc); chỉ phiên bản có `approvedBy`/`approvedAt` mới kích hoạt được; người không có `ruleset:approve` ghi nhận duyệt/kích hoạt → 403 `SCOPE_DENIED`; offline: app tính kết quả tạm theo bản bộ luật đã duyệt mới nhất đã tải (kiểm chữ ký/phiên bản), nhãn "tạm tính theo bộ luật vX — chờ xác nhận" (khung khẩn cấp vẫn hiện nếu kết quả tạm là `danger`), thay bằng kết quả server khi đồng bộ (server xếp nặng hơn → cảnh báo lại); không có bản bộ luật cache hợp lệ → không hiện mức phân loại, chỉ hiện hướng dẫn an toàn tĩnh (dấu hiệu gọi 115 + nút gọi khoa) — fail-safe. | Hệ thống (hiển thị: caregiver, nurse, doctor, head); head (ghi nhận duyệt/kích hoạt bộ luật — `ruleset:approve`) | Must | BR-10, BR-16, BR-17, BR-40, BR-50, BR-60, BR-71, BR-76, BR-79 |

#### 3.2.3 Chấm điểm PELD / MELD (FR-301…FR-305)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-301 | Tính **PELD** (UNOS 2002 — đề xuất mặc định, chờ khoa chốt OQ-037) cho bệnh nhân < 12 tuổi từ bilirubin (µmol/L), albumin (g/L), INR, tuổi theo tháng (tính tại ngày lấy mẫu xét nghiệm), điểm z tăng trưởng; `growthZ < -2` tính là suy dinh dưỡng. | Vào: bilirubin, albumin, INR (cùng lần lấy mẫu — FR-102), tuổi tháng tại ngày lấy mẫu, growthZ; giá trị đã chuẩn hóa đơn vị (FR-409). Xử lý: công thức PELD (Phụ lục 6.1). Ra: điểm làm tròn ×10 kèm ngày lấy mẫu. | Các ca kiểm thử so khớp ca tính sẵn (Phụ lục 6.1) và bộ ca tham chiếu độc lập do khoa ký (mục 5.2); `growthZ < -2` cộng 0,667; tuổi < 12 tháng (tại ngày lấy mẫu) cộng 0,436 — [cần xác minh OPTN] hạng tử 0,436 có kéo dài tới 24 tháng cho trẻ được đưa vào danh sách chờ trước 1 tuổi không (OQ-038); đầu vào dưới ngưỡng (bilirubin/albumin/INR < 1 sau quy đổi) được clamp về 1 trước khi tính — khớp `peld.ts` (nếu khoa không chấp nhận clamp thì phải sửa `peld.ts` — hai bên phải khớp trước khi chốt công thức, BR-34/BR-71); trần/khoảng điểm đầu ra theo chính sách OPTN — xem Phụ lục 6.1 (đề xuất cần duyệt). | doctor, head | Must | BR-03, BR-34, BR-52, BR-71, BR-77 |
| FR-302 | Tính **MELD 3.0** (OPTN 2023) cho bệnh nhân ≥ 12 tuổi từ bilirubin, creatinine, albumin, natri, INR, giới tính, tình trạng lọc máu (`dialysis`). | Vào: bilirubin, creatinine, albumin, natri, INR (cùng lần lấy mẫu, đã chuẩn hóa đơn vị — FR-409), giới tính, `dialysis` (boolean — ghi nhận khi nhập/duyệt xét nghiệm, FR-404/FR-408). Xử lý: công thức MELD 3.0 (Phụ lục 6.2) với các chặn; lọc máu ≥ 2 lần trong 7 ngày trước hoặc CVVHD ≥ 24 giờ → creatinine = 3,0. Ra: điểm làm tròn nguyên. | So khớp ca tính sẵn (Phụ lục 6.2); chặn đúng (bili ≥ 1; cre 1–3; alb 1,5–3,5; Na 125–137; INR ≥ 1); `dialysis = true` → creatinine tính bằng 3,0 bất kể giá trị nhập; nữ cộng 1,33; trần điểm theo chính sách OPTN (tối đa 40 cho phân bổ — xem Phụ lục 6.2): mã nguồn `meld.ts` hiện không chặn trần đầu ra, khoa xác nhận có áp trần 40 cho mục đích tham khảo nội bộ hay không (đề xuất cần duyệt). | doctor, head | Must | BR-03, BR-52, BR-77 |
| FR-303 | Lưu kết quả đánh giá (`Assessment`: điểm, loại PELD/MELD, mức khẩn `theoDoi / som / khan`, nhận định chuyên môn) tại tab Ghép gan › Đánh giá mức độ. | Vào: điểm + nhận định. Xử lý: lưu kèm tác giả/thời điểm. Ra: `Assessment` trong hồ sơ. | 100% lượt đánh giá lưu đủ loại điểm, mức khẩn và nhận định chuyên môn; hiển thị đúng tab Ghép gan › Đánh giá mức độ; mức khẩn là mức theo dõi lâm sàng, hiển thị tách khỏi điểm, kèm ghi chú "không dùng cho phân bổ tạng". | doctor, head | Must | BR-03, BR-52, BR-77 |
| FR-304 | Phân nhóm tham khảo cho khoa (không phải quy tắc phân bổ): ngưỡng ≥ 20 cao, ≥ 10 trung bình, còn lại thấp áp dụng chung cho cả PELD và MELD 3.0 — **đề xuất, chờ khoa duyệt** (khớp `scoreBand()` hiện nằm trong mock `packages/core/src/api.ts` — sẽ chuyển vào module thuần `packages/core` khi có backend); nhãn band cao: "Mức cao (tham khảo nội bộ)". | Vào: điểm PELD hoặc MELD 3.0. Xử lý: `scoreBand()` dùng chung. Ra: nhãn tham khảo. | Nhãn đúng ngưỡng cho cả hai thang điểm; điểm MELD 3.0 hiển thị nhãn tham khảo cùng ngưỡng; giao diện không trình bày như quy tắc phân bổ tạng. | doctor, head | Must | BR-03, BR-52, BR-77 |
| FR-305 | Công thức PELD hiện dùng bản UNOS 2002 cổ điển (đề xuất mặc định, chờ khoa chốt OQ-037); OPTN đổi từ 2023-07-13 nên khoa phải chọn công thức ghi nhận (xem Phụ lục 6.1). | Vào: quyết định của khoa. Xử lý: cấu hình/chốt bản công thức. Ra: ghi nhận nguồn công thức. | Tài liệu và mã nguồn ghi rõ bản công thức được khoa chốt; hai bản (2002/2023) không trộn lẫn trong cùng một đánh giá. | doctor, head, khoa | Must | BR-03, BR-34, BR-52, BR-71, BR-77 |

#### 3.2.4 Xét nghiệm & AI đọc hồ sơ (FR-401…FR-407)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-401 | Người dùng tải lên ảnh/PDF xét nghiệm, siêu âm, nội soi, toa thuốc (khoảng `DocKind`) vào hồ sơ › Kết quả. | Vào: tệp ảnh/PDF. Xử lý: luồng upload (bản đích: FR-1101…FR-1104). Ra: tài liệu trong hồ sơ › Kết quả. | Tải thành công đúng loại `DocKind`; tệp ≤ 20 MB; MIME hợp lệ; tài liệu gắn đúng bệnh nhân. | caregiver, nurse, doctor | Must | BR-04, BR-13, BR-53, BR-61, BR-78 |
| FR-402 | `POST /api/ai/trich-xuat` (prototype) nhận `multipart/form-data { file, kind, patientId }`, gọi **server OCR nội bộ của BV** qua `OCR_SERVICE_URL` (không cấu hình → 503) và trả về `labs[]` (giá trị + độ tin cậy 0–1 + `sourceText` + dải tham chiếu/đơn vị/cờ), `findings`, `identity`, `sheetDate`, `quality`. *(Bản đích: worker gọi **ai-extractor — adapter gọi server OCR nội bộ của BV** + hậu xử lý trích xuất trường cấu trúc, trả về `labs[]`… giữ nguyên cấu trúc đầu ra; endpoint NestJS dưới `/v1` — tên route chính xác chốt theo OQ-008.)* | Vào: tệp + kind + patientId. Xử lý: adapter gọi server OCR nội bộ (trong mạng BV/nội địa) → hậu xử lý trích xuất trường cấu trúc → chuẩn hóa đơn vị (FR-409). Ra: kết quả trích xuất theo schema. | Response parse đúng schema (labs kèm confidence, sourceText, ref, unit, flag, page); server OCR lỗi/hết thời gian/kết quả không chắc → `ai: failed` hoặc giá trị bị đánh dấu, nhân viên nhập tay theo FR-408; không có request nào ra dịch vụ AI nước ngoài; bản đích đi qua chuỗi cổng FR-407. | doctor, nurse (khởi tạo trực tiếp); job hệ thống do worker tạo dưới danh tính dịch vụ sau scan sạch + consent `aiReading` hợp lệ (FR-1103) | Must | BR-04, BR-13, BR-53, BR-61, BR-78 |
| FR-403 | AI **chỉ đọc và trích xuất**, không chẩn đoán, không suy đoán giá trị thiếu; mỗi giá trị kèm `sourceText` nguyên văn theo hàng in. | Vào: tài liệu. Xử lý: trích xuất theo schema cố định. Ra: giá trị + văn bản nguồn. | Mọi giá trị có `sourceText` nguyên văn; không tồn tại trường "chẩn đoán" trong đầu ra AI; giá trị thiếu không được suy đoán. | Hệ thống (AI) | Must | BR-04, BR-13, BR-53, BR-61, BR-78 |
| FR-404 | Mỗi giá trị AI trích xuất ở trạng thái chờ (`MedicalDocument.ai: extracted`) và chỉ vào hồ sơ **sau khi nhân viên lâm sàng có quyền `document:approve` (bác sĩ, điều dưỡng) duyệt từng giá trị** tại `/doctor/review/[id]` hoặc tab Kết quả (OQ-024: khoa có muốn giới hạn chỉ bác sĩ duyệt không). | Vào: giá trị trích xuất. Xử lý: duyệt/hủy từng giá trị (quyền `document:approve`). Ra: giá trị đã duyệt vào hồ sơ. | 100% giá trị ở trạng thái chờ khi chưa duyệt; 0 giá trị vào hồ sơ khi chưa duyệt; giá trị đã duyệt ghi thành `LabResult` (`source: ocr`, `documentId`, `approvedBy`); duyệt từng phần được phép — giá trị chưa duyệt giữ `extracted`; hai người duyệt cùng lúc: người đầu thắng, người sau nhận 409 `VERSION_CONFLICT`; audit ghi người duyệt (id + vai trò); kết quả do job hệ thống tạo cũng luôn chờ nhân viên duyệt. | doctor, nurse, head (`document:approve`) | Must | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 |
| FR-405 | Giá trị có độ tin cậy < 0,8 phải được đánh dấu để người duyệt đối chiếu nguồn gốc. | Vào: `confidence` của từng giá trị. Xử lý: so ngưỡng 0,8. Ra: dấu hiệu "đối chiếu nguồn". | Mọi giá trị confidence < 0,8 hiển thị dấu hiệu yêu cầu đối chiếu nguồn; giá trị ≥ 0,8 không bị đánh dấu (đề xuất, chờ khoa chốt: luôn đánh dấu các chỉ số đầu vào điểm PELD/MELD bất kể confidence vì confidence của server OCR chưa được hiệu chỉnh trên phiếu của BV). | doctor, nurse | Must | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 |
| FR-406 | Khi **ai-extractor / server OCR nội bộ chưa sẵn sàng / lỗi kết nối nội bộ**, route trả 503 (`SERVICE_UNAVAILABLE`). **Prototype:** route trả 503 khi chưa cấu hình `OCR_SERVICE_URL`; giao diện có thể dùng bộ đọc demo có nhãn (`reader: 'demo'` — không bao giờ từ tệp thật). **V1:** trả 503 + thông báo "dịch vụ đọc tài liệu tạm ngừng", **không có demo reader**; cấu hình dịch vụ + cờ vận hành ai-extractor là cổng đầu tiên của chuỗi FR-407. | Vào: ai-extractor chưa sẵn sàng (cờ vận hành tắt) / lỗi kết nối nội bộ. Xử lý: trả 503. Ra: prototype — UI chuyển bộ đọc demo; V1 — thông báo tạm ngừng, tài liệu giữ nguyên chờ nhập tay (FR-408) hoặc đọc lại sau. | ai-extractor chưa sẵn sàng / lỗi kết nối → 503; V1: UI hiện "dịch vụ đọc tài liệu tạm ngừng" và không tồn tại đường dẫn demo reader; prototype: demo reader có nhãn rõ ràng và không bao giờ đọc tệp thật. | Hệ thống | Must (V1: 503 + thông báo; demo reader chỉ ở prototype) | BR-04, BR-13, BR-31, BR-53, BR-61, BR-78 |
| FR-407 | Các cổng bảo vệ: cấu hình/khóa dịch vụ OCR → **dịch vụ ai-extractor hoạt động (cờ vận hành)** → phiên nhân viên (gọi trực tiếp route) **hoặc** job hệ thống do worker tạo sau scan sạch (danh tính dịch vụ, ghi audit) → phạm vi người bệnh phụ trách → sự đồng ý đọc AI (`aiReading`) của người bệnh — vi phạm trả 503/401/403 tương ứng. | Vào: yêu cầu trích xuất. Xử lý: kiểm tra các cổng theo đúng thứ tự. Ra: cho phép hoặc lỗi 503/401/403. | Kiểm thử vi phạm từng cổng → trả đúng mã lỗi theo thứ tự (cấu hình dịch vụ / ai-extractor chưa sẵn sàng → 503 `SERVICE_UNAVAILABLE` → phiên 401 `AUTH_REQUIRED` → scope 403 `SCOPE_DENIED` → consent 403 `CONSENT_REQUIRED`); rate limit AI (30 yêu cầu/người dùng/giờ — **đề xuất cần duyệt**, cửa sổ trượt 60 phút): request thứ 31 trong 60 phút gần nhất của cùng một người dùng → 429 `RATE_LIMITED` + trường `retryAfter`; đếm server-side (Redis per-user, fallback PostgreSQL); job hệ thống (danh tính dịch vụ) không tính vào hạn mức của người dùng; worker kiểm tra lại consent `aiReading` ngay trước khi gọi server OCR **và** trước khi lưu kết quả. | doctor, nurse; job hệ thống (worker) | Must | BR-04, BR-13, BR-20, BR-53, BR-61, BR-78 |
| FR-408 | **Nhập xét nghiệm thủ công** (đường dự phòng khi OCR lỗi/không chắc, hoặc không có consent `aiReading`): chọn chỉ số, giá trị, **đơn vị**, **ngày lấy mẫu**, ảnh phiếu đối chiếu (tùy chọn). | Vào: chỉ số (`LabKey`), giá trị, đơn vị, ngày lấy mẫu, `dialysis` (nhóm MELD — FR-302), tài liệu đối chiếu (tùy chọn). Xử lý: guard `record:edit` (nhập) / `document:approve` (duyệt); chuẩn hóa đơn vị + kiểm tra miền hợp lý (FR-409) → lưu `LabResult` (`source: manual`, người nhập); nếu khoa yêu cầu đối soát hai người thì người nhập ≠ người duyệt. Ra: `LabResult` dùng cho biểu đồ (FR-104) và điểm PELD/MELD (FR-102, FR-301, FR-302). | Nhập đủ chỉ số/giá trị/đơn vị/ngày lấy mẫu → lưu `LabResult` `source: manual` kèm người nhập + audit; thiếu đơn vị hoặc ngày lấy mẫu → 400 `VALIDATION_FAILED`; giá trị ≤ 0/NaN → từ chối (FR-409); khi bật đối soát hai người: người nhập tự duyệt → 403; nhập tay dùng được khi ai-extractor/server OCR không sẵn sàng (FR-406). Bắt buộc người nhập ≠ người duyệt hay không — chờ khoa chốt (OQ-025). | nurse, doctor, head | Must | BR-04, BR-13, BR-41, BR-51, BR-53, BR-61, BR-78, BR-91 |
| FR-409 | **Chuẩn hóa đơn vị & kiểm tra miền hợp lý** cho mọi giá trị xét nghiệm (OCR hoặc nhập tay) trước khi lưu/duyệt. | Vào: giá trị + đơn vị (từ FR-402 hoặc FR-408). Xử lý: quy đổi về đơn vị chuẩn lưu trữ — bilirubin, creatinine mg/dL ↔ µmol/L; albumin g/dL ↔ g/L (hệ số như Phụ lục 6.1–6.2); chặn giá trị ≤ 0/NaN; cảnh báo giá trị ngoài miền sinh lý. Ra: giá trị theo đơn vị chuẩn + cờ cảnh báo. | Bilirubin/creatinine nhập mg/dL được lưu đúng giá trị quy đổi µmol/L; albumin g/dL lưu đúng g/L; đơn vị không nhận diện được → 400 `VALIDATION_FAILED` (không tự đoán đơn vị); giá trị ≤ 0 hoặc NaN → 400; giá trị ngoài miền sinh lý → cảnh báo, người nhập/duyệt phải xác nhận lại trước khi lưu; công thức PELD/MELD không bao giờ nhận giá trị chưa chuẩn hóa. Ngưỡng miền sinh lý từng chỉ số — chờ khoa chốt (OQ-025). | Hệ thống (hiển thị: nurse, doctor, head) | Must | BR-03, BR-04, BR-52, BR-53, BR-78, BR-91 |

#### 3.2.5 Thuốc & lịch uống (FR-501…FR-504)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-501 | Quản lý danh sách thuốc (`Medication`: tên, liều, giờ uống, ghi chú, ngày bắt đầu/ngừng). | Vào: thông tin thuốc. Xử lý: lưu theo bệnh nhân. Ra: danh sách thuốc hiện hành. | Đủ các trường; thuốc đã ngừng không xuất hiện trong lịch uống hiện hành nhưng vẫn thấy trong lịch sử. | doctor, head (kê); caregiver, nurse (xem) | Must | BR-12, BR-54, BR-63 |
| FR-502 | Người dùng ghi nhận liều đã uống theo ngày-giờ (`DoseLog`); app hiển thị "chưa ghi hôm nay" cho liều chưa log. | Vào: chạm ghi liều. Xử lý: lưu `DoseLog` theo ngày `yyyy-mm-dd`. Ra: trạng thái liều trong ngày. | Liều chưa ghi trong ngày hiển thị rõ "chưa ghi hôm nay"; ghi xong chuyển trạng thái; ghi nhầm có thể sửa. | caregiver | Must | BR-12, BR-54, BR-63 |
| FR-503 | Bác sĩ kê đơn, đổi liều, ngừng thuốc tại tab Điều trị; đổi thuốc phản ánh lên app của người bệnh. | Vào: thay đổi đơn thuốc. Xử lý: lưu + đồng bộ. Ra: app phản ánh đơn mới. | 100% thay đổi kê/đổi liều/ngừng phản ánh lên app người bệnh (kèm lịch uống); gia đình nhận thông báo đổi/ngừng thuốc (FR-1208); đơn trên app là bản ghi nhận để nhắc/theo dõi — đơn chính thức trên HIS. | doctor, head | Must | BR-12, BR-54, BR-63 |
| FR-504 | Quên thuốc chống thải ghép được xếp Nguy hiểm (gọi khoa ngay) trong phân loại triệu chứng. | Vào: báo cáo chứa `quenThuoc`. Xử lý: luật triage. Ra: `danger` + hướng dẫn gọi khoa ngay. | Báo cáo chứa `quenThuoc` → severity `danger`, `callNow=true`, hướng dẫn gọi khoa ngay. | caregiver, nurse, doctor | Must | BR-10, BR-50, BR-54, BR-63 |

#### 3.2.6 Lịch hẹn & phòng khám video (FR-601…FR-603)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-601 | Quản lý lịch hẹn (`Appointment`: loại `taiKham / tuVanGhep / bilan / xetNghiem`, hình thức `trucTiep / video`, trạng thái `choXacNhan / daXacNhan / hoanTat / huy`). | Vào: thông tin lịch hẹn. Xử lý: lưu + chuyển trạng thái. Ra: lịch hẹn đúng trạng thái. | 100% lịch hẹn có trạng thái rõ ràng; chuyển trạng thái theo ma trận chuyển hợp lệ (mục 4.1 — từ × đến × người thực hiện × quyền); chuyển không hợp lệ (vd. `hoanTat` → `choXacNhan`) → 409 `INVALID_TRANSITION`; mỗi lần chuyển ghi audit. | caregiver (đặt), nurse, doctor (quản lý) | Must | BR-14, BR-55, BR-62 |
| FR-602 | Người bệnh đặt lịch khám video từ app; bác sĩ xem danh sách tại `/doctor/appointments` và phòng khám tại `/doctor/appointments/[id]`. | Vào: yêu cầu đặt lịch. Xử lý: tạo `Appointment` mode `video`. Ra: lịch xuất hiện ở `/doctor/appointments`. | Đặt từ app → trạng thái `choXacNhan`; bác sĩ xem và xác nhận → `daXacNhan`; người bệnh nhận nhắc lịch (push/cục bộ). | caregiver, nurse, doctor | Should | BR-14, BR-55, BR-62 |
| FR-603 | Phòng khám video **chưa có nhà cung cấp WebRTC** — hiện chỉ hiện camera bác sĩ và trạng thái chờ (chưa triển khai). *(Hiện trạng prototype; bản đích V1 thay bằng phòng video 1:1 E2EE — đặc tả và kiểm thử theo FR-1301…FR-1304.)* | Vào: mở phòng khám. Xử lý: prototype chỉ hiển thị camera bác sĩ + chờ. Ra: bản đích — phòng video hoạt động. | Ở V1: phòng khám video hoạt động 1:1 E2EE, không còn trạng thái "chỉ hiện camera bác sĩ + chờ" (kiểm thử theo FR-1301…FR-1304). | caregiver, doctor, nurse | Should | BR-31, BR-32, BR-55, BR-62, BR-82 |

#### 3.2.7 Tin nhắn (FR-701…FR-703)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-701 | Trao đổi hai chiều `caregiver ↔ staff` theo từng bệnh nhân, hỗ trợ gửi hình ảnh (số ảnh kèm theo). | Vào: nội dung + ảnh. Xử lý: lưu theo `patientId`. Ra: luồng tin nhắn của bệnh nhân. | Mọi tin nhắn gắn đúng hồ sơ; chỉ người có quyền trên hồ sơ đọc được; gửi được hình ảnh kèm. | caregiver, nurse, doctor, head | Must | BR-56 |
| FR-702 | Nhiều người thân/nhân viên cùng chia sẻ một phía của luồng (`senderId`); từng tài khoản có thể đang chờ gửi (`pending`). | Vào: tin nhắn từ nhiều tài khoản cùng phía. Xử lý: ghi `senderId` + `pending`. Ra: luồng phản ánh đúng người gửi/trạng thái. | Nhiều người cùng phía thấy cùng luồng; trạng thái `pending` phản ánh đúng tin đang chờ gửi. | caregiver, nurse, doctor | Must | BR-56 |
| FR-703 | Web: hộp thư tại `/doctor/messages` và tab Trao đổi; app: tab Tin nhắn (gửi câu hỏi, triệu chứng, hình ảnh). | Vào: mở hộp thư/tab. Xử lý: hiển thị theo bệnh nhân. Ra: cùng dữ liệu hai mặt. | Cùng luồng dữ liệu hiển thị nhất quán trên web và app; tin mới có thông báo (payload không PHI — FR-1204). | caregiver, nurse, doctor, head | Must | BR-02, BR-56 |

#### 3.2.8 Quy trình ghép gan — người nhận + người hiến (FR-801…FR-805)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-801 | Theo dõi các bước ghép của người nhận (`TransplantStep`: trạng thái `done / active / todo`, ngày, hồ sơ thiếu, ghi chú; tiêu đề dễ hiểu cho app `patientTitle`). | Vào: bước ghép + trạng thái + ngày. Xử lý: lưu theo quy trình. Ra: danh sách bước + hồ sơ thiếu. | 100% bước có trạng thái và ngày; danh sách hồ sơ thiếu liệt kê rõ; app hiển thị `patientTitle` dễ hiểu. | doctor, nurse, head | Must | BR-14, BR-43, BR-57, BR-64 |
| FR-802 | Quản lý người hiến (`Donor`: quan hệ, nhóm máu, tuổi, trạng thái `dangDanhGia / phuHop / khongPhuHop`, các bước đã/chưa hoàn thành). | Vào: thông tin người hiến. Xử lý: lưu + cập nhật bước. Ra: trạng thái đánh giá người hiến. | Trạng thái đúng enum; bước đã/chưa hoàn thành hiển thị chính xác. | doctor, nurse, head | Must (trạng thái người hiến) / Should (chi tiết bước đã/chưa) | BR-14, BR-43, BR-57, BR-64 |
| FR-803 | Ghi nhận biến chứng trong thời gian chờ ghép (`Complication`: loại, ghi chú, đã giải quyết). | Vào: biến chứng. Xử lý: lưu + đánh dấu giải quyết. Ra: danh sách biến chứng. | Biến chứng ghi nhận được và đánh dấu "đã giải quyết" khi xử lý xong. | doctor, nurse | Must | BR-14, BR-43, BR-57, BR-64 |
| FR-804 | Theo dõi đăng ký hệ thống quốc gia, lịch hẹn và hồ sơ thiếu; app hiển thị tiến độ tư vấn/chuẩn bị ghép và đăng ký nghe tư vấn (`consultRequest`). | Vào: trạng thái đăng ký/lịch/hồ sơ thiếu. Xử lý: đồng bộ lên app. Ra: tiến độ trên app. | Gia đình theo dõi được tiến độ (người nhận, người hiến, hồ sơ thiếu) trên app mà không cần hỏi lại khoa; đăng ký tư vấn thành công. | caregiver (xem), doctor, nurse | Must | BR-14, BR-43, BR-57, BR-64, BR-68 |
| FR-805 | Đánh dấu thời điểm đã ghép (`transplantedAt`) để chuyển sang theo dõi sau ghép. | Vào: ngày đã ghép. Xử lý: ghi `transplantedAt`. Ra: hồ sơ chuyển chế độ sau ghép. | Sau khi ghi nhận, hồ sơ chuyển sang "Sau ghép · ngày thứ N" đúng quy ước. | doctor, head | Must | BR-14, BR-43, BR-57, BR-64 |

#### 3.2.9 Quản trị (FR-901…FR-906)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-901 | Quản lý nhân sự (`StaffUser`: vai trò, chức danh, nhóm điều trị, trạng thái `invited / active / locked / deactivated`, MFA, lần đăng nhập cuối) tại `/admin/staff`. | Vào: hồ sơ nhân sự. Xử lý: mời/khóa/đổi vai trò/nhóm. Ra: danh sách + trạng thái. | Quản trị quản lý được vai trò, nhóm, trạng thái, MFA; không ai tự sửa vai trò/trạng thái/nhóm/MFA của chính mình (`canManageUser`); mời tài khoản vai trò lâm sàng, gán team và reset MFA chỉ có hiệu lực sau khi **head phê duyệt** (hai người — quyền `staff:approve`), ghi audit cả hai bước; người không có `staff:approve` phê duyệt → 403 `SCOPE_DENIED`; người đề nghị không tự phê duyệt. | admin, head (xem; phê duyệt — `staff:approve`) | Must | BR-15, BR-58 |
| FR-902 | Quản lý nhóm điều trị (`CareTeam`); phạm vi truy cập hồ sơ của nhân viên do `teamId` quyết định. | Vào: nhóm + thành viên. Xử lý: gán nhân viên/người bệnh vào nhóm. Ra: phân nhóm hiệu lực. | Phân bệnh nhân về nhóm (quyền `patient:assign` của head) thay đổi phạm vi truy cập ngay ở request kế tiếp; `admin` gán nhân viên vào team chỉ có hiệu lực sau khi head phê duyệt (`staff:approve`, ghi audit cả hai bước). | admin, head | Must | BR-15, BR-21, BR-58 |
| FR-903 | Phân quyền truy cập hồ sơ: trong nhóm theo phân công, ngoài nhóm qua cấp quyền khẩn cấp `AccessGrant` (lý do, thời hạn, người rà soát). | Vào: yêu cầu truy cập ngoài nhóm. Xử lý: tạo grant (FR-1007). Ra: quyền có thời hạn. | Grant hết hạn tự thu hồi; mỗi lượt cấp có lý do, thời hạn và người rà soát; head rà soát được từng lượt. | nurse, doctor (dùng), head (rà soát) | Must | BR-15, BR-21, BR-58, BR-65 |
| FR-904 | Ghi nhật ký audit (`AuditEvent.category`: `auth / view / edit / document / export / admin / alert / access`, kết quả `ok / denied`); `detail` chỉ chứa tên trường/số lượng, **không** chứa giá trị lâm sàng hay nội dung tin nhắn. | Vào: mọi hành động đọc/ghi/xuất/cấp quyền. Xử lý: ghi audit append-only. Ra: nhật ký tại `/admin/audit-log`. | 100% hành động thuộc các nhóm được ghi audit với kết quả `ok`/`denied`; `detail` chỉ chứa tên trường/số lượng — kiểm thử không tồn tại giá trị lâm sàng/nội dung tin nhắn trong audit; chống sửa audit bằng hash chain (mỗi bản ghi chứa hash bản ghi trước — đề xuất). | Hệ thống (xem: head, admin) | Must | BR-15, BR-20, BR-58, BR-69, BR-76 |
| FR-905 | Tổng quan khoa tại `/admin`: số bệnh nhân theo từng bước ghép, cảnh báo chưa xử lý; xuất báo cáo **CSV**; **cảnh báo quyền riêng tư khi xuất số điện thoại là Must**; tùy chọn xuất nâng cao (chọn cột) đã hiện thực trong prototype (`apps/web/app/admin/page.tsx`). | Vào: dữ liệu tổng hợp. Xử lý: thống kê + sinh CSV (guard `report:export`). Ra: tổng quan + tệp CSV. | Xuất CSV thành công với người có `report:export` (chỉ `head`); `admin` gọi xuất CSV → 403 (admin chỉ xem tổng quan); chọn cột số điện thoại → cảnh báo quyền riêng tư hiển thị trước khi xuất; tổng quan hiển thị số theo từng bước ghép + cảnh báo chưa xử lý. | head (xuất CSV); head, admin (xem tổng quan) | Must (CSV cơ bản + cảnh báo quyền riêng tư) / Could (xuất nâng cao chọn cột — đã có trong prototype) | BR-15, BR-44, BR-58, BR-69 |
| FR-906 | Xem ma trận vai trò và quyền tại `/admin/roles` (màn "Vai trò và quyền"). | Vào: mở `/admin/roles`. Xử lý: hiển thị `PERMS`/`grants` từ `packages/core/src/access.ts` (quyền nhạy cảm có dấu hiệu cảnh báo). Ra: bảng ma trận vai trò × quyền. | Ma trận hiển thị đúng 35 quyền `PERMS` và `grants` của từng vai trò (khớp Phụ lục 6.7 và `access.ts`); chỉ `admin`/`head` (có `user:read`, `audit:read`) truy cập được — vai trò khác → 403. | admin, head (xem) | Could | BR-15, BR-58 |

#### 3.2.10 Xác thực & phân quyền (FR-1001…FR-1009 — bổ sung cho bản đích)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1001 | Đăng nhập nhân viên **2 bước**: mật khẩu (argon2id) → MFA TOTP; sai/unknown/khóa đều trả **cùng một lỗi** (chống liệt kê tài khoản). | Vào: username + password → TOTP. Xử lý: argon2id verify → challenge 5 phút → verify TOTP; số lần thử TOTP trên mỗi challenge có giới hạn, vượt → hủy challenge + 429 `RATE_LIMITED` (giá trị: đề xuất 5 lần/challenge, chờ CNTT BV — OQ-077); bước TOTP không trả 403 `ACCOUNT_LOCKED` cho tới khi đóng OQ-070. Ra: JWT access + refresh (rotation). | Đủ 2 bước mới nhận JWT; nhập sai mật khẩu, username không tồn tại, tài khoản khóa → cùng một thông báo lỗi (không phân biệt được trường hợp); thử sai TOTP quá giới hạn của challenge → challenge bị hủy, phải đăng nhập lại bước 1 (OQ-077). | nurse, doctor, head, admin | Must | BR-59, BR-80 |
| FR-1002 | **JWT access 15 phút + refresh rotation** với phát hiện tái sử dụng; access hết hạn trả 401. | Vào: JWT/refresh token. Xử lý: verify + rotation; token cũ tái sử dụng → thu hồi toàn bộ phiên. Ra: cặp token mới kèm `idleExpiresAt` + `sessionExpiresAt` (để client cảnh báo trước — FR-1009) hoặc 401. | Sau 15 phút, request với access cũ → 401 `AUTH_REQUIRED` (`details.reason = accessExpired`); dùng lại refresh đã xoay → toàn bộ phiên bị thu hồi (401 `AUTH_REQUIRED`, `details.reason = refreshReused`); quá trần phiên → 401 `AUTH_REQUIRED` (`details.reason = sessionMax`); refresh lưu dạng hash; phiên nhân viên tối đa **12 giờ** kể từ đăng nhập (`authPolicy.staffMaxHours`) — quá hạn phải đăng nhập lại đủ 2 bước; refresh người bệnh 30 ngày. | nurse, doctor, head, admin | Must | BR-59, BR-80 |
| FR-1003 | **Khóa tài khoản**: 5 lần sai liên tiếp → khóa 15 phút; lần khóa tự động thứ 3 trong 24 giờ → khóa cứng, chỉ admin mở được (kèm lý do). | Vào: số lần sai (bộ đếm server-side, Redis; phạm vi đếm — theo username hay cặp username + IP/thiết bị — và việc khóa có cắt phiên đang hoạt động: đề xuất, chờ PO + CNTT BV — OQ-078, HZ-53). Xử lý: áp dụng `authPolicy` (failLock 5, failLockMin 15, hardLockPer24h 3). Ra: trạng thái `locked` + `lockedUntil`. | Nhập sai 5 lần liên tiếp → khóa 15 phút (tự mở sau đó); lần khóa thứ 3 trong 24 giờ → chỉ admin mở được, mở khóa ghi lý do + audit. | nurse, doctor, head, admin (bị khóa); admin (mở) | Must | BR-59, BR-80 |
| FR-1004 | Mời nhân viên qua **lời mời dùng một lần** (72 giờ); kích hoạt: đặt mật khẩu, ghi nhận TOTP secret, ký cam kết (`pledgeVersion`). Admin gửi lại được liên kết đã từng gửi mà chưa dùng, kể cả đã hết hạn (lời mời hoặc đặt lại MFA đã được duyệt): liên kết mới có hạn 72 giờ, liên kết cũ hết tác dụng, mỗi người cách nhau 60 giây và tối đa 5 lần/giờ, ghi audit (đề xuất, chờ PO). | Vào: lời mời → token. Xử lý: token một lần, TTL 72 giờ. Ra: tài khoản `active` với MFA. | Token hết hạn sau 72 giờ không dùng được; dùng 1 lần duy nhất; kích hoạt xong có mật khẩu (≥ 12 ký tự) + TOTP + `pledgeVersion`. | admin (mời — lời mời vai trò lâm sàng cần head phê duyệt — `staff:approve`), nurse/doctor/head (kích hoạt) | Must | BR-59, BR-80 |
| FR-1005 | Đăng nhập người bệnh bằng **OTP SMS** 6 số: TTL 300 giây, resend 60 giây, tối đa 5 lần gửi/giờ, **sai 5 lần hủy mã**, mã lưu **hash**; phản hồi không lộ số đã đăng ký. | Vào: số điện thoại → OTP. Xử lý: chuẩn hóa `normPhone`, sinh/hash OTP, đếm. Ra: JWT (refresh 30 ngày) hoặc lỗi chung. | OTP hết hạn sau 300 giây; gửi lại sớm hơn 60 giây bị từ chối; quá 5 lần gửi/giờ bị chặn; sai 5 lần hủy mã; response luôn `{resendAfterSec: 60}` — không phân biệt số tồn tại/không; bị chặn do quá số lần gửi → 429 `RATE_LIMITED` kèm `retryAfter` (cùng shape cho số tồn tại/không); phương án dự phòng khi chưa có nhà cung cấp SMS: kích hoạt do nhân viên hỗ trợ tại khoa (đề xuất, chờ duyệt — mục 2.5). | caregiver | Must | BR-59, BR-66, BR-80 |
| FR-1006 | Phân quyền **mọi request** qua `can()`/`PERMS` (tái dùng nguyên văn từ `@liver-care/core`); scope `teamId` đẩy xuống chính câu truy vấn; `admin` không truy cập dữ liệu lâm sàng (chỉ tài khoản, số liệu tổng hợp, nhật ký — xem 2.3). | Vào: mọi request (JWT → `Me` dựng từ DB). Xử lý: AuthGuard → PermissionsGuard (phạm vi người bệnh xác định từ **tài nguyên** — document/appointment/message → `patientId` — không chỉ từ `req.params.id`) → repository áp scope trong SQL. Ra: 200/401/403. | Request không có JWT → 401 `AUTH_REQUIRED`; không đủ quyền → 403 `SCOPE_DENIED` (thông báo như mock); `can()` trả `false` cho quyền gắn người bệnh khi không xác định được người bệnh (`hasPerm()` — chỉ xét grant theo vai trò — chỉ dùng cho điều hướng/menu, không dùng để cho phép truy cập dữ liệu); grant đã thu hồi/hết hạn không cấp quyền; truy cập tài liệu/lịch hẹn của người bệnh ngoài phạm vi qua id tài nguyên → bị từ chối (403 `SCOPE_DENIED` hay 404 `NOT_FOUND` để không lộ tồn tại — đề xuất 404, chờ PO + CNTT BV — OQ-083); `admin` gọi bất kỳ endpoint dữ liệu lâm sàng → bị từ chối; danh sách endpoint công khai không cần access token chỉ gồm `/health`, `/health/alerts` (NFR-061; chỉ IP hệ thống giám sát được gọi — chặn ở WAF), đăng nhập, xác minh MFA (`/v1/auth/staff/mfa` — dùng challenge), làm mới token (`/v1/auth/refresh` — dùng refresh token), gửi/xác minh OTP, kích hoạt lời mời; review code: `teamId` nằm trong `WHERE` (không lọc trong bộ nhớ). | nurse, doctor, head, admin, caregiver | Must | BR-21, BR-59, BR-80 |
| FR-1007 | **Break-glass**: tạo `AccessGrant` có lý do **≥ 15 ký tự**, thời hạn **4 giờ**, tự hết hiệu lực (kiểm tra động mỗi request), `head` rà soát mọi lượt trong **72 giờ** (đề xuất; quyền `access:review`; `reviewedBy` + `reviewNote`); ghi audit `access.breakGlass`. Quyền của grant **không** gồm `consent:manage`/`link:manage`/`consent:record`/`link:record`; giới hạn số lần/ngày (đề xuất, chờ khoa — OQ-045). | Vào: yêu cầu cấp quyền ngoài nhóm. Xử lý: tạo grant 4 giờ → grant vào `Me.grants`. Ra: quyền đọc/ghi có thời hạn trên đúng hồ sơ. | Lý do < 15 ký tự bị từ chối; grant hết hạn hoặc bị thu hồi sớm (`revokedAt`) mất hiệu lực ngay ở request kế tiếp; dùng grant để ghi nhận liên kết/đồng ý → 403; mỗi lượt cấp ghi audit `access.breakGlass`; head xem và ghi nhận rà soát từng lượt (thiếu `access:review` → 403 `SCOPE_DENIED`); lượt chưa rà soát quá 72 giờ hiện nổi bật ở `/admin/audit-log?xem-xet=1`. | nurse, doctor (tạo); head (chỉ rà soát — `access:review`, không dùng break-glass) | Must | BR-21, BR-59, BR-65, BR-80 |
| FR-1008 | Audit xác thực: mọi đăng nhập/từ chối ghi audit (`auth.login`, `access.denied`…) với kết quả `ok`/`denied`; khóa/deactivate chấm dứt phiên ngay (revoke refresh token). | Vào: sự kiện xác thực/từ chối. Xử lý: ghi audit append-only. Ra: bản ghi trong nhật ký. | Mọi login ok/denied có bản ghi audit đúng outcome; khóa tài khoản → phiên đang hoạt động bị chấm dứt ngay. | Hệ thống (xem: head, admin) | Must | BR-20, BR-59, BR-80 |
| FR-1009 | **Idle timeout & reauth**: nhân viên không hoạt động 15 phút → chặn thao tác mới, cảnh báo và yêu cầu xác thực lại (mật khẩu + TOTP) qua `POST /v1/auth/reauth`. | Vào: phiên nhân viên không hoạt động ≥ 15 phút (`staffIdleMin: 15`, cảnh báo trước tại phút 13). Xử lý: thực thi ở **server** qua bản ghi phiên/refresh-token family có `lastActivityAt` (API stateless cho từng request, trạng thái phiên tối thiểu lưu trong DB); **chỉ request do người dùng tương tác** cập nhật `lastActivityAt` — request nền/polling (bộ đếm cảnh báo, hàng chờ, làm mới token qua BFF) gửi header `X-Activity: passive` và không gia hạn phiên; chặn request mới (401 `AUTH_REQUIRED`, `details.reason = idle`) + client mở luồng reauth **giữ ngữ cảnh** (không đăng nhập lại từ đầu); header `X-Activity` (giá trị `passive`) khai trong contract (`packages/contracts`, contract-first); helper fetch nền của web/app mặc định gửi `X-Activity: passive`. Rủi ro chấp nhận: client quên header → request nền bị tính là tương tác, phiên không bị khóa idle — kiểm soát: helper mặc định + test. Ra: reauth thành công cấp JWT mới; thất bại → 401. | Sau 15 phút không hoạt động, thao tác mới bị chặn kèm cảnh báo và phải reauth (mật khẩu + TOTP) mới tiếp tục; request đang chạy hoàn tất nhưng request mới trả 401 `AUTH_REQUIRED` với `details.reason = idle`; làm mới token qua `/v1/auth/refresh` (BFF gửi `X-Activity: passive`) không gia hạn `lastActivityAt`; cảnh báo phút 13 dựa trên `idleExpiresAt` trong phản hồi token; phân biệt rõ với FR-1002 (TTL access 15 phút là tuyệt đối, độc lập với hoạt động của người dùng); màn hình chỉ có polling nền (`X-Activity: passive`) vẫn bị khóa sau 15 phút; áp dụng cho web và app nhân viên mobile (FR-1701…FR-1705 — khóa idle + reauth trên app). | nurse, doctor, head, admin | Must | BR-59, BR-80 |

#### 3.2.11 Tài liệu & upload (FR-1101…FR-1105 — bổ sung cho bản đích)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1101 | Upload bằng **presigned S3 POST policy có `content-length-range`** cả 3 phía: bucket private, tên tệp **UUID**, MIME allowlist (image/jpeg, png, webp, application/pdf; **GIF bị loại** — không có nhu cầu lâm sàng cho ảnh động, đồng bộ với prototype `route.ts`), **≤ 20 MB/tệp**, guard `document:upload`; URL hết hạn sau **60 giây**. | Vào: yêu cầu upload `{patientId, kind, mime, size}`. Xử lý: guard quyền + allowlist + kích thước → sinh presigned POST (policy ràng buộc `content-length-range` ≤ 20 MB, `Content-Type`, object key UUID gắn với `documentId`); sau upload, server/worker kiểm tra **magic bytes** khớp MIME khai báo. Ra: `{documentId, uploadUrl, fields, expiresAt}`. | MIME ngoài allowlist (kể cả GIF) → từ chối; tệp > 20 MB → storage từ chối theo policy (không chỉ dựa vào `size` client khai báo); magic bytes không khớp MIME → tài liệu bị từ chối; URL hết hạn sau 60 giây → upload thất bại; không có quyền `document:upload` → 403; tên tệp trên storage là UUID. | caregiver, nurse, doctor, head | Must | BR-59, BR-81 |
| FR-1102 | Luồng upload 3 bước: yêu cầu `upload-url` (trả `{documentId, uploadUrl, fields, expiresAt}`) → client POST thẳng lên storage → `complete` cho `:documentId` là id trả ở bước `upload-url` (server dùng object key đã gắn với `documentId`, bỏ qua key client gửi) → tạo `MedicalDocument` (`scanStatus: 'pending'`, `ai: 'none'`). Tạo tài liệu **không** cần consent `aiReading` (consent chỉ là cổng cho bước AI). | Vào: `upload-url` → POST → `complete`. Xử lý: server không nhận tệp; tạo tài liệu ở bước hoàn tất. Ra: `MedicalDocument` trong hồ sơ. | Tài liệu chỉ được tạo sau `complete`; `:documentId` trong `complete` đúng id trả từ `upload-url`; trạng thái ban đầu `scanStatus: 'pending'`, `ai: 'none'` đúng (`ai` chỉ rời `none` khi `scanStatus = 'clean'`); `complete` với object key khác key đã gắn → bị bỏ qua, không gắn được object của người bệnh khác; người bệnh chưa cấp `aiReading` vẫn tải tài liệu được; bucket private (không tồn tại URL công khai). | caregiver, nurse, doctor | Must | BR-59, BR-81 |
| FR-1103 | **Scan virus qua hàng đợi** (BullMQ → ClamAV) trước khi tài liệu vào hàng đợi AI; kết quả ghi `scanStatus` (`pending` → `clean` / `infected` / `failed` — quá thời gian hoặc trình quét không khả dụng). Tài liệu (do caregiver hoặc nhân viên tải) sạch **và** có consent `aiReading` hợp lệ → worker tự tạo job trích xuất dưới danh tính dịch vụ (service identity), ghi audit; consent chỉ quyết định bước AI, không chặn việc tạo/lưu tài liệu. | Vào: tài liệu đã complete. Xử lý: job scan → kết quả → (nếu sạch + consent) tạo job trích xuất. Ra: tài liệu sạch vào hàng đợi AI hoặc `scanStatus: infected`. | Tệp nhiễm → `scanStatus: infected`, không vào hàng đợi AI, `ai` giữ `none`; quét quá thời gian/lỗi → `scanStatus: failed`, không vào hàng đợi AI, có thể quét lại (máy trạng thái mục 4.1); tài liệu sạch nhưng thiếu consent `aiReading` → không tạo job (`ai: none`); tài liệu nhiễm hiển thị trạng thái rõ trong hồ sơ và thông báo tới người tải lên (in-app; push data-only nếu cần); kết quả scan ghi trạng thái tài liệu; quy trình chạy bất đồng bộ không chặn luồng chính. | Hệ thống | Must | BR-59, BR-81 |
| FR-1104 | Xem tài liệu: backend cấp **presigned GET ngắn hạn** sau khi kiểm tra `record:read`; bucket private, không bao giờ có URL công khai. | Vào: yêu cầu xem tài liệu. Xử lý: guard `record:read` + scope → presigned GET. Ra: URL tạm để xem. | Không có quyền trên hồ sơ → 403 `SCOPE_DENIED`; tài liệu chưa scan sạch (`scanStatus` ≠ `clean`) **không xem/tải được** (409 `DOCUMENT_NOT_CLEAN`); presigned GET hết hạn sau 60 giây không xem lại được; không tồn tại đường dẫn công khai tới tài liệu. | caregiver, nurse, doctor, head | Must | BR-21, BR-59, BR-81 |
| FR-1105 | **Ảnh trong tin nhắn**: ảnh gửi kèm tin nhắn dùng chung luồng presigned của tài liệu. | Vào: yêu cầu gửi ảnh trong tin nhắn. Xử lý: tái dùng luồng FR-1101 (MIME jpeg/png/webp, ≤ 20 MB, bucket private, URL 60 giây), guard `message:send`, lưu theo `messageId`; hiển thị qua presigned GET (FR-1104). Ra: ảnh gắn đúng tin nhắn. | Ảnh gắn đúng tin nhắn và đúng hồ sơ bệnh nhân; chỉ người có quyền trên hồ sơ xem được (presigned GET sau guard `record:read`); MIME/kích thước sai → từ chối. | caregiver, nurse, doctor, head | Must | BR-56, BR-59, BR-81 |

#### 3.2.12 Thông báo (FR-1201…FR-1206 — bổ sung cho bản đích)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1201 | Push mobile qua **dịch vụ push đã được duyệt** (giao qua kênh push của hệ điều hành; đánh giá xuyên biên giới theo NFR-073): thiết bị gửi push token lên API lưu DB; xóa token khi đăng xuất/đổi tài khoản; xử lý token mà nhà cung cấp báo không còn hợp lệ. | Vào: push token + deviceId + userId. Xử lý: lưu `push_tokens`, gửi qua dịch vụ push, ghi kết quả từng tin và biên nhận nếu nhà cung cấp có. Ra: push tới thiết bị. | Thiết bị đăng ký thành công nhận push; đăng xuất → token bị xóa, không còn nhận push; token hỏng được loại khỏi DB. Cấu hình build mobile: mục 3.4. | caregiver, nurse, doctor (nhận) | Must | BR-59, BR-83 |
| FR-1202 | Web push **tự host** (VAPID + service worker) + kênh in-app (badge); iOS Safari chỉ nhận push khi PWA được cài lên màn hình chính. | Vào: subscription `{endpoint, keys, deviceLabel}` (`userId` lấy từ JWT). Xử lý: lưu; worker BullMQ gửi `web-push` (Urgency high cho cảnh báo). Ra: push trên trình duyệt. | Web nhận push khi cấp quyền + service worker active; cảnh báo Nguy hiểm gửi kèm `Urgency: high`; tài liệu ghi rõ ràng buộc iOS Safari (PWA cài màn hình chính). | nurse, doctor, head, admin (nhận) | Should (V1 tối thiểu: badge/âm báo in-app) | BR-59, BR-83 |
| FR-1203 | Nhắc thuốc và nhắc lịch hẹn bằng **local notification** chạy cục bộ trên thiết bị, đúng giờ kể cả khi **offline**. | Vào: lịch uống/lịch hẹn trên thiết bị. Xử lý: scheduled local notification. Ra: nhắc đúng giờ. | Bật chế độ máy bay, nhắc thuốc/lịch hẹn vẫn kích hoạt đúng giờ đã đặt; nội dung nhắc trên màn hình khóa trung tính ("Đến giờ uống thuốc") — không hiện tên thuốc/liều/chẩn đoán (NFR-019). **Nhắc sau khi gửi báo cáo triệu chứng (đề xuất, chờ khoa + PO — OQ-108, câu chữ OQ-071):** máy tự nhắc gọi 115/khoa khi báo cáo Nguy hiểm hoặc chưa phân loại chưa được xử lý sau mốc chờ, và khi chưa chắc báo cáo đã tới khoa; đặt ngay lúc bấm gửi, không cần mạng; đăng xuất thì hủy. | caregiver | Must | BR-54, BR-55, BR-72, BR-83 |
| FR-1204 | Payload thông báo đẩy **không chứa dữ liệu sức khỏe/PHI**; thông báo hiển thị dùng tiêu đề/nội dung chung đã duyệt (vd. "Có thông báo mới cần xem") kèm data (id thông báo mờ + điều hướng — không chứa `patientId` thật; app mở thông báo rồi tải chi tiết qua API đã xác thực; việc có gửi loại sự kiện hay không: chờ pháp chế — OQ-031); các sự kiện: lịch hẹn, kết quả đã duyệt, tin nhắn mới, cảnh báo "Nguy hiểm" (và leo thang — FR-1207), đổi/ngừng thuốc, khoa đã xem báo cáo (FR-1208). | Vào: sự kiện nghiệp vụ. Xử lý: dựng thông báo hiển thị nội dung chung + data (mã + loại sự kiện + điều hướng). Ra: push không có nội dung sức khỏe. | Kiểm thử payload của mọi loại sự kiện: không chứa tên bệnh, chẩn đoán, giá trị lâm sàng, nội dung tin nhắn — chỉ mã/loại/điều hướng. | Hệ thống (nhận: mọi vai trò) | Must | BR-20, BR-59, BR-83 |
| FR-1205 | Gửi thông báo qua **hàng đợi bền** (retry + backoff; gửi theo giới hạn lô của nhà cung cấp); sự kiện đi qua transactional outbox (NFR-035) — sự kiện đã commit không mất khi Redis/worker gián đoạn vì relay phát lại từ outbox (kể cả đối soát/phát lại theo khoảng thời gian khi Valkey mất dữ liệu — runbook DEPLOYMENT); consumer idempotent theo `processed_events` (NFR-035); khi Redis sự cố: **chuyển thủ công sang hàng đợi dự phòng theo runbook** (khớp ADR-008 — không phải failover tự động); hàng đợi dự phòng trên PostgreSQL cần spike xác minh ở M1 (OQ-010). | Vào: sự kiện → outbox → enqueue job. Xử lý: job bất đồng bộ, retry. Ra: push tới người nhận. | Job lỗi được retry theo backoff; luồng chính không bị chặn; sự kiện đã commit không mất khi Redis/worker gián đoạn (relay outbox đẩy lại sau khi khôi phục); diễn tập runbook chuyển hàng đợi dự phòng thành công ở staging; giao lặp cùng sự kiện (cùng `eventId`) không tạo thông báo trùng. | Hệ thống | Must | BR-59, BR-75, BR-83 |
| FR-1206 | **Kênh dự phòng SMS/Zalo ZNS** cho cảnh báo "Nguy hiểm" khi push không khả dụng (iOS Safari cần PWA cài màn hình chính) **hoặc khi chưa có ack sau T phút** (FR-1207 — không dựa vào lỗi gửi push vì receipt không xác nhận người dùng đã thấy); nhà cung cấp cần được duyệt (OQ-006). | Vào: cảnh báo Nguy hiểm khi push không khả dụng **hoặc** quá T phút chưa ack (FR-1207). Xử lý: gửi qua SMS/Zalo ZNS (interface `Notifier`), ghi `AlertEscalation` (`channel: sms`/`zalo`). Ra: cảnh báo đến người nhận. | Cảnh báo "Nguy hiểm" đến được người nhận qua ít nhất một kênh khi push không khả dụng; quá T phút chưa ack → gửi SMS/ZNS kể cả khi push báo đã giao (receipt thành công) và có bản ghi `AlertEscalation` kênh `sms`/`zalo`; người nhận bắt buộc: nurse/doctor của nhóm điều trị; caregiver nhận xác nhận đã gửi; nội dung kênh dự phòng không chứa PHI ngoài mức cần thiết đã duyệt. Trước khi chốt nhà cung cấp: điều dưỡng trực gọi điện thủ công theo danh sách cảnh báo Nguy hiểm. | nurse, doctor nhóm điều trị (nhận — bắt buộc); caregiver (xác nhận đã gửi) | Should — nâng thành Must khi chốt nhà cung cấp SMS/Zalo ZNS (cùng nhà cung cấp SMS là phụ thuộc của OTP đăng nhập FR-1005, Must) | BR-59, BR-70, BR-72, BR-83 |
| FR-1207 | **Xác nhận (ack) cảnh báo Nguy hiểm + leo thang** theo chuỗi cấu hình (người phụ trách → bác sĩ trực → trưởng khoa) khi quá **T phút** chưa ack; ghi audit. Cảnh báo "chưa xử lý" đi chuỗi lâm sàng, **không** gửi kênh IT. | Vào: báo cáo có `severity = danger` (FR-209). Xử lý: triage tính đồng bộ ở server (FR-209) → tạo `DangerAlert` (`open`, `escalateAt`) **cùng giao dịch với `SymptomReport`** — không phụ thuộc hàng đợi (quyết định 2026-12-22; đề xuất, chờ khoa xác nhận qua hazard log HZ-01) → thông báo người phụ trách phát qua outbox (NFR-035; push/in-app; kênh dự phòng FR-1206) → quá T phút chưa ack → leo thang mức kế tiếp theo `EscalationPolicy` (lịch trực) và ghi `AlertEscalation`; ack (quyền `alert:ack` + phạm vi người bệnh) ghi người/thời điểm. **Hẹn giờ leo thang bền vững (đề xuất — ADR-012)**: `DangerAlert.escalateAt` lưu trong DB, bộ quét định kỳ (scheduler mỗi 1 phút) là nguồn chuẩn; job trễ BullMQ chỉ để tăng tốc. Bác sĩ trực khác nhóm nhận **quyền tạm thời `onCall`** giới hạn đúng người bệnh bị cảnh báo, hết hiệu lực khi cảnh báo đóng, có audit — **đề xuất, chờ khoa** (OQ-033). Ra: cảnh báo đã ack hoặc đã leo thang tới mức cuối. | Mỗi báo cáo `danger` tạo đúng một `DangerAlert` cùng giao dịch với báo cáo (ràng buộc duy nhất theo `reportId` — NFR-035); hàng đợi/Valkey không khả dụng lúc nộp báo cáo → `DangerAlert` vẫn tồn tại ngay sau commit và được leo thang đúng `escalateAt`; sự kiện trùng/đến muộn không làm leo thang hoặc thông báo lại cảnh báo đã ack (mục 4.1); quá T phút chưa ack → mức kế tiếp nhận thông báo và có bản ghi `AlertEscalation`; ack (web hoặc app — FR-1702) dừng leo thang; ack cần `alert:ack` trong phạm vi người bệnh (thiếu → 403 `SCOPE_DENIED`); mất/khởi động lại Valkey khi cảnh báo đang `open` → leo thang vẫn xảy ra đúng `escalateAt` nhờ bộ quét; hành vi khi đã hết chuỗi mà vẫn chưa ack — chờ khoa chốt (OQ-032); mọi ack/leo thang ghi audit (actor, thời điểm, mức); cảnh báo chưa xử lý không gửi kênh giám sát IT (NFR-061); đo được thời gian từ báo cáo đến ack và tỉ lệ ack trong T (KPI); ngân sách độ trễ đến thông báo đầu tiên theo NFR-036 (OQ-079). Giá trị T, lịch trực, chủ sở hữu ngoài giờ — **chờ khoa + BGĐ chốt** (OQ-032). | nurse, doctor (nhận, ack — `alert:ack`), head (mức leo thang cuối, ack — `alert:ack`, xem); bác sĩ trực khác nhóm qua `onCall` (đề xuất) | Must | BR-10, BR-16, BR-17, BR-40, BR-50, BR-60, BR-76, BR-79 |
| FR-1208 | **Thông báo cho gia đình** khi đơn thuốc đổi/ngừng (FR-503) và khi khoa đã xem báo cáo triệu chứng của mình. | Vào: sự kiện đổi liều/ngừng thuốc; báo cáo chuyển `reviewed`. Xử lý: ghi outbox (NFR-035) → thông báo tới caregiver có liên kết `active` của hồ sơ. Ra: push + mục in-app, không chứa dữ liệu sức khỏe (FR-1204). | Đổi/ngừng thuốc → mọi caregiver liên kết `active` nhận thông báo; mở thông báo dẫn tới màn Thuốc với đơn mới; báo cáo được đánh dấu đã xem → người gửi nhận thông báo "khoa đã xem"; payload không chứa tên thuốc/liều/chẩn đoán. | caregiver (nhận) | Should | BR-12, BR-54, BR-83 |

#### 3.2.13 Gọi video (FR-1301…FR-1304 — bổ sung cho bản đích)

> Mức **Should** vì chưa quyết định có làm video call hay không (OQ-107). Nếu làm, mọi tiêu chí chấp nhận dưới đây là bắt buộc trước khi dùng thật, gồm self-host trong nước, kiểm quyền khi cấp vé và E2EE. Nếu không làm, lịch hẹn dùng khám trực tiếp hoặc gọi điện thoại.

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1301 | Phòng khám video chạy trên **nền tảng video self-host trong nước** (VM cloud VN — phương án A; on-prem BV — phương án B) kèm **TURN tự host**, E2EE (FR-1303): cuộc gọi 1:1 theo lịch hẹn (`roomName = "appt-{aid}"`); không ghi hình ở V1 (ghi hình là P2 — lưu MinIO/vStorage nội địa, cần đồng ý); khi nền tảng video có sự cố hoặc chưa được cấu hình → khám trực tiếp hoặc gọi điện thoại. | Vào: mở phòng khám từ lịch hẹn video. Xử lý: kết nối phòng video. Ra: cuộc gọi 1:1 hai chiều. | Cuộc gọi 1:1 hoạt động hai chiều, kể cả qua TURN tự host khi mạng chặn kết nối trực tiếp; media không đi qua hạ tầng ngoài lãnh thổ VN; phòng không còn trạng thái "chỉ hiện camera bác sĩ + chờ"; không tồn tại bản ghi ở V1. | caregiver, doctor, nurse | Should (P1) | BR-55, BR-62, BR-82 |
| FR-1302 | Vé vào phòng (token) do **`apps/api` cấp theo lịch hẹn** với quyền `video:join` + scope + ghi audit; Next.js không tự cấp token. | Vào: yêu cầu token theo lịch hẹn. Xử lý: guard `video:join` + kiểm tra lịch đúng bệnh nhân/giờ. Ra: vé vào phòng hoặc 403. | Không có quyền `video:join` → 403; lịch hẹn không thuộc bệnh nhân → từ chối; mỗi lần cấp token ghi audit; Next.js chỉ đóng vai BFF mỏng; token TTL = **min(2 giờ, thời điểm hết cửa sổ vào phòng + 60 phút)**; token cấp theo break-glass không sống quá thời hạn grant (FR-1007; đề xuất, chờ PO — OQ-090); cửa sổ vào phòng: từ **10 phút trước** đến **60 phút sau** giờ hẹn; yêu cầu token ngoài cửa sổ → 403 `VIDEO_WINDOW_CLOSED`; reconnect trong cửa sổ vào phòng được cấp token mới; cùng tài khoản vào từ thiết bị thứ hai bị từ chối (hoặc ghi rõ cho phép — đề xuất cần duyệt). | caregiver, doctor, nurse, head | Should | BR-55, BR-62, BR-82 |
| FR-1303 | Cuộc gọi dùng **E2EE**. Thiết kế sinh/phân phối/xoay khóa giữa người tham gia chốt theo OQ-029; tuyên bố "server chỉ thấy ciphertext" **chưa được chứng minh** cho tới khi OQ-029 được chốt. | Vào: phiên video. Xử lý: bật E2EE theo thiết kế khóa đã chốt (OQ-029) (khóa không đi qua token/metadata phòng). Ra: phiên mã hóa đầu cuối. | Phiên video cấu hình E2EE trên web và mobile; khóa media không xuất hiện trong token, metadata phòng hay log của máy chủ video; kiểm thử xác nhận server không giải mã được nội dung media. | caregiver, doctor, nurse | Should | BR-55, BR-62, BR-82 |
| FR-1304 | **Lộ trình video**: P0 (demo hiện tại) → P1 (1:1 E2EE trên nền tảng video self-host trong nước — thuộc V1) → P2 (hội chẩn nhiều bên/ghi hình có đồng ý, bản ghi lưu MinIO/vStorage nội địa). Self-host (P3 cũ) đã gộp vào P1 từ v2.6; P2 ngoài V1. | Vào: quyết định lộ trình. Xử lý: theo giai đoạn. Ra: roadmap ghi nhận. | Roadmap ghi đúng các giai đoạn trên; P2 chỉ triển khai khi có đồng ý ghi hình riêng và lưu trữ nội địa; không có giai đoạn nào dùng dịch vụ video thuê ngoài hoặc đưa media ra ngoài lãnh thổ VN. | Khoa, CNTT | Should (P1) / Won't now (P2 cho V1) | BR-62, BR-70, BR-72, BR-82 |

#### 3.2.14 Hợp đồng API & nền tảng (FR-1401…FR-1406 — bổ sung cho bản đích)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1401 | `@liver-care/contracts` (zod schema + `z.infer` types) là **nguồn chân lý duy nhất** của hợp đồng API cho fe/be/mobile; package zero-logic, build bằng tsup (ESM+CJS+d.ts, `main`/`types` top-level), zod là peerDependency (peer `^4.0.0`, dev pin `^4.6.7`; 1 instance hoist cho 3 app). | Vào: thay đổi schema. Xử lý: build `dist/` trước khi dùng. Ra: types/schema dùng chung. | `apps/api` (CJS) và Metro SDK 58 import được package đã build; cả 3 app trỏ về đúng 1 instance zod; api không import TS thô xuyên package. | Kỹ thuật (fe/be/mobile) | Must | BR-59, BR-72 |
| FR-1402 | OpenAPI sinh từ chính zod schema (`@asteasolutions/zod-to-openapi`); **diff của `openapi.json` là điểm hội tụ review** duy nhất của 3 team; CI có gate `openapi && git diff --exit-code`. | Vào: registry `registerPath`. Xử lý: sinh `openapi/openapi.json` (commit). Ra: artifact review. | Sửa schema mà không commit `openapi.json` → CI fail; fe/be/mobile review cùng một artifact; đổi contract = PR contract mới + review lại diff. | Kỹ thuật (fe/be/mobile) | Must | BR-59 |
| FR-1403 | Backend validate **mọi request** bằng `ZodValidationPipe` (nestjs-zod, đăng ký global `APP_PIPE`); response theo đúng schema (serialize, chống lộ field ngoài hợp đồng). | Vào: request tới mọi controller. Xử lý: parse params/query/body bằng schema contracts. Ra: 400 có `details` khi sai. | Request sai schema → 400 với `details` là zod issue `{path, code, message}`; request hợp lệ vào controller đã có kiểu chính xác; response không chứa field ngoài schema. | Kỹ thuật (backend) | Must | BR-59 |
| FR-1404 | **Envelope lỗi chuẩn duy nhất** `{statusCode, code, message, error, details?}` — trường `code` **bắt buộc** ở mọi lỗi, máy đọc được (ADR-010; danh mục dưới bảng) cho mọi lỗi HTTP (400 dữ liệu sai; 401 chưa đăng nhập; 403 không quyền; 404 không tìm thấy; 409 xung đột; 429 vượt rate limit — kèm trường `retryAfter`; 500 lỗi máy chủ — **không lộ chi tiết nội bộ**). | Vào: ngoại lệ. Xử lý: exception filter toàn cục chuẩn hóa. Ra: envelope duy nhất. | Mọi nhánh lỗi 400/401/403/404/409/429/500/503 parse đúng `errorEnvelopeSchema` (contract `packages/contracts/src/common/error.ts` có trường tùy chọn `retryAfter`) và có `code` thuộc danh mục; client phân nhánh UI theo `code` (vd. `SCOPE_DENIED` ≠ `CONSENT_REQUIRED`) và, với `AUTH_REQUIRED`, theo `details.reason` (danh mục dưới bảng), không phân tích chuỗi `message`; 429 kèm `retryAfter`; 5xx không chứa stack/message nội bộ. | Kỹ thuật (backend) | Must | BR-59 |
| FR-1405 | Quy ước API: prefix `/v1` (`setGlobalPrefix`, trừ `GET /health`); **pagination page-based** (`?page=1&pageSize=20`, `pageSize ≤ 100`; list endpoint trả `{data, pagination:{page, pageSize, totalItems, totalPages}}` theo `paginatedSchema` của `@liver-care/contracts` — không mảng trần); cursor cho feed append-only (tin nhắn/audit) trả `{data, nextCursor}` với `?limit=50` mặc định; **ngày giờ ISO 8601** (`z.iso.*`); field **camelCase**. | Vào: mọi endpoint mới. Xử lý: theo convention. Ra: API đồng nhất. | Mọi endpoint nằm dưới `/v1` trừ `/health`; list endpoint trả `{data, pagination}` theo `paginatedSchema` (không mảng trần); cursor endpoint trả `{data, nextCursor}` với `?limit=50` mặc định (query khớp `cursorQuerySchema`, response khớp `cursorPageSchema` trong `packages/contracts/src/common/pagination.ts`); ngày giờ nhận/trả đúng ISO 8601; field camelCase (kể cả field gốc tiếng Việt không dấu). | Kỹ thuật (fe/be/mobile) | Must | BR-59 |
| FR-1406 | **Contract test**: e2e của backend gọi endpoint thật rồi **parse response bằng đúng schema** từ contracts (chống drift); mock của fe/mobile cũng parse bằng schema. | Vào: endpoint + schema tương ứng. Xử lý: parse response runtime. Ra: test đỏ khi lệch hợp đồng. | Test fail khi BE lệch schema; mock không thể lệch contract; CI chạy contract test với fixture theo `docs/04-quality/TEST-STRATEGY.md`; logic lâm sàng (triage, PELD/MELD) không dùng đầu ra của mã nguồn làm oracle (mục 5.2). | Kỹ thuật (fe/be/mobile) | Must | BR-59 |

**Danh mục `code` của envelope lỗi (FR-1404):**

| `code` | HTTP | Ý nghĩa |
|---|---|---|
| `AUTH_REQUIRED` | 401 | Thiếu/hết hạn access token hoặc phiên — mọi trường hợp 401 về phiên dùng mã này, kèm `details.reason`: `accessExpired` (hết TTL access → làm mới token, FR-1002); `idle` (idle quá 15 phút → reauth giữ ngữ cảnh, FR-1009); `sessionMax` (quá trần phiên → đăng nhập lại đủ 2 bước, FR-1002); `refreshReused` (refresh đã xoay bị dùng lại → cả family bị thu hồi, đăng nhập lại, FR-1002). Thiếu token hoàn toàn: không có `reason` |
| `MFA_REQUIRED` | 401 | Chỉ khi đã qua bước mật khẩu và đang chờ bước 2 TOTP (FR-1001); không dùng cho idle/reauth (idle dùng `AUTH_REQUIRED` + `details.reason = idle`) |
| `SCOPE_DENIED` | 403 | Không có quyền/không thuộc phạm vi người bệnh (FR-1006, FR-407) |
| `CONSENT_REQUIRED` | 403 | Thiếu đồng ý cần thiết, vd. `aiReading` (FR-407, FR-1604) |
| `VALIDATION_FAILED` | 400 | Dữ liệu sai schema/quy tắc nghiệp vụ; `details` chứa zod issues (FR-1403) |
| `NOT_FOUND` | 404 | Không tìm thấy tài nguyên (hoặc không được biết tài nguyên tồn tại — dùng 404 hay 403 cho tài nguyên ngoài phạm vi: OQ-083) |
| `VERSION_CONFLICT` | 409 | Xung đột phiên bản khi ghi đồng thời (optimistic concurrency — mục 4) |
| `INVALID_TRANSITION` | 409 | Chuyển trạng thái không hợp lệ (mục 4.1) |
| `RATE_LIMITED` | 429 | Vượt giới hạn; kèm `retryAfter` (FR-407, FR-1005; thử TOTP quá giới hạn của challenge — FR-1001, OQ-077) |
| `SERVICE_UNAVAILABLE` | 503 | Dịch vụ phụ thuộc chưa sẵn sàng, vd. server OCR (FR-406) |
| `INTERNAL_ERROR` | 500 | Lỗi máy chủ không lường trước; không lộ stack/chi tiết nội bộ |
| `BAD_REQUEST` | 4xx khác | Lỗi phía client không có mã riêng ở trên, vd. 413 body quá lớn, 415 kiểu nội dung không hỗ trợ — không dùng `VALIDATION_FAILED` cho các trường hợp này |
| `ACCOUNT_LOCKED` | 403 | Tài khoản nhân viên đang bị khóa (FR-1003). Ở bước mật khẩu vẫn áp FR-1001 (sai/unknown/khóa trả cùng một lỗi): chỉ trả mã này sau khi mật khẩu đúng hoặc ở luồng quản trị — đề xuất, chờ OQ-070; contract không khai mã này ở `/v1/auth/staff/mfa` cho tới khi đóng OQ-070 |
| `OTP_EXPIRED` | 401 | OTP hết hạn (300 giây) hoặc đã bị hủy sau 5 lần sai — phải yêu cầu mã mới (FR-1005) |
| `VIDEO_WINDOW_CLOSED` | 403 | Yêu cầu token video ngoài cửa sổ vào phòng −10/+60 phút (FR-1302); tách khỏi `SCOPE_DENIED` |
| `DOCUMENT_NOT_CLEAN` | 409 | Tài liệu chưa scan sạch (`scanStatus` ≠ `clean`) — không cấp presigned GET, không đưa vào AI (FR-1103, FR-1104) |
| `LINK_RECONFIRM_REQUIRED` | 403 | Liên kết ở trạng thái `reconfirm` (người bệnh đủ 18 tuổi) — cần người bệnh thành niên xác nhận lại (FR-1502) |

> Danh mục mở rộng additive qua quy trình contract-first; client gặp `code` lạ xử lý theo `statusCode`. Danh mục này là chuẩn; `errorCodeSchema` (`packages/contracts/src/common/error.ts`) đã có đủ 17 mã (GAP-27 đã xử lý 2026-12-22; `BAD_REQUEST` thêm ở bản 2.10). Chỉ lỗi do ứng dụng chủ động trả (mang `code` trong danh mục) giữ `message`/`details`; thông điệp của framework/thư viện (vd. lỗi parse JSON trích lại body, 404 trích lại đường dẫn + query) được thay bằng cụm trạng thái HTTP cố định — không phản chiếu dữ liệu đầu vào (SEC-11). `details.reason` của `AUTH_REQUIRED` khai trong contract theo quy trình contract-first.

#### 3.2.15 Cân nặng & dinh dưỡng (FR-505…FR-506)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-505 | Ghi nhận **cân nặng / chiều cao** theo ngày (`GrowthEntry`) trên hồ sơ liên kết; biểu đồ diễn tiến ở tab Tổng quan. | Vào: cân nặng (kg), chiều cao (cm), ngày. Xử lý: lưu theo ngày `yyyy-mm-dd` trên hồ sơ có `PatientLink` hoạt động. Ra: chuỗi `GrowthEntry` + biểu đồ. | Lưu theo ngày đúng định dạng; biểu đồ ở tab Tổng quan (FR-102) cập nhật từ dữ liệu mới; caregiver chỉ ghi trên hồ sơ liên kết mức `full`; dữ liệu đồng bộ lên web. | caregiver (ghi), nurse, doctor (xem) | Must | BR-02, BR-12 |
| FR-506 | Ghi nhận **ăn uống / dinh dưỡng** hằng ngày (ăn tốt / giảm / kém) trong báo cáo hoặc ghi nhận riêng. | Vào: trạng thái ăn uống (`appetite`), ghi chú. Xử lý: lưu theo ngày gắn hồ sơ. Ra: diễn tiến dinh dưỡng ở tab Tổng quan. | Ghi nhận lưu đúng ngày và hiển thị ở tab Tổng quan (mục dinh dưỡng); đồng bộ lên web; ghi offline không thuộc V1 cho dữ liệu này (NFR-033). | caregiver (ghi), nurse, doctor (xem) | Must | BR-02, BR-12 |

#### 3.2.16 Lớp an tâm & Tài liệu người bệnh (FR-207…FR-208)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-207 | **Lớp an tâm** (wellness layer) trên app: tóm tắt hôm nay từ dữ liệu thật của hồ sơ. | Vào: dữ liệu hồ sơ (lịch hẹn, thuốc, báo cáo). Xử lý: tổng hợp hôm nay. Ra: màn tóm tắt + lựa chọn "Hôm nay không có dấu hiệu bất thường". | Tóm tắt hiển thị đúng lịch hẹn kế tiếp và số liều thuốc còn lại hôm nay (từ dữ liệu thật); lựa chọn "không có dấu hiệu bất thường" chỉ hiển thị cho nhóm MELD (≥ 12 tuổi) — ẩn với nhóm PELD theo `isChild` (FR-204; mở cho nhóm PELD chờ khoa duyệt — OQ-039); ở nhóm PELD, khóa `phanBac` ẩn (dùng thẻ màu phân), `luLan` ẩn với trẻ < 36 tháng. | caregiver | Should | BR-02, BR-12 |
| FR-208 | **Màn Tài liệu người bệnh**: hiển thị bài viết hướng dẫn (dinh dưỡng, chăm sóc tại nhà) đã được khoa duyệt nội dung. | Vào: danh mục bài viết (`Article`). Xử lý: lọc bài viết `status = approved` có `approvedAt`. Ra: danh sách bài viết hợp lệ. | Chỉ bài viết đã duyệt hiển thị; bài viết phải có ngày duyệt nội dung (`approvedAt`) trước khi hiển thị (khớp `DESIGN.md`); bài viết còn `draft` (như trong `packages/core/src/articles.ts`) không hiển thị cho người bệnh. | caregiver | Must | BR-02, BR-12 |

#### 3.2.17 Liên kết người thân — PatientLink (FR-1501…FR-1506)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1501 | Caregiver gửi **yêu cầu liên kết** hồ sơ bệnh nhân (màn Gia đình) kèm quan hệ. | Vào: mã hồ sơ (do khoa cấp khi tạo hồ sơ — FR-109) + quan hệ. Xử lý: tạo `PatientLink` trạng thái `pending` (chờ xác minh — máy trạng thái mục 4.1). Ra: yêu cầu liên kết trong hàng chờ xác minh. | Yêu cầu tạo thành công ở trạng thái chờ xác minh; không tạo trùng cho cùng cặp người dùng–bệnh nhân khi đã có liên kết hoạt động/chờ; hành động ghi audit. | caregiver | Must | BR-02, BR-66, BR-73 |
| FR-1502 | Nhân viên **xác minh liên kết** sau khi đối chiếu giấy tờ chứng minh quan hệ; ghi nhận căn cứ và mức liên kết. | Vào: hồ sơ cần xác minh + giấy tờ đối chiếu. Xử lý: xác minh → ghi căn cứ `self`/`guardian`/`legalRep`/`authorised`, mức `full`/`view`, `verifiedBy`. Ra: liên kết chuyển trạng thái hoạt động. | Liên kết chuyển `active` kèm `verifiedBy` và bản ghi audit; thiếu căn cứ hoặc người xác minh → từ chối; quy tắc tuổi: dưới 18 tuổi dùng căn cứ `guardian`, từ 18 tuổi dùng `self` (đề xuất cần khoa chốt — OQ-018); liên kết `guardian` **tự chuyển `reconfirm`** khi người bệnh đủ 18 tuổi (job hằng ngày, ghi audit) và chỉ trở lại `active` khi người bệnh thành niên xác nhận; hiệu lực của đồng ý do người giám hộ đã cấp — chờ pháp chế (OQ-018). | nurse, doctor, head (xác minh) | Must | BR-02, BR-66, BR-73 |
| FR-1503 | Chủ thể dữ liệu (owner) **thu hồi liên kết** người thân; liên kết căn cứ `authorised` không được tự quản lý (`OWNER_ONLY`). | Vào: chọn liên kết cần thu hồi + lý do. Xử lý: hủy hiệu lực liên kết. Ra: liên kết không còn hiệu lực. | Thu hồi xong → liên kết `revoked` (lưu `revokedAt`, `revokeReason`) mất hiệu lực ngay ở request kế tiếp; liên kết căn cứ `authorised` không có `link:manage`/`consent:manage`; audit ghi thu hồi kèm lý do. | caregiver (owner) | Must | BR-02, BR-66, BR-73 |
| FR-1504 | Mức liên kết **`full` / `view`** quyết định quyền: mức `view` chỉ được `record:read` + `video:join` (`VIEW_ONLY`). | Vào: liên kết với mức `view`. Xử lý: kiểm tra quyền theo `VIEW_ONLY`. Ra: cho phép xem, từ chối ghi. | Liên kết mức `view` không ghi dữ liệu, không tải tài liệu, không nhắn tin; kiểm thử mọi quyền ghi của caregiver trên liên kết `view` đều bị từ chối. | caregiver (mức view), Hệ thống | Must | BR-66, BR-73 |
| FR-1505 | Xem danh sách người thân đang liên kết với hồ sơ (màn Gia đình) kèm trạng thái từng liên kết. | Vào: mở màn Gia đình. Xử lý: liệt kê `PatientLink` của hồ sơ. Ra: danh sách quan hệ, căn cứ, mức, trạng thái. | Danh sách hiển thị đủ quan hệ/căn cứ/mức/trạng thái; chỉ chủ thể dữ liệu (và nhân viên có quyền trên hồ sơ) xem được. | caregiver (owner), nurse, doctor, head | Must | BR-02, BR-66, BR-73 |
| FR-1506 | Quyền theo liên kết được **kiểm tra động mỗi request**; mọi thay đổi liên kết (thêm/xác minh/thu hồi) được ghi audit. | Vào: mỗi request + trạng thái liên kết. Xử lý: kiểm tra `PatientLink` hiện hành (nối FR-1006). Ra: cho phép/từ chối theo liên kết hiện tại. | Liên kết bị thu hồi/hết hiệu lực → quyền mất ngay ở request kế tiếp (không chờ làm mới phiên); mọi thay đổi liên kết có bản ghi audit đúng actor và outcome. | Hệ thống (xem: head, admin) | Must | BR-20, BR-66, BR-73 |

#### 3.2.18 Đồng ý người bệnh — Consent (FR-1601…FR-1604)

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1601 | Chủ thể dữ liệu (bệnh nhân thành niên / giám hộ / đại diện pháp lý) **cấp và rút đồng ý** `care` / `aiReading` trên app (`research` dành cho sau V1 — DEF-05) (màn Quyền riêng tư) kèm phiên bản thông báo đã xem. | Vào: chọn loại đồng ý + xác nhận đã đọc thông báo. Xử lý: ghi `Consent` kèm `noticeVersion`, `byBasis`, kênh `app`. Ra: trạng thái đồng ý hiện hành. | Cấp đồng ý ghi đủ loại + `noticeVersion` + kênh `app` + căn cứ; rút đồng ý → hiệu lực ngay (lý do không bắt buộc; nếu nhập thì lưu `withdrawReason`, luôn ghi `withdrawnAt`); đồng ý `aiReading` là cổng cuối của chuỗi AI (FR-407); `kind: research` bị từ chối ở V1 (400 `VALIDATION_FAILED` — DEF-05); đồng ý `care` không thay thế căn cứ pháp lý của việc xử lý dữ liệu cho khám chữa bệnh — căn cứ và hệ quả khi rút `care` cần pháp chế xác minh (OQ-026). | caregiver (chủ thể dữ liệu) | Must | BR-20, BR-53, BR-67, BR-73 |
| FR-1602 | Nhân viên **ghi nhận đồng ý kênh giấy** (`channel: 'paper'`) với căn cứ `staff` kèm bằng chứng đối chiếu phiếu đồng ý đã ký. | Vào: phiếu đồng ý đã ký + loại đồng ý. Xử lý: ghi `Consent` kênh `paper`, `byBasis: staff` (ghi nhận bởi nhân viên theo quyết định chủ thể), `verifiedBy`. Ra: bản ghi đồng ý hợp lệ. | Ghi nhận thành công kèm `verifiedBy` + bản ghi audit; thiếu `verifiedBy` → từ chối; quyết định đồng ý vẫn thuộc chủ thể dữ liệu (nhân viên chỉ ghi nhận). | nurse, doctor, head (ghi nhận) | Must | BR-20, BR-53, BR-67 |
| FR-1603 | **Đồng ý cho người bệnh chưa thành niên** do cha mẹ / người giám hộ thực hiện thay (`byBasis` `guardian`/`legalRep`; ghi `childAgreed` khi trẻ có tham gia — `childAgreed` bắt buộc hay không, từ độ tuổi nào: chờ pháp chế chốt, OQ-026). | Vào: đồng ý do người giám hộ xác nhận. Xử lý: ghi căn cứ giám hộ + `childAgreed` (nếu có). Ra: đồng ý hợp lệ cho hồ sơ trẻ em. | Đồng ý của hồ sơ trẻ em gắn đúng người giám hộ/đại diện pháp lý; nhân viên không tự quyết định thay chủ thể; audit ghi người thực hiện và căn cứ. | caregiver (giám hộ), nurse, doctor, head (ghi nhận giấy) | Must | BR-20, BR-67, BR-73 |
| FR-1604 | **Hiệu lực khi rút đồng ý** `aiReading`: chặn gửi tài liệu cho AI, kể cả tài liệu đang chờ trong hàng đợi hoặc đang xử lý — hiệu lực theo từng trạng thái tài liệu (mục 4.1). | Vào: rút đồng ý `aiReading`. Xử lý: chặn request trích xuất mới; hủy job chưa chạy (`ai` giữ/về `none`); job đang chạy không hủy được nên worker kiểm tra lại consent trước khi gọi server OCR và trước khi lưu kết quả — đã rút thì bỏ kết quả, `ai` về `none`. Ra: không tài liệu nào gửi AI sau khi rút. | Sau khi rút, request trích xuất mới trả 403 `CONSENT_REQUIRED`; job chưa chạy bị hủy, `ai` về `none`; job đang chạy hoàn tất sau thời điểm rút không lưu kết quả (`ai` về `none`); giá trị đã duyệt trước khi rút giữ nguyên trong hồ sơ; xử lý giá trị `extracted` chưa duyệt và yêu cầu cấp lại khi `noticeVersion` tăng — chờ pháp chế + khoa (OQ-027); audit ghi thời điểm rút và hiệu lực. | Hệ thống (xem: head, admin) | Must | BR-53, BR-67, BR-73 |

#### 3.2.19 App nhân viên di động (FR-1701…FR-1705)

Route: `/staff/*` trên `apps/mobile`. Nhân viên đăng nhập 2 bước (FR-1001), chịu cùng phạm vi `can()` như web (FR-1006) và cùng idle/phiên tối đa (FR-1002, FR-1009): app nhân viên có **khóa idle** sau 15 phút không tương tác, mở lại bằng reauth (mật khẩu + TOTP), request nền gửi `X-Activity: passive`; bảo mật thiết bị theo NFR-019; thiết bị BV cấp hay cá nhân/MDM — OQ-046.

| ID | Yêu cầu | Đầu vào / Xử lý / Đầu ra | Tiêu chí chấp nhận (testable) | Vai trò | Ưu tiên | Nguồn BR |
|---|---|---|---|---|---|---|
| FR-1701 | **Danh sách người bệnh theo nhóm điều trị** trên app (`/staff/patients`, `/staff/patients/[id]`). | Vào: phiên nhân viên. Xử lý: liệt kê người bệnh theo `teamIds` (head: toàn khoa) + tìm kiếm; mở tóm tắt hồ sơ. Ra: danh sách + màn tóm tắt hồ sơ. | Chỉ thấy người bệnh trong nhóm (hoặc có grant còn hạn); mở trực tiếp hồ sơ ngoài phạm vi → 403 `SCOPE_DENIED`; dữ liệu lâm sàng không lưu bền xuống thiết bị ngoài bộ đệm phiên (NFR-019). | nurse, doctor, head | Should | BR-11, BR-51, BR-59, BR-92 |
| FR-1702 | **Cảnh báo Nguy hiểm + ack trên app** (nối FR-1207). | Vào: `DangerAlert` gửi tới người dùng. Xử lý: hiển thị cảnh báo mở; ack từ app ghi như web. Ra: cảnh báo đã ack / trạng thái leo thang. | Cảnh báo mở hiển thị trên app cùng dữ liệu với web; ack từ app (quyền `alert:ack` + phạm vi người bệnh) dừng leo thang (FR-1207) và ghi audit; thông báo màn hình khóa không chứa tên người bệnh/chẩn đoán (NFR-019). | nurse, doctor, head | Must | BR-10, BR-40, BR-50, BR-60, BR-92 |
| FR-1703 | **Tin nhắn** trên app (`/staff/messages`, `/staff/messages/[id]`). | Vào: luồng tin nhắn theo người bệnh. Xử lý: dùng chung dữ liệu với FR-701…FR-703. Ra: đọc/gửi tin. | Cùng luồng dữ liệu với `/doctor/messages`; chỉ người bệnh trong phạm vi; gửi ảnh theo FR-1105. | nurse, doctor, head | Should | BR-56, BR-92 |
| FR-1704 | **Lịch hẹn** trên app (`/staff/appointments`). | Vào: lịch hẹn của nhóm. Xử lý: xem, xác nhận/hủy theo máy trạng thái (mục 4.1). Ra: danh sách lịch hẹn. | Chuyển trạng thái hợp lệ thành công và ghi audit; chuyển không hợp lệ → 409 `INVALID_TRANSITION`; chỉ người có `appointment:manage`. | nurse, doctor, head | Should | BR-14, BR-55, BR-62, BR-92 |
| FR-1705 | **Quét mã liên kết / xác minh** (`/staff/patients/scan`): quét mã hồ sơ (QR) để mở hồ sơ hoặc xác minh yêu cầu liên kết người thân (FR-1502). | Vào: mã QR/mã hồ sơ. Xử lý: giải mã → tra hồ sơ trong phạm vi → mở hồ sơ hoặc màn xác minh liên kết. Ra: hồ sơ / liên kết chuyển `active`. | Mã hợp lệ trong phạm vi → mở đúng hồ sơ; mã ngoài phạm vi → 403 `SCOPE_DENIED`; mã không hợp lệ → thông báo lỗi chung; xác minh qua app ghi `verifiedBy` + audit như FR-1502. | nurse, doctor, head | Should | BR-02, BR-66, BR-73, BR-92 |

### 3.3 Yêu cầu hiệu năng (NFR)

> Các chỉ số mới ghi **"đề xuất cần duyệt"** — chưa có căn cứ đo thực tế, cần khoa/CNTT chốt trước khi áp dụng làm ngưỡng cam kết.

| ID | Nhóm | Yêu cầu (số cụ thể) |
|---|---|---|
| NFR-001 | Hiệu năng | Tương tác chính phản hồi mượt (ngưỡng: đề xuất cần duyệt — với thao tác gọi API áp NFR-003); ghi dữ liệu dùng **optimistic UI**: áp dụng trước, cuộn lại và thông báo đã hoàn tác khi thất bại (`useOptimistic`). |
| NFR-002 | Hiệu năng | API AI giới hạn **20 MB/tệp** và rate limit **30 yêu cầu/người dùng/giờ** (đề xuất cần duyệt; cửa sổ trượt 60 phút); tải tài liệu ≤ 20 MB/tệp mọi phía. Cơ chế đếm rate limit server-side: **Redis per-user, fallback PostgreSQL**; vượt ngưỡng → 429 kèm `retryAfter` (FR-1404). |
| NFR-003 | Hiệu năng | API: **p95 < 300 ms, p99 < 1 s** cho endpoint thường (trừ upload và AI trích xuất) — **đề xuất cần duyệt**. |
| NFR-004 | Hiệu năng | Web: **LCP < 2,5 s** cho các trang chính (hàng chờ, danh sách bệnh nhân, hồ sơ) trên kết nối băng rộng thông thường — **đề xuất cần duyệt**. |
| NFR-005 | Hiệu năng | AI trích xuất: theo **SLA của server OCR nội bộ của BV** — CNTT BV cung cấp (OQ-023); giá trị đề xuất < 30 s/trang thường — **đề xuất cần duyệt**; worker có timeout + retry theo SLA đã chốt, quá thời gian → `ai: failed`. |
| NFR-006 | Hiệu năng | Quy mô phục vụ: **2.000 bệnh nhân** đang theo dõi và **100 nhân viên đồng thời** — **đề xuất cần duyệt**; chờ khoa cung cấp số liệu thật (OQ-017). |
| NFR-007 | Hiệu năng | Presigned POST (policy có `content-length-range`) hết hạn sau **60 giây**; tệp đi thẳng client → storage (backend không chịu tải tệp); presigned GET hết hạn sau **60 giây** để xem. |
| NFR-008 | Hiệu năng | Nhắc thuốc/lịch hẹn chạy cục bộ trên thiết bị (local notification), đúng giờ kể cả offline — không phụ thuộc mạng. |

### 3.4 Ràng buộc thiết kế

| Mục | Ràng buộc |
|---|---|
| Web | Next.js **16.5.1** (App Router) + React 19.3 + Tamagui **3.3.3** (`apps/web`, cổng dev 3100) |
| Mobile | Expo **SDK 58** (RN 0.88.2, **New Architecture bắt buộc**) + Expo Router + Tamagui (`apps/mobile`); `app.json` phải khai báo `android.package`, `ios.bundleIdentifier`, `extra.eas.projectId`; thêm `expo-dev-client` cho dev build (feature native: push/upload/video) |
| Thành phần | `@liver-care/ui` (Tamagui 3) là **thư viện thành phần duy nhất**; không thêm bộ kit thứ hai |
| Miền & logic | `packages/core` (kiểu dữ liệu, PELD/MELD, luật triage, `can()`/`PERMS`, format `Intl`); backend tái dùng hàm thuần `triage/meld/peld/labs/identity/access` |
| Quản lý gói | pnpm monorepo (pnpm workspaces); `contracts:build` chạy trước `typecheck` của api |
| Backend | NestJS **11** + TypeScript **5.7.3** + Express, cổng 3200; prefix `/v1` (trừ `/health`); `helmet` + CORS allowlist; web gọi API qua BFF (Next.js route handler, cookie `httpOnly; Secure; SameSite=Strict`); `packages/core` build tsup → `dist/` để `apps/api` import |
| Hợp đồng API | `@liver-care/contracts` (zod peer `^4.0.0`, dev pin `^4.6.7`) + `nestjs-zod` ^5.6.0 (`ZodValidationPipe`) + `@asteasolutions/zod-to-openapi` ^9.3.0 + `@nestjs/swagger` **^11.4.8 (KHÔNG dùng 12.x)** + tsup ^9.0.0 |
| Database | PostgreSQL **18** nội địa (VNG vDB / FPT Cloud / self-host) + **Drizzle 0.45** (+ `drizzle-zod` khớp contract-first); dự phòng Prisma 7 |
| Queue | **BullMQ 6.9** + Redis/Valkey 8; fallback backend PostgreSQL khi hạ tầng BV không có Redis. Đang dùng, thay được (ADR-019). |
| Auth | `passport-jwt` + `@node-rs/argon2` (**argon2id**) + `otplib` (MFA TOTP); access 15 phút + refresh rotation; lockout: 5 lần sai liên tiếp → khóa 15 phút (tái dùng `authPolicy`) |
| Storage | S3-compatible presigned URL (`@aws-sdk/client-s3` + presigned POST policy có `content-length-range` / `s3-request-presigner` cho GET): VNG vStorage (prod) / MinIO (dev) |
| Push | `expo-server-sdk` 8 (mobile) / `web-push` 4 (web, VAPID); gửi qua BullMQ. Đang dùng, thay được (ADR-019). |
| Video | LiveKit **self-host trong nước** (VM cloud VN — phương án A; on-prem — phương án B) + TURN tự host, E2EE: `livekit-server-sdk` (api), `@livekit/components-react` (web), `@livekit/react-native` 3.1.0 (mobile). Đang dùng, thay được (ADR-019). |
| Observability | `nestjs-pino` 5 + `@nestjs/config` (env validate bằng zod, fail-fast) + `@nestjs/terminus` (health) |
| AI | **ai-extractor — adapter gọi server OCR nội bộ của BV**; hợp đồng đầu ra zod (`@liver-care/contracts`); worker BullMQ gọi qua HTTP/gRPC nội bộ (theo hợp đồng API của server OCR — chốt theo OQ-008/OQ-009); prototype `POST /api/ai/trich-xuat` gọi `OCR_SERVICE_URL` → bản đích endpoint NestJS dưới `/v1` (tên chốt theo OQ-008) |
| Runtime | Node theo `docs/02-architecture/TECH-STACK.md` (Node 24 LTS ≥ 24.23 hoặc Node 26 LTS ≥ 26.15; production khuyến nghị 24 LTS); khai báo `engines` + `.nvmrc` |

### 3.5 Thuộc tính chất lượng phần mềm

#### 3.5.1 Bảo mật & quyền riêng tư

| ID | Yêu cầu |
|---|---|
| NFR-010 | Tuân thủ **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** và **Nghị định 356/2025/NĐ-CP** (thay thế Nghị định 13/2023/NĐ-CP — đã hết hiệu lực từ 01/01/2026; song song áp dụng Luật Dữ liệu 60/2024/QH15): căn cứ pháp lý cho từng xử lý dữ liệu, **sự đồng ý của người bệnh** (`Consent`: `care / aiReading`; `research` dành cho sau V1, kèm phiên bản thông báo, căn cứ liên kết); xử lý dữ liệu bằng AI (phương tiện tự động) cần đồng ý `aiReading` và tuân theo quy trình vận hành model nội bộ — xem NFR-071. |
| NFR-011 | Phạm vi truy cập theo **nhóm điều trị** (`teamId`); truy cập khẩn cấp ngoài nhóm qua **break-glass** (`AccessGrant`) có lý do (≥ 15 ký tự), thời hạn (4 giờ) và được rà soát; `admin` không truy cập dữ liệu lâm sàng (chỉ tài khoản, số liệu tổng hợp, nhật ký). |
| NFR-012 | Nhật ký audit đầy đủ cho hành động đọc/ghi/xuất/truy cập khẩn cấp, kết quả cho phép/từ chối; không lưu giá trị lâm sàng hay nội dung tin nhắn trong log/audit (chỉ tên trường/số lượng). |
| NFR-013 | Mật khẩu băm bằng **argon2id** (`@node-rs/argon2`, tham số mạnh, ≤ ~50 ms/lần); mật khẩu nhân viên ≥ 12 ký tự; **TOTP secret mã hóa AES-256-GCM** (khóa ngoài DB; giải mã được để verify); **OTP và refresh token lưu hash** (SHA-256 + pepper hoặc argon2), không mã hóa AES. |
| NFR-014 | Phiên JWT: access **15 phút** + refresh **rotation** có phát hiện tái sử dụng; payload JWT chỉ `sub`/`kind`/`jti` — quyền/phạm vi luôn đọc lại từ DB mỗi request; khóa/deactivate chấm dứt phiên ngay. |
| NFR-015 | MFA TOTP bắt buộc cho nhân viên; OTP SMS cho người bệnh; **lockout: 5 lần sai liên tiếp → khóa 15 phút**, lần khóa tự động thứ 3 trong 24 giờ chỉ admin mở; chống liệt kê tài khoản (cùng một lỗi cho mọi trường hợp). |
| NFR-016 | Bảo vệ truyền tải **TLS 1.2+**; mã hóa dữ liệu nghỉ: SSE trên volume/bucket + mã hóa app-level AES-256-GCM cho cột nhạy cảm (`insuranceNo`, `phone`, `address`, TOTP secret…); `phone` kèm blind index HMAC-SHA256 (`phoneHmac`) để tra cứu đăng nhập OTP mà không giải mã; bucket tài liệu private. |
| NFR-017 | Backup/khôi phục dữ liệu nội địa, **backup được mã hóa**: mục tiêu đề xuất **RPO ≤ 1 giờ** (PITR/WAL) cho dữ liệu lâm sàng — dùng thống nhất ở mọi tài liệu; điều kiện: dịch vụ DB hỗ trợ PITR (xác minh VNG vDB — OQ-015); **RTO 4 h** (đề xuất) — lưu ý xung đột: một sự cố DR có thể dùng hết ngân sách downtime tháng của NFR-034 (~3,6 h ở 99,5%), cần CNTT BV + BGĐ chốt RTO hoặc điều khoản loại trừ DR khỏi SLO (OQ-014); lưu nhật ký audit **≥ 10 năm — đề xuất cần duyệt** (bảng `audit_events` append-only; lịch sử: `docs/archive/backend-architecture.md` mục 5.4; khoa/pháp chế chốt theo Luật Khám bệnh chữa bệnh 15/2023/QH15 và Luật 91/2025/QH15); **log runtime** lưu **90 ngày** (đề xuất) — tách khỏi audit, không áp thời hạn ≥ 10 năm cho log runtime. |
| NFR-018 | **Ứng phó sự cố & thông báo vi phạm dữ liệu cá nhân**: quy trình ứng phó (phát hiện → khoanh vùng → đánh giá → thông báo → khắc phục → rút kinh nghiệm), đầu mối tiếp nhận/điều phối, mẫu thông báo cho cơ quan có thẩm quyền và chủ thể dữ liệu; thời hạn thông báo theo Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP — **cần pháp chế xác minh** (OQ-053); diễn tập trước thí điểm M8 dùng dữ liệu thật (đề xuất). |
| NFR-019 | **Bảo mật ứng dụng di động theo OWASP MASVS** (L1 tối thiểu; **L2 cho dữ liệu sức khỏe — đề xuất**, OQ-011): token/bí mật lưu `SecureStore`; khóa app khi ở nền > **5 phút** (`authPolicy.appLockAfterBackgroundMin`); thông báo trên màn hình khóa (push và local notification) **không** hiện tên thuốc/chẩn đoán/tên người bệnh; chặn chụp màn hình ở màn nhạy cảm (đề xuất). Áp cho app người bệnh và app nhân viên (FR-1701…FR-1705). |

#### 3.5.2 Khả dụng & khả năng truy cập (WCAG)

| ID | Yêu cầu |
|---|---|
| NFR-020 | Đạt **WCAG 2.2 AA**: độ tương phản văn bản (token `ink*`/`danger` đạt AA), vòng focus rõ, hỗ trợ giảm chuyển động (skeleton ngừng nhấp nháy). |
| NFR-021 | Kích thước chạm tối thiểu **44×44** cho điều khiển cảm ứng; văn bản hướng dẫn/trạng thái **≥ 13px**; mật độ điều khiển phù hợp thiết bị cảm ứng lẫn máy tính. |

#### 3.5.3 Tin cậy

| ID | Yêu cầu |
|---|---|
| NFR-030 | Ghi dữ liệu có **optimistic rollback** (áp cho lỗi khi đang online hoặc loại dữ liệu không thuộc phạm vi ghi offline của NFR-033): khi yêu cầu thất bại, trạng thái cuộn lại và `Notice` nói rõ đã hoàn tác điều gì (kiểm thử bằng nút "Giả lập mất mạng"). |
| NFR-031 | Hàng đợi (BullMQ) có **retry + backoff** và xử lý job lỗi (dead-letter/ghi nhận — **đề xuất cần duyệt**) cho push, AI extract, scan virus; sự kiện không mất khi worker gián đoạn (cơ chế outbox — NFR-035). |
| NFR-032 | Các thao tác ghi quan trọng (complete upload, xác nhận lịch, ghi liều thuốc) có cơ chế **idempotency**: header `Idempotency-Key` (client sinh UUID) bắt buộc; backend lưu key + kết quả trong cửa sổ **24 giờ**, gửi lặp trả đúng kết quả lần đầu; thêm unique constraint tương ứng ở tầng DB — gửi lặp không tạo bản ghi trùng. |
| NFR-033 | **Ghi dữ liệu offline và đồng bộ** — phạm vi V1 thu hẹp (tái phân tầng MoSCoW v2.6): nhắc thuốc/lịch hẹn cục bộ là Must (NFR-008, FR-1203); **hàng đợi offline chỉ cho báo cáo triệu chứng và ghi liều thuốc** (Should): ghi vào bộ nhớ thiết bị, hiện rõ "chưa gửi", tự gửi khi online; bản ghi **append-only** (không "ghi sau thắng"), lưu cả thời điểm sự kiện trên thiết bị và thời điểm server nhận; triage offline chỉ là kết quả tạm "tạm tính theo bộ luật vX — chờ xác nhận" theo bản bộ luật đã duyệt đã tải về; không có bộ luật cache → hướng dẫn an toàn tĩnh (fail-safe — FR-209); idempotency key tránh trùng (NFR-032). Ghi offline cho cân nặng, dinh dưỡng, tin nhắn và đồng bộ đầy đủ: **Won't (V1)**. |
| NFR-034 | **Khả dụng ≥ 99,5%/tháng, 24/7** cho API + web + mobile backend (**đề xuất cần duyệt**); loại trừ bảo trì có báo trước ngoài giờ hành chính; **phụ thuộc quyết định nhân sự vận hành** (OQ-048): (a) 99,5% trong giờ hành chính + best-effort ngoài giờ, hoặc (b) thuê dịch vụ giám sát/trực 24/7 — chưa quyết; RTO ở NFR-017 phải khớp ngân sách downtime (OQ-014). DEPLOYMENT DP-05 dùng đúng số này. |
| NFR-035 | **Không mất sự kiện**: bản ghi `DangerAlert` **không** đi qua hàng đợi — tạo cùng giao dịch với `SymptomReport` (FR-1207); sự kiện cảnh báo/thông báo (thông báo cảnh báo Nguy hiểm và leo thang FR-1207, thông báo FR-1204/FR-1208, job scan/AI) ghi vào bảng **transactional outbox** trong cùng giao dịch với dữ liệu nghiệp vụ; relay đẩy sang hàng đợi; chống trùng phía consumer bằng bảng `processed_events(consumer, eventId)` (idempotency thật); chống trùng phía producer bằng ràng buộc duy nhất ở DB (vd. một `DangerAlert` cho mỗi `SymptomReport` — unique theo `reportId`) + `Idempotency-Key` (NFR-032); `jobId` BullMQ chỉ là tối ưu (chỉ chống trùng khi job còn lưu); consumer kiểm chuyển trạng thái hợp lệ (mục 4.1); retry/backoff; sập giữa commit và enqueue không làm mất sự kiện; sự kiện đã commit được phát lại từ outbox khi Redis/worker gián đoạn hoặc Valkey mất dữ liệu (đối soát/phát lại theo khoảng thời gian — runbook DEPLOYMENT); **hẹn giờ leo thang FR-1207 không phụ thuộc job trong Redis**: `DangerAlert.escalateAt` lưu DB + bộ quét mỗi 1 phút là nguồn chuẩn (đề xuất — ADR-012); Valkey bật AOF và `maxmemory-policy noeviction` cho hàng đợi (đề xuất). |
| NFR-036 | **Ngân sách độ trễ "báo cáo Nguy hiểm → thông báo đầu tiên"** tới người phụ trách (đo từ lúc server nhận báo cáo tới lúc gửi thông báo đầu tiên qua ≥ 1 kênh — FR-1207, FR-1204, FR-1206): giá trị mục tiêu và cách đo **chưa có số — đề xuất, chờ khoa** (OQ-079); có metric theo dõi và cảnh báo vận hành khi vượt ngân sách (NFR-061). |

#### 3.5.4 Khả chuyển

| ID | Yêu cầu |
|---|---|
| NFR-064 | Lưu trữ theo giao thức **S3-compatible** cho phép đổi provider storage (VNG vStorage ↔ MinIO ↔ AWS S3) **không đổi code** — giảm thiểu rủi ro phụ thuộc vendor (chuyển từ BR-72). (ID giữ nguyên vì đã được tham chiếu; thuộc nhóm vận hành.) |

#### 3.5.5 Quốc tế hóa

| ID | Yêu cầu |
|---|---|
| NFR-040 | Giao diện tiếng Việt **đầy đủ dấu**; số lâm sàng dùng số bảng `tabular-nums` (`Num`), thập phân dùng **dấu phẩy** (`1,60`); định dạng ngày giờ theo `Intl` vi-VN. |

#### 3.5.6 Tương thích

| ID | Yêu cầu |
|---|---|
| NFR-050 | Web: Next.js 16 + Tamagui; Mobile: Expo SDK 58 + Expo Router; thành phần dùng chung từ `@liver-care/ui` (Tamagui 3) hiển thị nhất quán trên web và native. |

#### 3.5.7 Vận hành

| ID | Yêu cầu |
|---|---|
| NFR-060 | Log theo cấu trúc (`nestjs-pino`, request-id, redact token/mật khẩu/mã OTP); **không bao giờ log dữ liệu lâm sàng hay nội dung tin nhắn**; biến môi trường validate bằng zod khi khởi động (fail-fast); thông báo gửi bất đồng bộ qua BullMQ để không chặn luồng chính; hàng đợi có phương án dự phòng PostgreSQL khi không có Redis. |
| NFR-061 | Health check `/health` (liveness) + readiness (DB, Redis) cho probes; **alert vận hành (kênh IT)** khi: hàng đợi/outbox nghẽn (độ trễ outbox), DLQ có job, service không healthy; cảnh báo "Nguy hiểm" chưa ack **không** gửi kênh IT mà đi chuỗi lâm sàng theo FR-1207. **`GET /health/alerts` (đề xuất, chờ CNTT BV — OQ-081):** để máy khác theo dõi đường cảnh báo; 200 khi ổn, 503 khi worker ngừng hoặc thiếu bản, thông báo tồn đọng, cảnh báo quá hạn mà chưa lên mức, thiếu chính sách leo thang hoặc bộ luật triage; nội dung chỉ có `ok`, không số đếm, không mã. |
| NFR-062 | Dev chạy tự chủ bằng **Docker Compose** (postgres:18, minio, valkey/redis:8, clamav) — không cần internet; API đóng container; triển khai qua **CI/CD (GitHub Actions)** với các gate: typecheck, test, lint, contract build + diff OpenAPI, migration review; có môi trường **staging** (dev/staging/production) cho UAT với khoa; kiểm thử xâm nhập độc lập trước thí điểm M8 dùng dữ liệu thật; quét phụ thuộc/secret trong CI (đề xuất). |
| NFR-063 | Monorepo thống nhất: `pnpm typecheck` cho mọi package, `pnpm test` (PELD/triage + contract test) chạy trên CI theo `docs/04-quality/TEST-STRATEGY.md`; dồn util trùng lặp về `@liver-care/core` (fold/daysSince/stamp/num/todayKey); migration SQL review trong PR (cấm migration phá hủy). |
| NFR-066 | **Quản trị phát hành mobile & OTA** (bổ sung v2.7): bản cập nhật OTA qua EAS Update có **ký mã (code signing)**; chính sách `runtimeVersion` rõ ràng (OTA chỉ tới bản build cùng runtime); phát hành theo giai đoạn + rollback (có runbook OTA rollback); thay đổi nội dung an toàn (thông điệp cảnh báo, hướng dẫn khẩn cấp) cần Trưởng khoa ký trước phát hành; **logic triage không nằm trong OTA** (server là chuẩn — FR-209); khóa ký store, chứng chỉ APNs/FCM thuộc **tài khoản đứng tên BV** và ghi vào sổ đăng ký bí mật (OQ-047, OQ-016). |

### 3.6 Yêu cầu khác — pháp lý & tuân thủ

| ID | Yêu cầu |
|---|---|
| NFR-070 | Tuân thủ **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** (thông qua 26/6/2025, hiệu lực 01/01/2026) và **Nghị định 356/2025/NĐ-CP** (thay thế Nghị định 13/2023/NĐ-CP — đã hết hiệu lực từ 01/01/2026); song song áp dụng **Luật Dữ liệu 60/2024/QH15**. Mọi trích dẫn pháp lý trong hồ sơ tài liệu dùng 91/2025 + 356/2025; TUYỆT ĐỐI không trích NĐ 13/2023 như văn bản còn hiệu lực. Danh sách tệp đã đồng bộ trích dẫn (hoàn tất ngày 2026-12-20): `FEATURES.md`, `README.md`, `apps/web/app/api/ai/trich-xuat/route.ts`, `docs/archive/backend-architecture.md`, `docs/archive/web-native-features.md` (nay là lưu trữ lịch sử); bước nghiệm thu định kỳ: `grep '13/2023'` trong repo chỉ được xuất hiện kèm cụm "đã hết hiệu lực". |
| NFR-071 | **Quy trình vận hành AI nội bộ (ai-extractor → server OCR nội bộ của BV)**: nền tảng không huấn luyện model; ghi nhận phiên bản server OCR dùng cho từng lần đọc, đánh giá độ chính xác định kỳ trên phiếu của BV; mọi việc dùng tài liệu người bệnh để huấn luyện/cải tiến model cần căn cứ pháp lý riêng — **cần pháp chế xác minh**; worker xác thực với server OCR (mTLS/token — chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead); thời gian server OCR giữ ảnh/kết quả trung gian — chờ CNTT BV xác nhận (OQ-009); chỉ xử lý tài liệu thật khi dịch vụ hoạt động (cờ vận hành) và có sự đồng ý của người bệnh (`aiReading`); cổng thực thi theo thứ tự: khóa dịch vụ → ai-extractor hoạt động → phiên nhân viên → phạm vi người bệnh → đồng ý. |
| NFR-072 | Hồ sơ **đồng ý** (`Consent`: `care` / `aiReading`; `research` dành cho sau V1) kèm phiên bản thông báo (`noticeVersion`), căn cứ liên kết (`byBasis`), kênh thu (`app`/`paper`); đồng ý cho trẻ em do cha mẹ/người giám hộ thực hiện; chỉ chủ thể có căn cứ `self`/`guardian`/`legalRep` quản lý liên kết/đồng ý. Nhân viên (`nurse`/`doctor`/`head`) được **thao tác ghi nhận** liên kết/đồng ý với `Consent.byBasis = staff` (ghi nhận bởi nhân viên theo quyết định chủ thể) kèm bằng chứng đối chiếu (`verifiedBy`) sau khi đối chiếu giấy tờ; quyết định cuối thuộc chủ thể dữ liệu. |
| NFR-073 | **Đánh giá chuyển dữ liệu xuyên biên giới** cho từng bên nhận ở nước ngoài trước khi dùng thật: Expo Push Service **và FCM (Google)/APNs (Apple)** mà Expo chuyển tiếp qua, push service của trình duyệt (Web Push), EAS — nền tảng không tuyên bố "không phụ thuộc FCM"; payload push không chứa dữ liệu sức khỏe; LiveKit self-host trong nước và server OCR nội bộ **không** thuộc danh sách; S3/AWS chỉ là phương án đổi provider dự phòng (NFR-064) — không phải vendor nước ngoài hiện hành; SMS/Zalo ZNS bổ sung khi chọn vendor ngoài; **ưu tiên hạ tầng nội địa** (PostgreSQL VNG/FPT/self-host, vStorage, MinIO; server OCR nội bộ của BV; LiveKit + TURN self-host trong nước; kênh dự phòng SMS/Zalo ZNS nội địa). |
| NFR-074 | **Quyền của chủ thể dữ liệu**: chủ thể dữ liệu (bệnh nhân thành niên / giám hộ / đại diện pháp lý) được yêu cầu sửa, xóa, ẩn danh hóa dữ liệu theo Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP; hệ thống có luồng tiếp nhận/xử lý yêu cầu kèm hạn trả lời (số ngày theo luật — **cần pháp chế xác minh**), xác minh danh tính người yêu cầu/căn cứ đại diện và ghi audit; dữ liệu được xóa khi hết mục đích xử lý. **Ngoại lệ:** dữ liệu thuộc nghĩa vụ lưu bệnh án (NFR-075) và audit (NFR-017) **không xóa**, chỉ hạn chế xử lý/ẩn danh hóa. Xóa được: tài khoản, push subscription, thiết bị, tài liệu chưa duyệt, consent đã rút (giữ bản ghi lịch sử). |
| NFR-075 | **Thời hạn lưu trữ hồ sơ bệnh án**: lưu hồ sơ bệnh án theo yêu cầu lưu dài hạn của Luật Khám bệnh chữa bệnh 15/2023/QH15 — giá trị cụ thể **đề xuất cần duyệt** (pháp chế chốt — OQ-055). |
| NFR-076 | **DPIA** (đánh giá tác động xử lý dữ liệu cá nhân) hoàn tất **trước thí điểm M8** (thí điểm dùng dữ liệu thật); phân vai **bên kiểm soát / bên xử lý** dữ liệu (BV / nhà thầu phát triển – vận hành / nhà cung cấp hạ tầng); chỉ định đầu mối bảo vệ dữ liệu; hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài cho các bên ở NFR-073 — căn cứ pháp lý và mẫu hồ sơ **cần pháp chế xác minh** (OQ-053). |
| NFR-077 | **Phân loại và thời hạn lưu dữ liệu hàng đợi**: bảng `outbox`, `processed_events`, job BullMQ (hoàn tất/lỗi), dữ liệu trên Valkey và DLQ chứa `patientId` + loại sự kiện = **dữ liệu cá nhân liên quan sức khỏe** — áp cùng mức bảo vệ như dữ liệu lâm sàng, không gắn nhãn "không PHI" (nhãn "không PHI" chỉ áp cho payload push gửi ra FCM/APNs — FR-1204, NFR-073); Valkey bật xác thực (AUTH, cả môi trường dev) và TLS ở production; payload sự kiện validate bằng schema khi publish và khi consume; deep link push không chứa `patientId` thật (dùng id thông báo mờ); thời hạn lưu outbox đã phát / `processed_events` / DLQ: **đề xuất 30 / 30 / 14 ngày — chờ pháp chế + CNTT BV** (OQ-080). |

---

## 4. Mô hình dữ liệu

Tóm tắt các thực thể chính trong `packages/core/src/types.ts` (key fields):

| Thực thể | Trường chính |
|---|---|
| `Patient` | id, code (mã hồ sơ), name, dob, sex, address, insuranceNo, bloodGroup, diagnosis, kasaiDate, caregiver, weightKg, heightCm, growthZ, doctorId, teamId, transplantedAt, emergencyContact, stoolHistory, transplant, history, growth, assessments, complications, donor, consultRequest, nextVisit |
| `Caregiver` | name, relation, phone |
| `SymptomReport` | id, patientId, at (thời điểm sự kiện trên thiết bị), receivedAt (server nhận), symptoms[], noSymptoms, temperature, stoolColor, urine, appetite (ăn uống/dinh dưỡng hằng ngày — FR-506 ghi qua trường này), note, photoCount, **severity** (danger/caution/stable — lưu khi nộp), reasons[], callNow, **rulesetVersion** (FR-209), status (new/reviewed) |
| `LabResult` | id, patientId, code (`LabKey`), value, unit (đơn vị chuẩn sau FR-409), sampledAt (ngày lấy mẫu), source (ocr/manual), documentId? (khi từ OCR), dialysis? (nhóm MELD), enteredBy, approvedBy, approvedAt, **version** (optimistic concurrency) — thay JSONB `labs` trên `patients` |
| `TriageRuleset` | version, rules (cấu hình ngưỡng/nhánh), status (draft/active/retired), approvedBy, approvedAt, activatedAt, signature (chữ ký để app xác minh bản cache offline) — chỉ bản có `approvedBy`/`approvedAt` được kích hoạt (FR-209) |
| `DangerAlert` | id, reportId (unique — một cảnh báo cho mỗi báo cáo `danger`, tạo cùng giao dịch — FR-1207), patientId, status (open/acknowledged/resolved), level (mức hiện tại trong chuỗi), assigneeId, createdAt, ackBy, ackAt, escalateAt (thời điểm leo thang kế tiếp theo lịch — nguồn chuẩn cho bộ quét mỗi phút, NFR-035; thời điểm leo thang thực tế ghi ở `AlertEscalation.notifiedAt`) (FR-1207) |
| `AlertEscalation` | id, alertId, level, targetUserId / targetRole, channel (push/inApp/sms/zalo), notifiedAt — append-only |
| `EscalationPolicy` | id, chain[] (người phụ trách → bác sĩ trực → trưởng khoa), ackTimeoutMin (T — chờ khoa + BGĐ), lịch trực (rota), version |
| `Medication` | id, patientId, name, dose, times[], note, startedAt, stoppedAt |
| `DoseLog` | medId, time, date (yyyy-mm-dd) |
| `TransplantStep` | key, title, patientTitle, status (done/active/todo), date, missing[], note |
| `Donor` | name, relation, bloodGroup, age, status, stepsDone[], stepsLeft[] |
| `Assessment` | id, at, author, kind (PELD/MELD), score, urgency, opinion |
| `Complication` | id, at, kind, note, resolved |
| `Appointment` | id, patientId, at, kind (VisitKind), mode (trucTiep/video), status (choXacNhan/daXacNhan/hoanTat/huy — chuyển theo mục 4.1), with, reason, cancelledBy, cancelReason, version |
| `Message` | id, patientId, from (caregiver/staff), author, senderId, at, text, photos, pending |
| `StaffUser` | id, name, username, phone, role, title, teamIds[], status, mfa, lastLoginAt, lockedUntil, invitedAt, pledgeVersion |
| `CareTeam` | id, name, memberIds[] |
| `Consent` | id, patientId, kind (care/aiReading/research — `research` dành cho sau V1), granted, noticeVersion, byUserId, byBasis (self/guardian/legalRep/authorised/staff — `staff`: ghi nhận bởi nhân viên theo quyết định chủ thể), childAgreed, channel (app/paper), at, verifiedBy, withdrawnAt, withdrawReason (không bắt buộc) |
| `MedicalDocument` | id, patientId, kind (DocKind), title, at, uploadedAt, uploadedBy, pages, scanStatus (pending/clean/infected/failed — `failed`: quá thời gian/trình quét lỗi; `ai` chỉ rời `none` khi `scanStatus = clean`), ai (none/reading/extracted/approved/rejected/failed — `rejected` chỉ dùng khi nhân viên hủy kết quả AI, không dùng cho tệp nhiễm; `failed`: server OCR lỗi/hết thời gian), extracted, conclusion, reviewedBy, pageList, sheetDate, identity, reader (ai/demo/manual), source |
| `AuditEvent` | id, at, actorId, actorName, actorRole, category (auth/view/edit/document/export/admin/alert/access), action, outcome (ok/denied), patientId, targetId, reason, detail, device, reviewedBy, prevHash/hash (hash chain — đề xuất) |
| `PatientLink` | id, userId, patientId, relation, basis (self/guardian/authorised/legalRep), level (full/view), status (invited/pending/active/reconfirm/revoked/expired — khớp `types.ts`; chuyển theo mục 4.1), evidence, verifiedBy, verifiedAt, validUntil, revokedAt, revokeReason, createdAt |
| `AccessGrant` | id, userId, patientId, reason, at, expiresAt, revokedAt, reviewedBy, reviewedAt, reviewNote; kind (`breakGlass` / `onCall` — `onCall` gắn `alertId`, đề xuất, OQ-033) |
| `Article` | id, topic, title, summary, body[], audience, status (draft/approved), approvedAt — `status`/`approvedAt` bổ sung ở bản đích (FR-208) |
| Thực thể hạ tầng (bản đích) | `sessions` / `refresh_tokens` (refresh-token family, `lastActivityAt`, `expiresAt` — FR-1002, FR-1009), `push_tokens`, `web_push_subscriptions`, `invites`, `idempotency_keys` (NFR-032), `outbox` + `processed_events` (NFR-035, NFR-077), `notifications` (badge in-app) — cột chi tiết chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead |

Các kiểu hỗ trợ: `Role`, `Severity`, `StoolColor` (1–7), `SymptomKey` (17 khóa), `UrineAmount`, `MedicalHistory`, `GrowthEntry`, `ClinicalNote`, `ExtractedLab`, `DocPage`, `ReadIdentity`, `Me`, `PatientUser`.

**Quan hệ chính (dạng văn bản):**

- `Patient` 1—N `SymptomReport`, `LabResult`, `DangerAlert`, `Medication`, `ClinicalNote`, `Appointment`, `Message`, `MedicalDocument`, `Consent`, `PatientLink`, `AccessGrant`, `AuditEvent` (tham chiếu qua `patientId`).
- `MedicalDocument` 0—N `LabResult` (qua `documentId`, nguồn `ocr`); `SymptomReport` N—1 `TriageRuleset` (qua `rulesetVersion`); `SymptomReport` 0—1 `DangerAlert` 1—N `AlertEscalation`.
- `Medication` 1—N `DoseLog` (qua `medId`).
- `Patient` 1—N (nhúng) `TransplantStep`, `GrowthEntry`, `Assessment`, `Complication`, `stoolHistory`; 0—1 `Donor`, `consultRequest`.
- `Patient` N—1 `CareTeam` (qua `teamId`); `StaffUser` N—N `CareTeam` (qua `teamIds[]`).
- `PatientUser` 1—N `PatientLink` N—1 `Patient` — căn cứ liên kết (`basis`) và mức (`level`) quyết định quyền của `caregiver` trên hồ sơ.
- `AccessGrant` cấp quyền ngoài nhóm cho `StaffUser` trên `Patient` trong thời hạn 4 giờ, được `head` rà soát.
- `AuditEvent` append-only ghi mọi hành động đọc/ghi/xuất/cấp quyền với kết quả `ok`/`denied`.

**Ghi chú triển khai dữ liệu (bản đích):**

- Lưu trữ trên **PostgreSQL 18** nội địa + **Drizzle 0.45** (migration là file SQL duyệt được); `drizzle-zod` kết nối schema DB với zod contract (khớp contract-first).
- Bảng riêng cho thực thể chính; xét nghiệm lưu bảng chuẩn hóa **`lab_results`** ngay từ V1 (duyệt/audit từng giá trị, biểu đồ, ghép theo ngày lấy mẫu). Các cấu trúc phức còn lại (`transplant`, `history`, `growth`, `assessments`, `complications`, `donor`, `consultRequest`, `stoolHistory`) dùng JSONB trên `patients` ở V1, tách bảng khi cần truy vấn sâu.
- **Optimistic concurrency**: `LabResult` và aggregate ghi được nhiều người sửa (`Appointment`, hồ sơ) có cột `version`; client gửi `version` khi ghi, lệch → 409 `VERSION_CONFLICT`.
- `phone` (người bệnh/nhân viên) mã hóa AES-256-GCM kèm cột blind index `phoneHmac` (HMAC-SHA256) để tra cứu đăng nhập (NFR-016).
- `audit_events` append-only: chỉ INSERT/SELECT (thu hồi UPDATE/DELETE ở cấp role DB), lưu **≥ 10 năm** (NFR-017 — đề xuất cần duyệt); `detail` chỉ chứa tên trường/số lượng; hash chain chống sửa (đề xuất).
- `apps/api` đọc và trả người bệnh theo contract `@liver-care/contracts` (FR-1401): bảng `patients` (Drizzle, `apps/api/src/modules/patients/schema.ts`), response serialize bằng schema contract; bản sao tự định nghĩa `patient.interface.ts` đã bỏ (M1-L10, 2026-12-23). `packages/core/src/types.ts` về lâu dài re-export dần từ contracts (mock đã có hàm dạng hợp đồng — `docs/04-quality/PROTOTYPE-GAPS.md` GAP-28).

### 4.1 Máy trạng thái

> Mọi chuyển trạng thái ghi audit (actor, thời điểm, trạng thái cũ → mới). Chuyển không có trong bảng → 409 `INVALID_TRANSITION` (request người dùng); chuyển do hệ thống/consumer sự kiện (giao ít nhất một lần, có thể trùng/đảo thứ tự) mà không hợp lệ với trạng thái hiện tại → **bỏ qua + ghi audit**, không retry (vd. không leo thang cảnh báo đã `acknowledged`). Ô ghi "chờ … chốt" theo dõi tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md).

**a) Lịch hẹn (`Appointment.status`)**

| Từ | Đến | Người thực hiện (quyền) | Điều kiện / ghi chú |
|---|---|---|---|
| (mới) | `choXacNhan` | caregiver (`appointment:request`) hoặc nhân viên (`appointment:manage`) | Tạo lịch (FR-602) |
| `choXacNhan` | `daXacNhan` | nurse, doctor, head (`appointment:manage`) | Xác nhận; người bệnh nhận nhắc lịch |
| `choXacNhan` | `huy` | caregiver đặt lịch (`appointment:request`) hoặc nhân viên (`appointment:manage` — từ chối, bắt buộc lý do) | Ghi `cancelledBy`, `cancelReason` |
| `daXacNhan` | `huy` | caregiver (trước giờ hẹn; hạn chót chờ khoa chốt — OQ-030) hoặc nhân viên (lý do bắt buộc) | Thông báo bên còn lại |
| `daXacNhan` | `hoanTat` | nurse, doctor, head (`appointment:manage`) | Từ giờ hẹn trở đi |
| `hoanTat`, `huy` | — | — | Trạng thái kết thúc; mọi chuyển tiếp → 409 |

Đổi lịch = hủy lịch cũ + tạo lịch mới (đề xuất). Trạng thái vắng mặt (`vangMat`) và tự đóng lịch `choXacNhan` đã quá giờ — đề xuất, chờ khoa chốt (OQ-030). Cửa sổ vào phòng video: −10 phút → +60 phút quanh giờ hẹn, chỉ khi `daXacNhan` (FR-1302).

**b) Liên kết người thân (`PatientLink.status`)**

| Từ | Đến | Người thực hiện / sự kiện | Điều kiện / ghi chú |
|---|---|---|---|
| (mới) | `pending` | caregiver gửi yêu cầu bằng mã hồ sơ (FR-1501) | Không trùng liên kết `pending`/`active` cùng cặp |
| (mới) | `invited` | nhân viên mời người thân của hồ sơ | Lời mời có hạn (thời hạn chốt trong PR triển khai (contract-first: `packages/contracts` + migration Drizzle), review bởi Tech lead; khi chốt phải thêm vào bảng 6.8) |
| `invited` | `pending` | người được mời đăng nhập và xác nhận | — |
| `invited` | `expired` | hệ thống | Quá hạn lời mời |
| `pending` | `active` | nurse, doctor, head xác minh giấy tờ (FR-1502, FR-1705) | Ghi `basis`, `level`, `verifiedBy`, `verifiedAt` |
| `pending` | `revoked` | nhân viên từ chối (lý do bắt buộc) | — |
| `active` | `revoked` | owner (FR-1503) hoặc nhân viên ghi nhận theo quyết định chủ thể | Ghi `revokedAt`, `revokeReason`; mất quyền ở request kế tiếp |
| `active` | `reconfirm` | hệ thống — job hằng ngày khi người bệnh **đủ 18 tuổi** (liên kết căn cứ `guardian`) | Theo `access.ts` chỉ `active` có quyền → `reconfirm` mất quyền cho tới khi xác nhận lại |
| `active` | `expired` | hệ thống | Quá `validUntil` (nếu có) |
| `reconfirm` | `active` | người bệnh thành niên xác nhận (căn cứ mới, vd. `authorised`) | Ghi audit; hiệu lực đồng ý cũ do giám hộ cấp — chờ pháp chế (OQ-018) |
| `reconfirm` | `revoked` | người bệnh thành niên từ chối | — |
| `revoked`, `expired` | — | — | Kết thúc; liên kết mới phải tạo bản ghi mới |

**c) Tài liệu (`MedicalDocument.scanStatus` × `ai`)**

| Trục | Từ | Đến | Sự kiện / điều kiện |
|---|---|---|---|
| scan | (complete) | `pending` | Tạo tài liệu (FR-1102) — không cần consent `aiReading` |
| scan | `pending` | `clean` / `infected` | Kết quả quét (FR-1103) |
| scan | `pending` | `failed` | Quá thời gian quét hoặc trình quét không khả dụng; có thể quét lại (`failed` → `pending`) |
| ai | `none` | `reading` | Chỉ khi `scanStatus = clean` **và** consent `aiReading` hợp lệ **và** dịch vụ OCR hoạt động (FR-407) |
| ai | `reading` | `extracted` | Server OCR trả kết quả hợp lệ; worker kiểm tra lại consent trước khi lưu |
| ai | `reading` | `failed` | Server OCR lỗi/hết thời gian sau số lần retry (NFR-005) |
| ai | `reading` | `none` | Consent bị rút trong lúc đọc — bỏ kết quả (FR-1604) |
| ai | `extracted` | `approved` / `rejected` | Nhân viên `document:approve` duyệt/hủy; duyệt từng phần được phép — giá trị chưa duyệt giữ `extracted`; tài liệu `approved` khi mọi giá trị đã được quyết định; người duyệt sau nhận 409 `VERSION_CONFLICT` |
| ai | `failed` / `rejected` | `reading` | Nhân viên yêu cầu đọc lại (tạo lần đọc mới; vẫn qua đủ cổng FR-407) |

Tài liệu có `scanStatus` ≠ `clean` không xem/tải được (FR-1104) và không vào hàng đợi AI. Ở mọi trạng thái `ai`, nhân viên có thể nhập tay theo FR-408.

**d) Rút đồng ý `aiReading` giữa chừng (FR-1604)**

| Trạng thái tài liệu lúc rút | Hiệu lực |
|---|---|
| Job AI đang chờ trong hàng đợi (chưa chạy) | Hủy job; `ai` giữ `none` |
| `ai = reading` (job đang chạy) | Không hủy được job đang chạy; worker kiểm tra lại consent trước khi gọi server OCR và trước khi lưu — đã rút thì bỏ kết quả, `ai` về `none`, ghi audit |
| `ai = extracted` (chờ duyệt) | Đề xuất: hủy giá trị chưa duyệt (`ai` về `none`), nhân viên nhập tay nếu cần (FR-408) — **chờ pháp chế + khoa chốt** (OQ-027) |
| `ai = approved` | Giá trị đã duyệt giữ nguyên trong hồ sơ (không hồi tố) — cần pháp chế xác minh |
| Cấp lại đồng ý sau khi rút | Tài liệu cũ không tự vào hàng đợi AI; nhân viên yêu cầu đọc lại nếu cần |
| `noticeVersion` tăng | Có yêu cầu cấp lại đồng ý hay không — chờ pháp chế (OQ-027) |

**e) Cảnh báo Nguy hiểm (`DangerAlert.status`, FR-1207)**: `open` → (quá T phút chưa ack, còn mức kế tiếp) leo thang `level + 1`, giữ `open` → `acknowledged` (ack bởi người nhận ở bất kỳ mức nào) → `resolved` (nhân viên đánh dấu báo cáo đã xử lý). Mỗi lần leo thang ghi `AlertEscalation`.

---

## 5. Ma trận vết (traceability)

### 5.1 FR → BR (theo BRD chuẩn hóa)

| FR / NFR | Nguồn BR |
|---|---|
| FR-101 | BR-01, BR-11, BR-41, BR-51 |
| FR-102 | BR-03, BR-11, BR-41, BR-51 |
| FR-103 | BR-11, BR-41, BR-51 |
| FR-104 | BR-11, BR-41, BR-51, BR-53 |
| FR-105 | BR-11, BR-41, BR-51, BR-54 |
| FR-106 | BR-03, BR-11, BR-41, BR-51, BR-52, BR-57 |
| FR-107 | BR-11, BR-41, BR-51, BR-56 |
| FR-108 | BR-02, BR-11, BR-41, BR-51 |
| FR-109 | BR-01, BR-11, BR-51, BR-66, BR-90 |
| FR-201 | BR-02, BR-12, BR-40, BR-50, BR-60 |
| FR-202 | BR-01, BR-10, BR-40, BR-50, BR-60, BR-71, BR-76, BR-77 |
| FR-203 | BR-10, BR-33, BR-40, BR-50, BR-60, BR-71 |
| FR-204 | BR-10, BR-12, BR-40, BR-50, BR-60 |
| FR-205 | BR-10, BR-40, BR-50, BR-60, BR-76 |
| FR-206 | BR-10, BR-40, BR-50, BR-60 |
| FR-207 | BR-02, BR-12 |
| FR-208 | BR-02, BR-12 |
| FR-209 | BR-10, BR-16, BR-17, BR-40, BR-50, BR-60, BR-71, BR-76, BR-79 |
| FR-301 | BR-03, BR-34, BR-52, BR-71, BR-77 |
| FR-302 | BR-03, BR-52, BR-77 |
| FR-303 | BR-03, BR-52, BR-77 |
| FR-304 | BR-03, BR-52, BR-77 |
| FR-305 | BR-03, BR-34, BR-52, BR-71, BR-77 |
| FR-401 | BR-04, BR-13, BR-53, BR-61, BR-78 |
| FR-402 | BR-04, BR-13, BR-53, BR-61, BR-78 |
| FR-403 | BR-04, BR-13, BR-53, BR-61, BR-78 |
| FR-404 | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 |
| FR-405 | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 |
| FR-406 | BR-04, BR-13, BR-31, BR-53, BR-61, BR-78 |
| FR-407 | BR-04, BR-13, BR-20, BR-53, BR-61, BR-78 |
| FR-408 | BR-04, BR-13, BR-41, BR-51, BR-53, BR-61, BR-78, BR-91 |
| FR-409 | BR-03, BR-04, BR-52, BR-53, BR-78, BR-91 |
| FR-501 | BR-12, BR-54, BR-63 |
| FR-502 | BR-12, BR-54, BR-63 |
| FR-503 | BR-12, BR-54, BR-63 |
| FR-504 | BR-10, BR-50, BR-54, BR-63 |
| FR-505 | BR-02, BR-12 |
| FR-506 | BR-02, BR-12 |
| FR-601 | BR-14, BR-55, BR-62 |
| FR-602 | BR-14, BR-55, BR-62 |
| FR-603 | BR-31, BR-32, BR-55, BR-62, BR-82 |
| FR-701 | BR-56 |
| FR-702 | BR-56 |
| FR-703 | BR-02, BR-56 |
| FR-801 | BR-14, BR-43, BR-57, BR-64 |
| FR-802 | BR-14, BR-43, BR-57, BR-64 |
| FR-803 | BR-14, BR-43, BR-57, BR-64 |
| FR-804 | BR-14, BR-43, BR-57, BR-64, BR-68 |
| FR-805 | BR-14, BR-43, BR-57, BR-64 |
| FR-901 | BR-15, BR-58 |
| FR-902 | BR-15, BR-21, BR-58 |
| FR-903 | BR-15, BR-21, BR-58, BR-65 |
| FR-904 | BR-15, BR-20, BR-58, BR-69, BR-76 |
| FR-905 | BR-15, BR-44, BR-58, BR-69 |
| FR-906 | BR-15, BR-58 |
| FR-1001 | BR-59, BR-80 |
| FR-1002 | BR-59, BR-80 |
| FR-1003 | BR-59, BR-80 |
| FR-1004 | BR-59, BR-80 |
| FR-1005 | BR-59, BR-66, BR-80 |
| FR-1006 | BR-21, BR-59, BR-80 |
| FR-1007 | BR-21, BR-59, BR-65, BR-80 |
| FR-1008 | BR-20, BR-59, BR-80 |
| FR-1009 | BR-59, BR-80 |
| FR-1101 | BR-59, BR-81 |
| FR-1102 | BR-59, BR-81 |
| FR-1103 | BR-59, BR-81 |
| FR-1104 | BR-21, BR-59, BR-81 |
| FR-1105 | BR-56, BR-59, BR-81 |
| FR-1201 | BR-59, BR-83 |
| FR-1202 | BR-59, BR-83 |
| FR-1203 | BR-54, BR-55, BR-72, BR-83 |
| FR-1204 | BR-20, BR-59, BR-83 |
| FR-1205 | BR-59, BR-75, BR-83 |
| FR-1206 | BR-59, BR-70, BR-72, BR-83 |
| FR-1207 | BR-10, BR-16, BR-17, BR-40, BR-50, BR-60, BR-76, BR-79 |
| FR-1208 | BR-12, BR-54, BR-83 |
| FR-1301 | BR-55, BR-62, BR-82 |
| FR-1302 | BR-55, BR-62, BR-82 |
| FR-1303 | BR-55, BR-62, BR-82 |
| FR-1304 | BR-62, BR-70, BR-72, BR-82 |
| FR-1401 | BR-59, BR-72 |
| FR-1402 | BR-59 |
| FR-1403 | BR-59 |
| FR-1404 | BR-59 |
| FR-1405 | BR-59 |
| FR-1406 | BR-59 |
| FR-1501 | BR-02, BR-66, BR-73 |
| FR-1502 | BR-02, BR-66, BR-73 |
| FR-1503 | BR-02, BR-66, BR-73 |
| FR-1504 | BR-66, BR-73 |
| FR-1505 | BR-02, BR-66, BR-73 |
| FR-1506 | BR-20, BR-66, BR-73 |
| FR-1601 | BR-20, BR-53, BR-67, BR-73 |
| FR-1602 | BR-20, BR-53, BR-67 |
| FR-1603 | BR-20, BR-67, BR-73 |
| FR-1604 | BR-53, BR-67, BR-73 |
| FR-1701 | BR-11, BR-51, BR-59, BR-92 |
| FR-1702 | BR-10, BR-40, BR-50, BR-60, BR-92 |
| FR-1703 | BR-56, BR-92 |
| FR-1704 | BR-14, BR-55, BR-62, BR-92 |
| FR-1705 | BR-02, BR-66, BR-73, BR-92 |
| NFR-001 | BR-23 |
| NFR-002 | BR-04, BR-23, BR-25 |
| NFR-003…NFR-008 | BR-23 (bổ sung hiệu năng & tài nguyên) |
| NFR-010 | BR-20, BR-28, BR-73 |
| NFR-011 | BR-21, BR-65, BR-73, BR-80 |
| NFR-012 | BR-20, BR-58 |
| NFR-013 | BR-59, BR-80 |
| NFR-014 | BR-59, BR-80 |
| NFR-015 | BR-59, BR-80 |
| NFR-016 | BR-20, BR-59 |
| NFR-017 | BR-20, BR-26, BR-59, BR-75 |
| NFR-018 | BR-20, BR-28, BR-29 |
| NFR-019 | BR-20, BR-29, BR-59 |
| NFR-020 | BR-22, BR-24, BR-27 |
| NFR-021 | BR-22, BR-24, BR-27 |
| NFR-030 | BR-23 |
| NFR-031, NFR-032 | BR-23, BR-75 |
| NFR-033 | BR-23, BR-75 |
| NFR-034 | BR-23 |
| NFR-035 | BR-10, BR-23, BR-29, BR-75 |
| NFR-036 | BR-10, BR-16, BR-23, BR-29, BR-79 |
| NFR-040 | BR-22, BR-27 |
| NFR-050 | BR-02 |
| NFR-060 | BR-20, BR-25, BR-26, BR-75 |
| NFR-061 | BR-10, BR-26, BR-75 |
| NFR-062, NFR-063 | BR-74, BR-75 |
| NFR-066 | BR-29, BR-74 |
| NFR-064 | BR-72 |
| NFR-070 | BR-20, BR-28, BR-70 |
| NFR-071 | BR-53 |
| NFR-072 | BR-20, BR-53, BR-67, BR-73 |
| NFR-073 | BR-70, BR-72 |
| NFR-074 | BR-20, BR-28, BR-73 |
| NFR-075 | BR-20, BR-28, BR-73 |
| NFR-076 | BR-20, BR-28, BR-29, BR-70, BR-73 |
| NFR-077 | BR-20, BR-28, BR-29 |

**Tiêu chí thành công → nhóm FR kiểm chứng:** BR-40 → FR-201…FR-206, FR-209, FR-1207, FR-1702; BR-41 → FR-101…FR-108; BR-42 → FR-404, FR-405; BR-43 → FR-801…FR-805; BR-44 → FR-905; BR-45 → FR-1001…FR-1406, FR-1501…FR-1604, FR-305, NFR-070, NFR-071, NFR-076 (hoàn tất trước khi dùng dữ liệu thật — trước thí điểm M8); BR-80 → FR-1001…FR-1009; BR-81 → FR-1101…FR-1105; BR-82 → FR-603, FR-1301…FR-1304; BR-83 → FR-1201…FR-1206, FR-1208. BR-30…BR-35 không phải BR nghiệp vụ tạo FR, nhưng được FR tham chiếu làm căn cứ hiện trạng (FR-406 → BR-31; FR-603 → BR-31, BR-32); BR-60…BR-69 là quy trình nghiệp vụ bao phủ các nhóm FR tương ứng (BRD mục 11) — đã ghi từng dòng ở bảng trên (BR-60 → FR-201…FR-206, FR-209, FR-1207; BR-61 → FR-401…FR-408; BR-62 → FR-601…FR-603, FR-1301…FR-1304; BR-63 → FR-501…FR-504; BR-64 → FR-801…FR-805; BR-65…BR-69 như bảng). BR bổ sung v2.6 (truy vết từ v2.7): BR-16, BR-17, BR-79 → FR-209, FR-1207; BR-29 → NFR-018, NFR-019, NFR-035, NFR-066, NFR-076; BR-77 → FR-202, FR-301…FR-305; BR-78 → FR-401…FR-409; BR-90 → FR-109; BR-91 → FR-408, FR-409; BR-92 → FR-1701…FR-1705. **Bảng 5.1 là chuẩn vết truy**: cột "Nguồn BR" tại mục 3.2 và bảng 2.2 lấy bảng này làm chuẩn; BRD mục 11 (ánh xạ ngược BR → FR/NFR) sinh lại từ bảng này. Lưu ý vết truy rủi ro: BR-72 → FR-1203, FR-1206, FR-1304, NFR-073, NFR-064, FR-1401 (BRD mục 11; NFR-064 bổ sung tại SRS).

### 5.2 Ghi chú FR → tiêu chí kiểm thử

- Tiêu chí chấp nhận tại cột "Tiêu chí chấp nhận (testable)" của mục 3.2 là **căn cứ duy nhất để QA viết test case**; mỗi FR phải có ít nhất một test case tương ứng với từng tiêu chí.
- Các tiêu chí có dữ liệu tham chiếu (công thức PELD/MELD, bảng sự thật triage, ngưỡng 0,8 confidence, chính sách lockout) kiểm thử bằng ca đã tính sẵn, khớp Phụ lục 6.1–6.2, 6.4 (bảng sự thật triage — Phụ lục 6.4 — khớp `triage.ts`) và `authPolicy` trong `packages/core/src/access.ts`.
- **Logic lâm sàng (triage, PELD/MELD, chuẩn hóa đơn vị) không lấy mã nguồn làm oracle**: ca tính sẵn ở Phụ lục 6.1–6.2 được sinh từ chính `peld.ts`/`meld.ts` nên chỉ chứng minh tính tự nhất quán; chuẩn nghiệm thu là **bộ ca kiểm thử lâm sàng độc lập do khoa ký** (tính tay hoặc công cụ tham chiếu, phủ các biên clamp/tuổi/đơn vị) — khi lệch, đặc tả đã ký thắng và mã nguồn phải sửa. Chiến lược, cấp kiểm thử, RTM mở rộng FR/NFR → test case: `docs/04-quality/TEST-STRATEGY.md`.
- Cổng UAT: không FR Must nào có giá trị lâm sàng/pháp lý chưa ký ([OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md)) được đưa vào UAT.
- Các ngưỡng lâm sàng ghi "đề xuất cần duyệt" chỉ được coi là ngưỡng cam kết **sau khi khoa ký duyệt** (BR-71); trước đó test case ghi nhận giá trị tạm.
- Contract test (FR-1406) chạy trên CI; contract test cho `POST /v1/patients/:id/symptoms` phải dùng đúng payload mobile gửi: `{noSymptoms:true, symptoms:[], photoCount:0}` → 200, `{noSymptoms:true, symptoms:[...]}` → 400, `{noSymptoms:true, symptoms:[], stoolColor:2}` → 400, báo cáo chỉ có `stoolColor` hoặc chỉ có `urine` (không khóa nào) → 200 (luật `superRefine`, không vướng `.min(1)` của schema); test bảo mật (FR-1003, FR-1006, FR-1007, FR-1204) gồm ca phủ định (negative) — ví dụ: `admin` cố đọc dữ liệu người bệnh, `admin` gọi xuất CSV → 403 (FR-905), payload push chứa chuỗi PHI, grant hết hạn.
- Bảng quyền Phụ lục 6.7 và `grants` trong `packages/core/src/access.ts` được đối chiếu tự động từng dòng: **Phụ lục 6.7 là chuẩn của bản đích**; khi `access.ts` (prototype) lệch, ghi vào `docs/04-quality/PROTOTYPE-GAPS.md` và sửa mã theo đặc tả. Test đối chiếu gồm ca phủ định: dùng grant break-glass cho `consent:manage`/`link:manage`/`consent:record`/`link:record` → từ chối; grant đã thu hồi/hết hạn → từ chối; `can()` không có người bệnh với quyền gắn người bệnh → `false`; `admin` không có `patient:create`/`alert:ack`/`ruleset:approve`/`staff:approve`/`access:review`.

---

## 6. Phụ lục

### 6.1 Công thức PELD (UNOS 2002 — đề xuất mặc định, chờ khoa chốt OQ-037)
Đơn vị theo cách phòng xét nghiệm Việt Nam báo: bilirubin µmol/L, albumin g/L, INR (không thứ nguyên).

```
PELD = 0,48·ln(bilirubin mg/dL) + 1,857·ln(max(INR,1)) − 0,687·ln(albumin g/dL)
       + 0,436 (nếu tuổi < 12 tháng) + 0,667 (nếu growthZ < −2)
```
Tuổi tính tại **ngày lấy mẫu xét nghiệm**. [cần xác minh OPTN] hạng tử 0,436 có kéo dài tới 24 tháng cho trẻ được đưa vào danh sách chờ trước 1 tuổi không — OQ-038.

với bilirubin mg/dL = µmol/L ÷ 17,1; albumin g/dL = g/L ÷ 10; kết quả làm tròn `×10`.

**Chặn đầu vào (khớp `peld.ts`):** bilirubin = max(µmol/L ÷ 17,1; 1); albumin = max(g/L ÷ 10; 1); INR = max(INR; 1) — ba giá trị dưới ngưỡng được clamp về 1 trước khi tính log.

> **Lưu ý:** đây là công thức **UNOS 2002 cổ điển**. OPTN đã đổi công thức PELD từ **2023-07-13** (các hệ số và hạng tử khác), hai công thức cho kết quả khác nhau — **khoa phải chọn một bản** để ghi nhận.

**Ca tính sẵn** (đầu vào SI → điểm mong đợi; tính từ chính `peld.ts`, đã đối chiếu hướng dẫn UNOS 2002 — chỉ là ca tự nhất quán, oracle nghiệm thu là bộ ca độc lập do khoa ký, mục 5.2):

| Ca | Bilirubin (µmol/L) | Albumin (g/L) | INR | Tuổi (tháng) | growthZ | Điểm PELD (×10, làm tròn) |
|---|---|---|---|---|---|---|
| P1 | 200 | 30 | 1,5 | 6 | −1,5 | 16 |
| P2 | 85,5 | 35 | 1,0 | 24 | −2,5 | 6 |
| P3 (clamp đầu vào < 1) | 0,5 | 8 | 0,8 | 3 | 0 | 4 |
| P4 | 300 | 25 | 2,0 | 11 | −3,0 | 31 |

**Trần/khoảng điểm đầu ra:** theo chính sách phân bổ của OPTN, điểm PELD dùng cho phân bổ được giới hạn tối đa **40 điểm** (OPTN Policy Notice 2019 — https://optn.transplant.hrsa.gov/media/2788/liver_policynotice_201901.pdf) **[cần xác minh nguồn]**; công thức thô không đặt trần và mã nguồn `peld.ts` không chặn trần đầu ra — khoa xác nhận có áp trần tham chiếu 40 cho mục đích nội bộ hay không (**đề xuất cần duyệt**).

### 6.2 Công thức MELD 3.0 (OPTN 2023)
Đơn vị: bilirubin µmol/L, creatinine µmol/L, albumin g/L, natri mmol/L, INR; đầu vào bổ sung `dialysis` (boolean).

```
MELD 3.0 = (nữ ? 1,33 : 0)
  + 4,56·ln(bili) + 0,82·(137 − Na) − 0,24·(137 − Na)·ln(bili)
  + 9,09·ln(INR) + 11,14·ln(cre) + 1,85·(3,5 − alb) − 1,83·(3,5 − alb)·ln(cre) + 6
```
với bili = µmol/L ÷ 17,1 (tối thiểu 1); cre = µmol/L ÷ 88,4 (chặn 1–3); alb = g/L ÷ 10 (chặn 1,5–3,5); Na chặn 125–137; INR tối thiểu 1; làm tròn số nguyên.

**Quy tắc lọc máu:** người bệnh lọc máu ≥ 2 lần trong 7 ngày trước hoặc CVVHD ≥ 24 giờ trong 7 ngày trước (`dialysis = true`) → creatinine = 3,0 mg/dL (bất kể giá trị nhập). Mã nguồn bổ sung `MeldInput.dialysis?: boolean`.

**Ca tính sẵn** (đầu vào SI → điểm mong đợi; tính từ chính `meld.ts`, đã đối chiếu hướng dẫn OPTN 2023 — chỉ là ca tự nhất quán, oracle nghiệm thu là bộ ca độc lập do khoa ký, mục 5.2):

| Ca | Bilirubin (µmol/L) | Creatinine (µmol/L) | Albumin (g/L) | Natri (mmol/L) | INR | Giới tính | Điểm MELD 3.0 (làm tròn) |
|---|---|---|---|---|---|---|---|
| M1 | 68,4 | 100 | 28 | 135 | 1,3 | Nam | 18 |
| M2 | 68,4 | 100 | 28 | 135 | 1,3 | Nữ | 20 |
| M3 (chặn cre/Na/alb) | 17,1 | 300 | 20 | 120 | 2,5 | Nữ | 37 |
| M4 (chặn cre/alb/Na/INR) | 171 | 50 | 45 | 145 | 0,9 | Nam | 16 |
| M5 (lọc máu, `dialysis = true` → cre tính 3,0; không lọc máu = 27) | 51,3 | 132,6 | 28 | 130 | 1,8 | Nữ | 34 |

**Trần/khoảng điểm đầu ra:** chính sách phân bổ của OPTN giữ trần **40 điểm** cho MELD 3.0 (Kim WR et al., Gastroenterology 2021;161(6):1887–1895 — "the proposed form of MELD 3.0 retains the cap at the score of 40"; OPTN Policy Notice 2019 — maximum MELD score 40). Mã nguồn `meld.ts` hiện chỉ chặn giá trị đầu vào, **không chặn trần đầu ra** — khoa xác nhận có áp trần 40 làm ngưỡng tham chiếu nội bộ hay không (**đề xuất cần duyệt**).

### 6.3 Thứ hạng mức độ
`danger` (0) < `caution` (1) < `stable` (2) — thứ tự ưu tiên hiển thị và xử lý.

### 6.4 Các khóa triệu chứng (`SymptomKey`)
`sot` (sốt), `vangDa` (vàng da), `ngua` (ngứa), `nonOi` (nôn ói), `dauBung` (đau bụng), `chuongBung` (chướng bụng), `phu` (phù), `xuatHuyet` (xuất huyết tiêu hóa), `nuocTieuIt` (tiểu ít), `lomo` (lơ mơ, li bì), `luLan` (lú lẫn), `khoTho` (khó thở), `chuongBungCang` (bụng chướng căng), `phanBac` (phân bạc màu), `tieuChay` (tiêu chảy), `vetMo` (vết mổ bất thường), `quenThuoc` (quên thuốc chống thải ghép).

**Bảng sự thật triage** (khớp từng nhánh `packages/core/src/triage.ts` — **giá trị tạm, chờ khoa duyệt**: BR-33, BR-71; phải cập nhật bảng này khi khoa ký duyệt ngưỡng):

| Tổ hợp đầu vào | Severity | Lý do (theo thứ tự kiểm tra) | callNow |
|---|---|---|---|
| `xuatHuyet` | danger | Xuất huyết tiêu hóa | Không (nhóm 115) |
| `lomo` | danger | Lơ mơ, li bì | Không (nhóm 115) |
| `luLan` | danger | Lú lẫn | Không (nhóm 115) |
| `khoTho` | danger | Khó thở | Không (nhóm 115) |
| `quenThuoc` | danger | Quên thuốc chống thải ghép | Có |
| `urine = ratIt` | danger | Gần như không tiểu | Có |
| `stoolColor` 1–3 | danger | Phân bạc màu (thẻ số N) | Có |
| `phanBac` (không có thẻ màu, **hoặc** có thẻ 4–7 — vẫn danger bất kể thẻ; cần khoa duyệt) | danger | Phân bạc màu | Có |
| nhiệt độ ≥ 38,5 °C (cần khoa duyệt — cân nhắc 38,0 °C cho trẻ sau Kasai/ức chế miễn dịch) | danger | Sốt N °C | Có |
| `sot` (nhiệt độ < 38,5 °C hoặc không đo) | caution | Sốt | — |
| `vangDa` | caution | Vàng da tăng | — |
| `chuongBung` | caution | Chướng bụng | — |
| `nuocTieuIt` hoặc `urine = it` | caution | Tiểu ít | — |
| `nonOi` | caution | Nôn ói | — |
| `phu` | caution | Phù | — |
| `chuongBungCang` | caution | Bụng chướng căng | — |
| `tieuChay` | caution | Tiêu chảy | — |
| `vetMo` | caution | Vết mổ bất thường | — |
| `dauBung` đơn lẻ | stable | — (không có nhánh trong `triage.ts`) | — |
| `ngua` đơn lẻ | stable | — (không có nhánh trong `triage.ts`) | — |
| không dấu hiệu nào ở trên | stable | — | — |

> **Cần khoa duyệt (BR-33/BR-71):** `dauBung`/`ngua` đơn lẻ hiện xếp `stable` — đề xuất `dauBung` ≥ `caution` (đau bụng sau ghép có thể do huyết khối, rò mật); `phanBac` danger bất kể thẻ màu; ngưỡng sốt 38,5 °C. Mã nguồn triage chưa đổi cho tới khi khoa ký duyệt; sau khi ký, ngưỡng được kích hoạt dưới dạng phiên bản `TriageRuleset` mới (FR-209).
>
> **Còn mở — theo dõi tại hazard log (`docs/04-quality/HAZARD-LOG.md`, OQ-041):** "Sốt" tick không nhập nhiệt độ; sốt ở trẻ sau Kasai / sau ghép; đau bụng sau ghép; co giật; xuất huyết ngoài tiêu hóa; trẻ nhũ nhi bú kém; nôn khiến không uống được tacrolimus; giá trị xét nghiệm nguy hiểm (critical values) có sinh cảnh báo không; theo dõi nồng độ tacrolimus; quên liều chống thải ghép. Không đổi logic triage trong mã nguồn cho tới khi khoa chốt.
>
> Ghi chú: khi có lý do `danger`, các lý do `caution` cùng báo cáo cũng được liệt kê trong `reasons`; `callNow` chỉ đúng khi có `danger` và **không** có dấu hiệu nhóm 115.

### 6.5 Thẻ màu phân (nhóm PELD)
`StoolColor` 1–7: **1–3 = phân bạc màu (acholic, bất thường)**, 4–7 = có sắc tố (bình thường). Màu thẻ trên màn hình là **xấp xỉ** — cần hiệu chỉnh theo thẻ in khoa đang dùng. Nhóm MELD (≥ 12 tuổi) không thấy thẻ này; nhóm PELD (< 12 tuổi) không thấy khóa `phanBac` (dùng thẻ màu thay) và không có lựa chọn `noSymptoms` (FR-204).

### 6.6 Bảng route hiện tại (giữ nguyên ở V1)

**Web:** `/login`, `/activate/[token]`, `/doctor`, `/doctor/patients`, `/doctor/patients/[id]`, `/doctor/review`, `/doctor/review/[id]`, `/doctor/appointments`, `/doctor/appointments/[aid]`, `/doctor/messages`, `/admin`, `/admin/staff`, `/admin/staff/new`, `/admin/staff/[id]`, `/admin/audit-log`, `/admin/teams`, `/admin/patient-accounts`, `/admin/roles`.

**Mobile:** `/` (đăng nhập), `/login/otp`, `/login/staff`, `/login/activate`, `/login/select-record`, `/patient`, `/patient/symptoms`, `/patient/medications`, `/patient/messages`, `/patient/record` (+ `administrative`, `appointments`, `emergency`, `family`, `history`, `nutrition`, `privacy`, `results`, `transplant`, `upload`, `articles`, `articles/[id]`), `/staff` (+ `patients`, `patients/[id]`, `patients/scan`, `messages`, `messages/[id]`, `appointments`), `/video-call/[id]`.

**Query params (tiếng Việt):** `?tab=tong-quan|benh-su|ket-qua|dieu-tri|transplant|trao-doi` (ngoại lệ: `transplant` tiếng Anh, giữ theo mã nguồn), `?ho-so=`, `?trang-thai=`, `?xem-xet=1`.

### 6.7 Tóm tắt quyền `can()` / `PERMS` (đặc tả đích V1; hiện thực prototype tại `packages/core/src/access.ts`)

Danh sách 35 quyền (`PERMS`): `record:read`, `note:read`, `record:edit`, `profile:edit`, `patient:assign`, `patient:create`, `symptom:report`, `symptom:review`, `med:log`, `med:prescribe`, `document:upload`, `document:approve`, `assessment:write`, `transplant:edit`, `appointment:request`, `appointment:manage`, `message:send`, `video:join`, `consult:request`, `link:manage`, `consent:manage`, `link:record`, `consent:record`, `access:breakGlass`, `access:review`, `alert:ack`, `ruleset:approve`, `staff:approve`, `report:view`, `report:export`, `user:read`, `user:manage`, `account:manage`, `team:manage`, `audit:read`.

| Vai trò | Quyền (grants) |
|---|---|
| `caregiver` | `record:read`, `profile:edit`, `symptom:report`, `med:log`, `document:upload`, `appointment:request`, `message:send`, `video:join`, `consult:request`, `link:manage`, `consent:manage` |
| `nurse` | Kế thừa `caregiver` **trừ** `symptom:report`, `med:log`, `consult:request`, `appointment:request`, `link:manage`, `consent:manage`; thêm `link:record`, `consent:record`, `patient:create`, `alert:ack`, `note:read`, `record:edit`, `symptom:review`, `document:approve`, `transplant:edit`, `appointment:manage`, `access:breakGlass` |
| `doctor` | Quyền của `nurse` + `med:prescribe`, `assessment:write` |
| `head` | Quyền của `doctor` **trừ** `access:breakGlass`; thêm `patient:assign`, `access:review`, `ruleset:approve`, `staff:approve`, `report:view`, `report:export`, `audit:read`, `user:read` |
| `admin` | `user:read`, `user:manage`, `account:manage`, `team:manage`, `report:view`, `audit:read` — **không** có quyền dữ liệu lâm sàng; không có `report:export` (xuất CSV → 403) |

> Ghi chú: bảng này là **chuẩn của bản đích V1**; `packages/core/src/access.ts` là hiện thực prototype (đối chiếu 2026-12-24: khớp 35 quyền và grants). Sai lệch giữa prototype và đặc tả ghi vào `docs/04-quality/PROTOTYPE-GAPS.md`, sửa mã theo đặc tả. Quyền mới v2.7: `patient:create` (FR-109), `alert:ack` (FR-1207, FR-1702), `ruleset:approve` (FR-209), `staff:approve` (head phê duyệt thao tác nhạy cảm của admin trên tài khoản lâm sàng — FR-901, FR-902, FR-1004), `access:review` (rà soát break-glass — FR-1007). Mô hình liên kết/đồng ý (v2.13, GAP-21): **quyết định thuộc chủ thể dữ liệu** (bệnh nhân thành niên / giám hộ / đại diện pháp lý) qua `link:manage`/`consent:manage`; **thao tác ghi nhận thuộc nhân viên** qua `link:record`/`consent:record`, căn cứ `staff` kèm `verifiedBy` (đối chiếu giấy tờ) — xem NFR-072.

Phạm vi (`can(me, perm, patient)`):

- `caregiver`: chỉ trên hồ sơ có `PatientLink` trạng thái `active`; liên kết mức `view` chỉ được `record:read`, `video:join` (`VIEW_ONLY`); liên kết căn cứ `authorised` không được `link:manage`/`consent:manage` (`OWNER_ONLY`).
- `nurse`/`doctor`: theo nhóm điều trị (`teamIds` chứa `patient.teamId`) hoặc `AccessGrant` còn hiệu lực — grant đã thu hồi (`revokedAt`) hoặc hết hạn **không** cấp quyền nào; quyền qua grant **không** gồm `consent:manage`/`link:manage`/`consent:record`/`link:record` (FR-1007). Quyền tạm thời `onCall` cho bác sĩ trực khác nhóm khi nhận leo thang (giới hạn đúng người bệnh bị cảnh báo, hết hiệu lực khi cảnh báo đóng, có audit) — **đề xuất, chờ khoa** (OQ-033; FR-1207).
- `head`: toàn khoa.
- `admin`: không có quyền trên bất kỳ hồ sơ người bệnh nào (mọi nhánh trả `false`).
- Không truyền người bệnh: `can()` trả `false` cho quyền gắn người bệnh (`PATIENT_SCOPED` — FR-1006); `hasPerm(me, perm)` chỉ xét grant theo vai trò và trạng thái `active` — dùng cho điều hướng/menu, không dùng để cho phép đọc/ghi dữ liệu.

Chính sách xác thực (`authPolicy`): mật khẩu ≥ 12 ký tự; 5 lần sai liên tiếp → khóa 15 phút; khóa cứng lần thứ 3 trong 24 giờ (chỉ admin mở); OTP 6 số, TTL 300 giây, resend 60 giây, tối đa 5 lần gửi/giờ, sai 5 lần hủy mã; refresh người bệnh 30 ngày; phiên nhân viên tối đa 12 giờ (`staffMaxHours`); nhân viên idle 15 phút phải reauth; khóa app khi ở nền > 5 phút (`appLockAfterBackgroundMin`); lời mời 72 giờ; break-glass 4 giờ. Quyền nhạy cảm (`sensitivePerms`): `report:export`, `access:breakGlass`, `user:manage`, `audit:read`.

### 6.8 Hằng số bảo mật dùng chung

| Hằng số | Giá trị (trạng thái) | Nguồn |
|---|---|---|
| Presigned POST (upload, có `content-length-range` ≤ 20 MB) / GET | **60 giây** | FR-1101, FR-1104, NFR-007; ADR-006 |
| JWT access | **15 phút** (TTL tuyệt đối) | FR-1002, NFR-014 |
| Break-glass | **4 giờ** | FR-1007, NFR-011 |
| Lời mời nhân viên | **72 giờ** | FR-1004 |
| Idle → reauth (nhân viên, web + app nhân viên) | **15 phút** (chỉ request tương tác gia hạn; request nền gửi `X-Activity: passive`) | FR-1009, `authPolicy.staffIdleMin` |
| Vé vào phòng video (token) | **min(2 giờ, thời điểm hết cửa sổ vào phòng + 60 phút)** — **đề xuất cần duyệt**; cửa sổ vào phòng −10 phút → +60 phút quanh giờ hẹn: chốt tạm, khoa xác nhận tại UAT M7 (OQ-050) | FR-1302 |
| Challenge MFA (giữa bước mật khẩu và TOTP) | **5 phút** — đề xuất cần duyệt | FR-1001 |
| Số lần thử TOTP trên mỗi challenge | **chưa chốt** — đề xuất 5 lần rồi hủy challenge (429 `RATE_LIMITED`), chờ CNTT BV (OQ-077) | FR-1001 |
| OTP SMS người bệnh | TTL **300 giây**, gửi lại sau **60 giây** | FR-1005, `authPolicy` |
| Refresh token người bệnh | **30 ngày** | FR-1005, `authPolicy` |
| Phiên / refresh nhân viên tối đa | **12 giờ** kể từ đăng nhập | FR-1002, `authPolicy.staffMaxHours` |
| Khóa app di động khi ở nền | **5 phút** | NFR-019, `authPolicy.appLockAfterBackgroundMin` |
| Rà soát break-glass | trong **72 giờ** (đề xuất) | FR-1007 |
| Ack cảnh báo Nguy hiểm trước leo thang | **T phút — chờ khoa + BGĐ chốt** (OQ-032) | FR-1207 |
| Bộ quét leo thang cảnh báo (`DangerAlert.escalateAt`) | mỗi **1 phút** — đề xuất cần duyệt | FR-1207, NFR-035 |
| Log runtime | lưu **90 ngày** — đề xuất cần duyệt (audit ≥ 10 năm tính riêng) | NFR-017 |
| Lưu dữ liệu hàng đợi (outbox đã phát / `processed_events` / DLQ) | **chưa chốt** — đề xuất 30 / 30 / 14 ngày, chờ pháp chế + CNTT BV (OQ-080) | NFR-077 |
| Idempotency-Key | cửa sổ lưu **24 giờ** | NFR-032 |
| Lockout nhân viên | **5 lần sai liên tiếp → khóa 15 phút**; lần khóa thứ 3 trong 24 giờ chỉ admin mở | FR-1003, NFR-015 |
| Rate limit API AI | **30 yêu cầu/người dùng/giờ**, cửa sổ trượt 60 phút — **đề xuất cần duyệt**; vượt → 429 `RATE_LIMITED` + `retryAfter` | NFR-002, FR-407 |

> **Bảng này là nguồn duy nhất; tài liệu khác chỉ dẫn chiếu, không chép số.** Mã nguồn (`authPolicy` trong `packages/core`) và mọi tài liệu phải dùng đúng bảng này: giá trị không ghi chú trạng thái là chốt; giá trị ghi "đề xuất cần duyệt" dùng làm giá trị tạm có cấu hình cho tới khi được duyệt (ARCHITECTURE/DEPLOYMENT ghi cùng trạng thái); mọi triển khai dùng đúng giá trị chốt; khi cần đổi giá trị phải sửa SRS trước rồi mới sửa mã (kèm vết truy vào BRD/SRS mục lịch sử chỉnh sửa).

---

> **Ghi chú cuối:** tài liệu mô tả sản phẩm đích V1; các hạng mục ghi "chưa triển khai" (backend/DB thật, xác thực & phân quyền thật, upload presigned, gọi video LiveKit, thông báo đẩy) là yêu cầu của bản đích — hoàn tất chúng là điều kiện tiên quyết trước khi dùng dữ liệu thật (BR-45). Các giá trị ghi "đề xuất cần duyệt", các câu hỏi mở tại [OPEN-QUESTIONS.md](../decisions/OPEN-QUESTIONS.md) (nhà cung cấp SMS/Zalo ZNS — OQ-006, xác nhận ORM Drizzle của hội đồng — OQ-007, đánh giá bên nhận nước ngoài — Expo/FCM/APNs/EAS/Web Push — OQ-031, hợp đồng API/độ chính xác/đơn vị/SLA của server OCR nội bộ — OQ-009/OQ-023, tên endpoint AI đích — OQ-008) cần được chốt trong buổi ký duyệt.

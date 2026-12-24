# BRD milestone M3: Upload + AI chuỗi cổng + nhập tay

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.2 |
| Nguồn | BRD 2.10 mục 13.2, MOSCOW-PROPOSAL (2026-12-22, đề xuất — chờ OQ-076), SRS 2.11 (FR-401…FR-409, FR-1101…FR-1105, FR-1604, mục 4.1c–d, Phụ lục 6.1–6.2, 6.7, 6.8, NFR-005, NFR-007, NFR-071), `tasks/plan.md` mục M3, `spec/capability-map-m3.md` (đã gỡ 2026-12-24, xem `git show c921e12:spec/capability-map-m3.md`), PROTOTYPE-GAPS 1.10, OPEN-QUESTIONS 1.18, HAZARD-LOG 1.17, ARCHITECTURE (ADR-006, ADR-008, ADR-014, ADR-015, ADR-017 mục 4 và 7), TECH-STACK |
| Phụ thuộc milestone | M1 (M1-BRD), M2 (M2-BRD 1.2) |
| Trạng thái | Đã thực hiện trên nhánh (chưa merge) — chờ duyệt kết quả M3.17 |

## Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 | 2026-12-23 | Nhóm phân tích nghiệp vụ (workflow Muster milestone-brd) | Tạo mới (workflow Muster milestone-brd) từ capability map M3 sau ba vòng review chéo (truy vết, an toàn lâm sàng, task) và ba gate của chủ dự án (huyqtrieu, 2026-12-23): vòng 1 Q1–Q8, vòng 2 O1–O3, vòng 3 duyệt kèm sửa D3 (env AI và `GET /health` của `ai-extractor` chuyển sang M3.8a/M3.6) và D26 (cách đếm hồ sơ cùng người chăm sóc). Hazard mới HZ-61, HZ-62 ghi vào HAZARD-LOG; miễn tạm cổng CSO ghi vào OQ-003. |
| 1.1 | 2026-12-24 | Nhóm phát triển | M3.17: thêm mục 10 (kết quả thực hiện, lệch so với BRD, việc còn chờ). Theo quyết định chủ dự án 2026-12-24 (OQ-003 đóng, không có vai trò cán bộ an toàn lâm sàng riêng), các chỗ ghi "CSO" ở mục 4, 5, 6, 7, 9 đổi thành "khoa"; miễn tạm D24 giữ nguyên, chờ Trưởng khoa xác nhận. |
| 1.2 | 2026-12-24 | Nhóm phát triển | Trỏ tài liệu nguồn đã gỡ về lịch sử Git; không đổi nội dung. |

## Thuật ngữ

| Từ | Nghĩa |
|---|---|
| Task | Một phần việc chạy workflow brd-to-pr thành đúng 1 PR. ID: M3.<n>, ví dụ M3.1 |
| Closing task | Task làm xong phần còn lại của một FR hoặc GAP; mỗi FR có đúng một closing task |
| Wave | Nhóm task chạy song song được |
| Critical path | Chuỗi task dài nhất, quyết định thời gian hoàn thành milestone |
| Gate | Chỗ workflow dừng chờ người duyệt |
| SRS deviation | BRD làm khác SRS (hoặc BRD 13.2, `tasks/plan.md`), chờ BA sửa nguồn |

Giữ nguyên các từ tiếng Anh này, không dịch. Dùng đúng một từ cho mỗi khái niệm trong cả tài liệu.

## 1. Mục tiêu và tiêu chí thoát

Mục tiêu (BRD 13.2, tiêu đề dòng M3, nguyên văn): "M3 — Upload + AI chuỗi cổng + nhập tay (FR-1101…FR-1105, FR-407, FR-408, FR-409; khớp BR-59/BR-81/BR-91)".

Kết quả đầu ra (nguyên văn): "Presigned POST/GET 60 giây, scan virus (`scanStatus`), worker tạo job trích xuất sau scan sạch, chuỗi cổng AI, duyệt kết quả; nhập xét nghiệm thủ công + chuẩn hóa đơn vị".

Phụ thuộc (nguyên văn): "M2".

Tiêu chí thoát (nguyên văn): "Upload presigned hoạt động cả 3 phía; chuỗi cổng kiểm thử đủ 503/401/403".

**Ranh giới M1/M2/M3.** M1 đã làm: outbox + relay + `processed_events` + hook `precheck` của consumer (M1-L11…L13; consumer đầu tiên là `applyStaffTeams` của M2-L15a — consumer M3 là consumer đầu tiên của luồng tài liệu/AI), `ai-extractor` với port `OcrProvider` + `MockOcrAdapter` và một phần schema trích xuất (`labs[]` — M1-L14; `findings`, `identity`, `sheetDate`, `quality`, dải tham chiếu/cờ dời M3 theo M1-BRD), hạ tầng local có MinIO + ClamAV (`docker-compose.yml`), mã lỗi `SERVICE_UNAVAILABLE`, `CONSENT_REQUIRED`, `DOCUMENT_NOT_CLEAN`. M2 làm: xác thực, `can()` mọi endpoint, phạm vi `teamId` và phạm vi người chăm sóc (M2-L6, M2-L8a — đã merge), bảng `consents` (M2-L1), đồng ý lần đầu theo từng hồ sơ (M2-L17), client API mobile (M2-L5). M3 không làm lại các việc này; task M3 ghi chúng làm phụ thuộc. Rút đồng ý (FR-1601 phần còn lại) thuộc task lõi M2–M5, không thuộc M3 (D20).

Cách kiểm tiêu chí thoát (M3.17 sở hữu):
- (a) "Cả 3 phía" = web/mobile/api theo `tasks/plan.md:78` ("upload chạy cả web/mobile/api") — quyết định chủ dự án tại gate (Q3): web nhân viên, app mobile người chăm sóc, API `apps/api`. Upload 3 bước → tài liệu `scanStatus: clean` → xem qua presigned GET. API có test HTTP; web/mobile kiểm tay trong PR (chưa có E2E). App nhân viên (M3.16) không chặn thoát (D25).
- (b) Test HTTP chuỗi cổng FR-407 vi phạm từng cổng theo đúng thứ tự: 503 `SERVICE_UNAVAILABLE` → 401 `AUTH_REQUIRED` → 403 `SCOPE_DENIED` → 403 `CONSENT_REQUIRED`; thêm 409 `DOCUMENT_NOT_CLEAN` và 429 `RATE_LIMITED`.
- (c) Test tiêu chí thoát M2 (`can()` × vai trò, quét route 401, test theo vai trò) vẫn xanh với các endpoint M3.

## 2. Phạm vi theo MoSCoW

Phạm vi theo cột Milestone của MOSCOW-PROPOSAL (= M3): FR-401…FR-409, FR-1101…FR-1105, FR-1604. Tiêu đề BRD 13.2 không liệt kê FR-401…FR-406 và FR-1604, nhưng kết quả đầu ra ("worker tạo job trích xuất", "duyệt kết quả") cần chúng — SRS deviation (mục 9).

| FR | Tên ngắn | MoSCoW | BR | Chặn tiêu chí thoát |
|---|---|---|---|---|
| FR-401 | Tải ảnh/PDF tài liệu vào hồ sơ › Kết quả | Must | BR-04, BR-13, BR-53, BR-61, BR-78 | Có |
| FR-402 | Trích xuất qua `ai-extractor` → server OCR nội bộ | Must | BR-04, BR-13, BR-53, BR-61, BR-78 | Không |
| FR-403 | AI chỉ trích xuất, kèm `sourceText` | Must | BR-04, BR-13, BR-53, BR-61, BR-78 | Không |
| FR-404 | Duyệt từng giá trị (`document:approve`) | Must | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 | Không |
| FR-405 | Đánh dấu độ tin cậy < 0,8 | Must | BR-04, BR-13, BR-42, BR-53, BR-61, BR-78 | Không |
| FR-406 | 503 khi OCR không sẵn sàng | Must | BR-04, BR-13, BR-31, BR-53, BR-61, BR-78 | Có (cổng đầu của FR-407) |
| FR-407 | Chuỗi cổng bảo vệ AI + rate limit | Must | BR-04, BR-13, BR-20, BR-53, BR-61, BR-78 | Có |
| FR-408 | Nhập xét nghiệm thủ công | Must | BR-04, BR-13, BR-41, BR-51, BR-53, BR-61, BR-78, BR-91 | Không |
| FR-409 | Chuẩn hóa đơn vị + miền hợp lý | Must | BR-03, BR-04, BR-52, BR-53, BR-78, BR-91 | Không |
| FR-1101 | Presigned POST có giới hạn | Must | BR-59, BR-81 | Có |
| FR-1102 | Luồng upload 3 bước | Must | BR-59, BR-81 | Có |
| FR-1103 | Scan virus trước AI | Must | BR-59, BR-81 | Có |
| FR-1104 | Xem tài liệu qua presigned GET | Must | BR-21, BR-59, BR-81 | Có |
| FR-1105 | Ảnh trong tin nhắn | Must (SRS); đề xuất Should — chờ OQ-076 | BR-56, BR-59, BR-81 | Không |
| FR-1604 | Hiệu lực rút `aiReading` | Must | BR-53, BR-67, BR-73 | Không |

"Chặn tiêu chí thoát" theo nguyên văn tiêu chí BRD 13.2 (upload 3 phía + chuỗi cổng). Mọi FR Must phải xong trước khi đóng M3-BRD; FR ghi "Không" không chặn việc tuyên bố thoát.

Closing task theo FR (task merge sau cùng của FR đó):

| FR | Closing task | Task đóng góp |
|---|---|---|
| FR-401 | M3.15 | M3.3b, M3.4, M3.12; nếu PO giữ M3.16 (D25), FR-401 vẫn đóng ở M3.15 — phần app nhân viên không thuộc tiêu chí thoát |
| FR-402 | M3.8 | M3.2, M3.6, M3.7 |
| FR-403 | M3.7 | M3.2, M3.6 |
| FR-404 | M3.13 | M3.2, M3.11 |
| FR-405 | M3.13 | M3.7, M3.11 |
| FR-406 | M3.13 | M3.6, M3.8a, M3.8, M3.12b |
| FR-407 | M3.8 | M3.7, M3.7a, M3.8a |
| FR-408 | M3.14 | M3.2, M3.10a, M3.10b |
| FR-409 | M3.13 | M3.1, M3.10a, M3.11, M3.14 |
| FR-1101 | M3.15 | M3.2, M3.3a, M3.3b, M3.12 |
| FR-1102 | M3.3b | M3.2 |
| FR-1103 | M3.15 | M3.5a, M3.5b, M3.7, M3.12 |
| FR-1104 | M3.4 | M3.2, M3.3a |
| FR-1105 | Lát cắt tin nhắn (ngoài các task M3; M3-BRD chỉ đóng khi lát cắt đó xong) — D11 | M3.3b (luồng presigned dùng lại) |
| FR-1604 | M3.9 | M3.7, M3.7a |

Việc milestone khác làm (không thành task): bảng `consents` và ghi đồng ý lần đầu theo hồ sơ (M2-L1, M2-L17); endpoint rút đồng ý (FR-1601 — task lõi, D20); ghép xét nghiệm theo ngày lấy mẫu, tuổi tại ngày lấy mẫu và điểm PELD/MELD từ `LabResult` (FR-102, FR-301, FR-302 — lõi M2–M5); biểu đồ tab Kết quả (FR-104 — lõi); cảnh báo giá trị xét nghiệm nguy hiểm (HZ-16 — lát cắt M5/FR-1207); push thông báo tệp nhiễm (FR-1201 — M5).

## 3. Khoảng cách prototype (GAP) xử lý trong milestone

| GAP | Mô tả ngắn | FR liên quan |
|---|---|---|
| GAP-06 | Màn duyệt AI: đơn vị chỉ đọc từ danh mục, ngoài miền chỉ tô màu, ô chọn 18×18 px, mọi dòng mặc định được giữ → cột "Đơn vị trên phiếu" + xem trước quy đổi, xác nhận giá trị ngoài miền chặn lưu, dòng độ tin cậy thấp và đầu vào điểm bắt đầu chưa chọn, vùng chạm ≥ 24 px (M3.13; gắn HZ-05, HZ-06, HZ-07: ghi "chờ khoa kiểm chứng") | FR-404, FR-409, NFR-020 |
| GAP-07 | Nhãn "Công cụ hỗ trợ — bác sĩ quyết định cuối cùng" — phần màn duyệt AI (M3.13; phần hàng chờ/triage thuộc lát cắt M5, câu chữ gia đình M6; gắn HZ-22) | FR-404 |
| GAP-20 | Route OCR ở tầng web gọi thẳng server OCR → bỏ route `apps/web/app/api/ai/trich-xuat`, OCR chỉ qua worker → `ai-extractor` (M3.12b) | FR-402, FR-406 |
| GAP-28 | Màn hình chưa dùng API thật — phần màn tài liệu, duyệt AI, nhập tay (M3.12…M3.16; không đóng ở M3) | FR-1401, FR-1406 (cả hai thuộc M1; M3 chỉ chuyển các màn của mình) |

GAP-29 ("M3 (hồ sơ)") và GAP-30 ("M3 (báo cáo triệu chứng)") thuộc lát cắt nghiệp vụ lõi cùng thời gian, không thuộc phạm vi FR của M3-BRD (D19).

## 4. Câu hỏi mở cần chốt trước milestone

| OQ | Câu hỏi | Chủ sở hữu | Chặn task |
|---|---|---|---|
| OQ-003 | Ai ký an toàn lâm sàng — đóng 2026-12-24: Trưởng khoa ký, khoa đánh giá HZ-48…HZ-53 trước consumer đầu tiên (OPEN-QUESTIONS 1.19) | Chủ dự án | Không chặn merge M3: chủ dự án miễn tạm cho mọi consumer merge trước M5, gồm `applyStaffTeams` (M2-L15a) và consumer M3 (M3.5b, M3.7, M3.9) (D24); bước write ghi vào OQ-003; khoa vẫn bắt buộc trước consumer cảnh báo/thông báo ở M5 và trước UAT M7 |
| OQ-008 | Endpoint AI đích + giao thức worker → `ai-extractor` | Nhóm dự án | Không chặn: dùng đề xuất M1-L14 (D3) |
| OQ-009 | Hợp đồng API server OCR nội bộ (đơn vị, confidence) | CNTT BV (khoa duyệt chỉ tiêu độ chính xác) | Không chặn M3 (Mock, D17); chặn adapter thật và go-live phần AI |
| OQ-023 | SLA server OCR, đường mạng | CNTT BV | Không chặn: timeout là cấu hình (D8) |
| OQ-024 | Người duyệt AI: bác sĩ + điều dưỡng hay chỉ bác sĩ | Khoa | Không chặn: M3.11 theo SRS 6.7 (D4); rủi ro tồn dư HZ-07 (D22) |
| OQ-025 | Người nhập ≠ người duyệt; miền sinh lý; cửa sổ ghép mẫu | Khoa | Không chặn code: M3.1, M3.10a/b dùng cấu hình (D5, D23); chặn bật cảnh báo ngoài miền |
| OQ-026 | Căn cứ xử lý và đồng ý (`aiReading` theo mục đích AI) | Pháp chế + khoa | Không chặn code; chặn dùng dữ liệu thật (M8) |
| OQ-027 | Rút `aiReading`: giá trị `extracted` chưa duyệt; `noticeVersion` | Pháp chế + khoa | Không chặn: M3.9 theo đề xuất SRS 4.1d (D7) |
| OQ-063 | vStorage có hỗ trợ `content-length-range` không | CNTT BV | Không chặn code (MinIO dev); chặn go-live upload |
| OQ-066 | Sản phẩm object storage cho phương án B | CNTT BV | Không chặn code (MinIO dev); chặn go-live upload |

OQ-089 (dữ liệu đầu vào PELD/triage bị thiếu, sổ ghi M3) thuộc lát cắt lõi FR-301/FR-209, không có task M3 (D19).

## 5. An toàn lâm sàng

Hazard bị ảnh hưởng (task chỉ sửa dòng của mình; mức rủi ro giữ "Chờ đánh giá"; không đánh dấu control đã kiểm chứng):

| HZ | Task | Việc |
|---|---|---|
| HZ-04 | M3.10a, M3.11 | `LabResult` luôn có `sampledAt` do người nhập/duyệt xác nhận, không bao giờ mặc định ngày tải lên; phần ghép theo ngày lấy mẫu thuộc lõi FR-102 |
| HZ-05 | M3.1, M3.10a, M3.11, M3.13, M3.14 | Quy đổi đơn vị có test biên, chặn ≤ 0/NaN, đơn vị lạ → 400, không điền sẵn đơn vị danh mục, xác nhận lại giá trị ngoài miền; ngưỡng miền chờ khoa (OQ-025) |
| HZ-06 | M3.7, M3.11, M3.13 | Cờ confidence < 0,8; đầu vào điểm luôn đánh dấu (D6 — đề xuất, chờ khoa, FR-405); không chọn sẵn khi duyệt |
| HZ-07 | M3.10b | Nhập tay: người nhập ≠ người duyệt theo cấu hình (D23). **M3 không kiểm soát đường duyệt AI** (một người có `document:approve` duyệt một mình) — rủi ro tồn dư chờ khoa (OQ-024, OQ-025, D22) |
| HZ-16 | — | Không kiểm soát ở M3: giá trị nguy hiểm đi vào hồ sơ nhưng chưa sinh cảnh báo; danh sách critical values chờ khoa, thuộc lát cắt M5/FR-1207 |
| HZ-18 | M3.7, M3.11, M3.13 | Lưu `identity` từ kết quả trích xuất; server chạy `identityCheck` (`packages/core/src/identity.ts`) khi duyệt: `blocked` → từ chối, không ghi đè (D21); `needsTick` → bắt buộc xác nhận; ca chỉ khớp tên mẹ ("CON BÀ …"), thiếu ngày sinh/mã: chặn khi người chăm sóc có ≥ 2 hồ sơ (đếm toàn viện, không lọc theo phạm vi; không xác định được → chặn), 1 hồ sơ thì tick xác nhận (D26 — chủ dự án chọn tạm, chờ khoa); biện pháp "bắt buộc ngày sinh hoặc mã" của HAZARD-LOG — đề xuất, chờ khoa; màn duyệt hiện "chỉ khớp tên mẹ", tên các trẻ cùng người chăm sóc trong phạm vi người duyệt và số lượng hồ sơ ngoài phạm vi |
| HZ-19 | M3.10a, M3.11 | Lưu `sampledAt` đúng để lõi tính tuổi tại ngày lấy mẫu; phần tính điểm thuộc lõi FR-301/FR-302 |
| HZ-20 | M3.10a, M3.11 | Người nhập/duyệt ghi `dialysis` cho nhóm MELD |
| HZ-22 | M3.13 | Nhãn hỗ trợ quyết định trên màn duyệt AI (GAP-07) |
| HZ-36, HZ-48, HZ-49, HZ-50, HZ-52 | M3.5b, M3.7, M3.9 | Consumer đầu tiên của luồng tài liệu/AI: idempotent qua `processed_events`, payload validate bằng schema, retry/DLQ theo M1; khoa chưa đánh giá — miễn tạm theo D24 (OQ-003); bước write thêm ghi chú này vào các dòng HZ, mức giữ "Chờ đánh giá" |
| HZ-37 | M3.11 | Duyệt theo `version`; người duyệt sau → 409 `VERSION_CONFLICT` |
| HZ-51 | M3.7a, M3.7, M3.9 | Kiểm lại `aiReading` trước khi gọi OCR và trước khi lưu; job đã rút đồng ý được handler đưa `ai` về `none` |
| HZ-61 | M3.3b, M3.4, M3.15 | Key UUID do server cấp, `complete` bỏ key client, kiểm phạm vi mọi bước, test chéo người bệnh, màn tải lên mobile hiện tên + ngày sinh trẻ đang chọn |
| HZ-62 | M3.5b, M3.7, M3.12, M3.14, M3.15 | Trạng thái tài liệu hiện trên web + mobile, quét lại `failed`, `ai: failed`/503 dẫn tới nhập tay, danh sách nhập tay chờ duyệt hiện cho nhóm |

Đề xuất hazard mới (bước write cấp ID thật):

| ID | Mối nguy | Nguyên nhân | Hậu quả | Biện pháp kiểm soát hiện có / đề xuất | Yêu cầu liên quan | Mức rủi ro ban đầu | Chủ sở hữu | Trạng thái | Nguồn |
|---|---|---|---|---|---|---|---|---|---|
| HZ-61 | Tệp tài liệu (object) gắn nhầm người bệnh khi tải lên | Client gửi object key/`patientId` khác; `complete` tin key client; job trích xuất đọc nhầm object; người chăm sóc nhiều hồ sơ chọn nhầm trẻ | Kết quả của trẻ này nằm ở hồ sơ trẻ khác, điểm PELD/MELD sai | Đề xuất: key UUID do server cấp gắn `documentId` + `patientId`, `complete` bỏ key client (FR-1102), kiểm phạm vi ở mọi bước, test chéo người bệnh, màn tải lên hiện tên + ngày sinh trẻ đang chọn; đề xuất, chờ khoa | FR-1102, FR-1104, FR-404 | Chờ đánh giá | Trưởng nhóm kỹ thuật; khoa xác nhận | Mở | M3-BRD; liên quan HZ-18 (phiếu của trẻ khác), HZ-57 (sai định danh khi tiếp nhận) |
| HZ-62 | Phiếu xét nghiệm đã tải lên không được ai xem xét | Scan `failed`/kẹt `pending`, `ai: failed`, OCR tắt; rút `aiReading` khi `extracted` làm hủy giá trị chưa duyệt (D7); nhập tay chờ duyệt mà ngoài giờ không có người duyệt thứ hai (D23); trạng thái không hiện cho người tải và nhân viên | Kết quả bất thường không được nhập hồ sơ, chậm xử trí | Đề xuất: trạng thái tài liệu hiện trên web + mobile, quét lại `failed → pending`, `ai: failed`/503 dẫn tới nhập tay (FR-408), nhóm điều trị thấy danh sách nhập tay chờ duyệt; đề xuất, chờ khoa | FR-1103, FR-406, FR-408 | Chờ đánh giá | Kỹ thuật + khoa | Mở | M3-BRD |

Không đặt giá trị lâm sàng: hệ số quy đổi lấy từ SRS Phụ lục 6.1–6.2 (chỉ các quy đổi FR-409 nêu); 0,8 từ FR-405; 30/giờ từ FR-407 và 6.8 (đề xuất cần duyệt); miền sinh lý chờ khoa (OQ-025). Task an toàn (M3.1, M3.3b, M3.4, M3.5b, M3.7a, M3.7, M3.9, M3.10a, M3.10b, M3.11, M3.12, M3.13, M3.14, M3.15) ghi trong PR: "Cập nhật dòng HZ-xx; logic an toàn: ký duyệt khoa chờ (gate trước UAT M7); không đánh dấu control đã kiểm chứng; mức rủi ro giữ 'Chờ đánh giá'". PR của consumer (M3.5b, M3.7, M3.9) thêm: "khoa chưa đánh giá HZ-48…HZ-53 — miễn tạm theo D24 (OQ-003); khoa bắt buộc trước consumer M5 và UAT M7".

## 6. Quyết định đề xuất

Dòng ghi "chủ dự án chọn tạm 2026-12-23" là lựa chọn tại gate vòng 1 hoặc vòng 2 (vòng 3: sửa D3, D26); owner gốc vẫn phải chốt, giá trị là cấu hình khi có thể.

| ID | Câu hỏi | Mặc định đề xuất | Loại | Ai quyết |
|---|---|---|---|---|
| D1 | Điều kiện bắt đầu task M3 | M3.1, M3.2, M3.3a, M3.5a, M3.6 không cần M2. Task api/web/mobile cần M2-L6, M2-L8a (đã merge); M3.5b cần M2-L15a (cùng sửa `consumers.ts`); M3.7a (kéo theo M3.7, M3.8, M3.9) và M3.15 cần M2-L17; M3.15, M3.16 cần M2-L5; M3.12 (kéo theo M3.12b, M3.13, M3.14) cần M2-L4 (đã merge). Cổng OQ-003 xử lý theo D24 | phạm vi | Chủ dự án |
| D2 | Module sở hữu `medical_documents` và `lab_results` | Module `labs` sở hữu cả hai bảng theo ADR-017 mục 7; duyệt AI ghi `lab_results` cùng module, cùng transaction | kỹ thuật | Tech lead |
| D3 | Giao thức worker → `ai-extractor` (OQ-008) | HTTP nội bộ `POST /extract`, gửi bytes thô + `kind` + `mimeType`, mạng private, token dịch vụ trong header; biến api `AI_EXTRACTOR_URL`, `AI_EXTRACTOR_TOKEN`, `AI_EXTRACT_TIMEOUT_MS` (thêm vào `platform/env.ts` ở M3.8a, thay `OCR_SERVICE_URL` trong `apps/api/.env.example`); `ai-extractor` có `GET /health` (cờ bật/tắt, không token, mạng private) ở M3.6; env của service `api` trong `docker-compose.yml` do M3.7 thêm, nên M3.7 phụ thuộc M3.8a — chủ dự án sửa tại gate vòng 3 | kỹ thuật | Tech lead (OQ-008 vẫn mở) |
| D4 | Người duyệt AI (OQ-024) | Theo SRS 6.7: `document:approve` (bác sĩ, điều dưỡng, trưởng khoa); không đổi `access.ts` | lâm sàng | Khoa |
| D5 | Miền sinh lý (OQ-025) | Hằng cấu hình trong `packages/core` (M3.1), rỗng mặc định tới khi khoa chốt — khi rỗng chỉ chặn ≤ 0/NaN; M3.1 và M3.10a dùng chung nguồn | lâm sàng | Khoa |
| D6 | FR-405: luôn đánh dấu đầu vào PELD/MELD bất kể confidence | Có, cấu hình, nhãn "chưa duyệt — chờ khoa"; lệch tiêu chí FR-405 "≥ 0,8 không bị đánh dấu" → SRS deviation (mục 9) | lâm sàng | Khoa |
| D7 | Rút `aiReading` khi giá trị `extracted` chưa duyệt (OQ-027) | Theo đề xuất SRS 4.1d: hủy giá trị chưa duyệt, `ai` về `none`, audit; giá trị đã duyệt giữ nguyên — cần pháp chế xác minh | pháp lý | Pháp chế + khoa |
| D8 | Timeout/retry scan và OCR | Scan: giá trị tạm 60 giây + 2 retry → `failed`, cấu hình, chưa duyệt (ảnh hưởng HZ-62). OCR: `AI_EXTRACT_TIMEOUT_MS` theo request, đề xuất cần duyệt (NFR-005), chờ SLA OQ-023; hết retry → `ai: failed` | kỹ thuật | Tech lead |
| D9 | Kiểm magic bytes | Trong `complete` (khớp ARCHITECTURE ADR-006): Range GET 16 byte đầu; không khớp MIME → 400 `VALIDATION_FAILED`, xóa object. Bước write sửa `TECH-STACK.md` (đang ghi "kiểm ở job scan") cho khớp | kỹ thuật | Tech lead |
| D10 | ClamAV client | Giao thức clamd `INSTREAM` qua `node:net`, không thêm dependency; stream từ S3 theo chunk; `StreamMaxLength` của clamd 25 MB (> 20 MB); CI dùng clamd giả, ClamAV thật chỉ chạy local | kỹ thuật | Tech lead |
| D11 | FR-1105 ảnh trong tin nhắn | Giữ trong M3-BRD, "Must (SRS); đề xuất Should — chờ OQ-076", không chặn thoát; closing task ở lát cắt tin nhắn, dùng lại luồng presigned của `labs` — chủ dự án chọn tạm 2026-12-23 | phạm vi | PO (OQ-076) |
| D12 | Duyệt AI trên app nhân viên mobile | Ngoài M3: duyệt chỉ trên web (`/doctor/review/[id]`, tab Kết quả — FR-404) | phạm vi | PO + khoa |
| D13 | PDF trên mobile | Dùng `expo-document-picker` (đã có trong TECH-STACK); ảnh qua `expo-image-picker` hiện có | kỹ thuật | Tech lead |
| D14 | Rate limit AI | Theo SRS FR-407: cửa sổ trượt trên Valkey (dùng lại mẫu ZADD của `identity/otp.ts`), fallback PostgreSQL đếm từ bảng yêu cầu trích xuất/audit của `labs` (không thêm bảng); job hệ thống không tính | kỹ thuật | Tech lead |
| D15 | Thông báo tệp nhiễm | Trạng thái in-app trên tài liệu (FR-1103); push để M5 | phạm vi | PO |
| D16 | Object tệp nhiễm | Xóa object, giữ bản ghi `scanStatus: infected` + audit; tài liệu `infected` không quét lại được (FR-1103 chỉ cho quét lại `failed`) | kỹ thuật | Tech lead |
| D17 | Adapter OCR thật | `BvOcrAdapter` + spike SLA **bỏ khỏi M3** (chủ dự án chọn 2026-12-23); M3 thoát với `MockOcrAdapter`; phần AI chưa đạt điều kiện go-live tới khi OQ-009/OQ-023 có spec. Lệch BRD 13.2 + `tasks/plan.md` → SRS deviation (mục 9) | phạm vi | PO + CNTT BV |
| D18 | Module mới `documents` | Không tạo; dùng `labs` (D2, ADR-017 mục 7) | kỹ thuật | Tech lead |
| D19 | GAP-29, GAP-30, OQ-089 (sổ ghi "M3") | Không thuộc M3-BRD; thuộc lát cắt lõi hồ sơ / báo cáo triệu chứng; bước write sửa cột milestone trong sổ thành "lát cắt lõi (cùng thời gian M3)" | phạm vi | PO |
| D20 | Endpoint rút `aiReading` | Task lõi FR-1601 làm; M3.9 test hiệu lực bằng fixture `consents.withdrawnAt` — chủ dự án chọn tạm 2026-12-23 | phạm vi | PO |
| D21 | Danh tính trên phiếu lệch (HZ-18) | Chặn duyệt, không ghi đè (giữ hành vi `identityCheck` của prototype) — chủ dự án chọn tạm 2026-12-23, chờ khoa | lâm sàng | Khoa |
| D22 | Bác sĩ đồng ký giá trị AI đầu vào điểm | M3 không thêm cấu hình đồng ký; ghi rủi ro tồn dư HZ-07; chốt cùng OQ-024/OQ-025 — chủ dự án chọn tạm 2026-12-23 | lâm sàng | Khoa |
| D23 | Đối soát hai người khi nhập tay (OQ-025) | `labDualControl` bật mặc định (người nhập ≠ người duyệt), danh sách chờ duyệt hiện cho nhóm điều trị, nhãn "chưa duyệt" — chủ dự án chọn tạm 2026-12-23, chờ khoa | lâm sàng | Khoa |
| D24 | Cổng khoa đánh giá trước consumer đầu tiên (OQ-003) | Miễn tạm cho mọi consumer merge trước M5, gồm `applyStaffTeams` (M2-L15a) và consumer M3 (M3.5b, M3.7, M3.9): merge trước khi khoa đánh giá HZ-48…HZ-53; bước write của workflow này cập nhật OQ-003 (tăng phiên bản sổ, thêm dòng lịch sử, như bản 1.11) và thêm ghi chú vào HZ-36, HZ-48, HZ-49, HZ-50, HZ-52 trước khi M3.5b merge; khoa vẫn bắt buộc trước consumer cảnh báo/thông báo ở M5 và trước UAT M7 — chủ dự án chọn 2026-12-23 | lâm sàng | Chủ dự án; Khoa (OQ-003) |
| D25 | App nhân viên tải tài liệu (M3.16) | Không chặn thoát (Q3); làm nếu PO muốn trong V1 | phạm vi | PO |
| D26 | Phiếu chỉ khớp tên mẹ ("CON BÀ …"), thiếu ngày sinh/mã (HZ-18) | Chặn duyệt khi người chăm sóc có ≥ 2 hồ sơ; 1 hồ sơ thì tick xác nhận. Cách đếm: mọi hồ sơ trong viện có tên mẹ/người chăm sóc trùng tên mẹ trên phiếu, cộng hồ sơ liên kết cùng tài khoản người chăm sóc; không lọc theo phạm vi người duyệt; không xác định được → coi là ≥ 2 (chặn). Luật đặt phía server ở M3.11, `identityCheck` thêm trường additive cho biết khớp qua tên mẹ (các ca khác giữ nguyên kết quả), có test — chủ dự án chọn tạm 2026-12-23 (gate vòng 2, cách đếm gate vòng 3), chờ khoa | lâm sàng | khoa |
| D27 | Handler trích xuất | M3.7 đăng ký một handler cho cả `document.scanned.v1` và `lab.extract-requested.v1`; M3.8 chỉ phát event — chủ dự án chọn 2026-12-23 | kỹ thuật | Tech lead |

## 7. Task (mỗi task chạy brd-to-pr thành 1 PR)

Quy ước chung:
- Mọi ngưỡng có test hai phía biên: 20 MB (20 MB / 20 MB + 1 byte), URL 60 giây, confidence 0,79 / 0,8 (dùng một `LabKey` không phải đầu vào điểm; đầu vào điểm test riêng với D6 bật và tắt), rate limit 30 / 31 yêu cầu, giá trị 0 / số dương nhỏ nhất.
- Giá trị SRS 6.8 ghi "đề xuất cần duyệt" và giá trị lâm sàng chưa chốt là cấu hình, nhãn "chưa duyệt".
- Dữ liệu tổng hợp; id UUID; không đọc `client-docs/`. Không gọi dịch vụ AI/OCR ngoài mạng BV.
- Task thêm endpoint: contract additive + test HTTP theo vai trò cùng PR (mức c của M2); route dùng `@RequirePerm`.
- Event có phiên bản theo ADR-017 mục 4 trong `packages/contracts/src/events/`: `document.uploaded.v1`, `document.scanned.v1`, `lab.extract-requested.v1`, `lab.extracted.v1`, `lab.approved.v1`; consumer idempotent qua `processed_events` (M1-L12).
- Logic quyết định của client đặt trong `packages/core/src/<chủ đề>.ts` + test `node --test`; UI kiểm tay trong PR.
- Task thêm dependency (`@aws-sdk/*` đã có trong TECH-STACK) chạy `pnpm audit --prod --audit-level high`.
- Module `labs` chạy tuần tự (mục 8).

### M3.1: Chuẩn hóa đơn vị và miền hợp lý
- FR: FR-409 (logic); HZ-05
- Tiêu chí chấp nhận: Given bilirubin hoặc creatinine theo mg/dL, When chuẩn hóa, Then trả µmol/L theo hệ số SRS Phụ lục 6.1–6.2; Given albumin g/dL, Then g/L; chỉ các quy đổi FR-409 nêu, không thêm quy đổi khác; Given đơn vị không nhận diện được hoặc thiếu, Then lỗi (không đoán đơn vị); Given giá trị ≤ 0 hoặc NaN, Then lỗi; Given bảng miền sinh lý (D5) có giá trị và giá trị ngoài miền, Then cờ cần xác nhận; bảng rỗng → không cờ. Không dùng khoảng tham chiếu dự phòng của `labs.ts` (HZ-25). Test biên cho mọi `LabKey` đầu vào PELD/MELD.
- Phụ thuộc: M3.2 (enum đơn vị)
- Vùng: core
- Task đưa vào brd-to-pr: "M3.1: Hàm thuần chuẩn hóa đơn vị + miền hợp lý (file riêng + test) và hằng cấu hình miền sinh lý trong `packages/core`; dòng HZ-05."

### M3.2: Contracts tài liệu, trích xuất, xét nghiệm và event
- FR: FR-1101, FR-1102, FR-1104, FR-402, FR-403, FR-404, FR-408 (chỉ hình dạng)
- Tiêu chí chấp nhận: Given contracts mới — `upload-url`, `complete` (có `Idempotency-Key`), xem tài liệu, danh sách tài liệu, quét lại, yêu cầu trích xuất, đọc kết quả trích xuất, quyết định duyệt (có `version`, `sampledAt`, đơn vị, `dialysis`, xác nhận danh tính, xác nhận giá trị ngoài miền), nhập xét nghiệm, duyệt nhập tay, danh sách `lab_results`, danh sách nhập tay chờ duyệt, enum đơn vị, mã lỗi danh tính lệch, và event mục 7 — When build contracts, Then `openapi.json` sinh lại và commit; đầu ra trích xuất đủ trường FR-402 (`labs[]` kèm `confidence`, `sourceText`, `ref`, `unit`, `flag`, `page`; `findings`, `identity`, `sheetDate`, `quality`, `adapterVersion`), giá trị thiếu là `null`, không có trường chẩn đoán; schema từ chối MIME ngoài allowlist (kể cả GIF) và `size` > 20 MB; trạng thái `scanStatus`/`ai` đúng SRS 4.1c.
- Phụ thuộc: không
- Vùng: contracts
- Task đưa vào brd-to-pr: "M3.2: Contract-first cho mọi endpoint, event, enum đơn vị và mã lỗi M3; mở rộng schema trích xuất; sinh lại OpenAPI."

### M3.3a: Hạ tầng storage S3/MinIO
- FR: FR-1101, FR-1104 (hạ tầng)
- Tiêu chí chấp nhận: Given env `S3_*` (validate zod) và `S3_PUBLIC_ENDPOINT`, When adapter storage sinh presigned POST/GET, Then URL dùng endpoint công khai, bucket private; MinIO local có CORS cho web; CI bật MinIO cho test tích hợp; `@aws-sdk/*` qua `pnpm audit`.
- Phụ thuộc: không
- Vùng: api (platform), infra, ci
- Task đưa vào brd-to-pr: "M3.3a: Storage adapter S3 trong `platform`, env, CORS MinIO, MinIO trong CI."

### M3.3b: Module `labs`, upload 3 bước
- FR: FR-1102 (closing); FR-1101, FR-401 (api); HZ-61
- Tiêu chí chấp nhận: Given người có `document:upload` trong phạm vi, When `POST /v1/documents/upload-url`, Then trả presigned POST hết hạn sau 60 giây, policy `content-length-range` ≤ 20 MB, `Content-Type`, key UUID gắn `documentId` + `patientId`, bản ghi chờ có TTL; tệp > 20 MB bị storage từ chối; When `complete` với `documentId` đúng và `Idempotency-Key`, Then tạo `medical_documents` `scanStatus: pending`, `ai: none` và phát `document.uploaded.v1` cùng transaction; key client gửi bị bỏ qua; magic bytes không khớp → 400 `VALIDATION_FAILED`, object bị xóa (D9); ngoài phạm vi → 403; không có `aiReading` vẫn tải được. Test HTTP theo vai trò (caregiver, nurse, doctor, head; admin → 403) trên MinIO; test chéo người bệnh.
- Phụ thuộc: M3.2, M3.3a; M2-L6, M2-L8a
- Vùng: api (labs)
- Task đưa vào brd-to-pr: "M3.3b: Module `labs` (bảng `medical_documents`, migration), `upload-url` + `complete`."

### M3.4: Xem tài liệu qua presigned GET và danh sách
- FR: FR-1104 (closing); FR-401 (api); HZ-61
- Tiêu chí chấp nhận: Given `record:read` trong phạm vi và tài liệu `clean`, When xin URL xem, Then presigned GET hết hạn sau 60 giây và audit `view`; `scanStatus` ≠ `clean` → 409 `DOCUMENT_NOT_CLEAN`; ngoài phạm vi → 403 `SCOPE_DENIED`; danh sách tài liệu theo người bệnh (lọc bằng `scopeFilter`) trả `scanStatus`/`ai`; không có URL công khai.
- Phụ thuộc: M3.3b
- Vùng: api (labs)
- Task đưa vào brd-to-pr: "M3.4: Endpoint xem tài liệu + danh sách tài liệu theo người bệnh."

### M3.5a: Client clamd
- FR: FR-1103 (hạ tầng)
- Tiêu chí chấp nhận: Given stream tệp, When gửi `INSTREAM` tới clamd (D10), Then trả `clean`/`infected`/lỗi; timeout → lỗi; test với clamd giả qua TCP (chuỗi EICAR → `infected`); không thêm dependency; thêm `CLAMAV_HOST`, `CLAMAV_PORT` vào `platform/env.ts`; không sửa `docker-compose.yml` (M3.6 sửa trong cùng wave).
- Phụ thuộc: không
- Vùng: api (platform)
- Task đưa vào brd-to-pr: "M3.5a: `platform/clamd.ts` + test với clamd giả."

### M3.5b: Scan virus qua hàng đợi
- FR: FR-1103 (trừ tạo job trích xuất — M3.7; trừ hiển thị — M3.12, M3.15); HZ-36, HZ-48…HZ-50, HZ-52, HZ-62
- Tiêu chí chấp nhận: Given `document.uploaded.v1`, When consumer scan chạy, Then stream object tới clamd, ghi `clean`/`infected`/`failed` và phát `document.scanned.v1`; nhiễm → `infected`, object bị xóa, `ai` giữ `none` (D16); quá thời gian/clamd không khả dụng → `failed` (D8); nhân viên quét lại `failed → pending`, `infected` không quét lại được; consumer idempotent; worker cấp dependency cho consumer (context từ module có consumer, hoặc `CONSUMERS` thành hàm nhận phụ thuộc — `worker.ts`, `consumers.ts`, `queue-stats.ts`); một lần chạy tay với ClamAV trong Docker Compose ghi trong PR; `applyStaffTeams` (M2-L15a) vẫn chạy sau khi đổi cách cấp phụ thuộc (test hiện có xanh).
- Phụ thuộc: M3.4, M3.5a; M2-L15a
- Vùng: api (labs, worker)
- Task đưa vào brd-to-pr: "M3.5b: Consumer scan đầu tiên, máy trạng thái scan, quét lại, nối consumer vào worker."

### M3.6: `ai-extractor` nhận job qua HTTP nội bộ
- FR: FR-402 (phía adapter), FR-406 (cờ vận hành), NFR-071
- Tiêu chí chấp nhận: Given cờ vận hành bật và token dịch vụ đúng, When `POST /extract` với bytes thô (D3), Then trả kết quả parse bằng schema trích xuất M3.2 với đủ trường từ `MockOcrAdapter` và `adapterVersion` (NFR-071); cờ tắt → 503; token sai/thiếu → 401; `GET /health` trả trạng thái cờ bật/tắt (không token); service `ai-extractor` có trong `docker-compose.yml` chỉ trên mạng private.
- Phụ thuộc: M3.2; M3.3a (chung `docker-compose.yml`)
- Vùng: ai-extractor, infra
- Task đưa vào brd-to-pr: "M3.6: Server HTTP nội bộ cho `ai-extractor` (`POST /extract`, `GET /health`), cờ vận hành, xác thực dịch vụ, service compose."

### M3.7a: Kiểm đồng ý `aiReading` theo người bệnh (facade `access`)
- FR: FR-407, FR-1604 (đóng góp); HZ-51
- Tiêu chí chấp nhận: Given bảng `consents` (M2-L1, M2-L17), When gọi `hasValidConsent(db, patientId, 'aiReading')` từ facade `access`, Then trả true chỉ khi có đồng ý `aiReading` còn hiệu lực cho hồ sơ đó (không lọc theo `byUserId`, đúng cho tài liệu do nhân viên tải); đã rút (`withdrawnAt`) → false; test các ca cấp, rút, nhiều người giám hộ.
- Phụ thuộc: M2-L17
- Vùng: api (access)
- Task đưa vào brd-to-pr: "M3.7a: `hasValidConsent` trong facade `access` + test."

### M3.7: Job trích xuất tự động sau scan sạch
- FR: FR-403 (closing); FR-402, FR-405, FR-1103 (tạo job); NFR-005; HZ-06, HZ-18, HZ-51, HZ-62
- Tiêu chí chấp nhận: Given `document.scanned.v1` với `clean` và `aiReading` hợp lệ, When consumer chạy, Then tạo job dưới danh tính dịch vụ (audit), `ai: reading`; cùng một handler xử lý cả `lab.extract-requested.v1` (yêu cầu đọc lại của M3.8 — D27, có test); `hasValidConsent` (M3.7a) được gọi ngay trước khi gọi `ai-extractor` và trước khi lưu; dùng env `AI_EXTRACTOR_*` của M3.8a; service `api` trong `docker-compose.yml` nhận env S3/ClamAV/AI; kết quả lưu ở `extracted` kèm `sourceText`, `confidence`, đơn vị trên phiếu, `identity`, `sheetDate`, `quality`, `ref`, `flag`, `page`, `adapterVersion` đúng schema (thiếu thì `null`, không suy đoán), cờ đánh dấu (< 0,8; đầu vào điểm theo D6); thiếu `aiReading` → không tạo job, `ai: none`; lỗi/timeout sau retry → `ai: failed` (D8); phát `lab.extracted.v1`; không giá trị nào vào `lab_results`.
- Phụ thuộc: M3.5b, M3.6, M3.7a, M3.8a, M3.10a (thứ tự module `labs`); M2-L17
- Vùng: api (labs, worker), infra
- Task đưa vào brd-to-pr: "M3.7: Handler trích xuất cho scan sạch và yêu cầu đọc lại, gọi `ai-extractor`, kiểm đồng ý hai lần, lưu kết quả chờ duyệt."

### M3.8a: Guard cổng AI
- FR: FR-406, FR-407 (đóng góp)
- Tiêu chí chấp nhận: Given route có `@AiGate()`, When thiếu `AI_EXTRACTOR_URL` hoặc health `ai-extractor` báo tắt (cache ngắn), Then 503 `SERVICE_UNAVAILABLE` trước cả 401 (guard toàn cục đăng ký trước `AuthGuard` trong `app.module.ts`); env `AI_EXTRACTOR_URL`, `AI_EXTRACTOR_TOKEN`, `AI_EXTRACT_TIMEOUT_MS` thêm vào `platform/env.ts`, `OCR_SERVICE_URL` trong `apps/api/.env.example` được thay; health đọc `GET /health` của M3.6; route không có `@AiGate()` không bị ảnh hưởng; test quét route (`auth-guard.test.mjs`) cập nhật.
- Phụ thuộc: M3.2, M3.6; M3.3b (cùng sửa `app.module.ts`)
- Vùng: api (common, app.module, platform env)
- Task đưa vào brd-to-pr: "M3.8a: Guard `@AiGate()` toàn cục trước `AuthGuard`, env `AI_EXTRACTOR_*` + test."

### M3.8: Trích xuất theo yêu cầu nhân viên và chuỗi cổng
- FR: FR-402, FR-407 (closing); FR-406 (api)
- Tiêu chí chấp nhận: Given `POST /v1/documents/:id/extract`, When vi phạm từng cổng theo thứ tự, Then 503 `SERVICE_UNAVAILABLE` (guard M3.8a) → 401 `AUTH_REQUIRED` → 403 `SCOPE_DENIED` → 403 `CONSENT_REQUIRED`; tài liệu chưa sạch → 409 `DOCUMENT_NOT_CLEAN`; yêu cầu thứ 31 trong 60 phút của cùng người → 429 `RATE_LIMITED` + `retryAfter` (D14), job hệ thống không tính; yêu cầu đi qua outbox `lab.extract-requested.v1` (handler của M3.7 xử lý — D27); đọc lại từ `failed`/`rejected` → `reading`; endpoint đọc kết quả trích xuất (giá trị, cờ, `identity`, `sheetDate`) theo phạm vi; 503 kèm thông báo "dịch vụ đọc tài liệu tạm ngừng", không có demo reader.
- Phụ thuộc: M3.7, M3.8a, M3.10b (thứ tự module `labs`)
- Vùng: api (labs)
- Task đưa vào brd-to-pr: "M3.8: Route trích xuất phía nhân viên, chuỗi cổng FR-407, rate limit, endpoint đọc kết quả trích xuất; test thứ tự cổng."

### M3.9: Hiệu lực rút `aiReading`
- FR: FR-1604 (closing); HZ-51
- Tiêu chí chấp nhận: Given `consents.withdrawnAt` được đặt (fixture; endpoint rút thuộc task lõi FR-1601 — D20), When job chờ chạy, Then handler (không dùng `precheck`) đưa `ai` về `none` và ghi audit; job đang chạy xong sau khi rút → bỏ kết quả, `ai` về `none`; `extracted` chưa duyệt → theo D7 (đề xuất, chờ pháp chế + khoa, OQ-027); giá trị đã duyệt giữ nguyên — cần pháp chế xác minh (SRS 4.1d); request trích xuất mới → 403 `CONSENT_REQUIRED`; audit thời điểm rút và hiệu lực.
- Phụ thuộc: M3.7, M3.11 (thứ tự module `labs`)
- Vùng: api (labs)
- Task đưa vào brd-to-pr: "M3.9: Áp hiệu lực rút `aiReading` lên job và kết quả trích xuất."

### M3.10a: Bảng `lab_results` và nhập xét nghiệm thủ công
- FR: FR-408 (api); HZ-04, HZ-05, HZ-19, HZ-20
- Tiêu chí chấp nhận: Given `record:edit` trong phạm vi, When nhập đủ chỉ số/giá trị/đơn vị/`sampledAt` (`dialysis` cho nhóm MELD), Then chuẩn hóa bằng M3.1, lưu `lab_results` (cột theo ADR-014 + `dialysis`, `status`) `source: manual` kèm người nhập + audit; thiếu đơn vị hoặc `sampledAt` → 400 `VALIDATION_FAILED`; ≤ 0/NaN hoặc đơn vị lạ → 400; ngoài miền → phải gửi xác nhận; khi `labDualControl` bật (D23) giá trị ở trạng thái chờ duyệt; danh sách `lab_results` mặc định chỉ trả giá trị đã duyệt, giá trị chờ duyệt có cờ rõ và không bao giờ là đầu vào điểm/biểu đồ (test); nhập tay chạy khi OCR tắt.
- Phụ thuộc: M3.1, M3.5b (thứ tự module `labs`)
- Vùng: api (labs)
- Task đưa vào brd-to-pr: "M3.10a: Bảng `lab_results` trong `labs`, endpoint nhập tay + đọc."

### M3.10b: Duyệt nhập tay hai người
- FR: FR-408 (api); HZ-07
- Tiêu chí chấp nhận: Given `labDualControl` bật, When người nhập tự duyệt, Then 403; người khác có `document:approve` duyệt được và giá trị chuyển sang đã duyệt + audit; danh sách nhập tay chờ duyệt theo phạm vi nhóm; `labDualControl` tắt → lưu là đã duyệt.
- Phụ thuộc: M3.10a, M3.7 (thứ tự module `labs`)
- Vùng: api (labs)
- Task đưa vào brd-to-pr: "M3.10b: Duyệt nhập tay theo `labDualControl` + danh sách chờ duyệt."

### M3.11: Duyệt từng giá trị AI (api)
- FR: FR-404, FR-405, FR-409 (api); HZ-04, HZ-05, HZ-06, HZ-18, HZ-19, HZ-20, HZ-37
- Tiêu chí chấp nhận: Given tài liệu `extracted`, When người có `document:approve` gửi quyết định từng giá trị kèm `version`, Then giá trị duyệt phải có đơn vị trên phiếu do người duyệt chọn (không điền sẵn đơn vị danh mục; thiếu → 400, không đoán), `sampledAt` lấy từ `sheetDate` do người duyệt xác nhận (thiếu → 400 `VALIDATION_FAILED`, không bao giờ mặc định ngày tải lên), `dialysis` cho nhóm MELD; giá trị ngoài miền (bảng D5) mà quyết định không kèm cờ xác nhận → 400 `VALIDATION_FAILED` (bảng rỗng → không cần cờ); chuẩn hóa (M3.1) rồi ghi `lab_results` `source: ocr`, `documentId`, `approvedBy` cùng transaction trong `labs` (D2) và phát `lab.approved.v1`; `identityCheck` phía server: `blocked` → từ chối bằng mã lỗi danh tính lệch, không ghi đè (D21), `needsTick` → bắt buộc xác nhận; chỉ khớp tên mẹ, thiếu ngày sinh/mã: người chăm sóc có ≥ 2 hồ sơ theo cách đếm D26 (toàn viện, không lọc phạm vi; không xác định được → ≥ 2) → từ chối, 1 hồ sơ → bắt buộc xác nhận; `identityCheck` trong `packages/core` thêm trường additive (ví dụ `nameVia: 'child' | 'parent'`) + test `node --test`, các ca khác giữ nguyên kết quả; giá trị chưa quyết định giữ `extracted`; tài liệu `approved` khi mọi giá trị đã quyết định; người duyệt sau → 409 `VERSION_CONFLICT`; audit người duyệt (id + vai trò); 0 giá trị vào hồ sơ khi chưa duyệt. Test các ca lệch tên, ngày sinh, mã, ca "CON BÀ …" với người chăm sóc 1 hồ sơ và ≥ 2 hồ sơ khi ngày sinh/mã `unsure`, anh chị em liên kết qua tài khoản khác và anh chị em ngoài phạm vi người duyệt (đều bị chặn), giá trị ngoài miền có/không cờ xác nhận.
- Phụ thuộc: M3.8, M3.10b (thứ tự module `labs`)
- Vùng: api (labs), core
- Task đưa vào brd-to-pr: "M3.11: Endpoint quyết định duyệt/hủy từng giá trị, đối chiếu danh tính và kiểm giá trị ngoài miền phía server."

### M3.12: Web — tải và xem tài liệu
- FR: FR-401, FR-1101, FR-1103 (web); GAP-28 (một phần); HZ-62
- Tiêu chí chấp nhận: Given nhân viên trên tab Kết quả, When tải ảnh/PDF, Then đi qua upload 3 bước qua BFF và hiện trạng thái `pending`/`clean`/`infected`/`failed`, `ai`; xem tài liệu qua presigned GET; helper trạng thái `packages/core/src/documentStatus.ts` + test (M3.15 dùng lại).
- Phụ thuộc: M3.4, M3.5b; M2-L4
- Vùng: web, core
- Task đưa vào brd-to-pr: "M3.12: Màn tài liệu web dùng API thật, helper trạng thái tài liệu trong core."

### M3.12b: Web — intake không gọi OCR ở tầng web
- FR: FR-406 (web); GAP-20 (closing)
- Tiêu chí chấp nhận: Given luồng intake web, When đọc phiếu, Then đi qua upload + `POST /v1/documents/:id/extract` và đọc kết quả qua endpoint của M3.8 (không gọi OCR ở tầng web); `apps/web/app/api/ai/trich-xuat` bị xóa; `OCR_SERVICE_URL` bị gỡ khỏi `apps/web/.env.example` và `Dockerfile`; 503 hiện "dịch vụ đọc tài liệu tạm ngừng" và dẫn tới nhập tay.
- Phụ thuộc: M3.8, M3.12, M3.14
- Vùng: web
- Task đưa vào brd-to-pr: "M3.12b: `useIntake` chuyển sang API trích xuất, xóa route OCR tầng web."

### M3.13: Web — màn duyệt AI
- FR: FR-404, FR-405, FR-406, FR-409 (closing); GAP-06 (closing), GAP-07 (phần duyệt AI); HZ-05, HZ-06, HZ-18, HZ-22
- Tiêu chí chấp nhận: Given `/doctor/review/[id]`, When mở tài liệu `extracted`, Then thấy cột "Đơn vị trên phiếu" (không điền sẵn, phải chọn mới duyệt được dòng) + xem trước giá trị quy đổi, cờ đối chiếu nguồn cho confidence < 0,8 và đầu vào điểm, các dòng đó bắt đầu chưa chọn, giá trị ngoài miền phải xác nhận mới lưu, ngày lấy mẫu bắt buộc; `dialysis` bắt buộc cho nhóm MELD; kết quả đối chiếu danh tính (lệch → chặn; "chỉ khớp tên mẹ" hiện rõ kèm tên các trẻ cùng người chăm sóc trong phạm vi người duyệt, trẻ ngoài phạm vi chỉ hiện số lượng "+ n hồ sơ khác"), vùng chạm ≥ 24 px, nhãn "Công cụ hỗ trợ — bác sĩ quyết định cuối cùng"; 409 hiện thông báo tải lại; 503 dẫn tới form nhập tay.
- Phụ thuộc: M3.11, M3.12, M3.12b, M3.14
- Vùng: web, core
- Task đưa vào brd-to-pr: "M3.13: `AiReview` dùng API thật theo GAP-06, GAP-07."

### M3.14: Web — nhập xét nghiệm thủ công
- FR: FR-408 (closing); FR-409 (web); HZ-05, HZ-62
- Tiêu chí chấp nhận: Given nhân viên `record:edit`, When nhập chỉ số/giá trị/đơn vị/ngày lấy mẫu, Then form bắt buộc đơn vị + ngày, xem trước giá trị quy đổi, xác nhận giá trị ngoài miền; khi đối soát hai người bật, nhóm điều trị thấy danh sách chờ duyệt và người duyệt khác người nhập duyệt được; lỗi 400 hiện đúng trường.
- Phụ thuộc: M3.10b, M3.12
- Vùng: web, core
- Task đưa vào brd-to-pr: "M3.14: Form nhập tay web + danh sách chờ duyệt nhập tay."

### M3.15: Mobile người chăm sóc — tải và xem tài liệu
- FR: FR-401, FR-1101, FR-1103 (closing); HZ-61, HZ-62
- Tiêu chí chấp nhận: Given người chăm sóc có liên kết `active` mức `full`, When chọn ảnh hoặc PDF (`expo-document-picker` — D13) ở hồ sơ › Kết quả, Then màn hiện tên + ngày sinh trẻ đang chọn, upload 3 bước (POST thẳng storage, trường policy trước tệp), hiện trạng thái scan/AI bằng helper M3.12, tệp nhiễm hiện rõ; xem qua presigned GET; liên kết mức `view` tải lên → 403, chỉ xem được; không có quyền → thông báo, không lộ tài liệu.
- Phụ thuộc: M3.4, M3.5b, M3.7, M3.12; M2-L5, M2-L17
- Vùng: mobile, core
- Task đưa vào brd-to-pr: "M3.15: `results.tsx`/`ScanFlow` dùng API thật cho tải và xem tài liệu."

### M3.16: Mobile nhân viên — tải và xem tài liệu (tùy chọn, D25)
- FR: FR-401 (app nhân viên; không chặn thoát)
- Tiêu chí chấp nhận: Given nhân viên trên chi tiết người bệnh, When tải và xem tài liệu, Then dùng cùng client của M3.15; không có màn duyệt AI trên mobile (D12) — dòng chờ duyệt dẫn sang web.
- Phụ thuộc: M3.15; M2-L5
- Vùng: mobile
- Task đưa vào brd-to-pr: "M3.16: `staff/patients/[id]` tải + xem tài liệu."

### M3.17: Kiểm tiêu chí thoát M3
- FR: tiêu chí thoát BRD 13.2
- Tiêu chí chấp nhận: Given mọi task M3 bắt buộc đã merge, When chạy (a), (b), (c) của mục 1 trên `main`, Then xanh; `tasks/plan.md` ghi M3 xong và ghi việc còn chờ (OQ-009, OQ-023, `BvOcrAdapter` — D17; FR-1105 — D11; M3.16 nếu chưa làm); PROTOTYPE-GAPS, HAZARD-LOG ghi "chờ khoa kiểm chứng" cho GAP/HZ gắn hazard.
- Phụ thuộc: M3.1, M3.2, M3.3a, M3.3b, M3.4, M3.5a, M3.5b, M3.6, M3.7a, M3.7, M3.8a, M3.8, M3.9, M3.10a, M3.10b, M3.11, M3.12, M3.12b, M3.13, M3.14, M3.15 (+ M3.16 nếu PO giữ)
- Vùng: docs, api (test)
- Task đưa vào brd-to-pr: "M3.17: Chạy kiểm tiêu chí thoát M3 và cập nhật sổ."

## 8. Thứ tự và song song

Điều kiện bắt đầu: D1 (từng task), D24 (cổng OQ-003 đã miễn cho consumer M3).

Module `labs` chạy tuần tự theo thứ tự: M3.3b → M3.4 → M3.5b → M3.10a → M3.7 → M3.10b → M3.8 → M3.11 → M3.9.

Critical path: M3.3a → M3.3b → M3.4 → M3.5b → M3.10a → M3.7 → M3.10b → M3.8 → M3.11 → M3.13 → M3.17.

| Wave | Task | Ghi chú |
|---|---|---|
| 1 | M3.2 ∥ M3.3a | contracts ∥ platform storage + env + infra |
| 2 | M3.1 ∥ M3.3b ∥ M3.5a ∥ M3.6 ∥ M3.7a | core ∥ labs ∥ platform clamd + env ∥ ai-extractor + compose ∥ access facade (sau M2-L17) |
| 3 | M3.4 ∥ M3.8a | labs ∥ common guard + app.module + env AI (sau M3.3b, M3.6) |
| 4 | M3.5b | labs + worker (sau M2-L15a) |
| 5 | M3.10a ∥ M3.12 | labs ∥ web + core helper |
| 6 | M3.7 | labs + worker + compose (env service `api`) |
| 7 | M3.10b ∥ M3.15 | labs ∥ mobile |
| 8 | M3.8 ∥ M3.14 ∥ M3.16 | labs ∥ web nhập tay ∥ mobile nhân viên (tùy chọn) |
| 9 | M3.11 ∥ M3.12b | labs ∥ web intake |
| 10 | M3.9 ∥ M3.13 | labs ∥ web duyệt AI |
| 11 | M3.17 | kiểm thoát |

Quy ước file chung: migration sinh lại sau rebase (không sửa journal/snapshot tay); `openapi.json` chỉ M3.2 sinh, task sau chỉ sinh lại nếu M3.2 thiếu shape (ghi lý do); `packages/contracts/src/index.ts`, `packages/core/src/index.ts` mỗi task chỉ thêm export của mình; `app.module.ts` chỉ M3.3b (thêm `labs`) rồi M3.8a (guard) sửa; `platform/env.ts` M3.3a (S3), M3.5a (ClamAV), M3.8a (AI extractor) theo thứ tự wave; `docker-compose.yml` M3.3a, M3.6, rồi M3.7 (env service `api`); mỗi task chỉ sửa dòng HZ/GAP của mình. Với 1 nhà phát triển (OQ-001), "song song" nghĩa là không chặn nhau.

## 9. Ngoài phạm vi, giả định và rủi ro

Ngoài phạm vi: closing FR-1105 (lát cắt tin nhắn — D11); `BvOcrAdapter` thật + spike SLA (D17); duyệt AI trên mobile (D12); push tệp nhiễm (D15, M5); endpoint rút đồng ý (FR-1601 lõi — D20); ghép xét nghiệm theo ngày lấy mẫu + điểm từ `LabResult` (lõi FR-102/FR-301/FR-302); cảnh báo giá trị nguy hiểm (HZ-16, M5); GAP-29, GAP-30, OQ-089 (D19); E2E Playwright/Maestro.

Giả định: M2 đạt tiêu chí thoát theo M2-BRD; MinIO + ClamAV chạy được trên máy dev (ClamAV cần ~1–2 GB RAM, khởi động chậm).

SRS deviation cần BA xử lý:
- BRD 13.2 tiêu đề M3 không liệt kê FR-401…FR-406, FR-1604 nhưng MOSCOW gán M3 (mục 2).
- BRD 13.2 dòng M1 và `tasks/plan.md` (`:61`, `:76`, `:127`) đặt spike OCR thật + `BvOcrAdapter` ở M3; chủ dự án bỏ khỏi M3 (D17) — BA/PM cập nhật BRD 13.2, `tasks/plan.md`, trạng thái OQ-009/OQ-023.
- FR-405 "≥ 0,8 không bị đánh dấu" — M3 luôn đánh dấu đầu vào điểm (D6) theo đề xuất trong chính FR-405, chờ khoa.
- FR-408 "nếu khoa yêu cầu đối soát hai người" — M3 mặc định bật (D23).
- `TECH-STACK.md:32` ghi kiểm magic bytes ở job scan, ARCHITECTURE ADR-006 ghi ở `complete` — theo ARCHITECTURE (D9), bước write sửa TECH-STACK.
- `LabResult` theo ADR-014 chưa có `dialysis`, `status` (chờ duyệt nhập tay) — bổ sung ở M3.2 (contract-first), cột DB ở M3.10a; BA cập nhật SRS 3.3.
- HZ-18 ca chỉ khớp tên mẹ: chặn khi người chăm sóc có ≥ 2 hồ sơ (D26) chưa có trong SRS FR-404 — chờ khoa.

Rủi ro:
- OQ-009/OQ-023 chưa có → phần AI chỉ chạy Mock; go-live AI phụ thuộc CNTT BV (D17); FR-408 là đường dự phòng.
- Miền sinh lý chưa chốt (OQ-025) → cảnh báo ngoài miền chưa hoạt động, HZ-05 chỉ kiểm soát một phần.
- HZ-07 trên đường duyệt AI không được kiểm soát ở M3 (D22); HZ-16 không kiểm soát ở M3.
- HZ-18 ca anh chị em cùng mẹ chỉ kiểm soát một phần tới khi khoa chốt: người chăm sóc 1 hồ sơ vẫn tick được; biện pháp "bắt buộc ngày sinh hoặc mã" chờ khoa.
- Consumer trước M5 (M2-L15a, M3) merge trước khi khoa đánh giá HZ-48…HZ-53 (D24); khoa chưa đánh giá thì M5 (consumer cảnh báo), M7 và M8 bị chặn.
- `labDualControl` bật có thể làm giá trị nhập tay kẹt "chờ duyệt" ngoài giờ (HZ-62).
- Bus factor 1 (OQ-001): 23 task M3 sau M2.

## 10. Kết quả thực hiện (M3.17, 2026-12-24)

Chuỗi nhánh `docs/m3-brd` → `feat/m3-2-contracts` → … → `feat/m3-13-web-ai-review` → `feat/m3-17-exit-check`, mỗi task một commit, ghép trên `main` (đã gồm M2). Chưa push, chưa merge. M3.16 (app nhân viên, tùy chọn — D25) không làm.

Tiêu chí thoát (mục 1):
- (a) Upload 3 phía — đạt. API: test tích hợp `labs-upload`, `labs-view`, `labs-scan` trên MinIO + ClamAV thật. Web nhân viên và app người chăm sóc (Expo web) kiểm tay với api + worker + MinIO + ClamAV thật: tải lên → `pending` → `clean` → xem qua presigned GET; liên kết mức `view` không có nút tải. Chưa kiểm trên thiết bị thật; app mobile chạy bản web.
- (b) Chuỗi cổng — đạt: `apps/api/test/int/labs-extract-route.test.mjs` kiểm theo thứ tự 503 `SERVICE_UNAVAILABLE` → 401 `AUTH_REQUIRED` → 403 `SCOPE_DENIED` → 403 `CONSENT_REQUIRED`, thêm 409 `DOCUMENT_NOT_CLEAN` và 429 `RATE_LIMITED` (30/31).
- (c) Test thoát M2 vẫn xanh: `pnpm typecheck && pnpm test && pnpm lint` đạt; `pnpm test:int` 40 tệp, 344 test đạt (gồm `authz-matrix`, `auth-guard`).

Lệch so với BRD (đề xuất, chờ người duyệt nêu ở cột cuối):

| Nội dung | Task | Chờ |
|---|---|---|
| Tên event `lab.extractRequested.v1` (camelCase theo pattern envelope), không phải `lab.extract-requested.v1` | M3.2 | Tech lead |
| Body `complete` gửi kèm key/`patientId` bị từ chối 400 (contract body rỗng strict), không "bỏ qua" | M3.3b | Tech lead |
| Tài liệu/kết quả không tồn tại hoặc ngoài phạm vi trả 403 `SCOPE_DENIED` (không 404) để không lộ sự tồn tại | M3.3b, M3.4, M3.10b | Tech lead |
| Quét lại cần `document:approve` (nhân viên) | M3.5b | PO |
| Giới hạn 30/giờ chỉ đếm yêu cầu được chấp nhận | M3.8 | PO |
| Đọc kết quả trích xuất chỉ cho nhân viên; danh sách nhập tay chờ duyệt cần `record:edit` | M3.8, M3.10a | Khoa |
| `GET /v1/me` trả thêm `id` (đảo lựa chọn M2-L4a) để khóa nút tự duyệt | M3.14 | Tech lead |
| D26 đếm cả tên liên hệ khẩn cấp; một liên hệ không giải mã được → chặn | M3.11 | Khoa |
| Nhiều người giám hộ: một người rút/từ chối `aiReading` → không hợp lệ; chưa xét `noticeVersion` | M3.7a | Pháp chế (OQ-026, OQ-027) |
| Màn dùng API thật nằm ở mục "Tài liệu trên hệ thống" của tab Kết quả; duyệt AI ngay trong mục này (không qua `/doctor/review/[id]`); tab mock giữ cho demo (GAP-28) | M3.12, M3.12b, M3.13 | PO |
| Chặn ≤ 0 áp cho mọi chỉ số (vd. `basoPct` 0 %); `biliDirect` mg/dL không quy đổi | M3.1 | Khoa |
| GAP-06 xong phần code, chờ khoa kiểm chứng (chưa đóng) | M3.13 | Khoa |

Việc còn chờ: OQ-009, OQ-023, `BvOcrAdapter` (D17); FR-1105 (D11); M3.16 (D25); D24 — OQ-003 đã đóng (Trưởng khoa ký, khoa đánh giá HZ-48…HZ-53 trước consumer đầu tiên), miễn tạm cho consumer M3 chờ Trưởng khoa xác nhận trước khi merge; task lõi FR-1601 phải gọi `applyAiReadingWithdrawal` trong cùng transaction rút đồng ý (M3.9); SRS FR-402/FR-406 và BRD còn nhắc route OCR tầng web đã xóa (BA cập nhật); object tải lên mà không gọi `complete` chưa được dọn; job scan giữ transaction tới 60 giây mỗi lần thử; `docker-compose.stack.yml` chưa có MinIO/ClamAV; CI không chạy ClamAV (test ClamAV thật tự bỏ qua).

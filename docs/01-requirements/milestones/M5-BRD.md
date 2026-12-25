# BRD milestone M5: Cảnh báo Nguy hiểm, thông báo và leo thang

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.8 |
| Ngày | 2026-12-25 |
| Nguồn | [BRD](../BRD.md) 2.11 mục 13.2, [SRS](../SRS.md) 2.15 (3.2.2, 3.2.12, 3.2.19 FR-1702, 4, 4.1e, 6.4, 6.7, 6.8), [MOSCOW-PROPOSAL](../MOSCOW-PROPOSAL.md) (đề xuất, chờ OQ-076), [ARCHITECTURE](../../02-architecture/ARCHITECTURE.md) 1.38 (ADR-012, ADR-013, ADR-017), [HAZARD-LOG](../../04-quality/HAZARD-LOG.md) 1.60, [PROTOTYPE-GAPS](../../04-quality/PROTOTYPE-GAPS.md) 1.35, [OPEN-QUESTIONS](../../decisions/OPEN-QUESTIONS.md) 1.24, `tasks/plan.md` mục M5, `spec/capability-map-m5.md` bản 2 (chủ dự án duyệt 2026-12-24) |
| Phụ thuộc milestone | M2 (phiên, quyền, liên kết), M3 (sự kiện `lab.approved.v1`, `document.scanned.v1`), M4 (lịch hẹn, `appointment.statusChanged.v1`): đều đã có ở `main` (`3eb2412`) |
| Trạng thái | Chủ dự án duyệt 2026-12-24 (gồm mục 6 và hai dependency ở D-32). Dòng ghi "chờ" vẫn là giá trị tạm, chờ chủ sở hữu |

## Lịch sử chỉnh sửa

| Phiên bản | Ngày | Người soạn | Mô tả thay đổi |
|---|---|---|---|
| 1.0 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Tạo mới từ capability map M5 bản 2. Phạm vi theo BRD 13.2 cộng lát cắt triage server (FR-201…FR-206, một phần FR-209) theo quyết định chủ dự án 2026-12-24. Task L1…L20; L15…L19 chỉ merge sau khi khoa đánh giá HZ-48…HZ-53. |
| 1.1 | 2026-12-24 | Nhóm phân tích nghiệp vụ | Sửa sau review chéo 5 vai (BA, an toàn lâm sàng, kiến trúc, bảo mật, QA). Chính: chống gửi trùng không còn nuốt báo cáo đã sửa hoặc của trẻ khác (D-06); app gửi vào đúng hồ sơ thật (L10a); bỏ câu "khoa đã nhận" khi chưa ai xem; bảng quyền từng endpoint; báo cáo chưa phân loại không leo thang được nói rõ (D-19, HZ-70); khóa tự động không xóa push token (D-27); hạn leo thang không dồn (D-10); SMS luôn tới nhóm điều trị; cờ mở đường báo cáo thật (D-33). Tách L6, L7, L8, L9, L10, L16, L17: tổng 27 task. Thêm G11, OQ-102…OQ-105, HZ-70, HZ-71, GAP-39. |
| 1.2 | 2026-12-24 | Nhóm phát triển | Khi viết `spec/SPEC-m5-alerts.md`: chi tiết cảnh báo và `summary` cần dữ liệu của `triage`, mà `alerts` không được gọi ngược `triage`, nên hai endpoint này do `triage` phục vụ và chuyển từ L3 sang L7a. Đường dẫn, contract, quyền không đổi. |
| 1.3 | 2026-12-24 | Nhóm phát triển | M5-L14: ghi kết quả kiểm phần không cần G1 vào mục 11. Không đổi phạm vi, quyết định hay cổng. |
| 1.4 | 2026-12-24 | Nhóm phát triển | Merge L1…L14 vào `develop`: chạy lại tiêu chí a–f, i; OQ-097 cũ của M5 đổi thành OQ-106 vì trùng mã; gỡ các spec đã làm xong. Không đổi phạm vi, quyết định hay cổng. |
| 1.5 | 2026-12-24 | Nhóm phát triển | Thêm nhóm C (R0…R7): giảm rủi ro HZ-48…HZ-53. Chủ dự án duyệt làm và merge phần không cần G1 trước G1. Không đổi tiêu chí thoát hay cổng. |
| 1.6 | 2026-12-24 | Nhóm phát triển | Mục 11: ghi trạng thái nhóm B (có mã, chưa merge, chờ G1) và kết quả review mã. Không đổi phạm vi, quyết định hay cổng. |
| 1.7 | 2026-12-24 | Nhóm phát triển | Mục 11: kết quả review R5, R6. Không đổi phạm vi, quyết định hay cổng. |
| 1.8 | 2026-12-25 | Nhóm phát triển | Chủ dự án quyết định đưa nhóm B (L15…L19, R5, R6) vào `develop` trước G1. G1 vẫn mở: khoa chưa đánh giá HZ-48…HZ-53, nên chưa lên `main`, L20 chưa làm và M5 chưa thoát. |

## Thuật ngữ

| Từ | Nghĩa |
|---|---|
| Task | Một phần việc thành đúng 1 PR. ID: M5-L<n>, trong tài liệu viết tắt L<n> |
| Closing task | Task làm xong phần còn lại của một FR hoặc GAP trong milestone |
| Wave | Nhóm task chạy song song được |
| Gate | Việc ngoài code phải có người duyệt; ID G1…G11 (mục 4) |
| SRS deviation | BRD làm khác SRS, chờ BA sửa SRS |
| Ack / "Đã nhận" | Nhân viên xác nhận đã thấy cảnh báo; dừng leo thang (`acknowledged`) |
| "Đã xử lý" | Nhân viên ghi kết quả xử lý báo cáo; đóng cảnh báo (`resolved`) |
| Mức | Bậc trong chuỗi leo thang: 1 người phụ trách, 2 bác sĩ trực, 3 trưởng khoa (FR-1207) |
| T | Số phút chờ ack trước khi lên mức; chưa có giá trị (OQ-032) |

## 1. Mục tiêu và tiêu chí thoát

Mục tiêu (BRD 13.2, tiêu đề dòng M5, nguyên văn): "M5 — Push + kênh dự phòng + ack/leo thang (FR-1201…FR-1207, FR-1702)".

Tiêu chí thoát (nguyên văn): "Cảnh báo "Nguy hiểm" đến được `nurse`/`doctor` nhóm điều trị qua ≥ 1 kênh (trước khi chốt nhà cung cấp: điều dưỡng trực gọi điện thủ công); ack/leo thang kiểm thử được; payload không chứa PHI".

**Quyết định phạm vi của chủ dự án (2026-12-24):**

- Gộp lát cắt triage server vào M5. `DangerAlert` phải tạo cùng giao dịch với `SymptomReport` (FR-1207), mà `apps/api` chưa có module triệu chứng, nên không có nó thì không có cảnh báo thật để ack hay leo thang.
- Duyệt capability map M5 bản 2, gồm hai đề xuất: code trước nhóm task không cần G1 khi T và lịch trực chưa chốt (C-01), và chỉ chạy bộ luật triage chưa ký ngoài production (D-19).

**Cách kiểm tiêu chí thoát:**

| # | Tiêu chí | Cần G1 | Task giữ |
|---|---|---|---|
| a | Báo cáo `danger` tạo đúng một `DangerAlert` cùng giao dịch, kể cả khi Valkey tắt trước lúc nộp. Gửi lại y hệt không tạo báo cáo hay cảnh báo thứ hai; gửi lại có sửa nội dung hoặc cho trẻ khác không bị nuốt | Không | L3, L6b |
| b | Nurse/doctor của nhóm điều trị thấy cảnh báo mở (hàng chờ, bộ đếm; âm báo chỉ trên web) khi màn đang mở và chưa khóa, kể cả khi Valkey hoặc worker tắt | Không | L7a, L8a, L8b, L9a |
| c | Quá T phút chưa ack thì lên mức kế tiếp và ghi `AlertEscalation`, kể cả khi Valkey tắt. Hai bộ quét chạy cùng lúc không leo thang hai lần | Không | L5 |
| d | Ack trên web hoặc app dừng leo thang; thiếu quyền → 403; không chuyển thẳng `open` → `resolved` | Không | L3, L7b, L8a, L9a |
| e | Người nhận bị khóa hoặc ngừng hoạt động, nhóm trống, người bệnh vừa đổi nhóm, ca trực không có người: mỗi trường hợp có test, cảnh báo không mất người nhận một cách âm thầm | Không | L4, L5 |
| f | Worker chết khi có cảnh báo mở thì lệnh chạy ngoài tiến trình báo lỗi sau ngưỡng truyền vào (giá trị thật và người nhận: G8) | Không | L11 |
| g | Mỗi người nhận của mức kế tiếp có bản ghi gửi và được giao cho cổng gửi (bản `fake` ở local) sau khi leo thang. Valkey chạy lại thì thông báo đầu tiên vẫn tới nếu cảnh báo còn mở. Sự kiện trùng hoặc đến muộn không báo lại cảnh báo đã ack | **Có** | L15, L17b |
| h | Payload và log của mọi loại thông báo không chứa dữ liệu sức khỏe, tên người bệnh hay `patientId` | **Có** | L15…L19 |
| i | `pnpm typecheck && pnpm test && pnpm lint` và `test:int` xanh | Không | mọi task |

**M5 không thoát được trước khi G1 mở.** Đạt a–f và i thì L14 ghi "xong phần mã không cần G1", không ghi là thoát M5.

**Thoát M5 chưa có nghĩa là dùng được với gia đình thật.** Push và SMS thật chờ G3–G5. Trước đó không kênh tự động nào tới được một điện thoại đang tắt app, và **máy ở khoa tự khóa sau 15 phút không thao tác thì cũng ngừng báo** (HZ-60, OQ-102). Ngoài giờ chỉ có quy trình gọi điện thủ công (G7).

**Ranh giới với milestone khác.** M1 giao outbox, relay, worker, audit. M2 giao phiên, `can()`, `scopeFilter`, OTP, `SmsSender`. M6 làm bộ luật triage có chữ ký, cache trên máy và endpoint duyệt (phần còn lại của FR-209). M5 không đổi ngưỡng triage và không đổi `packages/core/src/access.ts`: `symptom:report`, `symptom:review`, `alert:ack` đã khớp SRS 6.7.

## 2. Phạm vi theo MoSCoW

Cột MoSCoW lấy theo SRS cho tới khi OQ-076 ký. Chỉ FR Must chặn tiêu chí thoát.

| FR | Tên ngắn | MoSCoW (SRS / đề xuất) | BR | Chặn thoát | Closing task và trạng thái cuối M5 |
|---|---|---|---|---|---|
| FR-201 | Ghi báo cáo triệu chứng | Must / Must | BR-02, BR-12, BR-40, BR-50, BR-60 | Có | L10b (đóng góp L1, L6b, L10a) |
| FR-202 | Phân loại danger/caution/stable | Must / Must | BR-01, BR-10, BR-40, BR-50, BR-60, BR-71, BR-76, BR-77 | Phần M5: chạy ở server | L6b. Ngưỡng chưa ký nên FR chưa đóng (M6) |
| FR-203 | Dấu hiệu 115 / gọi khoa | Must / Must | BR-10, BR-33, BR-40, BR-50, BR-60, BR-71 | Phần M5: tách đúng nhóm 115 / gọi khoa | L10b. Chưa đóng: số trực thật chờ G9 |
| FR-204 | Báo cáo "không triệu chứng" | Must / Must | BR-10, BR-12, BR-40, BR-50, BR-60 | Có | L10b (đóng góp L6b, L7a, L8b) |
| FR-205 | Hàng chờ triage + bộ đếm | Must / Must | BR-10, BR-40, BR-50, BR-60, BR-76 | Có | L8b (đóng góp L7a, L7b, L8a) |
| FR-206 | Khung khẩn cấp trên app | Must / Must | BR-10, BR-40, BR-50, BR-60 | Phần M5: khung khẩn cấp và nút | L10b (đóng góp L10a). Chưa đóng: số trực thật chờ G9 |
| FR-209 | Severity + phiên bản bộ luật | Must / Must | BR-10, BR-16, BR-17, BR-40, BR-50, BR-60, BR-71, BR-76, BR-79 | Phần M5: lưu và tính ở server | L6b (đóng góp L6a). Chữ ký, cache, duyệt bộ luật: M6 |
| FR-1201 | Push mobile | Must / Must | BR-59, BR-83 | Phần M5: vòng đời token + cổng gửi `fake` | L18 (đóng góp L17a, L17b). Chưa đóng: chờ G3, G4 |
| FR-1202 | Web push | Should / Should | BR-59, BR-83 | Không | L8b: mức tối thiểu V1 (bộ đếm, âm báo) |
| FR-1203 | Nhắc thuốc/lịch cục bộ | Must / **Should** | BR-54, BR-55, BR-72, BR-83 | Phần M5: nhắc lịch hẹn | L13. **Chưa đóng**: nhắc thuốc chờ lát cắt đơn thuốc (C-02) |
| FR-1204 | Payload không PHI | Must / Must | BR-20, BR-59, BR-83 | Có, với các sự kiện M5 phát | L16a. Tin nhắn mới và đổi thuốc: chờ lát cắt tương ứng |
| FR-1205 | Hàng đợi gửi + outbox | Must / Must | BR-59, BR-75, BR-83 | Phần M5: trừ diễn tập staging | L17b (đóng góp L15). Diễn tập runbook chuyển hàng đợi: chờ OQ-012 |
| FR-1206 | SMS/Zalo dự phòng | Should (Must khi chốt nhà cung cấp) | BR-59, BR-70, BR-72, BR-83 | Không | L19. Chưa đóng: chờ G5 |
| FR-1207 | Ack + leo thang | Must / Must | BR-10, BR-16, BR-17, BR-40, BR-50, BR-60, BR-76, BR-79 | Có | L15 (đóng góp L2…L5, L7b, L8a, L9a, L12). Giá trị T, lịch trực thật: G2 |
| FR-1208 | Báo gia đình | Should / Should | BR-12, BR-54, BR-83 | Không | L16b: phần "khoa đã xem". Đổi/ngừng thuốc: chờ lát cắt đơn thuốc |
| FR-1702 | App nhân viên: cảnh báo + ack | Must / Must | BR-10, BR-40, BR-50, BR-60, BR-92 | Có | L9b (đóng góp L9a) |
| FR-602 | Nhắc lịch hẹn (phần M4 để lại) | Must / **Should** | BR-14, BR-55, BR-62 | Không (không thuộc dòng M5 của BRD) | L13 (cục bộ), L16a (đổi trạng thái) |

NFR áp dụng: NFR-012 (audit cả lần đọc), NFR-019 (màn hình khóa trung tính), NFR-020, NFR-021, NFR-032 (`Idempotency-Key`), NFR-033 (chỉ phần "hiện rõ chưa gửi"), NFR-035, NFR-036 (chỉ metric, chưa có ngưỡng: OQ-079), NFR-061 (lệnh kiểm; báo động tự động tới người trực IT chờ OQ-049).

## 3. Khoảng cách prototype (GAP) xử lý trong milestone

| GAP | Nội dung | Task | Trạng thái cuối M5 |
|---|---|---|---|
| GAP-01 | Một chạm "Đã xem" đưa báo cáo khỏi hàng chờ; không có ack, leo thang | L3, L5, L7b, L8a, L9a | "Đã hiện thực, chờ khoa kiểm chứng" (gắn HZ-01, HZ-43) |
| GAP-02 | App tự tính triage, không đọc kết quả server | L10b | Một phần: hiện kết quả server. Bộ luật có chữ ký + cache dời M6 |
| GAP-03 | Không có push, nhắc cục bộ, bảng câu chữ | L13, L16a, L16b, L18 | Một phần: còn nhắc thuốc, câu chữ duyệt (G6) |
| GAP-07 | Thiếu nhãn "Công cụ hỗ trợ" ở hàng chờ và kết quả triage | L8a, L9a | Màn nhân viên xong; câu chữ màn gia đình do khoa duyệt (M6) |
| GAP-11 | Gửi lỗi vẫn hiện như đã gửi | L10b | Một phần: còn hàng đợi tự gửi lại (OQ-021) |
| GAP-30 | Contract thiếu `severity`, `reasons`, `callNow`, `rulesetVersion`, `Idempotency-Key`, giờ thiết bị | L1, L6b | Đóng |
| GAP-28 | Màn chạy trên tài khoản mẫu sau khi đăng nhập thật | L8a, L9a, L10a | Một phần: chỉ các màn M5 nối API |
| GAP-39 (mới) | Ảnh và cân nặng trong form báo cáo không có đường gửi lên server | L10b ẩn hai mục này | Còn mở |

**Phát hiện khi soạn BRD và khi review:**

- Màn hồ sơ trên app nhân viên (`apps/mobile/src/app/staff/patients/[id].tsx`) và phần lớn trang `apps/web/app/doctor/patients/[id]/page.tsx` còn đọc mock. Mở hồ sơ từ một cảnh báo thật sẽ ra dữ liệu mẫu. Vì vậy màn chi tiết cảnh báo phải tự đủ thông tin và không dẫn sang màn mock (D-17).
- Sau khi đăng nhập OTP thật, app người chăm sóc vẫn chạy bằng tài khoản mẫu `u1` (`apps/mobile/src/lib/realSession.ts:17`), nên người bệnh, tuổi và quyền trên form báo cáo là của tài khoản mẫu. Nối API mà không sửa chỗ này sẽ gửi báo cáo sai hồ sơ (L10a, HZ-71).
- Dòng "Dữ liệu mẫu, chưa nối API" phủ mọi màn sau đăng nhập thật; cảnh báo thật nằm dưới dòng đó dễ bị bỏ qua (L8a, L9a).

## 4. Câu hỏi mở và gate

Các câu dưới đây chỉ được trích, không trả lời ở tài liệu này.

| Gate | OQ | Nội dung | Chủ sở hữu | Chặn |
|---|---|---|---|---|
| G1 | OQ-003 | Khoa đánh giá HZ-48…HZ-53. Miễn tạm trước đây chỉ áp dụng cho consumer merge trước M5 | Trưởng khoa | Đưa L15…L19 lên `main`, nên chặn L20. Vào `develop` trước G1 theo quyết định chủ dự án 2026-12-25 |
| G2 | OQ-032 | T tạm, lịch trực tạm, chủ sở hữu ngoài giờ, hành vi khi hết chuỗi | Khoa + BGĐ | Dùng leo thang ngoài môi trường dev |
| G3 | OQ-031 | Đánh giá chuyển dữ liệu xuyên biên giới cho Expo Push, FCM, APNs | Pháp chế | Bật bản gửi Expo |
| G4 | OQ-061 | Tài khoản đẩy đứng tên BV, `extra.eas.projectId` | CNTT BV | Kiểm push trên máy thật, đóng FR-1201 |
| G5 | OQ-006 | Nhà cung cấp SMS | CNTT BV + pháp chế | SMS thật, đóng FR-1206 |
| G6 | OQ-071 | Câu chữ thông báo | PO + pháp chế | Câu chữ thật; trước đó dùng câu chung của FR-1204 |
| G7 | OQ-032 | Quy trình gọi điện thủ công: khi chưa có kênh thật, khi hệ thống cảnh báo hỏng, khi màn hình khoa khóa ngoài giờ, khi không số nào của gia đình liên lạc được, và khi lịch hẹn đổi mà push chưa bật (HZ-66) | Khoa + BGĐ | Dùng với gia đình thật |
| G8 | OQ-081 | Ngưỡng mất nhịp tim, người nhận báo động kỹ thuật | CNTT BV | Bật kênh thật (tiêu chí f kiểm bằng ngưỡng thử) |
| G9 | OQ-051, OQ-032, OQ-042 | Số trực thật (app đang để số giả `028 0000 0000`); câu "Khoa sẽ xem trong ngày"; câu khi gửi lỗi | Khoa | Dùng với gia đình thật |
| G10 | OQ-033 | Bật `onCall`, hoặc chỉ xếp trực trong nhóm của người bệnh | Khoa | Bật cờ `onCall` |
| G11 | OQ-026 | Căn cứ xử lý báo cáo của người chưa đồng ý; đánh giá pháp lý kèm theo | Pháp chế | Dùng với gia đình thật |

OQ khác liên quan, không chặn code:

| OQ | Nội dung | Chủ sở hữu | Giá trị tạm trong M5 |
|---|---|---|---|
| OQ-034 | Quên thuốc chống thải ghép | Khoa | Không làm ở M5; `quenThuoc` vẫn là Nguy hiểm theo luật hiện tại |
| OQ-035 | Vòng đời báo cáo `stable`/`caution`, kể cả báo cáo Cần chú ý không ai mở | Khoa | Nhân viên đóng tay; hiện tuổi báo cáo (L8b) |
| OQ-078 | Khóa tài khoản do bị phá | PO + CNTT BV | Khóa tự động không xóa push token (D-27) |
| OQ-080 | Hạn lưu dữ liệu, nay gồm các bảng M5 | Pháp chế + CNTT BV | Báo cáo và cảnh báo là hồ sơ y khoa, không tự xóa; thông báo, token, mã chống trùng là dữ liệu vận hành, chờ hạn |
| OQ-041, OQ-042 | Các điểm triage còn mở; ghi chú kèm "không có triệu chứng" có vào hàng chờ không | Khoa | Không đổi luật; có dòng nhắc trên form (L10b) |
| OQ-079 | Ngân sách độ trễ đến thông báo đầu tiên | Khoa | Đo, không đặt ngưỡng |
| OQ-089 (2) | `stoolColor` là `null` làm mọi báo cáo thành Nguy hiểm | Khoa | Triage chạy trên body đã validate, không chạy lại từ dòng DB (D-20) |
| OQ-106 (mới) | Mức leo thang không có ai nhận được thì chờ hết T hay lên mức ngay | Khoa | Lên mức ngay (D-12) |
| OQ-098 (mới) | Kết quả nào được đóng cảnh báo; đã nhận nhưng lâu không xử lý, bấm nhầm, hoặc người nhận hết ca thì làm gì | Khoa | "Không liên lạc được" không đóng; hiện tuổi và cờ khi người nhận không còn phụ trách (D-14, L8b) |
| OQ-099 (mới) | Server không có bộ luật đang hiệu lực thì xử lý báo cáo thế nào | Khoa | Lưu, xếp ngay sau Nguy hiểm, **không leo thang** (D-19) |
| OQ-100 (mới) | Phiên nhân viên hết hạn có xóa push token không | PO + khoa | Không xóa (D-27) |
| OQ-101 (mới) | Nhắc lịch hẹn trước bao lâu | PO + khoa | Cấu hình, mặc định 24 giờ, nhãn "chưa duyệt" (D-31) |
| OQ-102 (mới) | Màn hình nhân viên đã khóa có cần một tín hiệu không chứa dữ liệu người bệnh khi có cảnh báo mới không | Khoa + PO | Không có; màn khóa nói rõ đang không nhận cảnh báo |
| OQ-103 (mới) | Thứ tự trong cùng một mức; mức độ hiển thị của người bệnh có nhiều báo cáo | Khoa | D-22 |
| OQ-104 (mới) | Mức 1 báo cả nhóm điều trị hay chỉ người phụ trách | Khoa | Cả nhóm (D-11) |
| OQ-105 (mới) | Người vào bằng break-glass có được ack không; nhiều báo cáo Nguy hiểm của cùng một trẻ có gộp thông báo không | Khoa | Được, theo SRS 6.7; không gộp |

## 5. An toàn lâm sàng

M5 là đường an toàn người bệnh. Tài liệu này không đặt T, lịch trực, ngưỡng triage hay câu chữ lâm sàng.

**Quy tắc áp cho mọi task:**

1. **Thiếu cấu hình không được tắt đường an toàn.** Thiếu T, lịch trực hay bộ luật: API vẫn nhận báo cáo, vẫn tạo cảnh báo khi phân loại được, và hiện rõ phần chưa cấu hình. **Ngoại lệ phải biết:** không có bộ luật thì không phân loại được, nên báo cáo có dấu hiệu nặng cũng không có cảnh báo hay leo thang, chỉ nằm trên hàng chờ (HZ-70). Chặn nằm ở bước kiểm trước triển khai (L11), không ở lúc khởi động.
2. **Nhân viên phải thấy được trước khi gia đình gửi được.** L10b phụ thuộc L8b và L9b, và đường gửi thật nằm sau cờ D-33, vì thứ tự merge không bảo đảm thứ tự cài app và triển khai.
3. **Trạng thái lâm sàng chỉ đổi bằng lệnh đồng bộ.** Consumer không tạo, ack hay đóng cảnh báo (ADR-017 mục 5).
4. **"Đã leo thang" khác "đã gửi".** Ghi riêng, để nhật ký không trông như đã báo khi chưa kênh nào gửi.
5. **Không từ chối báo cáo vì lý do phụ:** đồng hồ thiết bị sai, thiếu đồng ý, gửi quá nhiều lần.
6. **Không trấn an quá điều hệ thống biết.** "Đã gửi" nghĩa là server đã lưu; chỉ nói khoa đã xem khi có người đã ack hoặc xử lý.

| Task | Logic an toàn | Hazard |
|---|---|---|
| L2, L3 | Máy trạng thái cảnh báo; tạo cùng giao dịch; ack | HZ-01, HZ-49 |
| L4, L5 | Người nhận từng mức; đồng hồ leo thang; hết chuỗi | HZ-43, HZ-44, HZ-53, HZ-57, HZ-58, HZ-67 |
| L6a, L6b, L7a, L7b | Triage server; chống trùng; báo cáo sau không che cảnh báo trước; đóng cảnh báo | HZ-01, HZ-13, HZ-24, HZ-29, HZ-33, HZ-59, HZ-68, HZ-70, HZ-71 |
| L8a, L8b, L9a, L9b | Hiển thị cảnh báo; tách "Đã nhận" và "Đã xử lý"; báo khi màn ngừng cập nhật | HZ-01, HZ-22, HZ-52, HZ-60, HZ-68 |
| L10a, L10b | Đúng hồ sơ; kết quả server; trạng thái gửi; hướng dẫn khi mất mạng | HZ-02, HZ-03, HZ-38, HZ-39, HZ-40, HZ-42, HZ-45, HZ-59, HZ-69, HZ-71 |
| L11 | Phát hiện worker chết | HZ-52 |
| L12 | Quyền tạm thời đúng người bệnh, thu hồi đồng bộ | HZ-44, HZ-51 |
| L13 | Nhắc lịch không gửi nhầm hồ sơ | HZ-34, HZ-66 |
| L15…L19 | Giao thông báo, trùng, muộn, payload | HZ-36, HZ-48, HZ-49, HZ-50, HZ-66 |

Hazard mới đã ghi vào HAZARD-LOG cùng lần ghi tài liệu này, mức "Chờ đánh giá", trạng thái "Mở (đề xuất, chờ khoa)":

| Hazard | Mối nguy |
|---|---|
| HZ-67 | Cảnh báo lên một mức không có ai nhận được, hoặc chưa cấu hình T/lịch trực, mà không ai biết |
| HZ-68 | Cảnh báo đã nhận nhưng không ai xử lý tiếp, hoặc bị đóng khi chưa liên lạc được gia đình |
| HZ-69 | Gia đình gửi báo cáo thật trong khi nhân viên còn xem dữ liệu mẫu |
| HZ-70 | Không có bộ luật đang hiệu lực: báo cáo có dấu hiệu nặng không sinh cảnh báo |
| HZ-71 | Báo cáo mới bị coi là gửi lại báo cáo cũ, hoặc vào nhầm hồ sơ của trẻ khác |

**Ký duyệt.** Task chạm logic an toàn merge với ghi chú "ký duyệt chờ khoa"; chữ ký của Trưởng khoa hoặc người được ủy quyền là gate trước UAT M7. Riêng L15…L19 phải có G1 trước khi lên `main` (chủ dự án cho vào `develop` trước, 2026-12-25). Không task nào đóng GAP gắn hazard hay đổi trạng thái hazard.

## 6. Quyết định đề xuất

Chủ dự án duyệt cả bảng một lần, chỉ sửa dòng không đồng ý. Dòng kỹ thuật: tech lead xem. Dòng ghi "chờ" chỉ là giá trị tạm.

| ID | Vấn đề | Mặc định đề xuất | Ai quyết |
|---|---|---|---|
| D-01 | ID task | `M5-L<n>`, thêm chữ khi tách (L6a, L6b) | Tech lead |
| D-02 | Module api | `triage`, `alerts`, `notifications`; bảng theo ADR-017 mục 7. Chiều gọi: `triage` → `alerts` → `access`, `patients`, `identity` | Tech lead |
| D-03 | Endpoint và quyền | Bảng dưới mục này | Tech lead |
| D-04 | Xử lý báo cáo khi cảnh báo còn `open` | 409 `INVALID_TRANSITION`; phải ack trước (SRS 4.1e). Ack gửi lặp trả lại kết quả đầu, không ghi đè người ack | Tech lead |
| D-05 | Mã trả về khi nộp báo cáo | 200 theo SRS FR-201 và 5.2; sửa contract đang ghi 201 (C-04) | Tech lead |
| D-06 | Chống gửi trùng | `Idempotency-Key` bắt buộc; duy nhất theo (người gửi, người bệnh, key, mã băm nội dung). Gửi lại y hệt → trả báo cáo đã lưu. **Cùng key nhưng khác nội dung hoặc khác người bệnh → lưu thành báo cáo mới**, không trả kết quả cũ, không báo lỗi. Kiểm quyền trước khi trả kết quả đã lưu. App tạo key mới mỗi khi nội dung hoặc người bệnh đổi | Tech lead |
| D-07 | Mốc thời gian | `at` trong body là giờ thiết bị lúc bấm gửi lần đầu; `receivedAt` là giờ DB. Leo thang và thời gian chờ tính từ `receivedAt`. `at` lệch vẫn nhận báo cáo | Tech lead |
| D-08 | Nơi lưu T và lịch trực | Bảng `escalation_policies` có phiên bản, nạp bằng script nhận file JSON. Script bắt buộc mã nhân viên của người chạy và lý do, ghi audit; chỉ nhận người trực là `doctor`/`head` đang hoạt động. Không dùng env, không có màn quản trị ở M5 | Tech lead; giá trị: khoa + BGĐ |
| D-09 | Chưa có policy | Cảnh báo vẫn tạo và hiện, `escalateAt` trống, `policyConfigured: false`, tính vào nhóm "không có đồng hồ". Khi nạp policy, cảnh báo đang mở nhận hạn = lúc nạp + T | Khoa (đề xuất, chờ OQ-032) |
| D-10 | Bộ quét | Chu kỳ theo SRS 6.8; `FOR UPDATE SKIP LOCKED`; giờ DB; vòng lặp riêng, không chờ relay hay Valkey. Hạn kế tiếp = giờ DB lúc lên mức + T, không cộng dồn từ hạn cũ. Mỗi lần quét đi qua chuỗi nhiều nhất một vòng | Tech lead |
| D-11 | Người nhận | Mức 1: mọi nurse/doctor `active` của nhóm điều trị, `doctorId` hiển thị là người phụ trách (có thể trống). Mức 2: người trong lịch trực tại thời điểm đó. Mức 3: `head`. Tìm lại mỗi lần lên mức | Khoa (đề xuất, chờ OQ-104) |
| D-12 | Mức không có ai nhận được | Ghi lý do, lên mức kế tiếp ngay; kiểm cả mức 1 ngay lúc tạo cảnh báo. "Nhận được" = `active`, không bị khóa, có `alert:ack` trên người bệnh đó; khi cờ `onCall` bật thì người trực ngoài nhóm được xét như đã có grant. Mức cuối trống thì theo D-13 | Khoa (đề xuất, chờ OQ-106) |
| D-13 | Hết chuỗi không ai ack | Lặp mỗi T phút ở mức cao nhất còn người nhận được, gắn cờ "cần gọi điện" và giữ cờ tới khi ack | Khoa + BGĐ (đề xuất, chờ OQ-032) |
| D-14 | Kết quả xử lý | `daGoiGiaDinh`, `huongDanDenVien` đóng cảnh báo; `khongLienLacDuoc` ghi lại nhưng giữ `acknowledged`. Danh sách lấy từ HZ-01. Mọi người có `symptom:review` trong phạm vi đều xử lý được, không chỉ người đã ack | Khoa (đề xuất, chờ OQ-098) |
| D-15 | Ghi nhận lên mức và gửi | `alert_escalations` ghi mỗi lần lên mức và mỗi lần gửi theo kênh, phân biệt được hai loại; `notifications` ghi kết quả gửi qua facade `alerts` | Tech lead |
| D-16 | Cập nhật màn nhân viên | Polling nền với `X-Activity: passive`, chu kỳ là cấu hình; hiện giờ cập nhật cuối, báo rõ khi mất kết nối | Tech lead |
| D-17 | Màn chi tiết cảnh báo | Tự đủ từ `GET /v1/alerts/:id`: họ tên, ngày sinh, mã hồ sơ, nội dung báo cáo, lý do phân loại, các báo cáo khác chưa xử lý của cùng người bệnh, **người gửi báo cáo** (tên, quan hệ, số điện thoại), liên hệ khẩn cấp, lịch sử leo thang. Chỉ giải mã đúng các số này, mỗi lần mở ghi audit. Không có số thì nói rõ. Không dẫn sang màn hồ sơ còn mock khi chạy API thật | Tech lead |
| D-18 | Âm báo | Chỉ web. Trình duyệt chặn âm thanh khi chưa có thao tác nên màn hiện "âm báo đang tắt" kèm nút bật. App nhân viên dùng bộ đếm trên tab, không có âm | Tech lead |
| D-19 | Bộ luật triage | `triage()` mang một hằng phiên bản; bảng `triage_rulesets` lưu bản tương ứng ở trạng thái `draft`, nhãn "tạm, chưa duyệt". Ngoài production dùng bản đó. **Production không triển khai khi chưa có bản `active` khớp phiên bản mã** (L11). Nếu vẫn lỡ chạy: lưu báo cáo với `severity` trống, xếp sau `danger` và trước `caution`, app hiện hướng dẫn an toàn tĩnh. **Báo cáo `severity` trống không tạo `DangerAlert` nên không leo thang** (HZ-70) | Chủ dự án (đã duyệt phần ngoài production); khoa (OQ-099) |
| D-20 | Đầu vào triage | Chạy đúng một lần trên body đã validate; không tính lại từ dòng DB; không sửa luật trong `triage()` | Tech lead |
| D-21 | Đồng ý | Endpoint báo cáo không kiểm đồng ý (HZ-59); người chưa đồng ý vẫn mở được form từ màn đồng ý. Căn cứ xử lý do pháp chế xác định (G11) | Pháp chế (chờ OQ-026) |
| D-22 | Thứ tự và mức độ hiển thị | Mức của người bệnh = mức nặng nhất trong các báo cáo chưa xử lý (HZ-24). Trong cùng một mức, ca chờ lâu nhất lên trước | Khoa (đề xuất, chờ OQ-103) |
| D-23 | Grant `onCall` | Thuộc module `access`, có `alertId`; `alerts` cấp cùng giao dịch lên mức 2, thu hồi cùng giao dịch khi `resolved`; hết hạn khi hết ca trực nếu chưa đóng. Quyền như grant break-glass vì M5 không đổi `access.ts`. Cờ `ONCALL_GRANT_ENABLED` mặc định tắt | Khoa (đề xuất, chờ OQ-033) |
| D-24 | Sự kiện | `alert.raised.v1`, `alert.escalated.v1`, `symptom.reviewed.v1`; payload chỉ id, mức, trạng thái | Tech lead |
| D-25 | Consumer cảnh báo và sự kiện muộn | Kiểm "cảnh báo còn `open`", không so `aggregateVersion`; chống trùng theo (lần lên mức, người nhận). Khác ADR-017 mục 8 (C-09) | Tech lead |
| D-26 | Thông báo in-app | Nhân viên: hàng chờ và danh sách cảnh báo là kênh in-app, đọc đồng bộ; không có hộp thông báo riêng. Gia đình: bảng `notifications` + hộp thông báo | Tech lead |
| D-27 | Vòng đời push token | Token gắn với phiên. Xóa **trong cùng giao dịch** khi: đăng xuất, đổi tài khoản, khóa thủ công, ngừng hoạt động, phát hiện refresh dùng lại; hoặc khi `DeviceNotRegistered` hay quá tuổi tối đa (cấu hình). **Không xóa** khi phiên chạm trần 12 giờ hoặc khi khóa tự động do sai mật khẩu, để kẻ phá không tắt được push của người trực (HZ-53, OQ-078). Đăng xuất lúc mất mạng: app thử gỡ lại tới khi được | PO + khoa (đề xuất, chờ OQ-100) |
| D-28 | Cổng gửi push và SMS | `PUSH_PROVIDER` mặc định `fake`; `expo` chỉ bật sau G3. App cũng không xin Expo push token khi cờ phía app chưa bật, vì chính việc xin token đã gửi dữ liệu ra ngoài. SMS giữ `SMS_PROVIDER` hiện có | Tech lead; bật: G3, G5 |
| D-29 | Câu chữ thông báo | Một bảng duy nhất trong `packages/core`, dùng câu chung của FR-1204; hàm dựng câu không nhận tham số lâm sàng. Id trong push là id ngẫu nhiên của thông báo, riêng từng người nhận; không dùng `alertId`, `reportId`, `patientId`. SMS là câu cố định, không link, không tên, không id | PO + pháp chế (G6) |
| D-30 | Giám sát worker | Worker ghi nhịp tim vào DB (bảng của `platform`); lệnh `ops:alert-health` chỉ đọc DB, trả mã lỗi khi: nhịp tim quá hạn; có cảnh báo quá hạn, không có đồng hồ hoặc đã hết chuỗi; có báo cáo chưa phân loại; outbox trễ hoặc DLQ có job. Ngưỡng là tham số bắt buộc. Ai chạy và báo cho ai: G8 | CNTT BV (OQ-081, OQ-049) |
| D-31 | Nhắc lịch hẹn | Đặt cho mọi hồ sơ có liên kết `active`; đồng bộ lại mỗi khi mở app; hủy khi lịch đổi trạng thái, đăng xuất, đổi tài khoản, mất liên kết. Máy tắt app không biết lịch vừa hủy, nên câu nhắc luôn dặn mở app xem lại. Khoảng nhắc trước là cấu hình | PO + khoa (OQ-101) |
| D-32 | Dependency mới | `expo-notifications` (L13), `expo-server-sdk` (L17b): có trong TECH-STACK, chưa cài | Chủ dự án duyệt cùng bảng này |
| D-33 | Mở đường gửi báo cáo thật | Cờ server `SYMPTOM_REPORTING_ENABLED`, mặc định tắt ngoài dev/test. Khi tắt, app nói rõ chưa gửi được qua app và hiện nút gọi. Chỉ bật khi web và app nhân viên bản có L8b, L9b đã triển khai (HZ-69); L11 kiểm | Chủ dự án |
| D-34 | Chống lạm dụng | Không bao giờ từ chối hay làm chậm báo cáo. Số SMS cho mỗi cảnh báo có trần cấu hình; nhiều báo cáo bất thường từ một tài khoản thì hiện cờ cho nhân viên. Có gộp thông báo của cùng một trẻ không: chờ khoa | Tech lead; khoa (OQ-105) |

**Quyền từng endpoint (D-03).** Mọi endpoint lọc theo phạm vi trong câu SQL; ngoài phạm vi → 404 (OQ-083); admin và caregiver → 403 trừ chỗ ghi khác.

| Endpoint | Quyền | Ghi chú |
|---|---|---|
| `POST /v1/patients/:id/symptoms` | `symptom:report` | Caregiver liên kết `full`; `view` → 403 |
| `GET /v1/patients/:id/symptoms` | `record:read` | Lịch sử báo cáo, gồm `noSymptoms` (FR-204). Caregiver có liên kết `active` xem được |
| `GET /v1/symptom-reports` | `symptom:review` | Hàng chờ |
| `POST /v1/symptom-reports/:id/review` | `symptom:review` | Kèm kết quả (D-14) |
| `GET /v1/alerts`, `GET /v1/alerts/summary` | `alert:ack` | `summary` và chi tiết do `triage` phục vụ (cần nội dung báo cáo). Mở danh sách ghi audit; lần polling không ghi (đề xuất, chờ CNTT BV) |
| `GET /v1/alerts/:id` | `alert:ack` | Mỗi lần mở ghi audit |
| `POST /v1/alerts/:id/ack` | `alert:ack` | Qua break-glass vẫn được theo SRS 6.7; có nên cho không: OQ-105 |

## 7. Task

Quy ước chung cho mọi task:

- Contract trước (`packages/contracts`), OpenAPI sinh lại; endpoint mới có `@RequirePerm` và test HTTP đủ vai trò (nurse, doctor, head, caregiver `full`, caregiver `view`, admin, không token, ngoài phạm vi).
- Test hai phía biên T với đồng hồ giả; test tự đặt T, không dùng giá trị nào làm "mặc định của khoa".
- Audit `ok` cùng giao dịch, `denied` giao dịch riêng; mức leo thang ghi ở `reason` (`level:2`) vì `detail` không nhận trường tự do. Log không PHI, không token, không số điện thoại.
- Web và mobile chưa có bộ chạy test UI: luật hiển thị đặt trong `packages/core` có test, phần còn lại kiểm tay và ghi kết quả trong PR.
- Màn mới: vùng chạm ≥ 44 px, trình đọc màn hình đọc được cảnh báo mới, có trạng thái rỗng, lỗi, đang tải (NFR-020, NFR-021). Chế độ demo (mock) vẫn chạy.
- Dữ liệu tổng hợp; không đọc `client-docs/`.
- Task ở mục 5 cập nhật cột biện pháp của dòng HZ tương ứng và ghi "ký duyệt chờ khoa".
- Kiểm: `pnpm typecheck && pnpm test && pnpm lint`, thêm `pnpm --filter @liver-care/api test:int` khi chạm api.

### Nhóm A: không cần G1

### L1: Contract báo cáo triệu chứng, hàng chờ, cảnh báo và sự kiện
- FR: đóng góp FR-201, FR-204, FR-205, FR-209, FR-1207; GAP-30
- Tiêu chí chấp nhận: Given D-03…D-07, D-14, D-17, Then có schema zod + route OpenAPI cho mọi endpoint của D-03. Body nộp báo cáo thêm `at` (schema hiện `.strict()` nên thiếu là bị 400); header `Idempotency-Key` bắt buộc; phản hồi 200 thêm `severity` (cho phép `null`), `reasons`, `callNow`, `rulesetVersion`, `receivedAt`. `summary` có số cảnh báo mở, quá hạn, không có đồng hồ, hết chuỗi, đã nhận chưa xử lý, số báo cáo chưa phân loại và `policyConfigured`; "quá hạn" = `open` và đã chờ quá T kể từ `receivedAt`. Ba sự kiện của D-24 từ chối trường thừa. Payload mẫu của SRS 5.2 cho kết quả đúng. Danh sách sự kiện trong test "HZ-01 anchor" cập nhật kèm ghi chú review.
- Phụ thuộc: không
- Vùng: contracts

### L2: Máy trạng thái cảnh báo và tính hạn leo thang trong `packages/core`
- FR: đóng góp FR-1207
- Tiêu chí chấp nhận: Given SRS 4.1e, Then có hàm thuần cho mọi cặp trạng thái × hành động (ack, xử lý, lên mức) trả cho phép hoặc lý do từ chối; hàm tính mức và hạn kế tiếp theo D-10, D-12, D-13, nhận T từ ngoài. Test đủ ma trận; 1 giây trước và đúng hạn; policy nạp muộn hoặc worker dừng lâu chỉ lên một mức, không dồn; chuỗi trống hoàn toàn vẫn dừng được.
- Phụ thuộc: không
- Vùng: core

### L3: Module `alerts`: bảng, tạo, đọc, ack, đóng
- FR: đóng góp FR-1207; GAP-01
- Tiêu chí chấp nhận: Given `alerts.raise(tx, …)`, Then thêm một `DangerAlert` (có cột `version`) và sự kiện `alert.raised.v1` trong giao dịch của người gọi; unique theo `reportId`; rollback thì không còn cảnh báo lẫn sự kiện. `alerts.resolve(tx, …)` chỉ nhận cảnh báo `acknowledged`. Ack ghi người và giờ DB, audit; hai người ack cùng lúc thì chỉ người đầu được ghi. Danh sách theo D-03; facade cho phần cảnh báo của chi tiết và `summary`.
- Phụ thuộc: L1, L2
- Vùng: api

### L4: Chính sách leo thang và tìm người nhận
- FR: đóng góp FR-1207
- Tiêu chí chấp nhận: Given script nạp policy (D-08), Then file sai cấu trúc, người trực không hợp lệ hoặc thiếu người chạy bị từ chối; mỗi lần nạp tạo phiên bản mới. `raise` đặt `escalateAt` ngay khi đã có policy. Hàm tìm người nhận theo D-11, D-12, đọc qua facade `patients`, `access`, `identity` (thêm facade cho `head` đang hoạt động và trạng thái khóa). Test từng trường hợp của tiêu chí e.
- Phụ thuộc: L3
- Vùng: api

### L5: Bộ quét leo thang trong worker
- FR: đóng góp FR-1207; NFR-035
- Tiêu chí chấp nhận: Given cảnh báo `open` tới hạn, Then lên mức, ghi `alert_escalations`, phát `alert.escalated.v1` và audit trong một giao dịch. Tắt Valkey khi cảnh báo đang mở, và khởi động worker khi Valkey tắt: vẫn leo thang đúng hạn, kể cả khi vòng relay đang treo; `docker-compose.yml` không còn bắt worker chờ Valkey khỏe. Hai bộ quét song song: mỗi hạn chỉ lên một mức. Ack trước lúc quét: không lên mức. Mức trống, hết chuỗi, nạp policy muộn: theo D-09, D-12, D-13.
- Phụ thuộc: L4
- Vùng: api (worker), infra

### L6a: Module `triage`: bảng, phiên bản bộ luật và phân loại
- FR: đóng góp FR-202, FR-209
- Tiêu chí chấp nhận: Given D-19, D-20, Then có bảng `symptom_reports`, `triage_rulesets`, seed bản `draft` và báo cáo tổng hợp; hàm phân loại chọn bộ luật theo môi trường; bản `active` không khớp phiên bản mã bị coi là không có bộ luật. Bảng sự thật SRS 6.4 chạy đủ.
- Phụ thuộc: L1
- Vùng: core, api

### L6b: Nhận báo cáo triệu chứng
- FR: FR-202 (phần M5), FR-209 (phần M5); đóng góp FR-201, FR-204; GAP-30 (đóng)
- Tiêu chí chấp nhận: Given caregiver liên kết `full`, When nộp, Then lưu `severity`, `reasons`, `callNow`, `rulesetVersion`; `danger` gọi `alerts.raise(tx)` cùng giao dịch. Tắt Valkey trước khi nộp: báo cáo và cảnh báo vẫn có ngay sau commit. Chống trùng theo D-06, có test cho: gửi lại y hệt, hai request song song, **cùng key thêm "khó thở" → báo cáo mới và cảnh báo mới**, cùng key khác người bệnh, liên kết bị thu hồi rồi gửi lại → từ chối. Chưa có đồng ý hoặc `at` lệch: vẫn nhận. Đổi bộ luật không đổi mức của báo cáo cũ. Cờ D-33 tắt → 503 và không lưu.
- Phụ thuộc: L3, L6a
- Vùng: api

### L7a: Hàng chờ, bộ đếm và lịch sử báo cáo
- FR: đóng góp FR-204, FR-205, FR-1207
- Tiêu chí chấp nhận: Given báo cáo chưa xử lý trong phạm vi, Then `GET /v1/alerts/:id` (D-17) và `GET /v1/alerts/summary` ghép dữ liệu `triage` với facade `alerts`; hàng chờ xếp `danger`, "chưa phân loại", `caution`, `stable`, trong mỗi mức theo D-22; `noSymptoms` không vào hàng chờ và bộ đếm nhưng có trong lịch sử của hồ sơ; bộ đếm đọc thẳng từ bảng và khớp danh sách; báo cáo ổn định gửi sau không hạ mức của người bệnh.
- Phụ thuộc: L6b
- Vùng: api

### L7b: Xử lý báo cáo và đóng cảnh báo
- FR: đóng góp FR-205, FR-1207
- Tiêu chí chấp nhận: When xử lý kèm kết quả, Then báo cáo `reviewed`, cảnh báo `resolved` cùng giao dịch, phát `symptom.reviewed.v1`; cảnh báo còn `open` → 409; `khongLienLacDuoc` giữ cả hai ở trạng thái mở. Script KPI in số gộp: thời gian đến ack, tỉ lệ ack trong T; không in id hay tên.
- Phụ thuộc: L6b
- Vùng: api

### L8a: Web: hàng chờ, bộ đếm, "Đã nhận" và "Đã xử lý"
- FR: đóng góp FR-205, FR-1207; GAP-01, GAP-07, GAP-28
- Tiêu chí chấp nhận: Given đăng nhập thật, Then `/doctor` và bộ đếm trên `Shell` đọc API; khối còn mock trên trang này (hội chẩn, tài liệu chờ) ẩn hoặc ghi rõ là dữ liệu mẫu; dòng "Dữ liệu mẫu, chưa nối API" không còn phủ lên cảnh báo thật. "Đã nhận" và "Đã xử lý" tách riêng, bước sau bắt chọn kết quả. Hai người ack cùng lúc: người sau thấy ai đã nhận. Ack lỗi thì trả lại trạng thái cũ và nói rõ. "Chưa phân loại" hiện riêng, không trông như ổn định. Nhãn "Công cụ hỗ trợ — bác sĩ quyết định cuối cùng".
- Phụ thuộc: L5, L7a, L7b
- Vùng: core, web

### L8b: Web: chi tiết cảnh báo, banner, âm báo, mất cập nhật
- FR: FR-205 (đóng), FR-1202 (mức tối thiểu); đóng góp FR-204
- Tiêu chí chấp nhận: Given D-16…D-18, Then chi tiết đủ mục của D-17; hiện mức, thời gian chờ, người phụ trách, tuổi của cảnh báo đã nhận chưa xử lý, cờ "cần gọi điện", cờ khi người đã ack không còn hoạt động hoặc không còn quyền; banner khi có cảnh báo quá hạn hoặc chưa cấu hình; trang hồ sơ có mục "Báo cáo trên hệ thống" đọc lịch sử thật. Báo cáo `caution` chưa ai mở hiện tuổi. **Khi phiên khóa do idle, màn khóa nói rõ đang không nhận cảnh báo**; mở khóa thì tải lại ngay. Kiểm tay ở 1440, 1024, 390 px và khi worker tắt.
- Phụ thuộc: L8a
- Vùng: web

### L9a: App nhân viên: danh sách, bộ đếm và ack
- FR: đóng góp FR-1702; GAP-01, GAP-07, GAP-28
- Tiêu chí chấp nhận: Given đăng nhập nhân viên thật, Then tab "Cảnh báo" có bộ đếm và cùng dữ liệu, cùng hành động với L8a; dòng "Dữ liệu mẫu" không phủ lên tab này; ack từ app dừng leo thang và hiện trên web.
- Phụ thuộc: L8a
- Vùng: mobile

### L9b: App nhân viên: chi tiết và khóa màn
- FR: FR-1702 (đóng)
- Tiêu chí chấp nhận: Then chi tiết theo D-17, gọi được bằng một chạm; không mở sang hồ sơ mock; khóa idle nói rõ đang không nhận cảnh báo và mở khóa thì tải lại; dữ liệu lâm sàng không lưu bền xuống máy (NFR-019).
- Phụ thuộc: L8b, L9a
- Vùng: mobile

### L10a: App người chăm sóc: đúng hồ sơ thật và màn khẩn cấp
- FR: đóng góp FR-201, FR-203, FR-206; GAP-28
- Tiêu chí chấp nhận: Given đăng nhập OTP thật, Then form lấy người bệnh từ `GET /v1/me/records` và `GET /v1/patients/:id`, không lấy từ tài khoản mẫu; có nhiều hồ sơ thì phải chọn, không tự chọn hồ sơ đầu; tên và ngày sinh hiện trên form và màn kết quả; bản trẻ em/người lớn và mức liên kết theo dữ liệu thật. Test hai trẻ: báo cáo vào đúng hồ sơ. Màn "Khi khẩn cấp" hiện đủ dấu hiệu, ghi rõ nhóm áp dụng, kể cả khi chưa tải được hồ sơ; người chỉ có quyền xem cũng thấy hướng dẫn 115.
- Phụ thuộc: L6b
- Vùng: core, mobile

### L10b: App người chăm sóc: gửi báo cáo và trạng thái gửi
- FR: FR-201, FR-204 (đóng); FR-203, FR-206 (phần M5); GAP-02, GAP-11
- Tiêu chí chấp nhận:
  - Chỉ hiện mức do server trả. Dấu hiệu 115 → hướng dẫn gọi 115; `callNow` → gọi khoa ngay; `danger` hiện khung khẩn cấp kèm nút mở màn "Khi khẩn cấp"; `caution`, `stable` không hiện khung. `severity` trống → hướng dẫn an toàn tĩnh.
  - Trạng thái gửi: 200 → "đã gửi tới hệ thống, chưa có người xem"; 4xx, 401, 503 do cờ D-33 → "chưa gửi được, khoa CHƯA nhận"; mất mạng, hết 15 giây, 5xx khác → "chưa rõ đã gửi được chưa", gửi lại theo D-06. Chỉ ghi "khoa đã xem" khi báo cáo đã được ack hoặc xử lý.
  - Mọi trạng thái chưa thành công: giữ nội dung, hiện dấu hiệu 115 và nút gọi khoa một chạm. Nội dung chỉ giữ trong bộ nhớ, theo đúng tài khoản và người bệnh; đăng xuất hay tắt app là mất, app nói trước điều này.
  - Không dùng câu "Khoa sẽ xem trong ngày" và "Khoa đọc mọi báo cáo" cho tới khi khoa duyệt (G9). Ghi chú kèm "không có triệu chứng" có dòng nhắc: ghi chú không được phân loại, dấu hiệu nặng thì chọn ở trên hoặc gọi khoa.
  - Nút đính kèm ảnh và ô cân nặng ẩn khi chạy API thật, vì server chưa nhận (GAP-39).
  - Người chưa đồng ý vẫn mở và gửi được form từ màn đồng ý (D-21).
- Phụ thuộc: L7a, L8b, L9b, L10a
- Vùng: core, mobile

### L11: Giám sát worker và kiểm trước triển khai
- FR: NFR-061 (phần M5); đóng góp FR-1207
- Tiêu chí chấp nhận: Given D-30, Then dừng worker khi có cảnh báo mở → lệnh trả mã lỗi sau ngưỡng truyền vào; worker chạy lại → leo thang bù và lệnh trả 0; mỗi điều kiện của D-30 có một test. Đầu ra không có dữ liệu lâm sàng hay id người bệnh. Lệnh kiểm trước triển khai trả mã lỗi khi: thiếu policy, thiếu bộ luật `active` khớp mã, số trực còn là số giả, hoặc cờ D-33 bật mà chưa xác nhận bản web/app nhân viên. Hai lệnh và bảng nhịp tim ghi vào DEPLOYMENT và ADR-017 mục 7.
- Phụ thuộc: L5, L6b
- Vùng: api (worker, script), docs

### L12: Grant `onCall` sau cờ
- FR: đóng góp FR-1207 (đề xuất, OQ-033)
- Tiêu chí chấp nhận: Given cờ bật và cảnh báo lên mức 2, Then người trực ngoài nhóm mở được và ack được đúng người bệnh đó, người bệnh khác → 404; `resolved` hoặc hết ca → request kế tiếp mất quyền; ca sau nhận grant riêng; audit cấp và thu hồi. View phạm vi, `me.ts`, `can()` ↔ `scopeFilter` có test đối chiếu; giới hạn break-glass theo ngày và danh sách rà soát không tính `onCall`; `POST /v1/appointments/:aid/video-token` có test với `onCall`. Cờ tắt: hành vi như trước.
- Phụ thuộc: L5, L7b
- Vùng: api

### L13: Nhắc lịch hẹn cục bộ
- FR: FR-1203 (phần lịch hẹn), FR-602 (phần nhắc cục bộ); GAP-03
- Tiêu chí chấp nhận: Given D-31, Then chế độ máy bay vẫn nhắc; câu nhắc không có tên người bệnh, loại khám hay chẩn đoán; hàm quyết định đặt/hủy trong `packages/core` có test cho: nhiều trẻ, lịch hủy, đổi giờ, mốc nhắc đã qua, đổi tài khoản, mất liên kết. App chỉ hỏi quyền thông báo sau khi giải thích, dùng chung một lần hỏi với push (L18); từ chối thì nói rõ không có nhắc, bật lại trong cài đặt thì tự đặt lại. Kiểm tay trên Android và iOS, hoặc ghi rõ máy nào chưa kiểm.
- Phụ thuộc: chủ dự án duyệt `expo-notifications` (D-32)
- Vùng: core, mobile

### L14: Kiểm phần không cần G1
- FR: kiểm lại FR-201…FR-206, FR-1207, FR-1702
- Tiêu chí chấp nhận: Given mọi task L1…L13 đã merge, Then tiêu chí a–f và i chạy lại trên `main`; kiểm tay cả vòng: gia đình gửi trên app → web và app nhân viên thấy → ack → xử lý, lặp lại khi Valkey tắt và khi worker tắt. Ghi kết quả vào mục 11, ghi "xong phần mã không cần G1". Cập nhật `tasks/plan.md`, HAZARD-LOG, PROTOTYPE-GAPS.
- Phụ thuộc: L1…L13
- Vùng: docs, api (test)

### Nhóm B: chỉ lên `main` sau G1

### L15: Module `notifications`: thông báo cảnh báo cho từng người nhận
- FR: FR-1207 (đóng phần mã); đóng góp FR-1205; NFR-036 (metric)
- Tiêu chí chấp nhận: Given `alert.raised.v1` hoặc `alert.escalated.v1`, Then mỗi người nhận của lần lên mức đó có đúng một bản ghi gửi; giao trùng không tạo thêm, nhưng lần lặp mức cuối (D-13) thì có. Ack trước khi consumer chạy → bỏ qua và ghi audit. Valkey tắt, cảnh báo lên mức 2, Valkey chạy lại: mức 1 vẫn được báo nếu cảnh báo còn mở. `FLUSHALL` sau relay rồi phát lại: mỗi người một bản ghi. Payload sai schema vào DLQ và không chặn sự kiện sau. **Lần triển khai đầu: quét một lần các cảnh báo đang mở**, vì sự kiện của nhóm A đã được đánh dấu đã phát khi chưa có consumer. Lệnh thống kê in độ trễ từ `receivedAt` tới lần gửi đầu tiên. Sửa ADR-017 mục 7 và mục 8 (C-05, C-09).
- Phụ thuộc: L5, L7b; **G1**
- Vùng: contracts, api, docs

### L16a: Bảng câu chữ và consumer các sự kiện khác
- FR: FR-1204 (đóng với sự kiện M5 phát), FR-1208 (phần "khoa đã xem"), FR-602 (phần thông báo)
- Tiêu chí chấp nhận: Given `symptom.reviewed.v1`, `appointment.statusChanged.v1`, `lab.approved.v1`, `document.scanned.v1` (tệp nhiễm), Then đúng người nhận: người gửi báo cáo, bên còn lại của lịch hẹn, caregiver có liên kết `active`, người tải tệp. Liên kết không còn hiệu lực lúc gửi → không gửi. Sự kiện cũ hơn một tuổi tối đa cấu hình được bị bỏ qua, để `ops:replay` không gửi lại chuyện cũ. Test quét mọi loại thông báo và log theo tiêu chí h.
- Phụ thuộc: L15
- Vùng: core, api

### L16b: Hộp thông báo trên app người chăm sóc
- FR: FR-1208; GAP-03
- Tiêu chí chấp nhận: Then nút chuông mở hộp thông báo thay cho màn tin nhắn; bấm vào mới tải chi tiết qua API; chỉ thấy thông báo của mình; hết liên kết thì không mở được chi tiết.
- Phụ thuộc: L10b, L13, L16a
- Vùng: contracts, api, mobile

### L17a: Vòng đời push token
- FR: đóng góp FR-1201
- Tiêu chí chấp nhận: Given D-27, Then mỗi lý do xóa và mỗi lý do **không** xóa (trần 12 giờ, khóa tự động) có test; thiết bị đổi tài khoản thì token chuyển chủ, tài khoản cũ không còn nhận; đăng xuất muộn không xóa token của lần đăng nhập sau. Token không xuất hiện trong log hay audit. Khi có luồng thu hồi liên kết người thân thì nối vào đây; hiện api chưa có luồng đó.
- Phụ thuộc: L15
- Vùng: contracts, api

### L17b: Cổng gửi push
- FR: FR-1205 (đóng, trừ diễn tập staging); đóng góp FR-1201, FR-1204
- Tiêu chí chấp nhận: Then cổng có bản `fake` và bản Expo theo lô ≤ 100, xử lý ticket, receipt, `DeviceNotRegistered`; kết quả ghi theo D-15. Payload theo D-29. Bản Expo test với server giả, không gọi ra ngoài; `PUSH_PROVIDER=expo` bị từ chối cho tới khi cấu hình xác nhận G3.
- Phụ thuộc: L17a; chủ dự án duyệt `expo-server-sdk` (D-32)
- Vùng: api

### L18: Đăng ký và nhận push trên mobile
- FR: FR-1201 (phần M5)
- Tiêu chí chấp nhận: Given cờ phía app bật (sau G3), Then app đăng ký token sau đăng nhập và gỡ khi đăng xuất, kể cả lúc mất mạng (D-27); cờ tắt thì không gọi Expo. Bấm thông báo khi app khóa: mở khóa rồi mới vào đúng màn. Từ chối quyền: app nhân viên nói rõ "máy này không nhận cảnh báo". Kiểm trên máy thật chờ G3, G4; ghi rõ chưa kiểm.
- Phụ thuộc: L9b, L13, L16b, L17b
- Vùng: mobile

### L19: SMS dự phòng
- FR: FR-1206 (phần M5)
- Tiêu chí chấp nhận: Given cảnh báo quá T chưa ack, kể cả khi push báo đã giao, hoặc người nhận không có push dùng được, Then gửi SMS cho **nurse/doctor của nhóm điều trị** (FR-1206 bắt buộc) và người nhận của mức mới, ghi kênh `sms` (D-15); bộ quét kích hoạt, worker gửi; trần số SMS theo D-34. Không có số hoặc gửi lỗi: ghi lại và hiện trên chi tiết cảnh báo ở web và app. Đã ack: không gửi. Số điện thoại lấy qua facade mới của `identity`, không vào log, sự kiện hay audit. Caregiver nhận xác nhận trong app theo FR-1206.
- Phụ thuộc: L8b, L9b, L16b, L17b
- Vùng: api, web, mobile

### L20: Kiểm tiêu chí thoát M5
- FR: kiểm lại mọi FR ở mục 2
- Tiêu chí chấp nhận: Given mọi task đã merge và G1 có bằng chứng ghi trong OQ-003, Then chạy lại a–i trên `main`, ghi kết quả vào mục 11; cập nhật `tasks/plan.md`, PROTOTYPE-GAPS, HAZARD-LOG (chỉ cột biện pháp), OPEN-QUESTIONS; liệt kê FR chưa đóng kèm gate và chủ sở hữu.
- Phụ thuộc: L14…L19
- Vùng: docs, api (test)

### Nhóm C: giảm rủi ro HZ-48…HZ-53

Chủ dự án duyệt 2026-12-24. R0…R4 và R7 không cần G1; R5, R6 đi cùng nhóm B. Con số và câu chữ lâm sàng là đề xuất, chờ khoa (OQ-108, OQ-071).

| Task | Việc | FR/NFR | HZ | Phụ thuộc |
|---|---|---|---|---|
| R0 | Ghi yêu cầu, mối nguy mới và câu hỏi mở trước khi code | FR-206, FR-1203, NFR-061 | HZ-72…HZ-75 | |
| R1a | Màn kết quả: quá mốc chờ thì nói "chưa thấy khoa nhận" kèm đúng hướng dẫn 115 / gọi khoa, kể cả khi mất mạng | FR-203, FR-206 | HZ-48, HZ-50, HZ-52, HZ-53, HZ-70 | R0 |
| R1b | Dải báo trên mọi màn của gia đình, xét mọi hồ sơ liên kết | FR-206 | như R1a, HZ-71 | R1a |
| R2 | Lời nhắc đặt sẵn trên điện thoại ngay lúc bấm gửi | FR-1203 | HZ-48, HZ-50, HZ-52 | R1a |
| R3 | Hai worker: khóa của máy đã chết tự nhả, nhịp tim theo từng bản | NFR-034, NFR-035 | HZ-52 | |
| R4 | `GET /health/alerts` để máy khác theo dõi | NFR-061 | HZ-50, HZ-52 | R3 |
| R5 | Đưa nhóm B theo `develop` và ADR-019 | | | nhóm B |
| R6 | Nhà cung cấp push/SMS hỏng thì `/health/alerts` báo | NFR-061 | HZ-50 | R4, R5 |
| R7 | Phiếu để khoa đánh giá từng mối nguy HZ-48…HZ-53 | | HZ-48…HZ-53 | R0 |

HZ-51 không có biện pháp mới ở đây. Chưa làm, chờ quyết định: SMS cùng lúc với push ngay lần báo đầu (OQ-105; FR-1206 chưa cho phép) và khóa tài khoản không cắt phiên đang trực (OQ-078; FR-1008).

## 8. Thứ tự và song song

| Wave | Task | Ghi chú |
|---|---|---|
| 1 | L1 ∥ L2 ∥ L13 | contracts; core; mobile |
| 2 | L3 ∥ L6a | `alerts`; `triage` |
| 3 | L4 ∥ L6b | `alerts`; `triage` |
| 4 | L5 ∥ L7a ∥ L10a | worker; `triage`; mobile |
| 5 | L7b | sửa `triage`, dùng facade `alerts` |
| 6 | L8a ∥ L11 ∥ L12 | web; script; `access` |
| 7 | L8b ∥ L9a | web; app nhân viên |
| 8 | L9b | app nhân viên |
| 9 | L10b | app người chăm sóc |
| 10 | L14 | **Checkpoint: xong phần không cần G1** |
| 11 | L15 | Cần G1. Nếu G1 mở sớm thì chạy được ngay sau wave 5 |
| 12 | L16a ∥ L17a | |
| 13 | L16b ∥ L17b | |
| 14 | L18 ∥ L19 | |
| 15 | L20 | Kiểm thoát |

Mốc quyết định ngày thoát M5 nhiều khả năng là G1, không phải code.

Quy ước file chung:

- Migration: sau rebase, xóa migration của task mình rồi chạy lại `drizzle-kit generate`.
- `openapi.json` sinh lại; `src/index.ts`, `src/events/index.ts`, `app.module.ts`, `consumers.ts` chỉ thêm dòng.
- `worker.ts`: L5 thêm bộ quét, L11 thêm nhịp tim, tuần tự theo wave.
- Chỉ L12 sửa `modules/access/schema.ts` và `me.ts`.
- `app/patient/index.tsx` và luồng đăng xuất trên mobile: L13 → L10b → L16b → L18, tuần tự.
- Mock `packages/core/src/api.ts` giữ nguyên cho chế độ demo.

## 9. Ngoài phạm vi, giả định và rủi ro

Ngoài phạm vi:

| Việc | Vì sao | Chủ sở hữu / nơi làm |
|---|---|---|
| Nhắc thuốc (FR-1203), báo đổi/ngừng thuốc (FR-1208) | Server chưa có module đơn thuốc | Lát cắt đơn thuốc; chưa có mốc và người làm, PO xếp lịch |
| Thông báo tin nhắn mới | Server chưa có module tin nhắn | Lát cắt tin nhắn; chưa có mốc và người làm, PO xếp lịch |
| Bộ luật có chữ ký + cache offline, tham số hóa ngưỡng, endpoint duyệt | Cần bản khoa ký | M6 |
| Hàng đợi báo cáo offline tự gửi lại (NFR-033) | Should; phạm vi chờ OQ-021 | Sau OQ-021 |
| Gửi ảnh triệu chứng, cân nặng (GAP-39) | Server chưa có đường nhận | PO xếp lịch |
| Hộp thông báo riêng cho nhân viên | Cảnh báo đã có danh sách; lịch hẹn và tệp nhiễm hiện ở màn sẵn có | Sau M5 |
| Màn quản lý thiết bị nhận push | Khóa thủ công hoặc ngừng hoạt động đã xóa token | PO xếp lịch |
| Màn quản trị T và lịch trực | SRS 6.7 chưa có quyền cho việc này | PO + BA |
| Web Push, Zalo ZNS | Should; chờ nhà cung cấp | Sau M5 |
| Giá trị xét nghiệm nguy hiểm sinh cảnh báo (HZ-16) | Chưa có danh sách | Khoa (OQ-041) |
| Hồ sơ người bệnh thật trên app nhân viên (FR-1701) | Sau M5 theo MoSCoW | Sau M5 |

Giả định: SRS và code được đọc ở `main` `3eb2412`; chưa chạy thử `expo-notifications` hay `expo-server-sdk` với Expo SDK 58.

SRS deviation cần BA xử lý:

- FR-1207: mức không có ai nhận được lên ngay, không chờ T (D-12, OQ-106); mức 1 báo cả nhóm thay vì chỉ "người phụ trách" (D-11, OQ-104).
- FR-1207, FR-205: báo cáo `severity` trống nằm trên hàng chờ nhưng không có `DangerAlert` (D-19, OQ-099).
- FR-209: ngoài production chạy bộ luật chưa duyệt; production có thể có báo cáo `severity` trống (D-19, OQ-099).
- Mô hình dữ liệu mục 4: thêm kết quả xử lý của báo cáo (D-14), phân biệt lên mức và gửi trong `AlertEscalation` (D-15).
- FR-1206: `AlertEscalation` ghi qua facade `alerts` (D-15).

Rủi ro:

| Rủi ro | Hệ quả | Cách xử lý |
|---|---|---|
| G1 chưa có ngày | Nhóm B và thoát M5 đứng lại | Gửi khoa bộ HZ-48…HZ-53 ngay từ wave 1; nhóm A vẫn chạy |
| T và lịch trực chưa có | Leo thang chỉ chạy ở dev | Policy nạp sau, không sửa code (D-08, D-09) |
| App bản mới bớt hướng dẫn khi mất mạng so với prototype (đang tự tính triage) | Gia đình chỉ thấy hướng dẫn chung | Khoa chấp nhận trước khi dùng thật (HZ-40, HZ-45); bản đầy đủ ở M6 |
| Cảnh báo giả làm nhân viên bỏ qua (HZ-29) | Bỏ sót ca thật | Chống trùng (D-06); đo tỉ lệ ack; luật do khoa sửa ở M6 |
| Một người phát triển (OQ-001) | 27 task gần như tuần tự | Nhóm A tự đứng được; dừng ở L14 vẫn có giá trị |
| Màn hình khoa khóa ngoài giờ khi chưa có push thật | Cảnh báo đêm không ai nghe | G7 phải có trước khi dùng thật; khoa trả lời OQ-102 |

## 10. Sổ mâu thuẫn nguồn

| ID | Mâu thuẫn | Nguồn | Xử lý |
|---|---|---|---|
| C-01 | BRD yêu cầu chốt T + lịch trực tạm trước khi bắt đầu M5 | BRD 13.2; OQ-032 | Chủ dự án cho code nhóm A trước (2026-12-24); T không có mặc định; G2 vẫn chặn dùng ngoài dev |
| C-02 | FR-1203 là Must và thuộc dòng M5, nhưng nhắc thuốc cần đơn thuốc trên server | BRD 13.2; SRS FR-1203 | Chỉ làm nhắc lịch; FR-1203 giữ mở; ghi vào `tasks/plan.md` |
| C-03 | Dòng M5 không có FR-201…FR-209, nhưng FR-1207 cần báo cáo thật | BRD 13.2 | Gộp theo quyết định chủ dự án 2026-12-24, không sửa MoSCoW |
| C-04 | SRS ghi nộp báo cáo trả 200; contract hiện trả 201 | SRS FR-201, 5.2; `symptom-report.route.ts` | Theo SRS: đổi contract sang 200 ở L1 (D-05); chưa có endpoint nào dùng 201 |
| C-05 | SRS gọi bảng `notifications`; ADR-017 ghi `notification_log` | SRS mục 4; ARCHITECTURE ADR-017 mục 7 | Dùng `notifications` (D-26); L15 sửa bảng ADR-017 |
| C-06 | GAP-02 ghi bộ luật có chữ ký + cache ở M5; bản khoa ký ở M6 | PROTOTYPE-GAPS | Dời cả hai về M6; GAP-02 đã sửa |
| C-07 | GAP-30 ghi "cùng thời gian M3" nhưng M3 không làm | PROTOTYPE-GAPS; M3-BRD D19 | L1, L6b; GAP-30 đã sửa |
| C-08 | SRS 4.1e bắt qua `acknowledged`; prototype đóng báo cáo bằng một chạm | SRS 4.1e; GAP-01 | D-04 |
| C-09 | ADR-017 mục 8 bắt consumer bỏ sự kiện có `aggregateVersion` cũ; làm vậy thì cảnh báo lên mức lúc Valkey tắt sẽ mất thông báo đầu tiên | ARCHITECTURE ADR-017 mục 8 | Consumer cảnh báo kiểm "còn `open`" (D-25); L15 sửa ADR |
| C-10 | Map đã duyệt xếp báo cáo chưa phân loại lên đầu hàng chờ; FR-205 bắt `danger` luôn trước | `spec/capability-map-m5.md` Q6; SRS FR-205 | Theo SRS: `danger` trước, chưa phân loại ngay sau (D-19) |

## 11. Kết quả kiểm thoát

**Phần không cần G1 (L14, 2026-12-24): xong phần mã, đã merge vào `develop`. Đây chưa phải thoát M5.** Tiêu chí a–f và i đã chạy lại trên bản merge với `develop`; còn phải chạy lại trên `main` khi chủ repo đưa lên `main`.

| # | Kết quả | Bằng chứng |
|---|---|---|
| a | Đạt | `triage-submit.test.mjs`, `alerts.test.mjs` (chạy với Valkey không kết nối được); chạy tay cả vòng khi Valkey tắt |
| b | Đạt | Web và app nhân viên trên API thật; web tự thấy báo cáo mới sau tối đa một lần hỏi (30 giây khi chạy thật); chạy tay khi Valkey tắt và khi worker tắt |
| c | Đạt | `alerts-sweep.test.mjs`; chạy tay: worker tắt rồi bật lại, cảnh báo quá hạn lên mức |
| d | Đạt | `alerts.test.mjs`, `triage-review.test.mjs`, `authz-matrix.test.mjs`; chạy tay trên web và app |
| e | Đạt | `alerts-sweep.test.mjs`, `alerts-policy.test.mjs` |
| f | Đạt | `alert-health.test.mjs`; chạy tay: worker tắt khi có cảnh báo quá hạn → mã thoát 1, worker chạy lại → 0 |
| g, h | Có mã và test trên `develop`, **chưa tính là đạt**: chờ G1 và L20 | xem "Nhóm B" bên dưới |
| i | Đạt | `typecheck`, `test`, `lint` xanh; `test:int` 512 test xanh trên bản merge |

Chạy tay (2026-12-24, dữ liệu tổng hợp, máy phát triển): web ở 1440 px và 500 px; app nhân viên và app gia đình bằng bản Expo web ở 500 px, không phải trên điện thoại. Gồm: tài khoản hai trẻ, người chỉ xem, người chưa đồng ý, gửi lại sau khi mất mạng, tắt API, chế độ demo.

**Nhóm C, phần không cần G1 (R0…R4, R7, 2026-12-24): xong phần mã.**

| Task | Bằng chứng |
|---|---|
| R1a, R1b | `report-send.test.ts`, `triage-read.test.mjs`; chạy tay trên Expo web với API thật: mất mạng quá mốc, mất mạng ngay sau khi gửi, hai trẻ, khoa đã nhận, quá 24 giờ, dấu hiệu 115 mới gửi khi còn báo cáo gọi khoa cũ |
| R2 | `report-send.test.ts` (giờ máy sai một giờ, gửi lại, đổi tài khoản, đã xử lý). **Chưa chạy trên điện thoại thật**: Expo web không có thông báo cục bộ |
| R3 | `relay.test.mjs`, `alerts-sweep.test.mjs`, `alert-health.test.mjs`; diễn tập hai container worker: tắt một bản, cảnh báo quá hạn vẫn lên mức |
| R4 | `alert-health.test.mjs`, `platform.test.mjs`; diễn tập: đủ hai bản 200, còn một bản 503, không còn bản nào 503 |
| R7 | [PHIEU-DANH-GIA-M5](../../04-quality/PHIEU-DANH-GIA-M5.md), chưa gửi khoa |

Review mã nhóm C một lượt: 8 lỗi (1 nặng: gửi báo cáo trước khi đồng ý thì không có lời nhắc mà app không nói); 7 lỗi đã sửa, 1 lỗi ghi thành giới hạn (cảnh báo đã hết chuỗi mà lượt nhắc lại bị lỗi thì `/health/alerts` không thấy, `ops:alert-health` vẫn báo).

**Chưa kiểm:** điện thoại Android và iOS thật (nhắc lịch hẹn, nút gọi, khóa màn); âm báo trên máy ở khoa; màn hình 390 px và 1024 px; T và lịch trực thật; số trực thật (G9); câu chữ chờ khoa duyệt (G9).

**Nhóm B (L15…L19, R5, R6): xong phần mã, vào `develop` ngày 2026-12-25 theo quyết định chủ dự án, trước G1. Khoa chưa đánh giá HZ-48…HZ-53; chưa lên `main` trước khi có G1.** `test:int` 591 test xanh trên bản ghép với `develop`. SMS cảnh báo đi qua port `MessageSender` chung và không bao giờ đi Zalo ZNS, vì ZNS có thể nhận tin mà không giao được.

| # | Bằng chứng | Còn thiếu |
|---|---|---|
| g | `notifications-alerts.test.mjs`, `push-send.test.mjs`, `sms-fallback.test.mjs`: mỗi người nhận một bản ghi gửi; phát lại không báo hai lần; đã nhận thì không gửi; Valkey tắt vẫn tạo và gửi | Push và SMS thật (G3, G4, G5) |
| h | `notifications-other.test.mjs`, `push-send.test.mjs`, `notification-text.test.ts`: mọi loại thông báo ra ngoài cùng một câu và một id ngẫu nhiên; không tên, `patientId`, token hay số điện thoại trong payload, log, audit | Câu chữ thật (G6) |

**Review mã:** mỗi phần một lượt, người soát độc lập với người viết: L1…L5, L6a…L7b, L8…L13 (12 lỗi), L15…L19 (12 lỗi); mọi lỗi được xác nhận đã sửa và chạy lại test. Lỗi nặng nhất: `.gitignore` chặn trang chi tiết báo cáo trên web nên trang không nằm trong git; đã sửa.

**R5, R6 (2026-12-24): xong phần mã.** R5: nhóm B theo ADR-019, `check-vendors` không thêm dòng nào. R6: `alert-health.test.mjs`. Review (2026-12-24, người soát độc lập): R5 không lỗi; R6 có 5 lỗ hổng làm giám sát báo ổn sai hoặc chậm dần, đã sửa và có test. Còn chờ chủ dự án: có cần cách khai "cố ý chưa bật push" cho production trước G3 không.

**L20 chưa làm:** chờ G1, rồi chạy lại a–i trên `main`.

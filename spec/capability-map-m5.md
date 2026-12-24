# Capability Map: M5 — Cảnh báo Nguy hiểm, thông báo và leo thang

Trạng thái: **đã duyệt (chủ dự án, 2026-12-24)**; BRD milestone: [M5-BRD](../docs/01-requirements/milestones/M5-BRD.md). Ngày: 2026-12-24. Bản 2: sửa sau review kiến trúc và an toàn lâm sàng (mục 9).

Nguồn: BRD 13.2 (dòng M5), SRS 3.2.2 (FR-201…FR-206, FR-209), 3.2.12 (FR-1201…FR-1208), FR-1702, 4 (mô hình dữ
liệu), 4.1e (máy trạng thái `DangerAlert`), 6.8; ARCHITECTURE ADR-012, ADR-013, ADR-017; HAZARD-LOG; PROTOTYPE-GAPS;
OPEN-QUESTIONS; `tasks/plan.md` mục M5. Hiện trạng code: nhánh `main` tại `2bbbdf8`.

## 1. Mục tiêu và tiêu chí thoát

Báo cáo triệu chứng xếp Nguy hiểm luôn tạo một cảnh báo mà nhân viên thấy được, có đồng hồ leo thang và có dấu vết ai đã
nhận. Khi hàng đợi hỏng, cảnh báo vẫn được tạo, vẫn hiện trên web và app nhân viên, và vẫn leo thang; riêng push và SMS
dừng tới khi hàng đợi chạy lại.

| #   | Tiêu chí thoát                                                                                                                                                                      | Cần G1? |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| a   | Báo cáo `danger` tạo đúng một `DangerAlert` cùng giao dịch, kể cả khi Valkey tắt trước lúc nộp; gửi lại cùng `Idempotency-Key` không tạo báo cáo hay cảnh báo thứ hai               | Không   |
| b   | Nurse/doctor của nhóm điều trị thấy cảnh báo mở (hàng chờ, bộ đếm, âm báo) trên web và app nhân viên, kể cả khi Valkey hoặc worker tắt                                              | Không   |
| c   | Quá T phút chưa ack thì lên mức kế tiếp và ghi `AlertEscalation`, kể cả khi Valkey tắt; hai bộ quét chạy cùng lúc không leo thang hai lần; test hai phía biên T với đồng hồ giả     | Không   |
| d   | Ack trên web hoặc app dừng leo thang; thiếu quyền bị từ chối; không chuyển thẳng `open` → `resolved`                                                                                | Không   |
| e   | Người nhận bị khóa, ngừng hoạt động, nhóm trống, người bệnh vừa đổi nhóm, ca trực không có người: mỗi trường hợp có test và không làm cảnh báo mất người nhận một cách âm thầm      | Không   |
| f   | Worker chết khi có cảnh báo mở thì công cụ ngoài tiến trình phát hiện trong ngưỡng OQ-081                                                                                           | Không   |
| g   | Mức kế tiếp thật sự nhận thông báo sau khi leo thang; Valkey chạy lại thì thông báo đầu tiên vẫn tới nếu cảnh báo còn mở; sự kiện trùng hoặc đến muộn không báo lại cảnh báo đã ack | **Có**  |
| h   | Payload và log của mọi loại thông báo không chứa dữ liệu sức khỏe, tên người bệnh hay `patientId`                                                                                   | **Có**  |
| i   | `pnpm typecheck && pnpm test && pnpm lint` và `test:int` xanh                                                                                                                       | Không   |

Vì g và h cần `m5-notify`, **M5 không thể thoát trước khi khoa đánh giá xong G1**. Đạt a–f và i mà chưa có G1 thì ghi là
"xong phần mã không cần G1", không ghi là thoát M5.

Đạt đủ bảng trên vẫn chưa có kênh nào tới được một điện thoại đang tắt app: push và SMS thật chờ G3–G5. Tới lúc đó FR-1201
và FR-1206 còn mở, và quy trình gọi điện thủ công (G7) là kênh duy nhất ngoài giờ.

## 2. Phát hiện làm đổi phạm vi

BRD ghi M5 phụ thuộc M2, nhưng `DangerAlert` phải tạo cùng giao dịch với `SymptomReport`, mà **`apps/api` chưa có module
triệu chứng/triage**: mới có contract `POST /patients/{id}/symptoms`, và contract đó còn thiếu `severity`, `reasons`,
`callNow`, `rulesetVersion`, `Idempotency-Key`, thời điểm trên thiết bị (GAP-30). Hàng chờ `/doctor`, `/staff` và màn gửi
báo cáo đều chạy mock. Vì vậy map này gộp lát cắt triage server vào M5, giống cách M4 đã gộp lịch hẹn.

Đơn thuốc và tin nhắn cũng chưa có module trên server, nên phần thông báo phụ thuộc chúng được hoãn (mục 5).

## 3. Capability map

| Module id      | Trách nhiệm                                                                                                                                                                                                                                                                                                                                                                  | FR / GAP / HZ                                                                                        | Phụ thuộc                                |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `m5-alerts`    | Module `alerts`: ba bảng theo ADR-017, facade `raise(tx)`, ack, đóng, máy trạng thái 4.1e, bộ quét `escalateAt` an toàn khi chạy nhiều bản, audit. T và lịch trực nằm trong `escalation_policies` có phiên bản, nạp bằng script. Tìm người nhận **tại lúc leo thang** từ facade `patients`, `access`, `identity` (gồm cả `head`). KPI thời gian đến ack và tỉ lệ ack trong T | FR-1207; HZ-01, HZ-43, HZ-44, HZ-49, HZ-53, HZ-58                                                    | M2                                       |
| `m5-triage`    | Module `triage`: bổ sung contract GAP-30, lưu báo cáo, chạy `triage()` trên body đã validate, lưu `severity` + `rulesetVersion`, gọi `alerts.raise(tx)` khi `danger`; chống gửi trùng; hàng chờ; đánh dấu đã xử lý kèm kết quả. Endpoint không kiểm đồng ý (có test). Báo cáo ổn định đến sau không che cảnh báo đang mở                                                     | FR-201…FR-205, FR-209 (một phần), NFR-032; GAP-01, GAP-30; HZ-01, HZ-13, HZ-24, HZ-29, HZ-59; OQ-089 | `m5-alerts`                              |
| `m5-staff-ui`  | Web `/doctor` và app `/staff`: hàng chờ, bộ đếm, âm báo **đọc thẳng từ `alerts`/`triage`, không qua sự kiện**; tách "Đã nhận" và "Đã xử lý"; mức leo thang, thời gian chờ, người phụ trách; cảnh báo đã nhận nhưng chưa xử lý kèm tuổi; banner khi có cảnh báo quá hạn hoặc chưa cấu hình T; nhãn "Công cụ hỗ trợ"                                                           | FR-205, FR-1702, FR-1202 (mức tối thiểu); GAP-01, GAP-07; HZ-22, HZ-52, HZ-60                        | `m5-triage`                              |
| `m5-family-ui` | App người chăm sóc: gửi báo cáo lên API, hiện kết quả của server; ba trạng thái gửi rõ ràng (đã nhận, chưa gửi được, chưa rõ — kiểm lại); offline hoặc gửi lỗi vẫn hiện dấu hiệu gọi 115 và nút gọi khoa. Lỗi lưu cân nặng không báo thành lỗi gửi báo cáo                                                                                                                   | FR-201, FR-203, FR-206, FR-209; GAP-02 (một phần), GAP-11 (một phần); HZ-03, HZ-38, HZ-40, HZ-45     | `m5-triage`; **merge sau `m5-staff-ui`** |
| `m5-watchdog`  | Nhịp tim worker và bộ quét ghi DB; lệnh kiểm chạy ngoài tiến trình trả mã lỗi khi mất nhịp tim hoặc có cảnh báo quá `escalateAt`                                                                                                                                                                                                                                             | HZ-52, NFR-061; OQ-081                                                                               | `m5-alerts`                              |
| `m5-oncall`    | Grant `onCall` thuộc module `access`; `alerts` cấp khi leo thang và thu hồi **cùng giao dịch** khi cảnh báo đóng; `access` không đọc ngược `alerts`. Sửa các chỗ đang giả định chỉ có `breakGlass` (view phạm vi, `me.ts`, danh sách rà soát). Sau cờ, mặc định tắt                                                                                                          | FR-1207 (đề xuất, OQ-033); HZ-44, HZ-51                                                              | `m5-alerts`                              |
| `m5-notify`    | Module `notifications`: consumer outbox, thông báo in-app cho gia đình và nhân viên, bảng câu chữ trung tính, metric NFR-036. Sự kiện: cảnh báo tạo/leo thang, khoa đã xem báo cáo, lịch hẹn đổi trạng thái, kết quả đã duyệt, tệp nhiễm. Consumer cảnh báo kiểm "còn `open`" thay vì so phiên bản                                                                           | FR-1204, FR-1205, FR-1208 (phần "khoa đã xem"), NFR-036; HZ-36, HZ-48…HZ-50, HZ-66                   | `m5-triage`, M3, M4, **G1**              |
| `m5-push`      | Đăng ký token, xóa token khi đăng xuất, thu hồi phiên, khóa tài khoản hay thu hồi liên kết; cổng gửi có bản `fake` và bản Expo; ghi kết quả gửi qua facade `alerts`                                                                                                                                                                                                          | FR-1201                                                                                              | `m5-notify`                              |
| `m5-sms`       | SMS khi push không khả dụng hoặc quá T phút chưa ack; bộ quét của `alerts` là nơi kích hoạt (ADR-012); dùng lại `SmsSender`; số điện thoại lấy qua facade mới của `identity`; ghi kết quả gửi qua facade `alerts`                                                                                                                                                            | FR-1206 (Should)                                                                                     | `m5-push`                                |
| `m5-reminders` | Nhắc lịch hẹn cục bộ, chạy offline, câu chữ trung tính; hủy nhắc khi lịch hủy, đổi tài khoản hoặc liên kết bị thu hồi                                                                                                                                                                                                                                                        | FR-1203 (phần lịch hẹn), FR-602 (phần nhắc lịch); GAP-03; HZ-34                                      | M4                                       |
| `m5-exit`      | Kiểm tiêu chí thoát; cập nhật `tasks/plan.md`, PROTOTYPE-GAPS, HAZARD-LOG, OPEN-QUESTIONS                                                                                                                                                                                                                                                                                    | —                                                                                                    | tất cả                                   |

Thứ tự build:

```
Không cần G1:
  m5-alerts → m5-triage → m5-staff-ui → m5-family-ui
      ├─→ m5-watchdog
      └─→ m5-oncall
  m5-reminders (song song)

Chỉ merge sau G1:
  m5-notify → m5-push → m5-sms → m5-exit
```

Điểm dừng kiểm: sau `m5-triage` (tiêu chí a, c, e qua API), sau `m5-family-ui` (cả vòng gia đình → khoa → ack chạy thật),
sau `m5-sms` (g, h).

Chiều phụ thuộc: `triage` → `alerts` → `access`, `patients`, `identity`. `notifications` → `alerts`, `identity`. Không module
nào gọi ngược; việc xóa token khi phiên bị thu hồi đi bằng sự kiện từ `identity` để tránh vòng lặp.

### Quy tắc vận hành an toàn

- **Thiếu cấu hình không được tắt đường an toàn.** Thiếu T hay lịch trực: API vẫn chạy, cảnh báo vẫn được tạo và hiện trên
  hàng chờ, gắn cờ "chưa cấu hình leo thang". Việc chặn nằm ở bước kiểm trước khi triển khai lên môi trường có dữ liệu thật,
  không nằm ở lúc khởi động.
- **Mức không có ai nhận được** (ca trống, tài khoản bị khóa, người trực không có quyền với người bệnh khi `onCall` tắt): ghi
  lại lý do và lên mức kế tiếp ngay, không chờ hết T. Đề xuất, chờ khoa.
- **"Đã leo thang" khác "đã gửi".** Bộ quét ghi việc lên mức; kết quả từng kênh ghi riêng. Nhật ký không được trông như đã báo
  trong khi chưa kênh nào gửi.
- **Phiên hết 12 giờ không xóa push token**, chỉ đăng xuất hay thu hồi mới xóa. Nếu không, nhân viên trực đêm mất push giữa ca.
  Đề xuất, chờ PO + khoa.

## 4. Cổng chặn (không phải việc code)

| #   | Cổng                                                                                                                               | Chặn gì                                                         | Chủ                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------ |
| G1  | Khoa đánh giá HZ-48…HZ-53 (OQ-003). Miễn tạm trước đây chỉ áp dụng cho consumer merge **trước** M5                                 | Merge `m5-notify`, `m5-push`, `m5-sms`; do đó chặn cả `m5-exit` | Trưởng khoa        |
| G2  | Giá trị T tạm + lịch trực tạm (OQ-032); BRD yêu cầu có trước khi bắt đầu M5                                                        | Bắt đầu M5 theo BRD; dùng leo thang ngoài môi trường dev        | Khoa + BGĐ         |
| G3  | Đánh giá chuyển dữ liệu xuyên biên giới cho Expo Push, FCM, APNs (OQ-031)                                                          | Bật bản gửi Expo                                                | Pháp chế           |
| G4  | Tài khoản đẩy đứng tên BV + `extra.eas.projectId` (`app.json` chưa có)                                                             | Kiểm push trên máy thật, đóng FR-1201                           | CNTT BV            |
| G5  | Nhà cung cấp SMS (OQ-006)                                                                                                          | Gửi SMS thật, đóng FR-1206                                      | CNTT BV + pháp chế |
| G6  | Câu chữ thông báo (OQ-071)                                                                                                         | Dùng câu chữ thật; trước đó dùng câu chung trong SRS FR-1204    | PO + pháp chế      |
| G7  | Quy trình gọi điện thủ công khi chưa có push/SMS thật, và khi hệ thống cảnh báo hỏng ngoài giờ (BRD 13.2, HZ-52)                   | Dùng với gia đình thật                                          | Khoa + BGĐ         |
| G8  | Ngưỡng mất nhịp tim, người nhận báo động kỹ thuật (OQ-081)                                                                         | Đạt tiêu chí f, bật kênh thật                                   | CNTT BV            |
| G9  | Số trực thật (OQ-051; app đang để số giả `028 0000 0000`), câu "Khoa sẽ xem trong ngày" (OQ-032, HZ-03), câu khi gửi lỗi (OQ-042c) | Dùng với gia đình thật                                          | Khoa               |
| G10 | Bật `onCall` hay chỉ xếp trực trong nhóm của người bệnh (OQ-033)                                                                   | Bật cờ `onCall`                                                 | Khoa               |

Push và SMS mặc định `fake`, không gửi ra ngoài.

## 5. Ngoài phạm vi (hoãn)

- Bộ luật triage có chữ ký + cache để tạm tính offline, và endpoint duyệt bộ luật (phần còn lại của FR-209, GAP-02): đi cùng M6.
  M5 dùng đường fail-safe của SRS là hướng dẫn an toàn tĩnh. PROTOTYPE-GAPS đang ghi phần cache ở M5, cần sửa nếu map được duyệt.
  App hiện tính triage tại máy nên bản mới bớt hướng dẫn cụ thể khi mất mạng; khoa cần chấp nhận (HZ-40, HZ-45).
- Hàng đợi báo cáo offline tự gửi lại (NFR-033, Should; phạm vi chờ OQ-021): M5 báo rõ "chưa gửi được" và giữ nội dung.
- Nhắc thuốc cục bộ (FR-1203) và báo đổi/ngừng thuốc (FR-1208): chờ lát cắt đơn thuốc trên server. FR-1203 là Must trong
  SRS nên vẫn **mở** sau M5.
- Thông báo tin nhắn mới: chờ lát cắt tin nhắn.
- Màn quản trị T và lịch trực: SRS 6.7 chưa có quyền cho việc này; M5 nạp bằng script.
- Web Push qua service worker (FR-1202, Should): M5 làm mức tối thiểu SRS cho phép là bộ đếm và âm báo in-app.
- Zalo ZNS: chờ nhà cung cấp (OQ-006).
- Giá trị xét nghiệm nguy hiểm sinh cảnh báo (HZ-16): chờ khoa cấp danh sách (OQ-041). `DangerAlert` hiện chỉ gắn với báo cáo.
- Đổi ngưỡng triage, kể cả luật sốt sau Kasai (HZ-38): M5 chuyển nguyên `triage()` lên server, không sửa luật.

## 6. Ranh giới

- Luôn: contract trước trong `packages/contracts`; test HTTP theo vai trò cho mọi endpoint; test hai phía biên T; audit cùng
  giao dịch; mọi thay đổi về cảnh báo cập nhật dòng HZ tương ứng với trạng thái "chờ khoa kiểm chứng"; dữ liệu tổng hợp.
- Hỏi trước: thêm dependency (`expo-notifications`, `expo-server-sdk`: có trong TECH-STACK nhưng chưa cài); đổi
  `packages/core/src/access.ts`; bật cờ `onCall`; bật bản gửi Expo hoặc SMS thật.
- Không bao giờ: tạo hoặc đóng `DangerAlert` từ consumer; gửi cảnh báo lâm sàng vào kênh IT; đưa dữ liệu sức khỏe vào
  payload; tự chọn T, lịch trực hay ngưỡng lâm sàng; push lên `origin` khi chưa được yêu cầu.

## 7. Câu hỏi cần quyết

Chủ dự án quyết:

| #   | Câu hỏi                                       | Đề xuất                                                                                                                                                                         |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Gộp lát cắt triage server vào M5?             | Gộp. Không có nó thì không có cảnh báo thật để ack hay leo thang                                                                                                                |
| Q2  | Bắt đầu code khi G1 và G2 chưa mở (lệch BRD)? | Code trước toàn bộ nhóm "không cần G1" theo đúng thứ tự mục 3. Màn gia đình chỉ merge sau màn nhân viên. Chưa dùng với gia đình thật khi G2, G7, G9 chưa mở                     |
| Q5  | Bộ luật chưa ký thì server chạy bản nào?      | Ngoài production: luật hiện tại, ghi rõ "tạm, chưa duyệt". Production: không triển khai khi chưa có bản đã duyệt. Nếu vẫn lỡ chạy mà không có bộ luật: xem Q6, không tắt server |

Khoa quyết (đề xuất, chờ khoa; riêng Q4 cả BGĐ). Không chặn code: giá trị là cấu hình hoặc dễ đổi.

| #   | Câu hỏi                                                             | Đề xuất                                                                                           |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Q3  | Ai nhận ở mức 1?                                                    | Mọi nurse/doctor của nhóm điều trị; `doctorId` hiển thị là người phụ trách (cột này có thể trống) |
| Q4  | Hết chuỗi mà không ai ack (OQ-032)?                                 | Lặp mức cuối và hiện mục "cần gọi điện" trên hàng chờ                                             |
| Q6  | Server không có bộ luật đang hiệu lực thì xử lý báo cáo thế nào?    | Vẫn lưu, xếp đầu hàng chờ là "chưa phân loại"; gia đình thấy hướng dẫn an toàn tĩnh               |
| Q7  | Kết quả "không liên lạc được gia đình" có được đóng cảnh báo không? | Không đóng; giữ ở "đã nhận, chưa xử lý"                                                           |
| Q8  | Đã nhận nhưng lâu không xử lý thì có báo lại không?                 | M5 chỉ hiển thị tuổi cảnh báo; có báo lại hay không và sau bao lâu do khoa chọn                   |

## 8. Bước tiếp theo sau khi duyệt map

1. Sinh `docs/01-requirements/milestones/M5-BRD.md` theo khung M4-BRD; chủ dự án duyệt.
2. Viết `spec/SPEC-m5-<module>.md` theo thứ tự ở mục 3, mỗi spec duyệt riêng trước khi lập kế hoạch và code.

## 9. Thay đổi so với bản 1

- Màn nhân viên không còn chờ `m5-notify`; màn gia đình merge sau màn nhân viên. Bản 1 cho phép gia đình gửi báo cáo thật
  trong khi nhân viên vẫn thấy dữ liệu mẫu.
- Bỏ quy tắc "thiếu T hoặc bộ luật thì không khởi động": nó tắt luôn việc nhận báo cáo và tạo cảnh báo.
- Thêm xử lý mức leo thang không có người nhận, chuyển đúng chủ sở hữu grant `onCall`, tách `m5-push` khỏi `m5-notify`.
- Ghi rõ G1 chặn cả việc thoát M5. Thêm cổng G7–G10, tiêu chí e, câu hỏi Q6–Q8, và các mục bị sót: GAP-30, HZ-03, HZ-24,
  HZ-29, HZ-38, HZ-53, HZ-58, HZ-59, KPI ack, NFR-036, thông báo lịch hẹn, kết quả đã duyệt và tệp nhiễm.

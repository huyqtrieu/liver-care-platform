# Spec Delta: Sửa lỗi và dọn code trùng sau audit 2026-12-24 — V1

Status: implemented (2026-12-24; duyệt bởi chủ dự án 2026-12-24). Còn chờ: khoa ký HZ-18 (AF-02), kiểm AF-08 trên máy thật.

Nguồn: báo cáo audit toàn repo 2026-12-24 (19 mục; ký hiệu AF-01…AF-19 theo đúng số trong báo cáo). SRS FR-109,
FR-404, FR-408, FR-409, FR-901, FR-902, FR-1003, FR-1004, FR-1009, FR-1102, FR-1103, NFR-019, NFR-035; HZ-04, HZ-18,
HZ-61, HZ-62; OQ-022; GAP-28.

Đây là một đợt sửa lỗi trên hệ thống đã có, không phải nhiều tính năng mới, nên dùng một delta spec chia lô (mục 3)
thay cho capability map. Tech stack, cấu trúc thư mục và code style kế thừa `CLAUDE.md`.

## 1. Objective

Sửa 8 lỗi nặng (treo API, an toàn người bệnh, bảo mật, vận hành), 3 lỗi vừa, và gom code trùng. Người hưởng lợi: nhân
viên khoa (không duyệt nhầm, không bị kẹt), người vận hành (runbook chạy đúng), người bảo trì (một chỗ sửa).

Thành công: mọi tiêu chí ở mục 4 có test hoặc bước kiểm; các test cũ vẫn xanh; không đổi hành vi nào ngoài mục 4.

## 2. Giả định

1. Nhánh nền là `origin/feat/m3-17-exit-check` (`54e8050`, có đủ M3 + M4), **không phải `main`**. PR #8 (M4) đã merge
   vào nhánh này sau khi PR #9 (M3) merge vào `main`, nên `main` đang thiếu toàn bộ M4.
2. Chưa có dữ liệu thật ở đâu, nên migration không cần bước chuyển dữ liệu cũ phức tạp.
3. Worktree `liver-care-platform-ui` (`feat/ui-wellness`) đang có 77 file sửa chưa commit, trùng nhiều màn hình với lô D
   và E. Hai lô đó làm sau khi nhánh UI đã commit; lô A–C làm ngay được.
4. "Fix hết" gồm cả AF-02 (logic đối chiếu danh tính). Code được viết với trạng thái "đề xuất, chờ khoa ký", như
   M3.11 đã làm; không đánh dấu control đã kiểm chứng.

## 3. Chia lô và thứ tự

| Lô                       | Mục                                      | Phụ thuộc                            | Đụng tới                                                  |
| ------------------------ | ---------------------------------------- | ------------------------------------ | --------------------------------------------------------- |
| A — Dọn nền API          | AF-12, AF-13, AF-17, AF-18               | —                                    | `apps/api`, `package.json`, vài dòng `core`/`ui`/`mobile` |
| B — Lỗi API và core      | AF-01, AF-02, AF-05, AF-09, AF-10, AF-11 | A                                    | `apps/api`, `packages/core`, migration `0018`             |
| C — Tài liệu và hàng đợi | AF-03, AF-07                             | A; dùng chung migration `0018` với B | `apps/api/platform`, `labs`, worker                       |
| D — Contract + màn hình  | AF-04, AF-06, AF-08                      | B; nhánh UI đã commit                | `contracts`, `api`, `web`, `mobile`                       |
| E — Gộp giao diện trùng  | AF-14, AF-15, AF-19                      | D                                    | `ui`, `web`, `mobile`                                     |

Mỗi lô là một nhóm commit xanh, xem lại được riêng.

## 4. Hành vi mới và tiêu chí thành công

### Lô A — không đổi hành vi

- **AF-12** `common/errors.ts` giữ `invalid`, `notFound`; `platform/db.ts` export `Tx`; actor nhân viên dùng `actorOf`
  có sẵn ở `platform/audit.ts`; `inList` và regex `UUID` còn một bản.
  - Tìm trong `apps/api/src`: đúng một định nghĩa cho mỗi tên trên; không còn literal
    `{ kind: 'staff', id: me.id, name: me.name, role: me.role }`.
  - Thân lỗi HTTP không đổi: toàn bộ test hiện có xanh mà không phải sửa.
- **AF-13** Một hàm kiểm quyền + ghi `denied` + 403 dùng chung trong module `labs`, thay ba bản. `authz-matrix` và các
  test `labs-*` xanh, không sửa kỳ vọng về mã lỗi hay audit.
- **AF-17** Bỏ `ts-node`, `tsconfig-paths` (api), `expo-device`, `expo-glass-effect` (mobile). `pnpm install`,
  `pnpm api:build`, typecheck, test xanh; `npx expo-doctor` và `npx expo export --platform web` không báo thiếu gói.
- **AF-18** Xóa `apiBackground`, `api.updateDonor`, `api.setStaffActive`, `Divider`, `severityColor`.

### Lô B

- **AF-01** `nextCode`, `toReviews` chạy trên `tx` của người gọi. Pool có `connectionTimeoutMillis` = 5000 (đề xuất).
  - Test tích hợp: 20 lệnh tạo hồ sơ không kèm mã chạy song song → 20 hồ sơ, mã khác nhau, xong dưới 10 giây.
  - Test: hết kết nối thì request lỗi sau thời hạn, không treo vô hạn.
- **AF-02** `identityCheck` (đề xuất, chờ khoa):
  - Mã trên phiếu trùng hệt mã hồ sơ (bỏ khoảng trắng đầu/cuối, không phân biệt hoa thường) → `match`, bất kể định dạng.
  - Mã có dạng mã hệ thống (`GN-`/`GH-` + 4 số, hoặc `PATIENT_CODE_PREFIX` + 6 số trở lên) mà khác mã hồ sơ →
    `mismatch`, chặn.
  - Mã dạng khác → `codeOutside` như cũ. Tiền tố rỗng → chỉ áp dụng quy tắc trùng hệt và `GN-`/`GH-`.
  - `HS-000001` với phiếu `HS-000002` → `blocked`; phiếu `hs-000001` → `match`; các ca test cũ giữ nguyên kết quả.
  - `HAZARD-LOG.md` HZ-18 ghi thay đổi, mức rủi ro giữ "Chờ đánh giá".
- **AF-05** `normalizeEntry` từ chối `sampledAt` sau hôm nay theo giờ Việt Nam hoặc trước ngày sinh → 400
  `VALIDATION_FAILED`, `path: sampledAt`, code `future` / `beforeBirth`. Áp cho nhập tay và duyệt AI. Test biên: hôm nay,
  ngày mai, đúng ngày sinh, trước ngày sinh một ngày.
- **AF-09** Hai admin vô hiệu hóa (hoặc đổi vai trò) lẫn nhau cùng lúc → một thành công, một 400 `lastAdmin`. Hai yêu cầu
  cùng loại cho một người gửi cùng lúc → một 202, một 409. DB có unique index một phần
  `(staff_id, kind) where status = 'pending'`.
- **AF-10** "Hôm nay" khi kiểm ngày sinh tính theo giờ Việt Nam. Test với đồng hồ 01:00 giờ VN: sinh hôm nay → 201, ngày
  mai → 400.
- **AF-11** Refresh trả mã khác 200/401 thì không giữ lại; request kế tiếp refresh lại ngay. Test: 503 rồi 200.

### Lô C

- **AF-03** Presigned POST chỉ ghi được vào `uploads/<patientId>/<documentId>`. `complete` chép file sang
  `documents/<patientId>/<documentId>/<uuid mới>`, kiểm kích thước và loại file **trên bản chép**, lưu key đó, rồi xóa
  bản tải lên. `complete` thua khi chạy song song thì xóa bản chép của mình.
  - Test: sau `complete`, POST lại bằng form cũ → nội dung mà scan, AI và link xem nhận được không đổi.
  - Test: hai `complete` song song → một tài liệu, một event, key trong DB trỏ tới file còn tồn tại.
  - File bị POST lại sau `complete` nằm lại ở `uploads/`: ghi quy tắc tự xóa `uploads/` sau 1 ngày vào DEPLOYMENT (kho
    của nhà cung cấp do người vận hành bật). HZ-61 ghi biện pháp mới.
- **AF-07** `ops:replay` bỏ job đã lỗi của các event được phát lại trước khi relay gửi lại, trên cả hai backend. Consumer
  đã xử lý xong vẫn không chạy lần hai (`processed_events`).
  - Test: consumer lỗi hết lượt → sửa → `replay` → chạy đúng một lần thành công, DLQ về 0.
  - Tài liệu kẹt `ai: reading` quá 1 giờ → worker chuyển `failed` và ghi audit; màn hình hiện sẵn nút đọc lại/nhập tay.
    Cần cột `medical_documents.ai_started_at`. HZ-62 và runbook #5, #19 cập nhật.

### Lô D

- **AF-04** Mỗi dòng của `GET /v1/lab-results/pending` có thêm `patient: { code, name, dob }`. `GET /v1/patients` nhận `q`
  (1–100 ký tự), tìm trong mã và tên, vẫn trong phạm vi quyền.
  - Web hiện tên, mã, ngày sinh ở mọi dòng "Chờ duyệt"; bỏ chữ thay thế "Hồ sơ trong nhóm".
  - Ô chọn hồ sơ có tìm kiếm. Test với 101 hồ sơ: hồ sơ thứ 101 tìm được, duyệt được và hiện đúng tên.
  - Người ngoài phạm vi tìm đúng tên vẫn nhận danh sách rỗng, `totalItems` 0. Từ khóa không xuất hiện trong log.
- **AF-06** SMS lỗi không còn thành 500 sau khi DB đã lưu.
  - `POST /v1/staff/invites`: thêm trạng thái `sendFailed`. Quyết định duyệt trả kết quả gửi link để màn hình báo
    "Đã duyệt, chưa gửi được link".
  - `POST /v1/staff/{id}/resend-link` (quyền `user:manage` có sẵn, không thêm quyền): cấp link mới 72 giờ tới số điện
    thoại đã lưu, link cũ hết tác dụng, đếm lại số lần nhập mã, ghi audit. Mỗi người cách nhau 60 giây, tối đa 5 lần/giờ. Dùng cho lời mời đã được duyệt và đặt lại MFA
    đã được duyệt; chưa duyệt, đã kích hoạt hoặc bị từ chối → 409.
  - Web: nút "Gửi lại link" ở danh sách nhân sự. SRS FR-1004 thêm câu về gửi lại (đề xuất, chờ PO).
- **AF-08** App nhân viên lưu thời điểm xuống nền trong SecureStore. Mở lại app có phiên cũ: đã ở nền ≥ 5 phút, hoặc
  không có mốc thời gian → vào thẳng màn khóa; dưới 5 phút → vào bình thường. Đăng nhập mới không bị khóa; đăng xuất xóa
  mốc. App gia đình không đổi. Test phần quyết định ở `packages/core`; kiểm tay trên máy ảo hoặc điện thoại.

### Lô E — không đổi hành vi, trừ chỗ ghi rõ

- **AF-14** `activate.tsx`: nội dung và ô chọn đồng ý còn một component cho cả bản thật và bản mẫu.
- **AF-15** Form mở khóa nằm ở `packages/ui`, web và mobile dùng chung; logic khóa giữ riêng. Thay đổi duy nhất: Enter ở
  ô mật khẩu chạy được trên cả hai.
- **AF-19** Web dùng `uploadFormParts` của core; `stamp` trong các màn nhật ký thật chuyển vào `fmt`.
- Kiểm bằng mắt trên web và Expo web: đồng ý, khóa, mở khóa, tải tệp, nhật ký.

## 5. Commands

```bash
pnpm install
pnpm typecheck && pnpm test && pnpm lint        # trước mỗi commit
pnpm infra:up && pnpm --filter @liver-care/api test:int
pnpm --filter @liver-care/api db:generate       # migration 0018
pnpm contracts:openapi                          # lô D, commit openapi.json
```

## 6. Testing

Lỗi (B, C, D): viết test lỗi trước, thấy đỏ, rồi sửa. API: Vitest ở `apps/api/test` và `test/int` (PostgreSQL, Valkey,
MinIO thật qua compose). Core/contracts/ui: `node --test`. Lô A và E: test cũ là lưới an toàn.

## 7. Boundaries

- **Luôn làm:** nhánh riêng trong worktree riêng; mỗi AF một commit; contract trước, code sau; tài liệu có phiên bản thì
  tăng phiên bản và thêm dòng lịch sử; chỉ dùng dữ liệu tổng hợp.
- **Duyệt spec này là đồng ý với:** migration `0018` (unique index `staff_approvals`, cột `ai_started_at`), endpoint
  `resend-link`, đổi contract ở AF-04 và AF-06, bỏ 4 dependency.
- **Hỏi trước:** thay đổi DB hoặc contract khác, thêm dependency, thêm quyền, đổi CI.
- **Không làm:** push hoặc mở PR; ghi AI là tác giả; sửa ngưỡng triage, công thức PELD/MELD, `access.ts`; đụng vào thay
  đổi chưa commit ở worktree khác; xóa hoặc nới test để qua.

## 8. Out of Scope (Deferred)

- **AF-16** xóa bản mẫu của ba trang admin: bản demo không có API đang chạy bằng chúng (GAP-28) (quyết định 2, mục 9).
- ~~Tìm tên không dấu~~: đã làm 2026-12-24 (chủ dự án yêu cầu), gấp dấu trong câu SQL, không cần extension `unaccent`.
- Nhập CSV chạy tuần tự, các type export thừa: ảnh hưởng nhỏ.
- ~~Audit code M4~~: làm 2026-12-24 (chủ dự án yêu cầu); kết quả ở mục 10.

## 9. Quyết định đã chốt và câu hỏi mở

1. **Nền code:** `origin/feat/m3-17-exit-check` (chủ dự án, 2026-12-24). Việc đưa M4 vào `main` cần chủ dự án mở PR từ
   nhánh này.
2. **AF-16:** vẫn cần demo không có API cho ba trang admin, nên không xóa bản mẫu (chủ dự án, 2026-12-24).
3. **AF-02 — mở:** Trưởng khoa hoặc người được ủy quyền ký (OQ-003), trước UAT M7. Không chặn viết code và merge. Lô B kèm
   phiếu ký một trang: quy tắc mới, bảng ví dụ, ô đánh giá rủi ro HZ-18, ô đồng ý/không đồng ý. Người ký tự điền; agent
   không ghi nhận chữ ký.

## 10. Audit code M4 (2026-12-24)

Chủ dự án yêu cầu "fix hết giới hạn" sau khi lô A–E xong. Hai lượt đọc code M4 (API và web/app), đã sửa:

- **Video:** token còn hạn không vào lại được phòng của lịch đã hủy hoặc hoàn tất (LiveKit `auto_create: false`, API tạo
  phòng rồi đọc lại trạng thái trước khi ký). Token break-glass hết cùng grant. Production từ chối secret LiveKit dev và URL
  không TLS.
- **Phòng khám:** lỗi camera/micro không ngắt cuộc gọi; không phá tự kết nối lại; nói đúng lịch đã xong hay đã hủy.
- **Lịch hẹn:** đặt lặp trả lại lịch đã có; không hiện lịch của trẻ này dưới tên trẻ khác; lỗi tải hiện rõ; ngày theo giờ
  Việt Nam.
- **Ghi nhận, chưa làm:** GAP-37 (`with` luôn rỗng, chờ PO), GAP-38 (`Idempotency-Key` khi xác nhận lịch, chờ BA).
- **Chưa kiểm:** phòng video trên điện thoại thật, cuộc gọi E2EE.

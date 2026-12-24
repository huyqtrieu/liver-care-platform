# Kế hoạch: Sửa lỗi sau audit 2026-12-24

Source spec: `spec/SPEC-audit-fixes.md` (chủ dự án duyệt 2026-12-24). Tiêu chí chi tiết của từng AF nằm ở mục 4 của spec;
file này chỉ ghi việc, thứ tự và cách kiểm.

Trạng thái: chủ dự án duyệt 2026-12-24; lô A–C xong 2026-12-24. File riêng vì `tasks/plan.md` và `tasks/todo.md` là kế hoạch V1 còn việc chưa xong.

## Cách làm

- Nền `origin/feat/m3-17-exit-check` (`54e8050`), worktree mới `../liver-care-platform-audit`, một nhánh
  `fix/audit-2026-12-24`, mỗi task một commit. Không push.
- Kiểm tra mặc định trước mỗi commit: `pnpm typecheck && pnpm test && pnpm lint`, không thêm warning. Task có chữ **INT**
  chạy thêm `pnpm --filter @liver-care/api test:int`.
- Task sửa lỗi: viết test trước, thấy test đỏ đúng lý do, rồi mới sửa.
- Quyết định thiết kế:
  - Migration tách hai file (`0018` cho T8, `0019` cho T12) để mỗi commit tự đủ; nội dung đúng như spec đã duyệt.
  - `invalid`, `notFound` ở `apps/api/src/common/errors.ts`; `Tx` ở `platform/db.ts`.
  - Tiền tố mã hồ sơ truyền vào `identityCheck` bằng tham số có mặc định `HS-`; core không đọc env.
  - Hai hằng `Divider`, `severityColor` xóa ở lô E, vì nhánh UI đang sửa `packages/ui`.

## Lô A — Dọn nền API (không đổi hành vi)

- [x] **T0. Baseline.** Tạo worktree, `pnpm install`, chạy kiểm tra mặc định và test:int trên nền chưa sửa; ghi số test và
      số warning. Nền đỏ thì dừng và báo. _Phụ thuộc:_ không.
- [x] **T1. AF-17 + AF-18: bỏ 4 dependency, code chết ở core và mobile.** _Kiểm:_ `pnpm api:build`, `npx expo-doctor`,
      `npx expo export --platform web`. _File:_ 2 `package.json`, lockfile, `core/src/api.ts`, `mobile/src/lib/api/client.ts`.
      _Phụ thuộc:_ T0. _Cỡ:_ S.
- [x] **T2. AF-12a: một `Tx`, một `inList`, một `actorOf`.** Thay thế máy móc, khoảng 16 file nhưng mỗi file 1–3 dòng.
      _Kiểm:_ tìm theo spec mục 4 không còn bản trùng; INT. _Phụ thuộc:_ T1. _Cỡ:_ M.
- [x] **T3. AF-12b: `common/errors.ts`.** Thay 6 `invalid`, 5 `notFound`, các chỗ viết tay `VALIDATION_FAILED` cùng dạng,
      2 regex `UUID`. Thân lỗi giữ nguyên từng trường. _Kiểm:_ INT, không sửa test nào. _Phụ thuộc:_ T2. _Cỡ:_ M.
- [x] **T4. AF-13: một hàm kiểm quyền trong `labs`.** _Kiểm:_ `authz-matrix`, `labs-*` xanh, audit `denied` giữ đúng
      `category`/`action`. _File:_ 3 service + 1 file mới. _Phụ thuộc:_ T3. _Cỡ:_ M.

**Mốc A:** số test bằng baseline, không test nào bị sửa, số dòng giảm.

## Lô B — Lỗi API và core

- [x] **T5. AF-01: hết treo khi tạo hồ sơ song song.** _Test:_ 20 lệnh tạo song song; hết kết nối thì lỗi có thời hạn.
      _File:_ `platform/db.ts`, `intake.service.ts`, `grants.service.ts`, 1 test. INT. _Phụ thuộc:_ T4. _Cỡ:_ M.
- [x] **T6. AF-05 + AF-10: kiểm ngày theo giờ Việt Nam.** Ngày lấy mẫu và ngày sinh. _Test:_ các biên ở spec.
      _File:_ `lab-results.service.ts`, `intake.service.ts`, 2–3 test. INT. _Phụ thuộc:_ T5. _Cỡ:_ S.
- [x] **T7. AF-02: nhận mã hồ sơ do server sinh.** _Test:_ bảng ca trong spec; ca cũ giữ nguyên kết quả. _File:_
      `core/src/identity.ts`, `labs/identity-review.ts` và nơi gọi, test, `HAZARD-LOG.md`, phiếu ký
      `docs/04-quality/PHIEU-KY-HZ-18.md`. INT. _Phụ thuộc:_ T4. _Cỡ:_ M.
- [x] **T8. AF-09: khóa hai luật chạy đua.** Khóa trước khi đếm admin; unique index cho yêu cầu chờ duyệt; vi phạm index
      trả 409. _Test:_ hai lệnh song song cho mỗi luật. _File:_ `staff-admin.ts`, `approvals.ts`, `identity/schema.ts`,
      migration `0018`, test. INT. _Phụ thuộc:_ T4. _Cỡ:_ M.
- [x] **T9. AF-11: không giữ lỗi refresh tạm thời.** _Test:_ 503 rồi 200. _File:_ `session-tokens.ts` và test.
      _Phụ thuộc:_ T0. _Cỡ:_ XS.

**Mốc B:** test mới đã đỏ trước khi sửa; chạy lại script tái hiện của audit: lỗi pool, ngày, danh tính không còn.

## Lô C — Tài liệu và hàng đợi

- [x] **T10. AF-03: tách nơi tải lên khỏi nơi lưu.** _Test:_ dùng lại form sau `complete`; hai `complete` song song; sai loại
      file thì cả hai key đều bị xóa. _File:_ `platform/storage.ts`, `uploads.service.ts`, test, HZ-61 + DEPLOYMENT. INT.
      _Phụ thuộc:_ T4. _Cỡ:_ M.
- [x] **T11. AF-07a: `ops:replay` chạy lại job đã lỗi.** _Test:_ lỗi hết lượt → sửa → replay → chạy một lần, trên Valkey và
      PostgreSQL. _File:_ `platform/replay.ts`, có thể `queue.ts`, `replay.test.mjs`, runbook #5 và #19. INT.
      _Phụ thuộc:_ T4. _Cỡ:_ M.
- [x] **T12. AF-07b: gỡ tài liệu kẹt "AI đang đọc".** Cột `ai_started_at`, việc dọn mỗi giờ trong worker → `failed` + audit.
      _Test:_ quá 1 giờ → `failed`; 59 phút → giữ nguyên; job về muộn không ghi đè. _File:_ `labs/schema.ts`, `consumers.ts`,
      `worker.ts`, migration `0019`, test, HZ-62. INT. _Phụ thuộc:_ T11. _Cỡ:_ M.

**Mốc C:** toàn bộ test xanh; chạy tay một lượt tải lên → quét → mở file trên infra local. Báo cáo cho chủ dự án, chờ
nhánh UI trước khi sang lô D.

## Lô D — Contract và màn hình

Điều kiện: thay đổi ở `feat/ui-wellness` và `refactor/mobile-design-system` đã commit; rebase hoặc merge trước khi bắt đầu.

- [x] **T13. AF-04a: API trả tên người bệnh khi chờ duyệt và tìm hồ sơ bằng `q`.** Contract, service, openapi, test phạm vi.
      INT. _Phụ thuộc:_ T4. _Cỡ:_ M.
- [x] **T14. AF-04b: web dùng tên và ô tìm kiếm.** _Kiểm tay:_ 101 hồ sơ. _Phụ thuộc:_ T13. _Cỡ:_ S.
- [x] **T15. AF-06a: API `resend-link` và trạng thái gửi SMS.** Contract, `invites.ts`, `approvals.ts`, controller, test,
      `authz-matrix`, SRS FR-1004. INT. _Phụ thuộc:_ T8. _Cỡ:_ M.
- [x] **T16. AF-06b: web "Gửi lại link" và thông báo chưa gửi được.** _Kiểm tay:_ tắt SMS sink rồi mời người mới.
      _Phụ thuộc:_ T15. _Cỡ:_ M.
- [x] **T17. AF-08: app nhân viên khóa khi mở lại.** _Test:_ hàm quyết định ở core, biên 5 phút, thiếu mốc → khóa. _Kiểm tay:_
      máy ảo. _File:_ `core/src/app-lock.ts`, `StaffLock.tsx`, `realSession.ts`, `tokens.ts`. _Phụ thuộc:_ nhánh UI. _Cỡ:_ M.

_Còn lại của T17:_ chưa kiểm trên điện thoại hay máy ảo (máy phát triển không có công cụ native); mới giả lập SecureStore
trên trình duyệt. Kiểm trên máy thật trước khi phát hành. Vắng mặt từ 15 phút thì server đã hết phiên idle nên app mở ở màn
đăng nhập, không phải màn khóa.

**Mốc D:** kiểm tay ba luồng trên web/máy ảo, đóng trình duyệt sau khi kiểm.

## Lô E — Gộp giao diện trùng

- [x] **T18. AF-14: một component đồng ý trong `activate.tsx`.** _Kiểm:_ so ảnh trước và sau. _Cỡ:_ S.
- [x] **T19. AF-15: form mở khóa dùng chung ở `packages/ui`.** _Kiểm:_ khóa và mở khóa trên web và app. _Phụ thuộc:_ T17.
      _Cỡ:_ M.
- [x] **T20. AF-19 + phần còn lại của AF-18.** `uploadFormParts`, `stamp`, xóa `Divider` và `severityColor`. _Cỡ:_ S.

**Mốc cuối:** mọi tiêu chí ở spec mục 4 có bằng chứng; spec chuyển `Status: implemented`; báo số dòng và dependency đã giảm.

## Rủi ro

| Rủi ro                                                                                             | Mức  | Cách giảm                                               |
| -------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------- |
| Hai worktree UI sửa cùng file (`StaffLock`, `RealStaffList`, `packages/ui`…), phần lớn chưa commit | Cao  | Lô A–C gần như không chạm các file đó; D–E chờ          |
| Gom helper làm đổi mã lỗi hoặc audit                                                               | Vừa  | Không được sửa test ở lô A; chạy INT mỗi task           |
| Người bệnh bị chặn nhầm vì quy tắc mã mới                                                          | Vừa  | Chỉ hai dạng mã hệ thống mới chặn; khoa ký trước UAT M7 |
| `connectionTimeoutMillis` quá ngắn gây lỗi khi tải cao                                             | Thấp | 5 giây; đo lại ở test tải M7                            |
| Code M4 chưa được audit                                                                            | Vừa  | Lô A chạm `appointments` rất ít; đề xuất audit riêng    |

## Câu hỏi mở

Không có câu nào chặn lô A–C. Trước lô D cần biết khi nào hai nhánh UI commit.

> **Lưu trữ — không dùng để triển khai.** Chuẩn hiện hành: ARCHITECTURE (ADR), TECH-STACK, SRS.

# Audit tái sử dụng thư viện & UI design token — Liver Care Platform

> **Ghi chú cập nhật 2026-12-22:** (1) Lập luận Temporal ở mục 3 được thay thế: Expo/RN chạy engine Hermes (không phải Safari/JavaScriptCore), nên việc dùng `Temporal` trên mobile phụ thuộc Hermes của RN 0.88 đã hỗ trợ `Temporal` built-in hay chưa [cần xác minh theo release notes Hermes]; Baseline Safari chỉ quyết định phía web. (2) Liên kết tới mã nguồn đã đổi sang đường dẫn tương đối; số dòng ghi trong văn bản ("dòng …") theo mã nguồn ngày 2026-12-19, có thể đã dịch chuyển.
>
> Ngày audit: 2026-12-19. Phạm vi: `packages/core`, `packages/ui`, `apps/web`, `apps/mobile`, `pnpm-lock.yaml`, `DESIGN.md`.
> Phương pháp: đọc mã nguồn + đối chiếu lockfile + web_search kiểm chứng trạng thái thư viện tháng 12/2026 (URL ở mục 8).
> Kết luận gọn: codebase **đã đi đúng hướng** ở phần lớn chỗ (Intl native cho số, `structuredClone`, `Set` thay `uniq`, một config Tamagui cho cả hai app). Việc cần làm là **gỡ trùng lặp nội bộ** (dedup các helper tự viết bị copy 3–5 lần) và **hardening token**, hơn là "cài thêm lib mới".

---

## 1. Tóm tắt khuyến nghị

1. **Ngày giờ: giữ Intl native, đừng cài lib ngay.** `fmt` đã dùng `Intl.NumberFormat('vi-VN')` đúng chuẩn; các hàm `date/time/ago/until/day` tự viết bằng `Date` math là hợp lý vì copy tiếng Việt là đặc thù sản phẩm ("Vừa xong", "Hôm qua 14:20", "Còn 3 ngày") mà **không lib nào sinh ra đúng nguyên văn**. KHÔNG dùng moment (maintenance mode + 3 lỗ hổng high chưa vá). Chỉ thêm **dayjs** (2–3 KB) khi thực sự cần parse đa định dạng / thao tác lịch phức tạp; **Temporal chưa dùng được** (Safari/iOS chưa hỗ trợ → chặn Baseline từ 01/2026, ảnh hưởng trực tiếp Expo).
2. **Dedup ngay trong repo (đây là "trùng lặp code" thật, không phải thiếu lib):**
   - `fold()` bỏ dấu tiếng Việt đang có **3 bản** → nâng thành `fold()`/`normName()` chuẩn trong `@liver-care/core`.
   - "Sau ghép · ngày thứ N" (`Math.floor((Date.now() - new Date(at).getTime()) / 864e5)`) đang copy **5 chỗ** → thêm `fmt.daysSince(at)`.
   - `pad`/`stamp` định dạng ngày giờ trong `admin/audit-log` là bản sao của `fmt.date/time` → thêm `fmt.stamp(iso)` vào core.
   - `Intl.NumberFormat` viết tay trong `labs.ts` (2 chỗ) và `triage.ts` (1 chỗ) → hợp nhất về `fmt.num`.
3. **lodash: không cần thêm.** Mã app hiện **không import lodash**; lodash trong lockfile chỉ là transitive của tooling build (Babel, node-emoji qua Next/Expo CLI). Native đã đủ (`structuredClone`, `Set`, `Array.prototype.*`). Nếu sau này cần → **es-toolkit** (nhỏ hơn lodash ~97%, 2–3× nhanh, TS-native), không dùng `lodash`/`lodash-es`.
4. **UI token: cùng một `config` object đã dùng cho cả web và mobile** (đã xác minh), nhưng có 5 khoảng trống cần vá: `dark: light` (chưa có dark mode thật), theme `care` lặp lại hex thay vì tham chiếu `carePalette` (nguy cơ drift), radius bị hardcode số trong primitives, phòng video web hardcode 9 màu hex, `globals.css` hardcode 1 màu.
5. **Ranh giới package:** `@liver-care/core` = logic + types + `fmt` (0 dependency), `@liver-care/ui` = tokens + components (chỉ import core), `@liver-care/contracts` = zod schemas API (dùng chung cả 3 bên). Nguyên tắc "viết 1 lần dùng 3 nơi": helper dùng ở ≥2 app → kéo xuống core/ui.

---

## 2. Bảng audit: "đang tự viết" → lib/giải pháp

| # | Vị trí hiện tại | Đang tự viết gì | Lib / giải pháp thay thế | Lý do |
|---|---|---|---|---|
| 1 | `packages/core/src/format.ts:16-26` | `pad()` + `date()`/`time()` nối chuỗi thủ công từ `getDate/getMonth/getHours` | **Giữ, nhưng viết lại bằng `Intl.DateTimeFormat('vi-VN', …)`** (vẫn nằm trong `fmt`) | Locale cố định vi-VN, không cần lib; Intl native cho output chuẩn ICU và bỏ được `pad`. Không đáng kéo dayjs 2 KB cho việc này |
| 2 | `packages/core/src/format.ts:46-53, 58-64` | `ago()`/`until()` tính phút/ngày tay, viết câu tiếng Việt tay | **Giữ tự viết** (copy "Vừa xong", "Hôm qua 14:20" là đặc thù sản phẩm); nếu mở rộng đa ngôn ngữ thì `Intl.RelativeTimeFormat('vi-VN')` hoặc `dayjs` + plugin `relativeTime` + locale `vi` | Không lib nào sinh đúng nguyên văn hiện tại; thay bằng `dayjs().from()` sẽ đổi copy UI (rủi ro sai khác lâm sàng/hiển thị) |
| 3 | `packages/core/src/format.ts:79` + `labs.ts:205-208` + web `doctor/review/[id]/page.tsx:140` | Khóa "ngày dương lịch" làm **3 cách**: `fmt.todayKey` (tự ghép chuỗi), `toDateString()`, so sánh `toDateString` | Hợp nhất về **`fmt.todayKey`** (hoặc `dayjs(iso).format('YYYY-MM-DD')` nếu đã có dayjs) | Cùng một khái niệm viết 3 kiểu; `toDateString` phụ thuộc locale/tiếng Anh, dễ lệch so với `todayKey` dùng ở mobile (`useDoses.ts`) |
| 4 | `packages/core/src/format.ts:28-43` | `ageMonths()`/`age()`/`isAdult()` tính chênh lệch tháng bằng tay | Giữ native (chính xác theo lịch, có test); tương đương `date-fns` `differenceInCalendarMonths` nếu ngày sau đã có date-fns | Thuật toán tháng-dương-lịch đúng và ngắn; lib không cải thiện gì |
| 5 | `packages/core/src/format.ts:85-91` | `parseDay()` regex tay `d/m/yyyy` → ISO | **dayjs + plugin `customParseFormat`** (hoặc `date-fns` `parse`) nếu cần mở rộng nhiều định dạng nhập | Hiện chỉ 1 định dạng + rule "không quá ngày mai" (không có trong lib) → giữ; chỉ thay khi có thêm input khác |
| 6 | `packages/core/src/format.ts:94-99` | `maskPhone()` regex tay | **Giữ** (đặc thù VN 0903 ••• 118) | Không lib nào làm đúng quy ước hiển thị này |
| 7 | `packages/core/src/identity.ts:21-24` | `normName()`: NFC + lowercase + bỏ dấu NFD + `đ→d` | **Giữ thuật toán, xuất thêm `fold()` từ core**; bên trong có thể thay bằng `deburr` (lodash/es-toolkit) cho phần bỏ dấu | Đây là bản "chuẩn" duy nhất nhưng web đang copy lại 2 lần (hàng 8, 9). `deburr` đã map `đ→d` sẵn nhưng cần test lại chuỗi kết hợp NFD |
| 8 | web `doctor/patients/page.tsx:10` | `fold()` = bản sao `normName` (NFD + bỏ dấu + `đ/Đ→d` + lowercase) | **Dùng `fold` từ `@liver-care/core`** | Trùng logic hàng 7; khác biệt nhỏ (`Đ→D` trước khi lowercase) là bug tiềm ẩn của việc copy tay |
| 9 | web `admin/staff/moi/page.tsx:17-21` | Chuỗi `normalize('NFD').replace(...).replace(/[đĐ]/g,'d').toLowerCase()` trong `suggestUsername` | **Dùng `fold`/`normName` từ `@liver-care/core`** | Bản copy thứ 3 của cùng thuật toán; username được sinh từ cùng quy tắc gấp dấu |
| 10 | web `admin/audit-log/page.tsx:24-27` | `pad()` + `stamp()` (dd/mm HH:mm:ss) tự viết, trùng `fmt` | **Thêm `fmt.stamp(iso)`** (hoặc `fmt.dateTime`) vào core rồi dùng | `fmt` đã có `pad/date/time`; nhật ký tự nối thêm giây → nên là 1 hàm core có test |
| 11 | `packages/core/src/labs.ts:188, 197` | `Intl.NumberFormat('vi-VN', …)` inline 2 chỗ — bản sao của `fmt.num` (comment tự nhận: "inlined because node --test…") | **`fmt.num(value, digits)`** sau khi gỡ được giới hạn import `.ts` giữa packages (xem mục 6) | Đã có sẵn hàm chuẩn; lý do chép lại là vấn đề hạ tầng build, không phải thiết kế |
| 12 | `packages/core/src/triage.ts:25` | `r.temperature.toFixed(1).replace(".", ",")` — format số thập phân inline | **`fmt.num(r.temperature, 1)`** | Viết tay dấu phẩy là nguồn lỗi; `fmt` có sẵn quy ước "−"/dấu phẩy thống nhất |
| 13 | web `doctor/patients/page.tsx:146`, `doctor/patients/[id]/page.tsx:145, 278`; mobile `staff/patients/[id].tsx:448`, `patient/record/transplant.tsx:45` | "Sau ghép · ngày thứ N": `Math.floor((Date.now() - new Date(p.transplantedAt).getTime()) / 864e5)` — **5 bản** | **Thêm `fmt.daysSince(iso)`** vào core, dùng cả 5 chỗ | Cùng công thức copy 5 lần trên 2 nền tảng; core là nơi duy nhất định nghĩa "ngày hậu phẫu" |
| 14 | web `doctor/appointments/page.tsx:31-36, 98` + mobile `ApptRow.tsx:12-14`, `staff/appointments.tsx:13` | So sánh "cùng ngày / ngày mai" bằng `dayKey`/`todayKey`/`new Date(y,m,d+1)` rải rác | **`fmt.dayKey(iso)` + `fmt.isSameDay(a,b)` + `fmt.isTomorrow(iso)`** trong core | Logic "cùng ngày dương lịch" hiện nằm ở ≥6 chỗ với 3 cách viết; gom về core giảm lệch giữa web/mobile |
| 15 | web `doctor/appointments/[aid]/page.tsx:89-127` | Hardcode **9 màu hex** (#151B24, #1F2733, #AEB6C2, #3A4556, #0E131A, #F3B3AD…) cho giao diện phòng video | **Tokenize**: thêm nhóm `video` (nền tối phòng khám, text phụ…) vào `packages/ui/src/config.ts` | Vi phạm trực tiếp quy tắc DESIGN.md:76-77; phòng video là UI thật (không phải mock) nên phải đi qua token |
| 16 | `packages/ui/src/config.ts:117-132` | Theme `care` **lặp lại giá trị hex** của `carePalette` thành literal (background, borderColor…) thay vì tham chiếu `carePalette.brand` | **`...light, ...carePalette`** và dùng tham chiếu key cho 9 dòng còn lại | Light theme (dòng 79-93) đã tham chiếu `palette.*`; care viết tay hex là nguồn drift khi đổi màu — đổi `carePalette.ink` sẽ không đổi `theme.color` |
| 17 | `packages/ui/src/config.ts:143` | `dark: light` — theme dark là **bản sao light**, chưa có dark mode | Xây dark theme thật từ semantic roles (mục 5) khi có chỉ định lâm sàng | Có dark "giả" dễ khiến call-site tưởng đã hỗ trợ; DESIGN.md:142 tự ghi "shortcut" |
| 18 | `packages/ui/src/primitives.tsx:16, 302`; `forms.tsx:84, 139, 145, 179, 200, 214, 250` | `borderRadius` hardcode số thô (12, 14, 15, 18, 9999…) | **Dùng token radius** của Tamagui (`$8` = 22…) + đặt alias semantic (mục 5.3) | Tamagui v5 đã có 13 mức radius (0→50); DESIGN.md:42 quy định "cards 22, inputs 14" nhưng code không tham chiếu token → quy tắc chỉ nằm trên giấy |
| 19 | `apps/web/app/globals.css:6` | `background: #EEF2F7` hardcode (bản sao `palette.paper`) | Bridge CSS var (`var(--c-color-paper)`) như đã làm cho theme care ở DESIGN.md:98 | Màu nền shell lệch token; đổi `paper` trong config sẽ không đổi CSS |
| 20 | `packages/core/src/api.ts:48-58` | **Mẫu đúng để học theo:** dùng `structuredClone` thay vì `JSON.parse(JSON.stringify)`/`lodash.cloneDeep` | Giữ nguyên | Native, nhanh, type-safe — bằng chứng repo không cần lodash cho clone |
| 21 | `apps/mobile/src/lib/pickPhotos.ts`, `who.ts`, `useDoses.ts` | Wrapper expo-image-picker, copy đại từ nhân xưng, hook dose | **Giữ nguyên** (đặc thù app) | Không có lib chuẩn nào thay thế; `useDoses.ts:39` `isPast` nên đổi sang so sánh `Date` thay vì string `'HH:MM'` khi có dịp |

> Các file `labels.ts`, `triage.ts`, `labs.ts` (phần catalogue), `articles.ts` là **bảng dữ liệu domain** (nhãn tiếng Việt, ngưỡng lâm sàng) — viết tay là đúng, **không** phải đối tượng thay bằng lodash/date lib.

---

## 3. Ngày giờ: so sánh & khuyến nghị (2026)

### 3.1 So sánh

| Thư viện | Trạng thái 12/2026 | Bundle (min+gzip) | Locale tiếng Việt | Timezone | Nhận xét |
|---|---|---|---|---|---|
| **moment** 2.30.1 | **Maintenance mode** (team tự khuyến nghị chuyển đi); báo cáo 3 lỗ hổng **high** (ReDoS, path traversal) chưa vá 878+ ngày | 21,45 KB (đo của mui-x); tới ~67 KB cả locale | Có | Có (moment-timezone riêng) | ❌ Không dùng cho code mới |
| **dayjs** 1.11.23 | Active (phát hành 08/2026), 0 CVE theo Snyk | **~2–3 KB** core | Có `locale/vi` + `relativeTime` (chuỗi "%s trước", "hôm qua"…) | Plugin `utc` + `timezone` (riêng, +~10 KB dữ liệu) | API giống moment, immutable |
| **date-fns** 4.4.0 | Active (05/2026), v4 có first-class timezone (`@date-fns/tz`) | ~11 KB cả gói, **~2 KB/hàm** nhờ tree-shaking | Có `locale/vi` (formatDistance, formatRelative) | `@date-fns/tz` | Functional, typed; tốt khi chỉ cần vài hàm |
| **Intl native** (`DateTimeFormat`, `RelativeTimeFormat`, `NumberFormat`) | Baseline phổ biến từ 2020; Hermes (RN) hỗ trợ native | **0 KB** | `'vi-VN'` tích hợp ICU | `timeZone` option | Chỉ **định dạng**, không parse/tính toán |
| **Temporal** | ⚠️ **Chưa Baseline** — Safari & iOS Safari chưa hỗ trợ (chặn từ 01/2026) | 0 (native) | — | Mạnh nhất | Mobile: phụ thuộc Hermes (xem ghi chú cập nhật 2026-12-22), không phải Safari |

### 3.2 Khuyến nghị cho `@liver-care/core`

- **Nền tảng: Intl native, tập trung trong `fmt`.** Nhu cầu thực tế của core (định dạng VN, ago/until, chênh lệch ngày) là **định dạng + số học lịch đơn giản**, locale cố định `vi-VN`, không đổi múi giờ → Intl đủ và **0 KB**. Đây cũng là hướng repo đang đi (đã dùng `Intl.NumberFormat` cho số).
- **Giữ nguyên văn copy đặc thù** (`Vừa xong`, `Hôm qua 14:20`, `Còn N ngày`): đây là sản phẩm copy, không nên đổi sang `dayjs.from()` chỉ để "dùng lib".
- **Khi nào cần lib (điều kiện kích hoạt — viết vào README/ADR):**
  1. Phải **parse ≥2 định dạng** ngày đầu vào (không chỉ `d/m/yyyy`) → `dayjs` + `customParseFormat`;
  2. Phải **cộng/trừ lịch** phức tạp (tháng, quý, "thứ 2 tuần sau") lặp lại nhiều nơi → `date-fns` (`addMonths`, `differenceInCalendarMonths`) hoặc dayjs;
  3. Phải **đổi múi giờ** (lịch hẹn đa vùng, server UTC vs máy VN) → `date-fns` + `@date-fns/tz` (v4) hoặc `dayjs` + `utc`/`timezone`;
  4. Cần **relative time đa ngôn ngữ** → `Intl.RelativeTimeFormat` (đã đủ) trước, dayjs/date-fns sau.
- **Nếu phải chọn 1 lib: `dayjs`** (nhỏ nhất, API quen thuộc, locale vi đầy đủ); chọn `date-fns` khi ưu tiên tree-shaking từng hàm và type strict.
- **Temporal: chờ Hermes hỗ trợ (mobile) và Baseline (web)** — không đưa vào kế hoạch 2026 cho app Expo (ghi chú cập nhật 2026-12-22).

### 3.3 Quy tắc dùng (đề xuất ghi vào `packages/core/README` hoặc ADR)

1. **Mọi hiển thị ngày/giờ đi qua `fmt`** — cấm `new Date(x).getDate()`/`getMonth()` nối chuỗi ở call-site; cấm `toDateString()` làm khóa ngày.
2. Cấm `moment` trong code mới (đã có tiền lệ lint/security: 3 lỗ hổng high).
3. Khóa "ngày dương lịch" **chỉ** dùng `fmt.todayKey`/`fmt.dayKey` (chuẩn `YYYY-MM-DD` local, không phải UTC).
4. Parse ngày nhập tay (bàn phím) **chỉ** qua `fmt.parseDay` (đang có rule "không quá ngày mai" + local noon chống lệch ngày) — đừng dùng `new Date('2026-01-05')` trực tiếp (parse UTC midnight, sai ngày — chính comment ở `format.ts:68` đã cảnh báo).
5. Khoảng thời gian (ago/until/post-op) **chỉ** qua hàm `fmt` tương ứng — không viết `864e5`/`60_000` tại call-site.

---

## 4. Tiện ích chung: lodash hay không?

### 4.1 Hiện trạng 2026

| Lựa chọn | Đánh giá 2026 |
|---|---|
| `lodash` 4.18.1 | Legacy: CJS, gần như ngừng phát triển, không tree-shake, bản 4.17.x còn dính CVE cũ |
| `lodash-es` | ESM nhưng vẫn kéo theo internal helpers — "import 1 hàm kéo cả đống", hạn chế nằm ở kiến trúc pre-ESM |
| **es-toolkit** 1.53.x | TS-native, **nhỏ hơn lodash ~97%** (~2 KB khi import lẻ), **nhanh hơn 2–3×**, ~10M lượt tải/tuần, là lựa chọn mặc định mới của 2026 (Toss, dev.to top 10) |
| Tự viết | Đúng khi hàm là **đặc thù domain** (fold tiếng Việt, maskPhone, copy lâm sàng) |

### 4.2 Đối chiếu trong repo

- **Không có file app nào import lodash** (đã grep toàn bộ `apps/` + `packages/`). `lodash@4.18.1`, `lodash.debounce@4.0.8`, `lodash.throttle@4.1.1` trong [pnpm-lock.yaml](../../pnpm-lock.yaml) (dòng 3761-3767) **chỉ là transitive của tooling build** (`@babel/helper-define-polyfill-provider`, `node-emoji` qua Next/Expo CLI) — app **không được phép import** khi chưa khai báo dependency trực tiếp.
- Repo đã dùng native đúng chỗ: `structuredClone` (api.ts:48-58), `Set` cho unique (audit-log, patients), `Object.fromEntries`/`flatMap`/`localeCompare` (useDoses). → **Khuyến nghị: chưa cài lodash/es-toolkit; không cần.**

### 4.3 Nếu sau này cần — quy tắc

1. Chỉ cài **es-toolkit** (`es-toolkit` hoặc subpath `es-toolkit/compat` cho API y hệt lodash); **không** cài `lodash`/`lodash-es`.
2. Chỉ import từng hàm: `import { debounce } from 'es-toolkit'` — cấm `import * as _`; để tree-shaking làm việc với cả Next (webpack/turbopack) và Metro/Expo.
3. Ngưỡng kích hoạt: chỉ thêm lib khi có **≥3 hàm** thực sự dùng; 1-2 hàm thì tự viết trong core.

### 4.4 Danh sách hàm ứng viên (đối chiếu từng chỗ)

| Hàm | Chỗ sẽ dùng | Khi nào cần | Ghi chú |
|---|---|---|---|
| `deburr` | `normName`/`fold` (identity.ts) | Chỉ nếu muốn bỏ chuỗi NFD tự viết | lodash/es-toolkit `deburr` đã map `đ→d`, `Đ→D`; vẫn cần test với tổ hợp NFD+NFC |
| `debounce` | `SearchField`/tìm kiếm bệnh nhân khi có API thật | Khi search gõ phím gọi mạng | Hiện dùng `setTimeout` reload cố định 1,5 s ở 2 trang review (đó là polling, giữ nguyên) |
| `cloneDeep` | Không còn — đã có `structuredClone` | Chỉ khi cần clone chứa hàm/Map (structuredClone không hỗ trợ) | Hiếm trong app này |
| `groupBy` | Nhóm lab theo nhóm xét nghiệm, nhóm audit theo actor | Khi màn hình mới cần gom nhóm dữ liệu | Hiện `labMeta` đã gom sẵn ở tầng dữ liệu; `fold()` audit-log là gom có điều kiện phức tạp → giữ tự viết |
| `uniq`/`uniqBy` | Danh sách nhóm máu (patients/page.tsx:23-26) | Không cần — `new Set` + filter + sort đã ngắn gọn và rõ | Thay chỉ để "sạch" là phí 2 KB |
| `orderBy` | Sắp xếp bệnh nhân theo severity + score | Khi có nhiều tiêu chí sắp xếp động | Hiện comparator 2 tiêu chí đã ổn |

---

## 5. UI token dùng chung: hiện trạng & đề xuất hardening

### 5.1 Đã xác minh — cơ chế dùng chung hoạt động

- **Một config duy nhất**: `createTamagui` trong [packages/ui/src/config.ts](../../packages/ui/src/config.ts) (dòng 134-150) (v5-css animations, font Plus Jakarta Sans tùy chỉnh, palette/elevation, themes `light/dark/care`).
- **Web** (Next 16): [apps/web/components/Providers.tsx](../../apps/web/components/Providers.tsx) (dòng 3-16) import `{ config }` từ `@liver-care/ui`, nạp CSS server-side qua `useServerInsertedHTML`; `next.config.ts` transpile cả 2 package workspace.
- **Mobile** (Expo 58): [apps/mobile/src/app/_layout.tsx](../../apps/mobile/src/app/_layout.tsx) (dòng 9,59) import cùng `config` + `TamaguiProvider`.
- **Quy tắc đã có**: [DESIGN.md](../../DESIGN.md) (dòng 11) "@liver-care/ui là thư viện component duy nhất"; DESIGN.md:27-42 bảng token với hex; DESIGN.md:76-77 "đừng đặt height/icon size ở call-site — thêm token".
- **Compliance tốt**: gần như toàn bộ màu ở call-site dùng `$token`; chỉ 1 file vi phạm hex (hàng 15 bảng audit) + 1 dòng CSS.

### 5.2 Khoảng trống

1. **Chưa có dark mode thật** — `dark: light` (config.ts:143); theme care chỉ là light ấm.
2. **Theme `care` lặp hex** (config.ts:117-132) thay vì tham chiếu `carePalette` → đổi palette không lan sang theme (drift).
3. **Radius không đi qua token** — hardcode số trong primitives/forms trong khi Tamagui v5 có sẵn 13 mức radius (`0…12`, mức 8 = 22px đúng thiết kế).
4. **Phòng video web hardcode 9 hex** (video-room dark chrome).
5. **`globals.css` hardcode 1 hex** (`#EEF2F7` = paper).
6. **Không có cơ chế chặn drift tự động** (test so sánh palette↔theme, lint chặn hex ở call-site).

### 5.3 Đề xuất hardening (theo thứ tự ưu tiên)

1. **Semantic token aliases (color roles)** — palette hiện đã "nửa semantic" (`danger`, `caution`, `stable`, `brand`, `ink`). Chuẩn hóa thành 2 tầng:
   - *Tầng primitive*: giữ `palette` như hiện tại (giá trị hex + ghi chú contrast).
   - *Tầng role*: bổ sung alias trong config cho các vai trò lặp lại — `color` đã có `$color/$background/$borderColor` ở theme; thêm các token như `$surfaceApp` (nền), `$textPrimary/$textMuted/$textSubtle` (3 mức chữ), `$lineDivider`, `$overlayVideo`… nếu thấy call-site lặp tổ hợp. Không phát minh role mới khi chưa có ≥3 chỗ dùng.
   - Quy ước: **status chỉ dùng `danger/caution/stable`**; chip trang trí chỉ dùng `orange/pink/sky/mint` (đã có trong DESIGN.md:39).
2. **Dark mode thật (khi có chỉ định lâm sàng)**: xây `dark` từ cùng bộ key của `light` (đổi `paper/ink/line/soft`… giữ nguyên status colors đã được kiểm tra contrast), bật `shouldAddPrefersColorThemes` (đang tắt ở config.ts:148) hoặc cho chọn thủ công; **không** copy cả block — chỉ override phần khác.
3. **Chống drift theme (test được)**:
   - Sửa `care` thành `{ ...light, ...carePalette, …9 giá trị còn lại tham chiếu carePalette.* }`.
   - Thêm test nhỏ trong `packages/ui` (node --test, cùng kiểu `core.test.ts`): mọi giá trị theme nằm trong palette tương ứng, hoặc ít nhất `care.background === carePalette.paper`.
4. **Radius semantic**: khai báo alias token (ví dụ `radius.card=22`, `radius.input=14`, `radius.btn=12`, `radius.pill=9999`) hoặc dùng `$radius.8`… và thay toàn bộ số thô trong `primitives.tsx`/`forms.tsx`; cập nhật bảng DESIGN.md:42 thành tên token.
5. **Rule "không hardcode hex ở call-site" thành cơ chế**: thêm eslint rule `no-restricted-syntax`/regex cho literal hex trong `apps/web/app`, `apps/mobile/src` (ngoại trừ `labels.ts` stool swatch và file cấu hình), hoặc tối thiểu là checklist trong code review + CI grep. Tokenize video room (hàng 15) và nối `globals.css` vào var bridge.
6. **Mở rộng theme mới**: quy trình chuẩn = (a) thêm palette object riêng, (b) theme `{ ...base, ...paletteMới, <mapping role> }` tham chiếu key, (c) cập nhật bảng token trong DESIGN.md, (d) chạy test chống drift. Không tạo theme bằng copy-paste hex.

---

## 6. Ranh giới shared packages — "viết 1 lần, dùng 3 nơi"

| Package | Chứa gì | Cấm chứa gì | Dependency |
|---|---|---|---|
| **`@liver-care/core`** | Types, logic domain (peld/meld/triage/labs/identity/access), `fmt`, labels, mock api | React/Tamagui/RN, mọi UI | **0 dependency** (hiện đúng; giữ nguyên) |
| **`@liver-care/ui`** | `config.ts` (tokens + Tamagui config), primitives, components, hooks | Logic domain (gọi `@liver-care/core` thay vì viết lại), hex ở call-site | `@liver-care/core`, tamagui, rn-svg, lucide |
| **`@liver-care/contracts`** (sắp tới) | Zod schemas + inferred types cho **wire format** API/web/mobile | Logic nghiệp vụ, UI | `zod` (workspace-level) |

Quy tắc chống trùng lặp:

1. **Upstream-first**: helper dùng ở **≥2 app** → kéo xuống `@liver-care/core` (đã thấy đúng hướng: `normName` dùng lại trong audit-log); component dùng ở **≥2 app** → `@liver-care/ui`; schema trao đổi dữ liệu → `@liver-care/contracts`.
2. **`fmt` là "người gác cổng" duy nhất** cho ngày/giờ/số — không format ngoài core (mục 3.3).
3. **Gỡ rào cản hạ tầng đang ép copy code**: comment ở labs.ts:187 ("node --test needs .ts import paths that other packages' tsc rejects") cho thấy vấn đề **import `.ts` nguồn giữa các package** đã buộc copy `fmt.num` — cần giải quyết (build `@liver-care/core` ra ESM `.js` + `.d.ts`, hoặc map import trong tsconfig/test runner) rồi xóa 2 bản inline.
4. **Contracts đi sau core**: khi có API thật, `@liver-care/contracts` xuất `patientSchema`, `labPointSchema`…; `@liver-care/core` dùng inferred types (đang có zod ^4.6.7 ở web — nâng thành dependency workspace để mobile dùng chung validation mà không phải tự parse).
5. Kiểm tra định kỳ bằng `pnpm -r typecheck` + `pnpm --filter @liver-care/core test` (đã có script).

---

## 7. Danh sách lib & phiên bản đề xuất thêm

| Lib | Phiên bản (12/2026) | Cài vào | Khi nào cài | Ghi chú |
|---|---|---|---|---|
| *(không cài gì)* dayjs | ^1.11.23 | `@liver-care/core` | Khi cần parse đa định dạng / thao tác lịch (mục 3.2) | Locale `vi` + plugin `relativeTime`/`customParseFormat`; 0 CVE (Snyk) |
| date-fns (+ @date-fns/tz) | ^4.4.0 | `@liver-care/core` | Thay cho dayjs nếu cần timezone/type-strict | v4 có first-class tz; tree-shake từng hàm |
| es-toolkit | ^1.53 | workspace root (hoặc app cần) | Chỉ khi có ≥3 hàm cần thật (mục 4.3) | Thay mọi ý định dùng lodash/lodash-es |
| clsx | ^2.x | `apps/web` | Khi cần nối className động (theme bridge, trạng thái class ngoài Tamagui) | 330 B min+gzip, nhỏ hơn classnames 2,2× |
| zod | ^4.6.7 | **nâng lên workspace** (`@liver-care/contracts`) | Khi tạo contracts package | Đã có ở web; @zod/mini (~50% nhỏ hơn) nếu cần tối ưu bundle mobile |
| nanoid | (transitive 3.3.20) | `@liver-care/core` | Khi cần id client-side thật (hiện dùng `local-${Date.now()}`) | Chỉ khai báo khi dùng trực tiếp |

**Không thêm**: moment (maintenance + 3 vuln high), lodash/lodash-es (legacy, tree-shaking kém), Temporal (chưa xác nhận Hermes hỗ trợ; web chưa Baseline), bất kỳ lib date/utility nào khác khi Intl + core đã đủ.

---

## 8. Nguồn tham khảo

**Ngày giờ**
- [Moment.js — Project Status (maintenance, khuyến nghị chuyển đi)](https://momentjs.com/docs/#/project-status/)
- [mui-x PR #23087 — bundle size các date lib: date-fns 11,07 KB / moment 21,45 KB](https://github.com/mui/mui-x/pull/23087)
- [weight-check — so sánh bundle: dayjs 3,0 KB, nhỏ hơn moment 96%](https://www.npmjs.com/package/weight-check)
- [should-install — moment: 3 lỗ hổng high, chưa vá 878+ ngày](https://www.npmjs.com/package/should-install)
- [Moment npm — Security Review 2025](https://safeguard.sh/resources/blog/moment-npm)
- [day.js.org — 2KB, plugin relativeTime, locale vi](https://day.js.org/docs/en/plugin/relative-time)
- [Snyk — dayjs 1.11.23 (08/2026), 0 CVE](https://security.snyk.io/package/npm/dayjs)
- [date-fns GitHub — v4.4.0 (05/2026), first-class timezone](https://github.com/date-fns/date-fns)
- [Hermes — Intl support native (RN/Expo)](https://hermesengine.dev/docs/intl)
- [Web Features Explorer — Temporal: Safari chưa hỗ trợ, Baseline bị chặn từ 01/2026](https://web-platform-dx.github.io/web-features-explorer/features/temporal/)
- [MDN — Intl.RelativeTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat)

**Tiện ích chung**
- [Toss Tech — es-toolkit: 97% nhỏ hơn, 2× nhanh hơn, 10M downloads/tuần (04/2026)](https://toss.tech/article/45389)
- [Toss Tech — nguồn gốc es-toolkit: bundle giảm 30× so với lodash (06/2026)](https://toss.tech/article/50693)
- [es-toolkit — Performance benchmarks vs lodash](https://es-toolkit.dev/performance.html)
- [dev.to — Top 10 JavaScript Utility Libraries in 2026](https://dev.to/evanmoon/top-10-javascript-utility-libraries-in-2026-f76)
- [Grafana PR #125304 — clsx 330 B vs classnames 729 B](https://github.com/grafana/grafana/pull/125304)

**Khác**
- [Zod 4.6 release + Zod 4 stable](https://zod.dev/blog/zod-4-6)
- [Next.js — CSS Modules docs (khuyến nghị clsx)](https://nextjs.org/docs/app/building-your-application/styling/css-modules)

**Nội bộ (bằng chứng audit)**
- [packages/core/src/format.ts](../../packages/core/src/format.ts), [identity.ts](../../packages/core/src/identity.ts), [labs.ts](../../packages/core/src/labs.ts), [triage.ts](../../packages/core/src/triage.ts)
- [packages/ui/src/config.ts](../../packages/ui/src/config.ts), [DESIGN.md](../../DESIGN.md), [pnpm-lock.yaml](../../pnpm-lock.yaml)

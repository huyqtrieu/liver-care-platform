# Spec: M2-L4 — BFF web, đăng nhập thật và xử lý hết hạn token — V1

Status: implemented (chủ dự án duyệt 2026-12-23: OQ 1 chọn (a), OQ 2 chọn `VERCEL_ENV=preview`)

Nguồn yêu cầu: [M2-BRD](../docs/01-requirements/milestones/M2-BRD.md) mục 6 "L4"; SRS FR-1001, FR-1002;
ADR-011 (ARCHITECTURE 10.1); GAP-18, GAP-25 (PROTOTYPE-GAPS); HZ-55, HZ-60 (HAZARD-LOG).
Spec này chỉ chốt cách làm; chỗ nào lệch M2-BRD thì M2-BRD thắng.

## Objective

Nhân viên đăng nhập web bằng tài khoản thật của `apps/api` (mật khẩu → TOTP), token không bao giờ vào JavaScript
trình duyệt, phiên hết hạn được làm mới đúng một lần cho mọi request đang chờ, và đăng xuất thu hồi phiên ở server.

Người dùng: bác sĩ, điều dưỡng, trưởng khoa, quản trị trên web dashboard tại khoa (máy dùng chung).

Thành công khi:

- Đăng nhập 2 bước trên web gọi API thật qua BFF; access/refresh token chỉ nằm trong cookie `httpOnly; SameSite=Strict`
  (`Secure` khi production).
- `Shell` lấy tên, vai trò, `teamIds` từ `GET /v1/me`; nút Đăng xuất gọi `POST /v1/auth/logout` và xóa cookie.
- Access hết hạn (`accessExpired`) → BFF refresh rồi gửi lại; N request đồng thời → đúng 1 lần gọi refresh.
- `refreshReused` / `sessionMax` / `idle` → xóa cookie, về `/login` (reauth trên web là L9).
- Màn đăng nhập không lộ trạng thái khóa (GAP-25).
- Chế độ mock hiện tại (dữ liệu `packages/core`) vẫn chạy khi không cấu hình `API_BASE_URL`.

## Thiết kế

Hai chế độ, chọn theo env phía server của `apps/web`:

| Chế độ | Điều kiện                 | Đăng nhập                                | Dữ liệu màn hình                              |
| ------ | ------------------------- | ---------------------------------------- | --------------------------------------------- |
| mock   | `API_BASE_URL` trống      | `api.login`/`verifyMfa` mock như hôm nay | mock `packages/core`                          |
| thật   | `API_BASE_URL` có giá trị | BFF → `apps/api`                         | mock, dưới tài khoản mock cùng vai trò (OQ 1) |

BFF (Next.js route handlers, chạy server):

| Route BFF               | Gọi API                               | Cookie                                            |
| ----------------------- | ------------------------------------- | ------------------------------------------------- |
| `POST /api/auth/login`  | `POST /v1/auth/staff/login`           | không đặt (challenge trả về body, chỉ dùng 1 lần) |
| `POST /api/auth/mfa`    | `POST /v1/auth/staff/mfa`             | đặt `lc_at`, `lc_rt`                              |
| `POST /api/auth/logout` | `POST /v1/auth/logout`                | xóa cả hai, kể cả khi API lỗi                     |
| `GET /api/me`           | `GET /v1/me`                          | làm mới nếu đã refresh                            |
| `ALL /api/v1/[...path]` | `/v1/<path>` cùng method, query, body | làm mới nếu đã refresh; cho các lát cắt sau       |

- Body/response đi qua parse bằng schema `@liver-care/contracts` ở BFF; lỗi API trả nguyên envelope `{code, …}`.
- BFF chuyển tiếp `X-Request-ID` và `X-Activity` của trình duyệt; không tự thêm header khác (helper `X-Activity` là L9).
- Body của `mfa` chỉ trả `{idleExpiresAt, sessionExpiresAt}` cho trình duyệt, không trả token.
- `proxy.ts`: chế độ thật kiểm có cookie `lc_rt` (chỉ là kiểm lạc quan, như hôm nay); chế độ mock giữ `lc_demo`.
- `app/api/ai/trich-xuat/route.ts`: chế độ thật đọc phiên qua `GET /v1/me` thay `lc_demo`.

Refresh single-flight — `packages/core/src/session-tokens.ts` (thuần, không phụ thuộc Next hay React; L5 dùng lại):

```ts
// Gọi `call(accessToken)`; gặp 401 accessExpired → refresh dùng chung theo refresh token → gọi lại đúng 1 lần.
export function createSessionTokens(opts: { refresh: (refreshToken: string) => Promise<AuthTokens> }): {
  run<T>(tokens: AuthTokens, call: (accessToken: string) => Promise<T>): Promise<{ result: T; tokens: AuthTokens }>
}
// Lỗi kết thúc phiên (refreshReused | sessionMax | idle | refresh 401) ném SessionEnded(reason).
```

- Khóa single-flight là refresh token hiện tại: request thứ 2…N cầm cùng refresh token cũ nhận cùng promise, không gọi
  refresh lần nữa (tránh tự kích hoạt phát hiện dùng lại và mất cả family — HZ-60).
- Kết quả refresh giữ thêm một khoảng ngắn (cấu hình, mặc định 10 giây) cho request đến muộn còn cầm cookie cũ.
- shortcut: map single-flight nằm trong bộ nhớ một tiến trình Next; đủ cho V1 (một container web — DEPLOYMENT).
  Chạy nhiều bản web thì cần sticky session hoặc kho dùng chung.

Chặn build demo (GAP-18): `next.config.ts` ném lỗi khi `NODE_ENV=production` và `NEXT_PUBLIC_DEMO=1`, trừ
`VERCEL_ENV=preview` (OQ 2); logic ở `packages/core/src/demo-guard.ts`, có test. Image Docker và profile `app` của
Docker Compose vì vậy không còn bật demo.

Idle ở chế độ thật: hết 15 phút không thao tác thì `IdleGuard` đăng xuất về `/login` (server cũng đã kết thúc phiên);
reauth giữ nháp trên web là L9.

GAP-25: bỏ thông báo "Tài khoản tạm khóa đến …" và nhánh `m.includes('khóa')` ở `app/login/page.tsx`; mọi lỗi
bước 1 hiện một câu chung (theo OQ-070 mặc định "không").

## Tech Stack

Next.js 16.5 (route handlers, `cookies()`), React 19.3, zod 4 + `@liver-care/contracts`, `packages/core` (tsup).
Không thêm dependency.

## Commands

```bash
pnpm typecheck && pnpm test && pnpm lint             # trước mỗi commit
pnpm --filter @liver-care/core test                   # test session-tokens, demo-guard
pnpm infra:up && cd apps/api && pnpm build && node dist/main.js   # API thật cho kiểm tay
API_BASE_URL=http://localhost:3200 pnpm web           # web chế độ thật, cổng 3100
pnpm web                                              # web chế độ mock
NODE_ENV=production NEXT_PUBLIC_DEMO=1 pnpm --filter web build   # phải fail
```

## Project Structure

```text
packages/core/src/session-tokens.ts(.test.ts)   single-flight refresh + phân loại lý do 401
packages/core/src/demo-guard.ts(.test.ts)       assertNoDemoInProduction(env)
apps/web/lib/bff/                               phía server: gọi API, đọc/ghi cookie, run() của session-tokens
apps/web/lib/client/                            phía trình duyệt: auth.ts, me.ts (mỗi domain một file), fetch.ts (helper nền)
apps/web/app/api/auth/{login,mfa,logout}/route.ts
apps/web/app/api/me/route.ts, apps/web/app/api/v1/[...path]/route.ts
apps/web/lib/demoSession.ts                     giữ cho chế độ mock; chế độ thật đi lib/client
```

## Code Style

Theo `CLAUDE.md` và `apps/web/AGENTS.md` (đọc tài liệu Next 16 trong `node_modules/next/dist/docs/` trước khi viết
route handler). Ví dụ dáng mong đợi:

```ts
export async function POST(req: Request) {
  const body = staffMfaBodySchema.safeParse(await req.json())
  if (!body.success) return Response.json({ code: 'VALIDATION_FAILED', message: 'Invalid body' }, { status: 400 })
  const res = await api('/v1/auth/staff/mfa', { method: 'POST', body: body.data })
  if (!res.ok) return res.passThrough()
  await setTokens(authTokensSchema.parse(res.body))
  return Response.json({ idleExpiresAt: res.body.idleExpiresAt, sessionExpiresAt: res.body.sessionExpiresAt })
}
```

## Testing Strategy

- `packages/core` (`node --test`): `session-tokens` — 1 request hết hạn → 1 refresh + gọi lại; 5 request đồng thời →
  1 refresh; request muộn trong 10 s dùng kết quả đã có, sau 10 s refresh mới; `refreshReused`/`sessionMax`/`idle` →
  `SessionEnded`; refresh lỗi mạng không ném `SessionEnded` (không đá người dùng ra vì mất mạng); gọi lại vẫn 401 →
  không vòng lặp. `demo-guard` — 4 tổ hợp `NODE_ENV` × `NEXT_PUBLIC_DEMO`.
- Web chưa có test runner (quyết định 2026-12-22): kiểm tay trên trình duyệt với API local + seed, ghi trong commit/PR:
  đăng nhập `bs.an` → `/v1/me` đúng tên/vai trò; cookie `httpOnly` (không đọc được bằng `document.cookie`);
  sai mật khẩu/khóa cùng một câu; token hết hạn → refresh 1 lần (xem log API); đăng xuất → refresh cũ 401.
- `pnpm test:int` của `apps/api` không đổi (không sửa API).

## Boundaries

- Always: contract trước, parse bằng schema contracts ở BFF; không log/echo token, mật khẩu, mã TOTP; chạy
  `pnpm typecheck && pnpm test && pnpm lint` trước commit; cập nhật HZ-55, HZ-60, GAP-18, GAP-25 (bump version + lịch sử).
- Ask first: thêm dependency; sửa `apps/api` (L4 chỉ là client); đổi hành vi chế độ mock; đổi `access.ts`.
- Never: token trong `localStorage`/`sessionStorage`/JS; push; đọc `client-docs/`; quyết định OQ-070 hay câu chữ lâm sàng.

## Success Criteria

1. Đăng nhập 2 bước thật trên web (chế độ thật) tới trang chủ theo vai trò lấy từ `GET /v1/me`.
2. `document.cookie` không chứa `lc_at`/`lc_rt`; cookie có `HttpOnly`, `SameSite=Strict`, `Path=/`.
3. Test core: N request đồng thời → 1 lần refresh; lý do kết thúc phiên → về `/login`.
4. Đăng xuất → API thu hồi family (refresh cũ → 401), cookie bị xóa.
5. Sai mật khẩu, tài khoản không tồn tại, tài khoản bị khóa → cùng một câu trên màn.
6. `NODE_ENV=production` + `NEXT_PUBLIC_DEMO=1` → build fail với thông báo rõ.
7. Chế độ mock vẫn chạy như trước (kiểm tay: đăng nhập demo, một trang bác sĩ).
8. Kiểm tra mặc định xanh; không thêm lint warning.

## Out of Scope (Deferred)

- Reauth và cảnh báo idle trên web, header `X-Activity` tự động — L9.
- Màn dữ liệu (danh sách/chi tiết người bệnh…) gọi API thật — từng lát cắt theo GAP-28 (trừ khi chọn khác ở OQ 1).
- Kích hoạt tài khoản (`app/activate`) — L14. Mobile — L5.
- Kho single-flight dùng chung nhiều tiến trình — khi chạy nhiều bản web.
- CSRF token riêng: `SameSite=Strict` + route BFF chỉ nhận JSON là đủ cho V1 (ghi lại để Tech lead/CSO xem).

## Open Questions

1. ~~Dữ liệu màn hình sau khi đăng nhập thật~~ — **chốt (a)** (chủ dự án 2026-12-23): đăng nhập thật xong, màn hình
   chạy bằng tài khoản mock cùng vai trò (`apps/web/lib/mode.ts`), tên thật từ `GET /v1/me`, dòng "Dữ liệu mẫu, chưa
   nối API" ở Shell; màn chuyển dần theo GAP-28.
2. ~~Bản Vercel demo~~ — **chốt** (chủ dự án 2026-12-23): build production có `NEXT_PUBLIC_DEMO=1` chỉ được khi
   `VERCEL_ENV=preview`.
3. CSRF ngoài `SameSite=Strict` — đề xuất không làm ở L4, chờ Tech lead + CSO.
4. Ký duyệt: single-flight là biện pháp HZ-60 → ghi "ký duyệt CSO + khoa chờ" như BRD.

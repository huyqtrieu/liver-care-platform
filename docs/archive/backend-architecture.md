> **Lưu trữ — không dùng để triển khai.** Chuẩn hiện hành: ARCHITECTURE (ADR), TECH-STACK, SRS.

# Kiến trúc backend — Liver Care Platform (`apps/api`)

> Nghiên cứu & đề xuất cho backend NestJS thay thế mock `packages/core/src/api.ts`.
> Thời điểm khảo sát: **tháng 12/2026**. Mọi phiên bản trong tài liệu đã được kiểm chứng qua web_search (URL trong [mục 9](#9-nguồn-tham-khảo)).
>
> ⚠️ **Các mục mâu thuẫn với TECH-STACK/ARCHITECTURE ADR đã bị thay thế — xem [`docs/02-architecture/TECH-STACK.md`](../02-architecture/TECH-STACK.md) (bản 1.2), [`docs/02-architecture/ARCHITECTURE.md`](../02-architecture/ARCHITECTURE.md) (bản 1.7, mục 10 ADR) và [`docs/02-architecture/DEPLOYMENT.md`](../02-architecture/DEPLOYMENT.md) (bản 1.2).** Đây là tài liệu research; khi có khác biệt, TECH-STACK/ADR/SRS 2.6 là chuẩn.
>
> **Ghi chú audit đa vai trò vòng 1 (2026-12-22)** — đã sửa tại chỗ trong thân tài liệu:
> - **Core vs contracts**: schema API nằm ở `@liver-care/contracts`; `@liver-care/core` chỉ chứa hàm thuần + mock client, **có bước build tsup → `dist/`** để `apps/api` import (triage/meld/peld/labs/identity/access).
> - **Error envelope**: một envelope duy nhất theo ADR-010 `{ statusCode, code, message, error, details? }` — `code` máy đọc được (`AUTH_REQUIRED`, `MFA_REQUIRED`, `SCOPE_DENIED`, `CONSENT_REQUIRED`, `RATE_LIMITED`, `VALIDATION_FAILED`, `SERVICE_UNAVAILABLE`, …).
> - **Upload**: tạo document **không** cần đồng ý `aiReading` (consent chỉ là cổng cho bước AI); presigned **POST policy** có `content-length-range`; trạng thái `scanStatus pending→clean|infected|failed(timeout)` và `ai none→reading→extracted→approved|rejected|failed`.
> - **Web token**: BFF (Next.js giữ token, cookie `httpOnly; Secure; SameSite=Strict`) → API không dùng cookie, CORS `credentials: false` là đúng.
> - **Guard**: phạm vi người bệnh xác định **từ tài nguyên** (document/appointment → `patientId`), không chỉ `req.params.id`; `can()` trả false khi thiếu patient cho quyền gắn BN.
> - **Phiên**: access TTL 15 phút ≠ idle 15 phút; idle reauth thực thi ở server qua bản ghi phiên/refresh-token family có `lastActivityAt`; refresh nhân viên tối đa 12 giờ, người bệnh 30 ngày.
> - **AI**: `ai-extractor` = adapter gọi **server OCR nội bộ BV** (không tự train).
> - **Queue fallback** (FR-1205): chuyển sang backend PostgreSQL **thủ công theo runbook** (ADR-008) + spike xác minh ở M1; sự kiện cảnh báo qua transactional outbox (NFR-035).
>
> **Ghi chú cập nhật 2026-12-22** (các điểm dưới đây thay thế nội dung tương ứng trong thân tài liệu):
> - Contract dùng chung nằm ở package riêng **`@liver-care/contracts`** (`packages/contracts`) — thay cho đề xuất đặt trong `@liver-care/core` ở mục 1 (ARCHITECTURE.md ADR-002).
> - `apps/api` hiện pin `@nestjs/* ^11.0.0` (không phải ^11.2.x).
> - BullMQ **6.9.0 đã phát hành** (npm, peer `pg` cho backend PostgreSQL) → dùng `bullmq ^6.9.0`; ioredis mới nhất **6.2.0** → `ioredis ^6.2.0`.
> - PostgreSQL: mặc định 18; nếu nhà cung cấp chưa có 18 thì dùng 17 (fallback).
>
> **Ghi chú audit đa vai trò vòng 2 (2026-12-22)** — chuẩn hiện hành: TECH-STACK 1.3, DEPLOYMENT 1.3, SRS 2.7; các điểm dưới đây thay thế nội dung tương ứng trong thân tài liệu:
> - **Xét nghiệm**: bảng chuẩn hóa `LabResult`/`lab_results` (SRS, ADR-014) thay JSONB `labs` trên `patients` ở mục 6 (dòng "Lý do Postgres" và danh sách cột JSONB).
> - **ai-extractor** là **container riêng** (adapter, chỉ nhận kết nối từ worker, gọi server OCR nội bộ BV — ADR-015), không chạy trong process worker.
> - **Leo thang cảnh báo bền vững**: `DangerAlert.escalateAt` lưu DB + bộ quét định kỳ là nguồn chuẩn; job BullMQ chỉ tăng tốc (ADR-012).
> - **Valkey**: bật AOF, `maxmemory-policy noeviction` cho queue BullMQ (cấu hình dev ở `docker-compose.yml` gốc repo).
> - **Runtime V1**: Docker Compose trên VM (không Kubernetes ở V1) — các nhắc "K8s" ở mục 6/8 chỉ là lựa chọn tương lai.
> - **Test runner**: `packages/*` dùng `node --test` (hiện có); `apps/api` chốt ở sprint 0 (đề xuất Vitest) — dòng "jest + supertest" ở cây thư mục là gợi ý cũ.
> - Câu hỏi mở chỉ theo [`docs/decisions/OPEN-QUESTIONS.md`](../decisions/OPEN-QUESTIONS.md) (OQ-xxx).
> - Trích dẫn "Điều 25 / Điều 26.2.b" ở mục 5: Điều khoản tương ứng của Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP — chờ pháp chế xác minh (số điều cũ theo NĐ 13/2023/NĐ-CP, đã hết hiệu lực).

---

## 1. Tóm tắt khuyến nghị

| Hạng mục | Khuyến nghị | Lý do chính |
|---|---|---|
| Framework | **Giữ NestJS 11** (^11.2.x), Express; lên NestJS 12 khi đã có contract zod | Repo đang pin Nest 11 + TS 5.7.3; Nest 12 (08/2026) thêm Standard Schema validation + OpenAPI từ schema — là lộ trình nâng cấp tự nhiên sau khi contract-first zod đã vào |
| Validation & contract | **zod 4.6** contract-first từ shared package (`@liver-care/contracts`), types = `z.infer` | Một nguồn sự thật cho cả web, mobile, backend; zod 4 là Standard Schema — dùng thẳng được trong Nest 12 |
| OpenAPI | `@asteasolutions/zod-to-openapi` + `@nestjs/swagger` (sinh từ **chính** schema zod) | Không trùng lặp schema; Swagger UI tại `/docs` **chỉ ở môi trường không phải production** |
| Database | **PostgreSQL 18** (managed VN hoặc self-host) | Chuẩn cho dữ liệu quan hệ + JSONB; hỗ trợ append-only audit, RLS, pgcrypto |
| ORM | **Drizzle ORM 0.45.x** (schema-as-code, drizzle-zod) | Type-safety suy luận, migration là file SQL duyệt được, tương tác tốt với contract zod, không engine ngoài |
| Auth | **JWT access (15 phút) + refresh rotation** qua `@nestjs/passport`/`passport-jwt` (refresh nhân viên tối đa 12 giờ, người bệnh 30 ngày); idle reauth 15 phút thực thi ở server qua bản ghi phiên `lastActivityAt`; mật khẩu **argon2id**; MFA **TOTP (otplib 13)**; OTP SMS cho người bệnh; web qua BFF (Next.js giữ token) | Khớp 1:1 với luồng mock hiện tại (login 2 bước + `authPolicy`) |
| Phân quyền | **Tái dùng `can()`/`PERMS`/`grants` từ `@liver-care/core` (bản build tsup)** trong `PermissionsGuard`; phạm vi BN lấy từ tài nguyên; scope `teamId` đẩy xuống chính câu SQL | Không viết lại ma trận quyền; scope trong query (comment trong `access.ts` đã yêu cầu điều này) |
| Queue | **BullMQ 6.9 + Redis 8 / Valkey 8** (fallback: backend PostgreSQL của BullMQ 6.9) | Push, AI extract, scan virus đều là job không đồng bộ; BullMQ 6.9 thêm backend Postgres nếu hạ tầng bệnh viện không có Redis |
| File storage | **S3-compatible presigned URL** (`@aws-sdk/client-s3`): VNG Cloud vStorage ở production, MinIO ở dev | Upload trực tiếp client → storage, backend không phải chịu tải file; vStorage có region HCM01/HAN01 tại VN |
| Notification | `expo-server-sdk` 8 (mobile) + `web-push` 4 (web), gửi qua queue BullMQ | Đúng yêu cầu push lịch hẹn/kết quả/tin nhắn trong FEATURES.md |
| Logging & config | `nestjs-pino` 5 (pino 10), request-id, redact dữ liệu nhạy cảm; `@nestjs/config` 4 + validate env bằng zod; `@nestjs/terminus` health check | Không log giá trị lâm sàng (quy tắc `AuditEvent.detail`); fail-fast khi env sai |
| Lưu trữ dữ liệu | **Ưu tiên hạ tầng tại VN** (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP); AI route bản đích gọi **ai-extractor (adapter gọi server OCR nội bộ BV)** — chuỗi cổng: khóa dịch vụ → ai-extractor hoạt động (cờ vận hành) → phiên → scope → đồng ý `aiReading` | Dữ liệu sức khỏe là dữ liệu cá nhân nhạy cảm; chuyển ra nước ngoài cần DPA + hồ sơ đánh giá tác động + thông báo Bộ Công an (không áp dụng cho AI — chạy nội bộ) |

---

## 2. Ràng buộc hiện trạng

Đọc từ code và tài liệu hiện có (tháng 12/2026):

1. **`apps/api` mới chỉ là scaffold**: `GET /health`, `GET /patients`, `GET /patients/:id` với seed trong bộ nhớ (`src/patients/*`). NestJS `^11.0.0` (thực tế 11.2.x), TypeScript **5.7.3**, CommonJS, Express, port `3200`, pnpm workspace (`@liver-care/api`). Chưa có test, chưa có DB, chưa có auth.
2. **Toàn bộ nghiệp vụ nằm ở `packages/core/src/api.ts`** (79 phương thức async): triage, hồ sơ, thuốc, ghi chú lâm sàng, tài liệu + AI extract, lịch hẹn, quy trình ghép, tin nhắn, quản trị nhân sự/nhóm, break-glass, xuất CSV, audit, OTP/TOTP. Backend mới **phải tái hiện đúng ngữ nghĩa các hàm này** để web/mobile đổi mock → HTTP không phải viết lại UI.
3. **Mô hình phân quyền đã được chuẩn hoá trong `packages/core/src/access.ts`**: `PERMS` (28 quyền), `grants` theo `Role`, `can(me, perm, patient)` với scope `teamId` + `PatientLink` + `AccessGrant`, `authPolicy` (khóa 5 lần/15 phút, 3 lần/24h → admin mở, OTP 5 lần sai thì hủy mã, break-glass 4 giờ…). Các comment trong code đã chỉ rõ: *"[backend] must run the same check on every request, with the scope in the DB query itself"* — đây là ràng buộc kiến trúc bắt buộc.
4. **Các hàm thuần tuý tái dùng được ngay ở server**: `triage.ts`, `meld.ts`, `peld.ts`, `labs.ts`, `labels.ts`, `identity.ts`, `access.ts` — không phụ thuộc DOM/browser. `api.ts` (mock) chỉ dành cho client.
5. **`@liver-care/core` chưa build được cho CJS**: `package.json` trỏ thẳng `main: "src/index.ts"` (`type: module`, `noEmit`). NestJS 11 (CommonJS, compile bằng `tsc`) **không thể import trực tiếp** TS source. → **Đã chọn (TECH-STACK 1.2):** làm cả hai — schema API tách sang `packages/contracts` (build tsup), **và** `@liver-care/core` cũng build tsup (dual ESM/CJS + `.d.ts`) để `apps/api` import hàm thuần; đây là việc tiên quyết của sprint 1.
6. **Ràng buộc từ SRS**: NFR-002 (AI ≤ 20 MB/tệp, rate-limit ~30/user/giờ); NFR-010 (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP: căn cứ pháp lý từng xử lý, consent `care|aiReading|research`, xử lý dữ liệu bằng AI cần đồng ý `aiReading` + quy trình vận hành model nội bộ — NFR-071); NFR-011 (scope theo nhóm + break-glass có lý do/thời hạn/rà soát); NFR-012 (audit đầy đủ, không lưu giá trị lâm sàng hay nội dung tin nhắn trong log). Endpoint AI prototype đã có cổng bảo vệ; bản đích dùng chuỗi cổng FR-407: khóa dịch vụ → ai-extractor hoạt động (cờ vận hành) → phiên → scope → consent.
7. **Đặc thù dữ liệu bệnh viện VN**: hạ tầng có thể không có internet ra ngoài ổn định, ngân sách hạn chế → ưu tiên stack tự chủ, ít dịch vụ phụ thuộc, chạy được hoàn toàn nội địa; dữ liệu nhạy cảm (hồ sơ bệnh án) theo **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP** → lưu trữ trong nước hoặc, nếu ra nước ngoài, phải có DPA + hồ sơ đánh giá tác động + thông báo Bộ Công an (A05), biện pháp bảo vệ và quy định riêng cho dữ liệu nhạy cảm.

---

## 3. Cấu trúc module & boilerplate

### 3.1 Nguyên tắc tổ chức

- **Feature module**: mỗi nghiệp vụ một thư mục `src/modules/<domain>/` gồm `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `dto/` (zod), `*.types.ts`. Module **chỉ export những provider module khác thực sự cần** (ví dụ `AuditService`, `ScopeService`).
- **Controller mỏng**: parse → gọi service → trả domain object. Không chứa nghiệp vụ, không chứa SQL. Mọi input qua zod pipe; mọi output qua interceptor chuẩn hoá envelope lỗi.
- **Service chứa nghiệp vụ + gọi `guard` logic** (tái dùng `can()`); **repository chứa toàn bộ SQL** (Drizzle) — scope `teamId` nằm trong câu truy vấn (`WHERE … AND (team_id = ANY($1) OR …)`).
- **Cross-cutting ở `common/`**: guards, decorators, filters, interceptors, pipes — đăng ký **global** qua `APP_*` token trong `AppModule` (không phải `app.useGlobalX()` trong `main.ts` — để test được).
- **Không import chéo module ngang hàng**; dữ liệu chung qua `@liver-care/contracts` (schema + types), `@liver-care/core` (hàm thuần, bản build) và `DatabaseModule` (global).
- **Versioning**: URI prefix **`/v1`** bằng `app.setGlobalPrefix('v1', { exclude: ['health', 'health/ready'] })` ngay từ đầu (health check để ngoài prefix: `GET /health`). Swagger tại `/docs` chỉ khi `NODE_ENV !== 'production'`.
- **DI convention**: `constructor(private readonly x: XService)`; mọi thứ qua interface khi cần mock trong test; token injection qua `@Inject()` + `InjectionToken` cho client hạ tầng (S3, queue, SMS).

### 3.2 Cây thư mục đề xuất

```
apps/api/
├── src/
│   ├── main.ts                     # bootstrap: helmet, CORS allowlist, prefix /v1,
│   │                               # swagger /docs, shutdown hooks, pino logger
│   ├── app.module.ts               # ghép module; đăng ký APP_* global enhancers
│   ├── config/
│   │   ├── env.schema.ts           # zod schema cho toàn bộ biến môi trường
│   │   ├── configuration.ts        # parse + validate env (fail fast), export typed config
│   │   └── config.module.ts        # ConfigModule.forRoot({ isGlobal: true, validate })
│   ├── common/
│   │   ├── decorators/
│   │   │   ├── public.decorator.ts         # @Public() bỏ qua JwtAuthGuard
│   │   │   ├── permissions.decorator.ts    # @Permissions('record:read', …)
│   │   │   └── current-user.decorator.ts   # @CurrentUser() → Me (từ req.user)
│   │   ├── guards/
│   │   │   ├── auth.guard.ts               # JWT: xác thực + dựng principal Me
│   │   │   └── permissions.guard.ts        # RBAC + scope (teamId/links/grants) + audit denied
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts    # envelope lỗi ADR-010 { statusCode, code, message, error, details? } (requestId qua header X-Request-ID)
│   │   ├── interceptors/
│   │   │   ├── audit.interceptor.ts        # record.view/… theo metadata (tùy chọn)
│   │   │   └── request-id.interceptor.ts   # truyền X-Request-ID vào log context
│   │   ├── pipes/
│   │   │   └── zod-validation.pipe.ts      # wrapper ZodValidationPipe của nestjs-zod
│   │   └── constants.ts
│   ├── database/
│   │   ├── schema/                 # bảng Drizzle theo domain: patients.ts, auth.ts, …
│   │   ├── migrations/             # SQL do drizzle-kit generate (commit, review)
│   │   ├── seed/                   # seed idempotent từ packages/core/src/mock.ts
│   │   ├── client.ts               # pg Pool + drizzle instance (singleton)
│   │   └── database.module.ts      # @Global: DATABASE token
│   ├── modules/
│   │   ├── health/                 # @nestjs/terminus: liveness + readiness (db, redis)
│   │   ├── auth/                   # login staff 2 bước (password→TOTP), OTP bệnh nhân,
│   │   │   │                       # refresh rotation, mời/kích hoạt, reauth, logout
│   │   │   ├── strategies/         # jwt.strategy.ts, (tương lai) mfa.strategy.ts
│   │   │   └── auth.service.ts     # lockout, ghost-lock, OTP TTL — counters ở Redis
│   │   ├── users/                  # quản trị StaffUser: mời, khóa, đổi vai trò/nhóm
│   │   ├── teams/                  # CareTeam + phân bệnh nhân (patient:assign)
│   │   ├── patients/               # hồ sơ + tìm kiếm + profile/history (module mẫu §3.4)
│   │   ├── symptoms/               # SymptomReport, triage queue, markReviewed
│   │   ├── medications/            # thuốc, đổi liều, dose log
│   │   ├── appointments/           # đặt lịch, xác nhận, video (WebRTC sau)
│   │   ├── messages/               # tin nhắn + inbox
│   │   ├── documents/              # upload (presigned), review queue, duyệt/hủy, AI gate
│   │   ├── transplant/             # đánh giá PELD/MELD, các bước ghép, người hiến
│   │   ├── links/                  # PatientLink: mời/thêm/revoke thân nhân
│   │   ├── consents/               # Consent (care/aiReading/research)
│   │   ├── access-grants/          # break-glass: tạo grant, hết hạn, rà soát
│   │   ├── audit/                  # AuditEvent append-only, review
│   │   ├── storage/                # presigned POST policy/GET (S3-compatible), allowlist MIME
│   │   ├── notifications/          # push tokens + gửi qua queue (Expo, Web Push)
│   │   └── admin/                  # thống kê khoa, xuất CSV (report:export)
│   └── queue/
│       ├── queue.module.ts         # BullMQ queues + processors đăng ký
│       ├── queues.ts               # NotificationsQueue, AiExtractQueue, ScanQueue…
│       └── processors/             # ai-extract.processor.ts, push.processor.ts, …
└── test/                           # e2e: app.e2e-spec.ts, jest + supertest + db test
```

### 3.3 Wiring toàn cục (tóm tắt)

```ts
// app.module.ts
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), // zod fail-fast
    DatabaseModule,                       // @Global, cấp DATABASE
    QueueModule,                          // BullMQ
    AuthModule, HealthModule, PatientsModule, /* …mọi feature module */ ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },        // JWT (bỏ qua @Public)
    { provide: APP_GUARD, useClass: PermissionsGuard }, // RBAC + scope
    { provide: APP_PIPE, useClass: ZodValidationPipe }, // nestjs-zod
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: RequestIdInterceptor },
  ],
})
```

```ts
// main.ts (các dòng mới so với hiện tại)
app.setGlobalPrefix('v1', { exclude: ['health', 'health/ready'] });
// credentials:false đúng vì web dùng BFF: Next.js giữ token phía server, gọi API bằng Bearer — API không dùng cookie
app.enableCors({ origin: CORS_ORIGINS, credentials: false }); // allowlist, không '*'
app.use(helmet());
if (process.env.NODE_ENV !== 'production') {           // không lộ Swagger UI trên hệ thống có PHI
  SwaggerModule.setup('docs', app, buildOpenApiDocument()); // §4: sinh từ zod
}
app.useLogger(app.get(Logger));                        // nestjs-pino
await app.listen(config.port);
```

### 3.4 Module mẫu hoàn chỉnh: `patients`

**DTO — nguồn sự thật ở `@liver-care/contracts`** (không khai báo class riêng trong api; không đặt schema trong `@liver-care/core`):

```ts
// packages/contracts/src/patients/patient.schema.ts
import { z } from 'zod'
export const SeveritySchema = z.enum(['danger', 'caution', 'stable'])
export const PatientIdParamsSchema = z.object({ id: z.string().min(1) })
export const PatientSummarySchema = z.object({
  id: z.string(), code: z.string(), name: z.string().min(1),
  dob: z.string(), sex: z.enum(['nam', 'nu']), severity: SeveritySchema,
})
export const ProfilePatchSchema = z.object({
  address: z.string().max(500).optional(),
  insuranceNo: z.string().max(50).optional(),
  // …caregiver, emergencyContact: tái dùng các schema con
})
export type PatientSummary = z.infer<typeof PatientSummarySchema>
```

**Controller** — mỏng, chỉ khai báo quyền + schema:

```ts
// apps/api/src/modules/patients/patients.controller.ts
@ApiTags('patients')
@Controller('patients')
export class PatientsController {
  constructor(private readonly service: PatientsService) {}

  @Get()
  @Permissions('record:read')
  @ApiOkResponse({ schema: z.array(PatientSummarySchema) }) // zod → OpenAPI
  findAll(@CurrentUser() me: Me): Promise<PatientSummary[]> {
    return this.service.findAllScoped(me)
  }

  @Get(':id')
  @Permissions('record:read')                 // scope theo :id, guard dùng can(me, perm, patient)
  @ApiParam({ name: 'id', type: 'string' })
  findOne(@Param() { id }: z.infer<typeof PatientIdParamsSchema>,
          @CurrentUser() me: Me): Promise<PatientDetail> {
    return this.service.findOneScoped(me, id)
  }

  @Patch(':id/profile')
  @Permissions('profile:edit')
  updateProfile(@Param() { id }: z.infer<typeof PatientIdParamsSchema>,
               @Body() patch: z.infer<typeof ProfilePatchSchema>,
               @CurrentUser() me: Me): Promise<void> {
    return this.service.updateProfile(me, id, patch)   // ghi audit trong cùng transaction
  }
}
```

**Service** — nghiệp vụ + gọi chuẩn hoá lỗi (khớp thông báo tiếng Việt của mock):

```ts
// patients.service.ts
@Injectable()
export class PatientsService {
  constructor(
    private readonly repo: PatientsRepository,
    private readonly audit: AuditService,
  ) {}

  async findOneScoped(me: Me, id: string): Promise<PatientDetail> {
    const patient = await this.repo.findById(id)
    if (!patient) throw new NotFoundException(`Không tìm thấy hồ sơ người bệnh có id "${id}".`)
    // Phòng thủ lớp 2 — guard đã kiểm tra, service vẫn xác nhận (trust boundary)
    if (!can(me, 'record:read', patient)) {
      await this.audit.log({ action: 'access.denied', patientId: id, outcome: 'denied',
                             detail: { perm: 'record:read' } })
      throw new ForbiddenException('Bạn không có quyền xem hồ sơ này.')
    }
    await this.audit.logView(me, id)          // record.view ≤ 1 lần/15 phút (như mock)
    return this.repo.findDetailById(id)
  }

  async updateProfile(me: Me, id: string, patch: ProfilePatch): Promise<void> {
    await this.repo.updateProfile(id, patch)  // repository tự áp scope WHERE team
    await this.audit.log({ action: 'profile.edit', patientId: id,
                           detail: { fields: Object.keys(patch).join(',') } }) // không giá trị
  }
}
```

**Repository** — scope nằm trong SQL:

```ts
// patients.repository.ts — Drizzle
@Injectable()
export class PatientsRepository {
  constructor(@Inject(DATABASE) private readonly db: Db) {}

  /** Danh sách: lọc phạm vi ngay trong câu lệnh — không kéo toàn bộ về rồi lọc. */
  async findAllFor(me: Me): Promise<PatientSummary[]> {
    const inTeam = me.teamIds.length
      ? sql`${patients.teamId} = ANY(${me.teamIds})`
      : sql`false`
    const viaGrant = sql`${patients.id} = ANY(
      ${me.grants.filter(g => new Date(g.expiresAt) > new Date()).map(g => g.patientId)})`
    const viaLink = sql`${patients.id} IN (
      SELECT patient_id FROM patient_links
      WHERE user_id = ${me.id} AND status = 'active')`
    return this.db.select(…).from(patients)
      .where(me.kind === 'staff' ? sql`(${inTeam} OR ${viaGrant})` : viaLink)
  }
}
```

**Guard quyền** — trái tim của phân quyền (chi tiết tại §6):

```ts
// common/guards/permissions.guard.ts
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector, private audit: AuditService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const perms = this.reflector.getAllAndOverride<Perm[]>(PERMISSIONS_KEY,
      [ctx.getHandler(), ctx.getClass()])
    if (!perms?.length) return true
    const req = ctx.switchToHttp().getRequest()
    const me: Me = req.user                    // AuthGuard đã dựng từ token + DB
    const pid: string | undefined = req.params?.id
    const patient = pid ? await this.audit.scope.loadPatient(pid) : undefined
    if (!perms.some(p => can(me, p, patient))) {
      await this.audit.log({ action: 'access.denied', patientId: pid,
                             outcome: 'denied', detail: { perm: perms.join(',') } })
      throw pid && perms.every(p => p === 'record:read' || p === 'note:read')
        ? new ForbiddenException('Bạn không có quyền xem hồ sơ này.')
        : new ForbiddenException('Bạn không có quyền thực hiện thao tác này.')
    }
    return true
  }
}
```

---

## 4. Validation & OpenAPI (contract-first với zod)

**Định hướng**: subagent contract đang đề xuất zod làm nguồn sự thật trong shared package — backend nên **tiếp nhận schema đó, không tạo bản sao**:

- `packages/contracts/src/**/*.schema.ts` khai báo zod schema; `packages/core/src/types.ts` dần re-export `z.infer<…>` từ contracts để web/mobile không đổi import.
- API chỉ dùng: `z.infer` cho kiểu, schema gốc cho validation, schema gốc cho OpenAPI. **Một định nghĩa, ba mục đích.**

**Tích hợp vào NestJS 11 — hai lựa chọn** (đánh giá):

| | nestjs-zod 5.6 (khuyên dùng) | class-validator |
|---|---|---|
| Nguồn schema | Zod (dùng chung với web/mobile) | Decorator trên class DTO — trùng lặp với types.ts hiện có |
| Type | Suy luận từ schema | Phải giữ `interface` song song |
| Bảo trì 2026 | Healthy (Snyk), hỗ trợ zod ^3.25 \| ^4 | Vẫn được Nest hỗ trợ nhưng đi ngược contract-first |
| OpenAPI | Dùng chung schema zod qua zod-to-openapi | `@nestjs/swagger` đọc decorator — schema thứ 2 |

- **Chọn `nestjs-zod@5.6`**: `ZodValidationPipe` đăng ký global (như §3.3). Với zod 4, các schema shared dùng trực tiếp qua `@Body(schema)`/`createZodDto(schema)`; lỗi 400 trả về chi tiết theo `z.flattenError`.
- **OpenAPI từ chính schema**: dùng `@asteasolutions/zod-to-openapi@9` xây registry (component schemas + paths), rồi merge vào document của `@nestjs/swagger@11` (chỉ dùng Swagger cho auth header, tags, UI). Như vậy **không có định nghĩa DTO thứ hai**.
- **Lộ trình Nest 12 (không chặn, chỉ là tương lai)**: Nest 12 (08/2026) có `StandardSchemaValidationPipe` + decorator nhận `schema` option **native** (zod là Standard Schema), và `@nestjs/swagger@12` sinh OpenAPI từ cùng schema (`createSchema` từ `zod-openapi`). Khi contract zod đã ổn định, nâng Nest 11 → 12 là bỏ bớt glue (nestjs-zod), không phải viết lại contract. **Vì vậy: không đưa schema Nest-specific vào shared package — chỉ zod thuần.**

**Quy ước schema API**: `*ParamsSchema` (path/query), `*BodySchema` (payload), `*ResponseSchema` (trả về); tất cả đặt cạnh domain trong `@liver-care/contracts` (`packages/contracts/src/<domain>/`). DTO trả về phải **khớp** response schema (không trả trực tiếp entity DB — ví dụ không lộ `insuranceNo` đầy đủ, `phone` thân nhân luôn che số như `maskPhone`).

---

## 5. Database & ORM

### 5.1 PostgreSQL 18

- Phiên bản: **PostgreSQL 18.x** (18.7 — 11/2026; 19 đang RC2). Nếu provider chỉ có 17.x thì dùng 17 (vẫn được hỗ trợ đến 2029+).
- Lý do Postgres: JSONB cho `labs/growth/assessments/complications/transplant/stoolHistory` (P1 — chuẩn hoá dần sau), RLS phòng thủ lớp 2, `pgcrypto` cho mã hoá cột nhạy cảm, transaction + row lock cho audit cùng lúc ghi.
- **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP**: dữ liệu sức khỏe là *dữ liệu cá nhân nhạy cảm*. Ưu tiên **lưu trữ nội địa**; mọi xử lý phải có căn cứ (consent `care`), chuyển ra nước ngoài phải đủ điều kiện (DPA + hồ sơ đánh giá tác động + thông báo Bộ Công an A05).

### 5.2 Hosting DB tại VN

| Phương án | DB | Lưu ý tuân thủ & vận hành |
|---|---|---|
| **VNG Cloud vDB PostgreSQL** (HCM01/HAN01) — khuyến nghị nếu dùng cloud VN | Managed, standalone hoặc cluster 1 writer + N readers | Dữ liệu tại VN; vẫn cần hợp đồng xử lý/DPA với nhà cung cấp (Điều khoản tương ứng của Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP — chờ pháp chế xác minh (số điều cũ theo NĐ 13/2023/NĐ-CP, đã hết hiệu lực)) |
| FPT Cloud Database Engine | Managed PostgreSQL (có cả Redis, Timescale…) | Tương đương VNG; chọn theo giá/hợp đồng bệnh viện |
| Viettel IDC / VNPT Cloud (thuê VM) | Tự cài Postgres + MinIO + Valkey bằng Docker/K8s | Toàn quyền, chi phí thấp, cần đội vận hành |
| Self-host tại bệnh viện | Docker Compose/K8s nội bộ | Dữ liệu không rời bệnh viện — an toàn nhất về pháp lý; dev cũng dùng cách này |
| Supabase | Region gần nhất = **Singapore** → dữ liệu ra nước ngoài | Phải làm trọn thủ tục đánh giá chuyển dữ liệu xuyên biên giới (Điều khoản tương ứng của Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP — chờ pháp chế xác minh (số điều cũ theo NĐ 13/2023/NĐ-CP, đã hết hiệu lực)) trước khi chuyển; **không dùng cho production** khi chưa có DPA riêng với Supabase; chỉ cân nhắc cho môi trường thử |

**Khuyến nghị**: dev = Docker Compose (postgres:18, minio, valkey) — không cần internet; production = managed VN (VNG/FPT) hoặc self-host theo điều kiện bệnh viện. Backups cũng nội địa.

### 5.3 So sánh ORM (kiểm chứng 12/2026)

| Tiêu chí | **Drizzle 0.45.x** ⭐ | Prisma 7.10 | TypeORM 0.3→1.0 | Kysely |
|---|---|---|---|---|
| Mô hình | Schema-as-code (TS), query builder SQL | Prisma schema (.prisma) + client sinh mã | Entity + decorator, Data Mapper | Query builder thuần, schema viết tay |
| Type-safety | Suy luận trực tiếp (không codegen); bắt null, partial select, relations | Sinh client — rất chặt; cần codegen | Yếu nhất (string keys nhiều chỗ) | Mạnh, nhưng schema phải tự viết/đồng bộ |
| Migration | drizzle-kit: sinh **file SQL** duyệt được; drift check (`drizzle-kit check`) | `prisma migrate`: mature, **drift detection** tốt nhất | Migration class TS, dễ lệch schema | Không có — dùng công cụ ngoài (node-pg-migrate) |
| Performance | SQL trực tiếp, không engine, không overhead | v7 Rust-free GA (từ 6.16) + driver adapter `@prisma/adapter-pg` — nhanh hơn trước | Trung bình; query builder có lớp trừu tượng | Nhanh nhất (SQL thuần) |
| Postgres features | Đầy đủ: jsonb, array, range, raw SQL | Một số tính năng phải `$queryRaw` | Đủ nhưng API phức tạp | Đầy đủ (viết SQL tay) |
| Hệ sinh thái 2026 | `drizzle-zod` (**sinh/zod kết nối trực tiếp với contract-first**), 1.0-rc (11/2026) | 8.0 đang RC; chuyển đổi liên tục gần đây | 1.0 vừa ra, cộng đồng NestJS quen thuộc | Ổn định, ít boilerplate hơn ít |
| Phù hợp dự án này | ⭐ Schema TS nằm cạnh zod; file SQL migration review được trước khi áp dụng (quan trọng với hồ sơ bệnh án) | Tốt nếu muốn drift detection + Studio; nặng hơn về tooling | Chỉ chọn nếu đội đã quen TypeORM | Cần thêm công cụ migration; boilerplate nhiều |

**Khuyến nghị: Drizzle ORM** (schema + `drizzle-zod` khớp contract-first; migration SQL duyệt trong PR). **Phương án dự phòng: Prisma 7** nếu đội ưu tiên drift detection và tooling sẵn có — cả hai đều hợp lý; quyết định cuối ghi vào ADR.

### 5.4 Ánh xạ entity → bảng (draft)

- Bảng riêng: `patients`, `care_teams`, `staff_users`, `patient_users`, `patient_links`, `access_grants`, `consents`, `symptom_reports`, `medications`, `dose_logs`, `messages`, `clinical_notes`, `medical_documents`, `doc_pages`, `appointments`, `articles`, `invites`, `refresh_tokens` (kèm family + `lastActivityAt` cho idle reauth), `login_attempts`, `push_tokens`, `notifications`, `outbox_events` (NFR-035), `audit_reviews`. OTP **không** có bảng riêng — chỉ lưu hash trong Redis có TTL (bỏ `otp_codes` cũ để tránh 2 kho trạng thái). Mô hình dữ liệu chuẩn: SRS 2.6 (xét nghiệm ở bảng `LabResult` chuẩn hóa).
- JSONB trên `patients` (P1): `labs`, `stool_history`, `transplant`, `history`, `growth`, `assessments`, `complications`, `donor`, `consult_request` — đúng cấu trúc hiện có; tách bảng khi cần truy vấn/thống kê sâu (P2).
- **`audit_events` đặc biệt** (theo comment trong mock): append-only, chỉ INSERT/SELECT — thu hồi quyền UPDATE/DELETE ở role DB; lưu ≥ 10 năm — đề xuất cần duyệt; cột `prev_hash` (hash chain) là P1; review nằm ở bảng `audit_reviews` riêng (không UPDATE row gốc); `detail` chỉ chứa tên trường/số lượng.
- **Mã hoá**: at-rest = SSE trên volume/bucket; cột nhạy cảm (`insurance_no`, `phone`, `address`, secret TOTP, nội dung notes?) mã hoá app-level **AES-256-GCM** với key ngoài DB (KMS hoặc biến môi trường quản lý riêng) — không để dữ liệu lâm sàng đọc được qua dump SQL.

### 5.5 Migration & seed workflow

1. Sửa `database/schema/*.ts` → `pnpm --filter @liver-care/api db:generate` (drizzle-kit sinh SQL) → **review diff SQL trong PR** (dữ liệu bệnh án: cấm migration phá huỷ — chỉ expand/contract).
2. CI: `drizzle-kit check` (drift detection) + chạy migration trên shadow DB.
3. Deploy: chạy `drizzle-kit migrate` (có lock) **trước** khi nâng version app; rollback = migration tiến mới, không bao giờ down sau khi có dữ liệu thật.
4. Seed: chuyển `packages/core/src/mock.ts` thành seed idempotent (upsert) cho dev/demo — giữ nguyên mã `GN-2411`, tài khoản demo để UI hiện hành không phải sửa.

---

## 6. Auth & phân quyền

### 6.1 Luồng xác thực (khớp 1:1 mock `api.ts`)

**Nhân viên (2 bước, bắt buộc MFA):**
1. `POST /v1/auth/staff/login {username, password}` → kiểm tra argon2id; sai/unknown/khóa đều trả **cùng một lỗi** (chống enumeration — như mock). Thành công → `{ challengeId }` (challenge 5 phút, lưu Redis).
2. `POST /v1/auth/staff/mfa {challengeId, code}` → xác thực TOTP → cấp **access JWT (15 phút) + refresh token (rotation)**; ghi `auth.login`; xóa bộ đếm fail.
3. `POST /v1/auth/refresh {refreshToken}` — **rotation + reuse detection** (refresh cũ tái sử dụng = thu hồi toàn bộ phiên); token lưu hashed trong DB (hoặc Redis), xóa khi khóa tài khoản/deactivate/logout — đúng comment "revoke refresh tokens".
4. `POST /v1/auth/reauth {password, code}` — mở khóa sau idle (staffIdleMin 15 phút). Idle được **server thực thi**: guard cập nhật `lastActivityAt` của phiên (có throttle) và trả 401 (`code: AUTH_REQUIRED`) khi quá 15 phút không hoạt động — độc lập với TTL access token.
5. Mời: `POST /v1/users/:id/invite` → token dùng 1 lần (72h) gửi qua SMS; `POST /v1/auth/staff/activate {token, password, totpCode}` — đặt mật khẩu, ghi nhận TOTP secret, ký cam kết (`pledgeVersion`).

**Người bệnh (OTP SMS):**
- `POST /v1/auth/patient/otp {phone}` → luôn trả `{ resendAfterSec: 60 }` (không lộ số đã đăng ký); OTP 6 số, TTL 300s, tối đa 5 lần gửi/giờ, **5 lần sai thì hủy mã** (`otpFailVoid`), mã lưu **hash** trong Redis.
- `POST /v1/auth/patient/verify {phone, code}` → JWT như trên; phone chuẩn hóa `normPhone` (0xxxxxxxxx).

### 6.2 Công nghệ

| Việc | Chọn | Ghi chú 2026 |
|---|---|---|
| Hash mật khẩu | **argon2id** qua `@node-rs/argon2` (native, nhanh hơn bản JS thuần) | OWASP 2026 khuyến nghị Argon2id (memory-hard) hơn bcrypt; tham số mạnh nhưng ≤ ~50ms/lần |
| JWT | `@nestjs/jwt` + `passport-jwt` (HS512 hoặc RS256 nếu có nhiều service) | Access 15 phút (TTL tuyệt đối — **không** dùng thay cho idle; idle theo bản ghi phiên); refresh nhân viên tối đa 12 giờ (`staffMaxHours`), người bệnh 30 ngày; payload chỉ `sub`, `kind`, `jti` — quyền/phạm vi **luôn đọc lại từ DB** mỗi request |
| MFA | **TOTP** `otplib@13` (RFC 6238, kiểm chứng 12/2026) | Secret mã hoá AES-256-GCM khi lưu; `mfa: true` trên StaffUser; khóa nếu nhập sai theo `failLock` |
| Rate limit | `@nestjs/throttler@6` **với storage Redis** (chạy đúng khi nhiều instance) + bộ đếm lockout riêng trong Redis | Login: theo username **và** theo IP; ghost-lock cho username không tồn tại (như mock) |
| Mã hóa secret / băm OTP | TOTP secret: AES-256-GCM (khóa ngoài DB). OTP và refresh token: **lưu hash** (SHA-256 + pepper hoặc argon2), không mã hóa AES (NFR-013) | Refresh hash trong `refresh_tokens`; OTP hash trong Redis có TTL |

### 6.3 Lockout (tái dùng `authPolicy` từ `@liver-care/core`)

- 5 lần sai (`failLock: 5`) → khóa **15 phút** (`failLockMin`); lần khóa tự động thứ **3 trong 24h** (`hardLockPer24h: 3`) → khóa cứng, chỉ admin mở (`user.unlock` kèm `reason`).
- Bộ đếm lưu Redis (`login:fail:{username}`, `login:fail:ip:{ip}`, TTL 24h) — sống sót khi restart, chia sẻ giữa nhiều instance.
- Khóa/deactivate **chấm dứt phiên ngay**: refresh token bị thu hồi; guard kiểm tra `status === 'active'` từng request (như `guard()` trong mock).

### 6.4 Phân quyền — guard/strategy

```
Request ──► AuthGuard (JwtStrategy)
             │ verify chữ ký + exp → payload { sub, kind, jti }
             │ load user + teamIds + links(active) + grants(chưa hết hạn) → dựng Me
             │ status ≠ active → 401 "Phiên đăng nhập đã hết hạn."
             ▼
          PermissionsGuard
             │ @Permissions(perm…) + patientId xác định TỪ TÀI NGUYÊN
             │   (:id của patient, hoặc tra document/appointment/message → patientId trong DB)
             │ can(me, perm, patient)   ← import từ bản build @liver-care/core (dist)
             │   quyền gắn BN mà thiếu patient → false (từ chối)
             │ denied → audit 'access.denied' + 403 (thông báo như mock)
             ▼
          Controller/Service (repository áp scope trong SQL — lớp 3)
```

- **Tái dùng nguyên văn `can()`, `grants`, `PERMS`, `authPolicy`, `canManageUser`** từ `@liver-care/core` — không viết lại ma trận quyền ở backend (tránh drift giữa UI và server). Điểm khác duy nhất so với mock: `Me` được dựng từ token + DB mỗi request, và `head`/`admin` logic giữ nguyên (head xem toàn khoa, admin **không bao giờ** xem dữ liệu người bệnh).
- **Break-glass**: `POST /v1/patients/:id/access-grant {preset, reason(≥15 ký tự)}` với quyền `access:breakGlass` → tạo `AccessGrant` 4 giờ (`breakGlassHours`), grant đi vào `Me.grants` (tính động mỗi request → tự hết hiệu lực), ghi audit `access.breakGlass`; head rà soát sau (`reviewedBy`, `reviewNote`).
- **PatientLink**: `level: 'view'` chỉ được các quyền VIEW_ONLY; `basis: 'authorised'` không được `link:manage`/`consent:manage`; backend enforce `basis` theo tuổi (guardian khi < 18, self khi ≥ 18 — như mock).
- **Consent gate**: `consentOk(patientId, 'aiReading')` chỉ chặn **bước AI** (tạo job AI, và kiểm tra lại trong worker trước khi gọi ai-extractor và trước khi lưu kết quả) — **không** chặn upload tài liệu; cổng AI route theo thứ tự SRS (FR-407): khóa dịch vụ → ai-extractor hoạt động (cờ vận hành) → phiên → scope → consent.

---

## 7. File storage, notification, observability

### 7.1 Upload file — presigned URL (S3-compatible)

Luồng (client upload trực tiếp, backend không nhận file):

```
1. POST /v1/documents/upload-url { patientId, kind, mime, size }
   → backend: guard 'document:upload' (KHÔNG cần consent aiReading) + MIME allowlist
     (image/jpeg, png, webp, application/pdf; ≤ 20 MB theo NFR-002) + giới hạn/người/giờ
   → trả { documentId, upload: presigned POST policy (60 giây; key do server cấp,
     Content-Type, content-length-range ≤ 20 MB), expiresAt }
2. Client POST thẳng lên storage (VNG vStorage / FPT / MinIO dev)
3. Client gọi POST /v1/documents/:documentId/complete → backend dùng key gắn với documentId
   (bỏ qua objectKey client gửi), HeadObject kiểm tra kích thước, đặt scanStatus 'pending',
   ai 'none'; enqueue virus.scan (ClamAV + magic bytes)
4. scanStatus pending → clean | infected | failed(timeout). Chỉ khi 'clean' VÀ có consent
   aiReading VÀ cờ vận hành AI bật → tạo job AI: ai none → reading → extracted →
   approved | rejected | failed (duyệt từng phần: giá trị chưa duyệt giữ 'extracted')
5. Xem file: chỉ khi scanStatus 'clean'; backend cấp presigned GET ngắn hạn (60s) sau khi
   kiểm tra 'record:read' — bucket private, không bao giờ có URL công khai
```

- **SDK**: `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (`getSignedUrl`) — làm việc với mọi endpoint S3-compatible (vStorage, MinIO) chỉ bằng cách đổi endpoint/credentials.
- **Virus scan**: job BullMQ gọi ClamAV (clamd/clamscan trong container riêng) trước khi tài liệu vào hàng đợi AI; phát hiện → `scanStatus: infected`.
- **Production**: VNG Cloud vStorage (HCM01/HAN01, presigned URL có sẵn, tương thích MinIO client); **dev**: MinIO qua Docker Compose. Cả hai cùng giao thức S3 → code không đổi.
- Mã hoá at-rest: SSE trên bucket + quyền bucket riêng; file lâm sàng chỉ lưu trong storage nội địa.

### 7.2 Notification (push)

- **Mobile (Expo)**: `expo-server-sdk@8` (FCMv1 mặc định) — gửi qua Expo Push Service (chuyển tiếp qua FCM/APNs → thuộc danh sách đánh giá xuyên biên giới; payload không chứa dữ liệu sức khỏe), xử lý receipts, tự loại token hỏng. Bảng `push_tokens(user_id, platform 'expo'|'web', token, updated_at)`.
- **Web**: `web-push@4` (VAPID; FCM làm delivery service cho Chrome) — token subscription lưu tương tự.
- **Kiến trúc**: **BullMQ 6.9 + Redis 8/Valkey 8** ngay từ đầu, vì các job nền là bắt buộc: `notifications.push` (lịch hẹn `appointment.change`, kết quả duyệt `document.approve`, tin nhắn `message.send`, cảnh báo triage Nguy hiểm), `ai.extract`, `virus.scan`, `audit.archive`. Retry + backoff; gửi Expo theo lô ≤ 100.
- **Fallback hạ tầng**: BullMQ 6.9 có **backend PostgreSQL** — nếu bệnh viện không cho phép Redis, queue chạy thẳng trên Postgres hiện có (đánh đổi latency/throughput). Khi Redis sự cố, chuyển sang backend PostgreSQL là **thao tác thủ công theo runbook** (FR-1205, ADR-008 — không phải failover tự động); cần spike xác minh tính năng ở M1. Sự kiện cảnh báo/thông báo ghi vào **transactional outbox** cùng transaction nghiệp vụ, `jobId` idempotent, retry/backoff (NFR-035) để không mất sự kiện khi đổi backend. Đề xuất vẫn là Redis (hoặc Valkey 8 — drop-in, license sạch).
- Email/SMS tương lai: định nghĩa interface `Notifier` (push/email/sms) để thêm provider sau mà không đổi module nghiệp vụ.

### 7.3 Observability & config

- **Logging**: `nestjs-pino@5` (pino 10, pino-http 11). `genReqId` từ header `X-Request-ID` hoặc UUID; log theo cấu trúc (actorId, action, patientId, requestId). **Redact**: `authorization`, `password`, `code`, `token`…; quy tắc cứng: **không bao giờ log giá trị lâm sàng hay nội dung tin nhắn** (chỉ tên trường/số lượng — đúng chuẩn `AuditEvent.detail` trong mock).
- **Config**: `@nestjs/config@4` + `validate` bằng zod (`config/env.schema.ts`) — app **từ chối khởi động** nếu env thiếu/sai (DATABASE_URL, JWT_*, S3_*, cờ vận hành ai-extractor…).
- **Health check**: `@nestjs/terminus` — `/health` (liveness) + `/health/ready` (db `pingCheck`, redis check); dùng cho K8s/Docker probes.
- **Tracing (tương lai)**: OpenTelemetry (`@opentelemetry/*` + auto-instrumentation) khi cần; Nest 12 có sẵn `@nestjs/observe` SDK — chưa cần cho P1.
- **Yêu cầu Node**: nestjs-pino 5 và expo-server-sdk 7+ cần **Node ≥ 22.12** → chạy trên **Node 24 LTS** (24.23+) hoặc 26 LTS (26.15+).

---

## 8. Danh sách lib & phiên bản (kiểm chứng 12/2026)

| Nhóm | Package | Phiên bản đề xuất | Ghi chú |
|---|---|---|---|
| Framework | `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` | `^11.2.13` (Nest 12.7 đã có, để P2) | Repo pin ^11; Nest 12 = Standard Schema native |
| Validation | `zod` | `^4.6` | Standard Schema, `z.toJSONSchema()`, `z.compile()` |
| | `nestjs-zod` | `^5.6` | `ZodValidationPipe`; bỏ khi lên Nest 12 |
| OpenAPI | `@asteasolutions/zod-to-openapi` | `^9.2` | Sinh OpenAPI từ schema zod |
| | `@nestjs/swagger` | `^11` (12.x khi lên Nest 12) | UI tại `/docs` (không bật ở production) |
| DB | `drizzle-orm` / `drizzle-kit` | `^0.45.4` / `^0.31` | 1.0-rc (11/2026) — không vội |
| | `drizzle-zod` | `^0.4` | Cầu nối schema DB ↔ zod contract |
| | `pg` (node-postgres) | `^8` | Driver |
| Auth | `@nestjs/jwt` | `^11` | |
| | `@nestjs/passport` + `passport` + `passport-jwt` | `^11` / `^0.7` / `^4` | |
| | `@node-rs/argon2` | mới nhất | argon2id native; thay thế `bcrypt` |
| | `otplib` | `^13.5` | TOTP RFC 6238 |
| | `@nestjs/throttler` | `^6.8` | Rate limit |
| Queue | `bullmq` | `^6.9.0` | Backend Postgres dự phòng; cần tự cài client Redis |
| | `ioredis` (hoặc `redis`) | `^6.2.0` | BullMQ 6.9 không kèm sẵn ioredis |
| Notification | `expo-server-sdk` | `^8.0` | FCMv1 mặc định; Node ≥ 22.12 |
| | `web-push` | `^4.0` | VAPID cho web |
| Storage | `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` | `^3` (đồng bộ version) | Presigned URL cho vStorage/MinIO |
| | `multer` (qua platform-express) | override `^2.5` | Vá GHSA-q7qp-rjg7-q26m (Nest 11 pin bản cũ) |
| Logging | `nestjs-pino` | `^5.3` | pino 10, pino-http 11, Node ≥ 22.12 |
| | `pino-pretty` | `^13` | Chỉ dev |
| Config | `@nestjs/config` | `^4.0` | + validate env bằng zod |
| Health | `@nestjs/terminus` | `^11` (12.2 khi lên Nest 12) | Liveness/readiness |
| Bảo mật HTTP | `helmet` | `^8` | |
| Runtime | **Node.js** | **24 LTS (24.23+)** hoặc 26 LTS | `@types/node` repo đang ^24 |
| | **PostgreSQL** | **18.7** (hoặc 17.x theo provider) | |
| | **Redis / Valkey** | **8.x** | Valkey 8.0.x drop-in, license sạch |
| | TypeScript | giữ 5.7.3 (repo); cân nhắc đồng bộ 6.x với `@liver-care/core` sau | |
| Dev infra | Docker Compose | postgres:18, minio, valkey/redis:8, clamav | Môi trường dev tự chủ, offline |

---

## 9. Nguồn tham khảo

**Framework & validation**
- NestJS releases (v11.2.x; v12.0.0 08/2026, v12.7.0 15/12/2026): <https://github.com/nestjs/nest/releases>
- NestJS version compatibility: <https://docs.nestjs.com/faq/versions>
- NestJS 12 Standard Schema validation (`StandardSchemaValidationPipe`): <https://docs.nestjs.com/application/validation> và release notes <https://github.com/nestjs/nest/releases/tag/v12.0.0>
- nestjs-zod (5.6.0, hỗ trợ zod 4): <https://www.npmjs.com/package/nestjs-zod>
- Zod 4 release notes (`z.toJSONSchema`, `z.compile`, Standard Schema): <https://zod.dev/v4>
- `@asteasolutions/zod-to-openapi` 9.2.0: <https://www.npmjs.com/package/@asteasolutions/zod-to-openapi>
- `@nestjs/swagger` releases (12.0.0 dùng `zod-openapi` `createSchema`): <https://github.com/nestjs/swagger/releases>

**Database & ORM**
- PostgreSQL release news (18.7, 19 RC2 — 11/2026): <https://www.postgresql.org/about/newsarchive/pgsql/20260522/> và <https://vulnerability.circl.lu/bundle/680a3a65-e9be-4820-8902-b13513f01e1c>
- Prisma ORM 7 (driver adapters, Rust-free GA): <https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7> ; blog Rust-free: <https://github.com/prisma/web/blob/c20da97e2728b1f6594fba3660da8b1073df52b7/apps/blog/content/blog/rust-free-prisma-orm-is-ready-for-production/index.mdx>
- So sánh ORM 2026: <https://www.prisma.io/dataguide/database-tools/top-nodejs-orms-query-builders-and-database-libraries> và <https://www.prisma.io/dataguide/database-tools/evaluating-type-safety-in-the-top-8-typescript-orms>
- Drizzle latest releases (0.45.x, 1.0-rc): <https://orm.drizzle.team/docs/latest-releases>
- TypeORM 1.0 announcement: <https://github.com/typeorm/typeorm/blob/3ecf2c8dfccd02dd77f593fd7aa478c25ea9d428/docs/blog/v1-release/typeorm-v1-release.md>
- Supabase regions (không có region VN; gần nhất Singapore): <https://supabase.com/docs/guides/platform/regions>
- VNG Cloud vDB PostgreSQL (extensions, cluster): <https://docs.vngcloud.vn/vng-cloud-document/vn/vdb/relational-database-service-rds/postgresql-cluster/vdb-postgresql-cac-extension-duoc-ho-tro>
- VNG Cloud vStorage presigned URL + tương thích MinIO client: <https://docs.vngcloud.vn/vng-cloud-document/vstorage/object-storage/vstorage-hcm03/features-of-vstorage/working-with-directories-and-objects/share-objects> và <https://docs.vngcloud.vn/vng-cloud-document/vn/vstorage/object-storage/vstorage-hcm03/3rd-party-softwares/minio-client-mc/tich-hop-cong-cu-minio-client-voi-vstorage>
- FPT Cloud Database Engine (PostgreSQL, Redis…): <https://docs.fptcloud.com/vi/docs/category/fpt-database-engines/>

**Auth, bảo mật & pháp lý**
- OWASP/2026 password hashing — argon2id khuyến nghị, `@node-rs/argon2` cho Node: <https://securityboulevard.com/2026/06/bcrypt-vs-argon2-vs-scrypt-vs-pbkdf2-a-2026-decision-framework/>
- otplib 13.x (TOTP RFC 6238): <https://www.npmjs.com/package/otplib>
- BullMQ changelog (ghi chú 2026-12-22: 6.9.0 đã phát hành trên npm, thay mốc "6.7.14 mới nhất" cũ) và BullMQ 6.9 (backend PostgreSQL): <https://docs.bullmq.io/changelog> ; <https://newreleases.io/project/npm/bullmq/release/6.0.0> ; Relay: <https://bullmq.io/articles/guides/introducing-the-bullmq-relay/>
- Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 toàn văn (Bộ Công an): <https://vanban.bocongan.gov.vn/co-so-du-lieu-van-ban/luat-bao-ve-du-lieu-ca-nhan-1753688803> và Nghị định 356/2025/NĐ-CP toàn văn: <https://vbpl.vn/van-ban/chi-tiet/--187276>

**Observability, notification, storage, runtime**
- nestjs-pino v5 (bảng tương thích Nest 11/12, genReqId): <https://www.npmjs.com/package/nestjs-pino>
- `@nestjs/terminus` 12.2.0: <https://github.com/nestjs/terminus/releases>
- `expo-server-sdk` 8.0.0: <https://www.npmjs.com/package/expo-server-sdk> ; repo: <https://github.com/expo/expo-server-sdk-node>
- `web-push` 4.0.0 (VAPID): <https://www.npmjs.com/package/web-push>
- AWS SDK v3 presigned URL: <https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.md>
- multer 2.5.0 (GHSA-q7qp-rjg7-q26m; override cho Nest 11): <https://github.com/akoita/resonate/pull/2476>
- Node.js releases (24 LTS, 26 LTS — 12/2026): <https://nodejs.org/en/blog/release>
- Valkey 8.0: <https://valkey.io/download/8.0/>
- `@nestjs/config` 4 / `@nestjs/throttler` 6.8: <https://npmscan.com/profile/nestjscore>

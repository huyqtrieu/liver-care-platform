import { z } from 'zod'
import { MESSAGE_KINDS } from './messages'

const secret = z.string().min(32, 'must be at least 32 characters')

// Base64 of exactly 32 bytes (NFR-016 field key, phoneHmac key, refresh-token pepper).
const key32 = z
  .base64()
  .transform((v) => Buffer.from(v, 'base64'))
  .refine((b) => b.length === 32, 'must decode to 32 bytes')

// docker-compose MinIO dev values; production must replace the secret (refine below).
const DEV_S3_SECRET = 'liver-care-dev-secret'
// docker-compose.yml default.
const DEV_LIVEKIT_SECRET = 'dev-only-livekit-secret-not-for-prod'
// docker-compose `ai-extractor` dev token; production must replace it (refine below).
const DEV_AI_EXTRACTOR_TOKEN = 'dev-only-ai-extractor-token-not-for-production'

// FR-1304 / D-16: self-hosted LiveKit only, never LiveKit Cloud (`livekit.cloud` or any subdomain).
const livekitUrl = z
  .url({ protocol: /^(wss?|https?)$/ })
  .refine(
    (v) => !URL.canParse(v) || !/(^|\.)livekit\.cloud\.?$/.test(new URL(v).hostname),
    'must not be LiveKit Cloud (FR-1304)',
  )
  .optional()

const LIVEKIT_NAMES = ['LIVEKIT_URL', 'LIVEKIT_PUBLIC_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const

// Each key has one purpose; equal keys would let one leak or rotation affect the others (M1-L2 BR-4).
const KEY_NAMES = ['AES_KEY_CURRENT', 'PHONE_HMAC_KEY', 'TOKEN_HASH_PEPPER'] as const

// Server-only env (ARC-09). Add a variable here when code starts reading it; `.env.example` lists the planned ones.
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3200),
    CORS_ORIGIN: z.string().optional(),
    // Runtime role liver_care_app (non-owner); migrations use MIGRATION_DATABASE_URL in drizzle config, not here.
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z
      .url({ protocol: /^rediss?$/ })
      .refine((v) => new URL(v).password !== '', 'must include a password (Valkey AUTH)'),
    // Where counters and one-time codes live (ADR-019). `memory` is per process: tests and local runs only.
    KEY_STORE_BACKEND: z.enum(['valkey', 'memory']).default('valkey'),
    JWT_ACCESS_SECRET: secret,
    // AES-256-GCM field key (NFR-016): base64 of exactly 32 bytes.
    AES_KEY_CURRENT: key32,
    // HMAC-SHA256 key for the phoneHmac blind index (NFR-016).
    PHONE_HMAC_KEY: key32,
    // Pepper for refresh-token hashes (NFR-013); rotating it signs every session out (DEPLOYMENT runbook #16).
    TOKEN_HASH_PEPPER: key32,
    // MFA challenge between password and TOTP (FR-1001): SRS 6.8 "5 phút — đề xuất cần duyệt", hence configurable.
    MFA_CHALLENGE_TTL_SEC: z.coerce.number().int().min(60).max(900).default(300),
    // Wrong TOTP codes allowed per challenge; one more voids it → 429 (FR-1001). Interim 5 (user 2026-12-23), OQ-077 open.
    MFA_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
    // Queue backend (ADR-008, FR-1205): Valkey normally; 'postgres' only by the manual switch of runbook #4.
    QUEUE_BACKEND: z.enum(['valkey', 'postgres']).default('valkey'),
    // Families may send real symptom reports (M5 D-33, HZ-69). Unset = open in development and test, closed in
    // production, until web and staff app versions that show the queue are deployed.
    SYMPTOM_REPORTING_ENABLED: z.stringbool().optional(),
    // How often the worker looks for danger alerts past their deadline (FR-1207, SRS 6.8: 1 minute, not approved yet).
    ALERT_SWEEP_INTERVAL_SEC: z.coerce.number().int().min(1).max(120).default(60),
    // On-duty staff outside the care team get access to the patient of an alert that reached them (M5 D-23). Off until
    // khoa decides OQ-033. API and worker need the same value.
    ONCALL_GRANT_ENABLED: z.stringbool().default(false),
    // A phone that did not open the app for this long gets no push any more (M5 D-27). Interim, waits for OQ-100.
    PUSH_TOKEN_MAX_AGE_DAYS: z.coerce.number().int().min(1).max(365).default(90),
    // A pass still running after this waits on a dead connection: the worker exits so it is restarted (M5-L5, HZ-52).
    ALERT_SWEEP_DEADLINE_SEC: z.coerce.number().int().min(1).max(600).default(120),
    // GET /health/alerts (M5-R4): limits and number of workers, set by the hospital's IT (OQ-081). Without them the API
    // starts, and that route answers 503.
    ALERT_HEALTH_HEARTBEAT_SEC: z.coerce.number().int().min(1).optional(),
    ALERT_HEALTH_LATE_SEC: z.coerce.number().int().min(1).optional(),
    ALERT_HEALTH_OUTBOX_SEC: z.coerce.number().int().min(1).optional(),
    ALERT_HEALTH_WORKERS: z.coerce.number().int().min(1).optional(),
    // Queue data retention in days (OQ-080, pending legal + CNTT BV): interim 30 / 30 / 14 as proposed.
    OUTBOX_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
    PROCESSED_EVENTS_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
    DLQ_RETENTION_DAYS: z.coerce.number().int().min(1).default(14),
    // FR-1003/FR-1008 (M2-L2, OQ-078 interim): `revoke` ends open sessions on an automatic lock (SRS default); `keep`
    // only blocks new sign-ins, so an on-call session survives a lockout attack (HZ-53).
    LOCKOUT_SESSIONS: z.enum(['revoke', 'keep']).default('revoke'),
    // OQ-077 interim: wrong TOTP codes do not count toward the lockout (the per-challenge limit still applies).
    LOCKOUT_COUNT_TOTP: z.stringbool().default(false),
    // FR-1009 reauth (M2-L3): consecutive wrong attempts on one session before it is revoked. Interim value =
    // authPolicy.failLock, not approved (OQ-078).
    REAUTH_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
    // FR-109 (M2-L16): prefix of record codes the server makes when none is given (OQ-022 open — interim, not approved;
    // codes read by AI or typed in are kept as given, owner decision 2026-12-23).
    PATIENT_CODE_PREFIX: z.string().max(10).default('HS-'),
    // FR-109 duplicate rules (OQ-022/OQ-057 — interim values from M2-BRD L16, not approved): same hospital code,
    // and/or same normalized name + date of birth.
    PATIENT_DUPLICATE_RULES: z
      .string()
      .default('hospitalCode,nameDob')
      .transform((s) => s.split(',').filter(Boolean))
      .pipe(z.array(z.enum(['hospitalCode', 'nameDob']))),
    // FR-1007 (M2-L13, OQ-045 open): break-glass grants per staff member in 24 h; 0 = no limit (default until OQ-045).
    BREAK_GLASS_DAILY_LIMIT: z.coerce.number().int().min(0).default(0),
    // FR-1007: an unreviewed grant older than this shows as overdue (72 h — SRS proposal, OQ-045).
    BREAK_GLASS_REVIEW_HOURS: z.coerce.number().int().min(1).default(72),
    // FR-1005 (M2-L8b): SMS provider. Vendor + brandname open (OQ-006): `fake` keeps messages in memory and sends
    // nothing, and in production refuses them; `http` posts `{ to, text }` JSON to SMS_HTTP_URL (the dev sink of the test stack until a vendor exists).
    SMS_PROVIDER: z.enum(['fake', 'http']).default('fake'),
    SMS_HTTP_URL: z.url().optional(),
    // Danger-alert SMS per alert, all recipients together (M5 D-34). Interim, waits for khoa (OQ-105); the rest is shown
    // on the alert as not sent.
    SMS_MAX_PER_ALERT: z.coerce.number().int().min(1).max(200).default(30),
    // Push (M5 D-28): `expo` hands data to Expo, Google and Apple abroad, so it needs the reference of the approved
    // assessment (G3, OQ-031). `fake` calls nobody, and in production reports every push as not sent.
    PUSH_PROVIDER: z.enum(['fake', 'expo']).default('fake'),
    PUSH_APPROVAL_REF: z.string().trim().min(5).optional(),
    EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
    // Events older than this tell nobody any more (M5-L16a): replayed news is not news. Danger alerts do not use it.
    NOTIFY_MAX_AGE_HOURS: z.coerce.number().int().min(1).max(720).default(24),
    // How often the worker hands waiting notifications to push and SMS.
    NOTIFY_INTERVAL_SEC: z.coerce.number().int().min(1).max(60).default(5),
    // Zalo ZNS beside SMS (ADR-019). Unset or empty = off. Which messages may use it is open (OQ-006): only the kinds
    // with a template id in ZNS_TEMPLATES do, e.g. {"otp":"<id>"}; `http` posts `{ to, template, params }` JSON.
    ZNS_PROVIDER: z
      .enum(['http'])
      .optional()
      .or(z.literal('').transform(() => undefined)),
    ZNS_HTTP_URL: z.url().optional(),
    ZNS_TEMPLATES: z
      .string()
      .default('{}')
      .transform((s, ctx) => {
        try {
          return JSON.parse(s) as unknown
        } catch {
          ctx.addIssue({ code: 'custom', message: 'must be JSON' })
          return z.NEVER
        }
      })
      .pipe(z.partialRecord(z.enum(MESSAGE_KINDS), z.string().min(1))),
    // FR-1004 (M2-L14): base of the activation link sent by SMS (`<WEB_PUBLIC_URL>/activate/<token>`).
    WEB_PUBLIC_URL: z.url().default('http://localhost:3100'),
    // FR-1004: pledge version an activation must sign; bump when the department changes the pledge text.
    STAFF_PLEDGE_VERSION: z.coerce.number().int().min(1).default(1),
    // FR-1601 (M2-L17): privacy notice version a consent must name; the legal team owns the text and its version.
    CONSENT_NOTICE_VERSION: z.string().min(1).max(32).default('TB-2026.1'),
    // S3-compatible storage (ADR-006): MinIO in dev, vStorage in prod. S3_ENDPOINT = server-side calls (private
    // network); S3_PUBLIC_ENDPOINT = host clients see in presigned URLs. Defaults match docker-compose MinIO.
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }).default('http://localhost:9000'),
    S3_PUBLIC_ENDPOINT: z.url({ protocol: /^https?$/ }).default('http://localhost:9000'),
    S3_REGION: z.string().min(1).default('us-east-1'),
    S3_BUCKET: z.string().min(3).max(63).default('liver-care'),
    S3_ACCESS_KEY: z.string().min(3).default('liver-care-dev'),
    S3_SECRET_KEY: z.string().min(8).default(DEV_S3_SECRET),
    // ClamAV clamd for upload scanning (FR-1103, D10); defaults match docker-compose `clamav`.
    CLAMAV_HOST: z.string().min(1).default('localhost'),
    CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
    // Whole-scan deadline (D8): 60 s is a provisional value, not approved (giá trị tạm, chưa duyệt — HZ-62).
    CLAMAV_SCAN_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60_000),
    // Retries after a timed-out or failed scan before `failed` (D8): 2 is provisional (giá trị tạm, chưa duyệt — HZ-62).
    CLAMAV_SCAN_RETRIES: z.coerce.number().int().min(0).max(10).default(2),
    // Internal `ai-extractor` (D3, private network). Unset or empty = AI reading off: @AiGate() routes answer 503.
    AI_EXTRACTOR_URL: z
      .url({ protocol: /^https?$/ })
      .optional()
      .or(z.literal('').transform(() => undefined)),
    // Service token sent as `Authorization: Bearer` to `POST /extract`; same value as the extractor's own env.
    AI_EXTRACTOR_TOKEN: secret.default(DEV_AI_EXTRACTOR_TOKEN),
    // Per-request OCR deadline (D8, NFR-005): 30 s is a proposal pending approval (đề xuất cần duyệt, OQ-023 SLA).
    AI_EXTRACT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30_000),
    // Retries after a failed or timed-out read before `ai: failed` (D8): 2 is provisional (giá trị tạm, chưa duyệt).
    AI_EXTRACT_RETRIES: z.coerce.number().int().min(0).max(10).default(2),
    // FR-407 rate limit per staff user per sliding 60 minutes (D14): 30 — đề xuất cần duyệt (SRS 6.8).
    AI_EXTRACT_RATE_PER_HOUR: z.coerce.number().int().min(1).default(30),
    // D6: always flag PELD/MELD inputs for review whatever their confidence. ON — chưa duyệt, chờ khoa (FR-405).
    AI_FLAG_SCORE_INPUTS: z.stringbool().default(true),
    // FR-408 dual control (D23): manual lab entries wait for a second person. ON by default — chủ dự án chọn tạm,
    // chờ khoa (OQ-025).
    LAB_DUAL_CONTROL: z.stringbool().default(true),
    // SRS 4.1a (M4-L6, D-22, D-23; OQ-030 open — interim values, chưa duyệt): a caregiver may cancel `daXacNhan` only
    // until this many minutes before the appointment (0 = "trước giờ hẹn"); only the booker may cancel `choXacNhan`.
    APPOINTMENT_CAREGIVER_CANCEL_LEAD_MIN: z.coerce.number().int().min(0).max(10_080).default(0),
    APPOINTMENT_CAREGIVER_CANCEL_PENDING_BOOKER_ONLY: z.stringbool().default(true),
    // Video platform (ADR-019, FR-1301). Unset or empty = video off: the API runs, video routes answer 503 (OQ-107).
    VIDEO_PROVIDER: z
      .enum(['livekit'])
      .optional()
      .or(z.literal('').transform(() => undefined)),
    // The four LIVEKIT_* are required when VIDEO_PROVIDER=livekit. Server-to-server URL (e.g. http://livekit:7880).
    LIVEKIT_URL: livekitUrl,
    // URL handed to devices in the video token response (e.g. wss://video.<domain> or ws://<LAN IP>:7880).
    LIVEKIT_PUBLIC_URL: livekitUrl,
    LIVEKIT_API_KEY: z.string().min(1).optional(),
    LIVEKIT_API_SECRET: secret.optional(),
    // FR-1302 token TTL (M4-L7a, D-06; OQ-090 open — interim, chưa duyệt): exp = min(issue + MAX, window end + AFTER).
    VIDEO_TOKEN_MAX_MIN: z.coerce.number().int().min(1).max(1440).default(120),
    VIDEO_TOKEN_AFTER_WINDOW_MIN: z.coerce.number().int().min(0).max(1440).default(60),
    // FR-1302 second device (M4-L7c, D-20; OQ-091 open — interim, chưa duyệt): `deny` refuses a device while another
    // device of the same account is in the room (403 SCOPE_DENIED `otherDevice`); `allow` lets both stay.
    VIDEO_SECOND_DEVICE: z.enum(['deny', 'allow']).default('deny'),
    // FR-1303 / D-15: off by default; `true` only in development/test until OQ-029 closes (HZ-65).
    VIDEO_E2EE_ENABLED: z.stringbool().default(false),
    // NFR-060: pino level; `silent` for tests.
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.REDIS_URL.startsWith('rediss://'), {
    path: ['REDIS_URL'],
    message: 'must use rediss:// (TLS) in production',
  })
  .refine((e) => e.PUSH_PROVIDER !== 'expo' || e.PUSH_APPROVAL_REF !== undefined, {
    path: ['PUSH_APPROVAL_REF'],
    message: 'required when PUSH_PROVIDER=expo: reference of the approved cross-border assessment (G3)',
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.KEY_STORE_BACKEND !== 'memory', {
    path: ['KEY_STORE_BACKEND'],
    message: 'must not be memory in production (counters are per process)',
  })
  .refine((e) => e.SMS_PROVIDER !== 'http' || e.SMS_HTTP_URL !== undefined, {
    path: ['SMS_HTTP_URL'],
    message: 'required when SMS_PROVIDER=http',
  })
  .refine((e) => !e.ZNS_PROVIDER || e.ZNS_HTTP_URL !== undefined, {
    path: ['ZNS_HTTP_URL'],
    message: 'required when ZNS_PROVIDER=http',
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.S3_SECRET_KEY !== DEV_S3_SECRET, {
    path: ['S3_SECRET_KEY'],
    message: 'must be set in production (dev default rejected)',
  })
  .refine(
    (e) => e.NODE_ENV !== 'production' || !e.AI_EXTRACTOR_URL || e.AI_EXTRACTOR_TOKEN !== DEV_AI_EXTRACTOR_TOKEN,
    { path: ['AI_EXTRACTOR_TOKEN'], message: 'must be set in production (dev default rejected)' },
  )
  // Presigned URLs travel over the Internet to clients (NFR-016 TLS).
  .refine((e) => e.NODE_ENV !== 'production' || e.S3_PUBLIC_ENDPOINT.startsWith('https://'), {
    path: ['S3_PUBLIC_ENDPOINT'],
    message: 'must use https:// in production',
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.LIVEKIT_API_SECRET !== DEV_LIVEKIT_SECRET, {
    path: ['LIVEKIT_API_SECRET'],
    message: 'must be set in production (dev default rejected)',
  })
  // The room token travels to this URL (NFR-016 TLS).
  .refine((e) => e.NODE_ENV !== 'production' || !/^(ws|http):/.test(e.LIVEKIT_PUBLIC_URL ?? ''), {
    path: ['LIVEKIT_PUBLIC_URL'],
    message: 'must use wss:// in production',
  })
  .refine((e) => !e.VIDEO_E2EE_ENABLED || e.NODE_ENV !== 'production', {
    path: ['VIDEO_E2EE_ENABLED'],
    message: 'must stay false outside development/test until OQ-029 closes (HZ-65)',
  })
  .superRefine((e, ctx) => {
    if (e.VIDEO_PROVIDER !== 'livekit') return
    for (const name of LIVEKIT_NAMES)
      if (e[name] === undefined)
        ctx.addIssue({ code: 'custom', path: [name], message: 'required when VIDEO_PROVIDER=livekit' })
  })
  .superRefine((e, ctx) => {
    // Runs even when a key failed above; then that value is still a string and is already reported.
    const keys = KEY_NAMES.map((name) => [name, e[name]] as const)
    if (!keys.every(([, b]) => Buffer.isBuffer(b))) return
    keys.forEach(([a, ka], i) => {
      for (const [b, kb] of keys.slice(i + 1))
        if (ka.equals(kb)) ctx.addIssue({ code: 'custom', path: [b], message: `must differ from ${a}` })
    })
  })

export type Env = z.infer<typeof envSchema>

/** Fail fast on bad config. The error names each variable and the reason, never the value (it may be a secret). */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source)
  if (result.success) return result.data
  const lines = result.error.issues.map(
    (i) => `${i.path.join('.')}: ${i.code === 'invalid_type' ? 'missing or wrong type' : i.message}`,
  )
  throw new Error(`Invalid environment:\n  ${lines.join('\n  ')}`)
}

export const ENV = Symbol('ENV')

import { z } from 'zod'

const secret = z.string().min(32, 'must be at least 32 characters')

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
    JWT_ACCESS_SECRET: secret,
    // AES-256-GCM field key (NFR-016): base64 of exactly 32 bytes.
    AES_KEY_CURRENT: z
      .base64()
      .transform((v) => Buffer.from(v, 'base64'))
      .refine((b) => b.length === 32, 'must decode to 32 bytes'),
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.REDIS_URL.startsWith('rediss://'), {
    path: ['REDIS_URL'],
    message: 'must use rediss:// (TLS) in production',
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

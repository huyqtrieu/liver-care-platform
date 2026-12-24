import { z } from 'zod'

// Read once at boot; missing/invalid → refuse to start, naming the variables only (never values).
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3300),
    // Shared with the api (D3): sent as `Authorization: Bearer <token>`.
    AI_EXTRACTOR_TOKEN: z.string().min(32, 'must be at least 32 characters'),
    // Operational flag (FR-406): off by default, so a fresh deploy never extracts until ops turns it on.
    AI_EXTRACTOR_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    // Which adapter reads the files (ADR-015, ADR-019). Unset = no OCR: extraction answers 503, staff type results in.
    OCR_PROVIDER: z
      .enum(['mock'])
      .optional()
      .or(z.literal('').transform(() => undefined)),
  })
  // The mock returns made-up lab values: never next to real patients.
  .refine((e) => e.NODE_ENV !== 'production' || e.OCR_PROVIDER !== 'mock', { path: ['OCR_PROVIDER'] })
export type Env = z.infer<typeof envSchema>

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source)
  if (parsed.success) return parsed.data
  const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].join(', ')
  throw new Error(`ai-extractor: invalid env: ${names}`)
}

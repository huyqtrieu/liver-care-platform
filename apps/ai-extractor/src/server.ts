import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import {
  docKindSchema,
  type ErrorCode,
  extractionResultSchema,
  MAX_UPLOAD_BYTES,
  uploadMimeSchema,
} from '@liver-care/contracts'
import { z } from 'zod'
import type { Env } from './env.ts'
import type { OcrProvider } from './ocr-provider.ts'

/**
 * Internal HTTP API (D3 / OQ-008, ADR-015), private network only:
 *   GET  /health  → { enabled } — no token, so ops and the api's AI gate can read the flag.
 *   POST /extract?kind=<DocKind> — body = the raw file bytes, `Content-Type` = its MIME type (FR-1101 allowlist),
 *        `Authorization: Bearer <AI_EXTRACTOR_TOKEN>`; ≤ MAX_UPLOAD_BYTES. 200 → extraction result (FR-402).
 * Errors use the contract envelope { statusCode, message, error, code }.
 */

// NFR-071: every result names the adapter that read it; contracts keep it nullable for M1 data, the wire does not.
const wireResultSchema = extractionResultSchema.extend({ adapterVersion: z.string().min(1) })

const REASON: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  404: 'Not Found',
  413: 'Payload Too Large',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}

type Reply = { status: number; body: unknown }

const fail = (status: number, code: ErrorCode, message: string): Reply => ({
  status,
  body: { statusCode: status, message, error: REASON[status], code },
})
const TOO_LARGE = fail(413, 'BAD_REQUEST', 'File exceeds 20 MB')

const sha256 = (s: string) => createHash('sha256').update(s).digest()

// Hashing first gives equal-length buffers, so the compare is constant-time whatever the input length.
const tokenMatches = (header: string | undefined, token: string) => {
  const given = header?.startsWith('Bearer ') ? header.slice(7) : ''
  return timingSafeEqual(sha256(given), sha256(token))
}

const readBody = async (req: IncomingMessage): Promise<Uint8Array | Reply> => {
  if (Number(req.headers['content-length'] ?? 0) > MAX_UPLOAD_BYTES) return TOO_LARGE
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_UPLOAD_BYTES) return TOO_LARGE
    chunks.push(chunk)
  }
  if (size === 0) return fail(400, 'VALIDATION_FAILED', 'Empty body')
  return new Uint8Array(Buffer.concat(chunks))
}

const extract = async (req: IncomingMessage, url: URL, env: Env, provider: OcrProvider | null): Promise<Reply> => {
  if (!tokenMatches(req.headers.authorization, env.AI_EXTRACTOR_TOKEN))
    return fail(401, 'AUTH_REQUIRED', 'Invalid service token')
  if (!env.AI_EXTRACTOR_ENABLED || !provider) return fail(503, 'SERVICE_UNAVAILABLE', 'AI extraction is turned off')
  const kind = docKindSchema.safeParse(url.searchParams.get('kind'))
  if (!kind.success) return fail(400, 'VALIDATION_FAILED', 'Unknown kind')
  const mimeType = uploadMimeSchema.safeParse(req.headers['content-type']?.split(';')[0]?.trim())
  if (!mimeType.success) return fail(400, 'VALIDATION_FAILED', 'Unsupported Content-Type')
  const bytes = await readBody(req)
  if (!(bytes instanceof Uint8Array)) return bytes
  return {
    status: 200,
    body: wireResultSchema.parse(await provider.extract({ bytes, mimeType: mimeType.data }, kind.data)),
  }
}

const route = (req: IncomingMessage, url: URL, env: Env, provider: OcrProvider | null): Reply | Promise<Reply> => {
  if (req.method === 'GET' && url.pathname === '/health')
    return { status: 200, body: { enabled: env.AI_EXTRACTOR_ENABLED && provider !== null } }
  if (req.method === 'POST' && url.pathname === '/extract') return extract(req, url, env, provider)
  return fail(404, 'NOT_FOUND', 'Not found')
}

/** `provider` null = no OCR configured: same answers as with the flag off. */
export function createExtractorServer(env: Env, provider: OcrProvider | null): Server {
  return createServer(async (req, res) => {
    let reply: Reply
    try {
      reply = await route(req, new URL(req.url ?? '/', 'http://ai-extractor'), env, provider)
    } catch (err) {
      // Only the error class: a message could echo document content (PHI).
      console.error(`ai-extractor: request failed (${err instanceof Error ? err.name : 'unknown'})`)
      reply = fail(500, 'INTERNAL_ERROR', 'Extraction failed')
    }
    // Refused before the body was read (token, flag, size…): close instead of draining up to 20 MB.
    if (!req.complete) res.setHeader('connection', 'close')
    res.writeHead(reply.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(reply.body))
  })
}

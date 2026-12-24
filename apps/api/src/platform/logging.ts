import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { requestIdSchema } from '@liver-care/contracts'
import { Logger } from '@nestjs/common'
import type { Request } from 'express'
import type { Params } from 'nestjs-pino'
import { stdTimeFunctions } from 'pino'
import type { Env } from './env'

export const REQUEST_ID_HEADER = 'X-Request-ID'

/** The only way to put an error in a log: name + driver code (e.g. 42P01); messages and stacks can carry SQL params (NFR-060). */
export const describeError = (err: unknown): string => {
  if (!(err instanceof Error)) return 'error'
  // Drizzle wraps the driver error in `cause`.
  const { code, cause } = err as { code?: unknown; cause?: { code?: unknown } }
  const sqlState = code ?? cause?.code
  return sqlState ? `${err.name} ${String(sqlState)}` : err.name
}

/** Last resort after boot: Node would print the raw message and stack (may hold SQL params), so log name + code and exit. */
export function exitOnFatal(): void {
  const logger = new Logger('process')
  for (const event of ['uncaughtException', 'unhandledRejection'] as const)
    process.on(event, (err: unknown) => {
      logger.fatal(`${event}: ${describeError(err)}`)
      process.exit(1)
    })
}

const requestId = (req: IncomingMessage, res: ServerResponse): string => {
  const given = requestIdSchema.safeParse(req.headers[REQUEST_ID_HEADER.toLowerCase()])
  const id = given.success ? given.data : randomUUID()
  res.setHeader(REQUEST_ID_HEADER, id)
  return id
}

const route = (req: IncomingMessage) => (req as Request).route?.path

/** JSON logs for Loki (NFR-060): one line per request with `req.id`, route pattern, status and `responseTime`. */
export function loggerParams(env: Env): Params {
  return {
    pinoHttp: {
      level: env.LOG_LEVEL,
      timestamp: stdTimeFunctions.isoTime,
      formatters: { level: (label) => ({ level: label }) },
      genReqId: requestId,
      // No URL, query, headers or body: paths carry patient ids and queries carry search terms (NFR-060).
      serializers: {
        req: (req: { id: unknown; method: unknown }) => ({ id: req.id, method: req.method }),
        res: (res: { statusCode: unknown }) => ({ statusCode: res.statusCode }),
        err: (err: { raw?: unknown }) => ({ type: describeError(err.raw) }),
      },
      // Completion only: at request start `req.route` is still the logger middleware's wildcard.
      customSuccessObject: (req, _res, val) => ({ ...val, route: route(req) }),
      customErrorObject: (req, _res, _err, val) => ({ ...val, route: route(req) }),
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      autoLogging: { ignore: (req) => req.url === '/health' || req.url === '/health/alerts' },
      redact: {
        paths: [
          'password',
          'challengeToken',
          'accessToken',
          'refreshToken',
          '*.password',
          '*.code',
          '*.challengeToken',
          '*.accessToken',
          '*.refreshToken',
        ],
        censor: '[redacted]',
      },
    },
  }
}

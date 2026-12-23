import { STATUS_CODES } from 'node:http'
import { type ErrorCode, type ErrorEnvelope, errorCodeSchema } from '@liver-care/contracts'
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common'
import type { Response } from 'express'
import { describeError } from '../platform/logging'

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  400: 'VALIDATION_FAILED',
  401: 'AUTH_REQUIRED',
  403: 'SCOPE_DENIED',
  404: 'NOT_FOUND',
  409: 'VERSION_CONFLICT',
  429: 'RATE_LIMITED',
  503: 'SERVICE_UNAVAILABLE',
}

/** 4xx from Express middleware (body-parser 413/415 via http-errors): `expose` marks it safe to answer as-is. */
const clientStatus = (e: unknown): number | undefined => {
  const { status, expose } = (e ?? {}) as { status?: unknown; expose?: unknown }
  return expose === true && typeof status === 'number' && status >= 400 && status < 500 ? status : undefined
}

/**
 * Emits the contract error envelope (FR-1404) with a required `code`; 5xx never leak internals.
 * Only errors the app raises with a contract `code` keep their message/details. Framework and library messages can echo
 * request content (body-parser quotes the JSON body, the router quotes path + query), so they get the fixed status
 * phrase instead (SEC-11).
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>()
    const isHttp = exception instanceof HttpException
    const statusCode = isHttp ? exception.getStatus() : (clientStatus(exception) ?? HttpStatus.INTERNAL_SERVER_ERROR)
    const raw = isHttp ? exception.getResponse() : undefined
    const body = typeof raw === 'object' && raw !== null ? (raw as Partial<ErrorEnvelope>) : {}
    const internal = statusCode >= 500 && statusCode !== 503
    const own = errorCodeSchema.safeParse(body.code).success && !internal
    const phrase = STATUS_CODES[statusCode] ?? 'Error'

    const envelope: ErrorEnvelope = {
      statusCode,
      code: own
        ? (body.code as ErrorCode)
        : (CODE_BY_STATUS[statusCode] ?? (statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST')),
      message: internal ? 'Internal server error' : own ? (body.message ?? phrase) : phrase,
      error: phrase,
      ...(own && body.details && { details: body.details }),
      ...(own && body.retryAfter !== undefined && { retryAfter: body.retryAfter }),
    }
    // Never log the raw exception: DB/driver errors embed SQL params (PHI). Name + code; the request id comes from pino.
    if (statusCode >= 500) this.logger.error({ statusCode, code: envelope.code, error: describeError(exception) })
    res.status(statusCode).json(envelope)
  }
}

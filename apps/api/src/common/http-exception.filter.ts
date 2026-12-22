import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ErrorCode, ErrorEnvelope } from '@liver-care/contracts';
import type { Response } from 'express';

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  400: 'VALIDATION_FAILED',
  401: 'AUTH_REQUIRED',
  403: 'SCOPE_DENIED',
  404: 'NOT_FOUND',
  409: 'VERSION_CONFLICT',
  429: 'RATE_LIMITED',
  503: 'SERVICE_UNAVAILABLE',
};

/** Emits the contract error envelope (FR-1404) with a required `code`; 5xx never leak internals. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const isHttp = exception instanceof HttpException;
    const statusCode = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    // Never log the raw exception: DB/driver errors embed SQL params (PHI). Name + status only.
    if (statusCode >= 500) this.logger.error(`${statusCode} ${exception instanceof Error ? exception.name : typeof exception}`);

    const raw = isHttp ? exception.getResponse() : undefined;
    const body = typeof raw === 'object' && raw !== null ? (raw as Partial<ErrorEnvelope>) : {};
    const internal = statusCode >= 500 && statusCode !== 503;

    const envelope: ErrorEnvelope = {
      statusCode,
      code: body.code ?? CODE_BY_STATUS[statusCode] ?? (statusCode >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_FAILED'),
      message: internal ? 'Internal server error' : (body.message ?? (typeof raw === 'string' ? raw : 'Error')),
      error: internal ? 'Internal Server Error' : (body.error ?? HttpStatus[statusCode] ?? 'Error'),
      ...(body.details && { details: body.details }),
      ...(body.retryAfter !== undefined && { retryAfter: body.retryAfter }),
    };
    res.status(statusCode).json(envelope);
  }
}

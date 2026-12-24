import { ConflictException, HttpException, HttpStatus, NotFoundException } from '@nestjs/common'

/** 400 `VALIDATION_FAILED` on one field, the same shape as the global ValidationPipe; never put the value in it. */
export const invalid = (path: string, code: string, message: string) =>
  new HttpException({ code: 'VALIDATION_FAILED', message, details: [{ path, code, message }] }, HttpStatus.BAD_REQUEST)

/** 409: the state machine has no such move (SRS 4.1). */
export const invalidTransition = () =>
  new ConflictException({ code: 'INVALID_TRANSITION', message: 'Transition not allowed' })

export const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Keyset cursors are row ids; anything else is a client error, not a database one. */
export const assertCursor = (cursor: string | undefined) => {
  if (cursor !== undefined && !UUID.test(cursor)) throw invalid('cursor', 'invalid', 'Invalid cursor')
}

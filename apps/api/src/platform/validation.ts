import { BadRequestException } from '@nestjs/common'
import { createZodValidationPipe } from 'nestjs-zod'
import { ZodError } from 'zod'

/**
 * Global body/query/params validation (nestjs-zod DTOs). 400 `VALIDATION_FAILED` with `details` = field path + zod
 * code + zod message; zod 4 messages carry no input value unless `reportInput` is set, so nothing is echoed (SEC-11).
 */
export const ValidationPipe = createZodValidationPipe({
  createValidationException: (error) => {
    if (!(error instanceof ZodError)) return error instanceof Error ? error : new Error('Validation error')
    return new BadRequestException({
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      error: 'Bad Request',
      details: error.issues.map((i) => ({ path: i.path.join('.'), code: i.code, message: i.message })),
    })
  },
})

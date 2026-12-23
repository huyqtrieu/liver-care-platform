import { staffParamsSchema, staffUnlockBodySchema } from '@liver-care/contracts'
import { Body, Controller, HttpCode, Param, Post, Req } from '@nestjs/common'
import { createZodDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from './jwt.strategy'
import { LockoutService } from './lockout'

class StaffParams extends createZodDto(staffParamsSchema) {}
class StaffUnlockBody extends createZodDto(staffUnlockBodySchema) {}

@Controller('staff')
export class StaffAdminController {
  constructor(private readonly lockout: LockoutService) {}

  /** POST /v1/staff/:id/unlock (FR-1003, M2-L2): admin clears an automatic or hard lock, with a reason. */
  @RequirePerm('user:manage')
  @Post(':id/unlock')
  @HttpCode(204)
  unlock(@Param() { id }: StaffParams, @Body() { reason }: StaffUnlockBody, @Req() { user }: AuthedRequest) {
    return this.lockout.unlock(user, id, reason)
  }
}

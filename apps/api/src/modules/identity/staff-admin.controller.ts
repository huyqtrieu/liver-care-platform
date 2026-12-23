import {
  type StaffApprovalList,
  type StaffInviteResult,
  staffApprovalListSchema,
  staffApprovalParamsSchema,
  staffInviteBodySchema,
  staffInviteResultSchema,
  staffParamsSchema,
  staffUnlockBodySchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import { InviteService } from './invites'
import type { AuthedRequest } from './jwt.strategy'
import { LockoutService } from './lockout'

class StaffParams extends createZodDto(staffParamsSchema) {}
class StaffUnlockBody extends createZodDto(staffUnlockBodySchema) {}
class StaffInviteBody extends createZodDto(staffInviteBodySchema) {}
class ApprovalParams extends createZodDto(staffApprovalParamsSchema) {}

@Controller('staff')
export class StaffAdminController {
  constructor(
    private readonly lockout: LockoutService,
    private readonly invites: InviteService,
  ) {}

  /** POST /v1/staff/:id/unlock (FR-1003, M2-L2): admin clears an automatic or hard lock, with a reason. */
  @RequirePerm('user:manage')
  @Post(':id/unlock')
  @HttpCode(204)
  unlock(@Param() { id }: StaffParams, @Body() { reason }: StaffUnlockBody, @Req() { user }: AuthedRequest) {
    return this.lockout.unlock(user, id, reason)
  }

  /** POST /v1/staff/invites (FR-1004, M2-L14): clinical roles wait for the head; admin is sent at once. */
  @RequirePerm('user:manage')
  @Post('invites')
  @HttpCode(201)
  @ZodSerializerDto(staffInviteResultSchema)
  invite(@Body() body: StaffInviteBody, @Req() { user }: AuthedRequest): Promise<StaffInviteResult> {
    return this.invites.invite(user, body)
  }

  /** GET /v1/staff/approvals (FR-901): what waits for a head. */
  @RequirePerm('staff:approve')
  @Get('approvals')
  @ZodSerializerDto(staffApprovalListSchema)
  approvals(): Promise<StaffApprovalList> {
    return this.invites.pending()
  }

  @RequirePerm('staff:approve')
  @Post('approvals/:id/approve')
  @HttpCode(204)
  approve(@Param() { id }: ApprovalParams, @Req() { user }: AuthedRequest) {
    return this.invites.decide(user, id, true)
  }

  @RequirePerm('staff:approve')
  @Post('approvals/:id/reject')
  @HttpCode(204)
  reject(@Param() { id }: ApprovalParams, @Req() { user }: AuthedRequest) {
    return this.invites.decide(user, id, false)
  }
}

import {
  type StaffApprovalList,
  type StaffApproveResult,
  type StaffInviteResult,
  type StaffList,
  type StaffRequestResult,
  type StaffResendLinkResult,
  staffApprovalListSchema,
  staffApprovalParamsSchema,
  staffApproveResultSchema,
  staffInviteBodySchema,
  staffInviteResultSchema,
  staffListSchema,
  staffParamsSchema,
  staffRequestResultSchema,
  staffResendLinkResultSchema,
  staffRoleBodySchema,
  staffStatusBodySchema,
  staffTeamsBodySchema,
  staffUnlockBodySchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import { ApprovalService } from './approvals'
import { InviteService } from './invites'
import type { AuthedRequest } from './jwt.strategy'
import { LockoutService } from './lockout'
import { StaffAdminService } from './staff-admin'

class StaffParams extends createZodDto(staffParamsSchema) {}
class StaffUnlockBody extends createZodDto(staffUnlockBodySchema) {}
class StaffInviteBody extends createZodDto(staffInviteBodySchema) {}
class ApprovalParams extends createZodDto(staffApprovalParamsSchema) {}
class StaffTeamsBody extends createZodDto(staffTeamsBodySchema) {}
class StaffRoleBody extends createZodDto(staffRoleBodySchema) {}
class StaffStatusBody extends createZodDto(staffStatusBodySchema) {}

@Controller('staff')
export class StaffAdminController {
  constructor(
    private readonly lockout: LockoutService,
    private readonly invites: InviteService,
    private readonly approval: ApprovalService,
    private readonly admin: StaffAdminService,
  ) {}

  /** PATCH /v1/staff/:id/role (FR-901, M2-L15b): direct, audited; never one's own; the last admin stays. */
  @RequirePerm('user:manage')
  @Patch(':id/role')
  @HttpCode(204)
  changeRole(@Param() { id }: StaffParams, @Body() body: StaffRoleBody, @Req() { user }: AuthedRequest) {
    return this.admin.changeRole(user, id, body)
  }

  /** POST /v1/staff/:id/status (FR-901, FR-1008): lock or deactivate ends sessions at once; back to active. */
  @RequirePerm('user:manage')
  @Post(':id/status')
  @HttpCode(204)
  setStatus(@Param() { id }: StaffParams, @Body() body: StaffStatusBody, @Req() { user }: AuthedRequest) {
    return this.admin.setStatus(user, id, body)
  }

  /** GET /v1/staff (M2-L15a): accounts, roles, status, teams for the admin pages. */
  @RequirePerm('user:read')
  @Get()
  @ZodSerializerDto(staffListSchema)
  list(): Promise<StaffList> {
    return this.approval.staff()
  }

  /** POST /v1/staff/:id/teams (FR-901, FR-902): the new team set waits for the head. */
  @RequirePerm('team:manage')
  @Post(':id/teams')
  @HttpCode(202)
  @ZodSerializerDto(staffRequestResultSchema)
  requestTeams(
    @Param() { id }: StaffParams,
    @Body() { teamIds }: StaffTeamsBody,
    @Req() { user }: AuthedRequest,
  ): Promise<StaffRequestResult> {
    return this.approval.requestTeams(user, id, teamIds)
  }

  /** POST /v1/staff/:id/mfa-reset (FR-901): waits for the head; then sessions end and a new TOTP link goes out. */
  @RequirePerm('user:manage')
  @Post(':id/mfa-reset')
  @HttpCode(202)
  @ZodSerializerDto(staffRequestResultSchema)
  requestMfaReset(@Param() { id }: StaffParams, @Req() { user }: AuthedRequest): Promise<StaffRequestResult> {
    return this.approval.requestMfaReset(user, id)
  }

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

  /** POST /v1/staff/:id/resend-link (FR-1004, AF-06): a new link for an invite or MFA reset that was already sent. */
  @RequirePerm('user:manage')
  @Post(':id/resend-link')
  @HttpCode(200)
  @ZodSerializerDto(staffResendLinkResultSchema)
  resendLink(@Param() { id }: StaffParams, @Req() { user }: AuthedRequest): Promise<StaffResendLinkResult> {
    return this.invites.resendLink(user, id)
  }

  /** GET /v1/staff/approvals (FR-901): what waits for a head. */
  @RequirePerm('staff:approve')
  @Get('approvals')
  @ZodSerializerDto(staffApprovalListSchema)
  approvals(): Promise<StaffApprovalList> {
    return this.approval.pending()
  }

  @RequirePerm('staff:approve')
  @Post('approvals/:id/approve')
  @HttpCode(200)
  @ZodSerializerDto(staffApproveResultSchema)
  approve(@Param() { id }: ApprovalParams, @Req() { user }: AuthedRequest): Promise<StaffApproveResult> {
    return this.approval.decide(user, id, true)
  }

  @RequirePerm('staff:approve')
  @Post('approvals/:id/reject')
  @HttpCode(204)
  async reject(@Param() { id }: ApprovalParams, @Req() { user }: AuthedRequest): Promise<void> {
    await this.approval.decide(user, id, false)
  }
}

import { type AuditEventList, auditEventListQuerySchema, auditEventListSchema } from '@liver-care/contracts'
import { Controller, Get, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { AuditService } from './audit.service'

class AuditEventListQuery extends createZodDto(auditEventListQuerySchema) {}

@Controller('audit-events')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  /** GET /v1/audit-events (FR-904, M2-L12): head and admin read the audit log. */
  @RequirePerm('audit:read')
  @Get()
  @ZodSerializerDto(auditEventListSchema)
  list(@Query() query: AuditEventListQuery, @Req() req: AuthedRequest): Promise<AuditEventList> {
    return this.auditService.list(req.user, query)
  }
}

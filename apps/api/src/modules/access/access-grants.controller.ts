import {
  type AccessGrantResult,
  accessGrantParamsSchema,
  accessGrantSchema,
  breakGlassBodySchema,
  type GrantReview,
  type GrantReviewList,
  grantReviewBodySchema,
  grantReviewListQuerySchema,
  grantReviewListSchema,
  grantReviewSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { GrantsService } from './grants.service'

class BreakGlassBody extends createZodDto(breakGlassBodySchema) {}
class GrantParams extends createZodDto(accessGrantParamsSchema) {}
class GrantReviewListQuery extends createZodDto(grantReviewListQuerySchema) {}
class GrantReviewBody extends createZodDto(grantReviewBodySchema) {}

/** FR-1007 (M2-L13): break-glass grants — create, end early (GAP-22), review by the head. */
@Controller('access-grants')
export class AccessGrantsController {
  constructor(private readonly grants: GrantsService) {}

  @RequirePerm('access:breakGlass')
  @Post()
  @HttpCode(201)
  @ZodSerializerDto(accessGrantSchema)
  create(@Body() body: BreakGlassBody, @Req() req: AuthedRequest): Promise<AccessGrantResult> {
    return this.grants.create(req.user, req.dbNow, body)
  }

  @RequirePerm('access:breakGlass')
  @Post(':id/revoke')
  @HttpCode(200)
  @ZodSerializerDto(accessGrantSchema)
  revoke(@Param() { id }: GrantParams, @Req() req: AuthedRequest): Promise<AccessGrantResult> {
    return this.grants.revoke(req.user, req.dbNow, id)
  }

  /** Head and admin both hold `audit:read`; the admin reading reasons is an owner decision pending PO + legal. */
  @RequirePerm('audit:read')
  @Get()
  @ZodSerializerDto(grantReviewListSchema)
  list(@Query() query: GrantReviewListQuery, @Req() req: AuthedRequest): Promise<GrantReviewList> {
    return this.grants.list(req.user, req.dbNow, query)
  }

  @RequirePerm('access:review')
  @Post(':id/review')
  @HttpCode(200)
  @ZodSerializerDto(grantReviewSchema)
  review(@Param() { id }: GrantParams, @Body() body: GrantReviewBody, @Req() req: AuthedRequest): Promise<GrantReview> {
    return this.grants.review(req.user, req.dbNow, id, body)
  }
}

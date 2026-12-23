import {
  type ActivationInfo,
  activationBodySchema,
  activationInfoSchema,
  activationParamsSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { Public } from '../../common/public.decorator'
import { InviteService } from './invites'

class ActivationParams extends createZodDto(activationParamsSchema) {}
class ActivationBody extends createZodDto(activationBodySchema) {}

/** FR-1004 (M2-L14): the invite link itself is the credential, so both routes are public. */
@Controller('auth/activation')
export class ActivationController {
  constructor(private readonly invites: InviteService) {}

  @Public()
  @Get(':token')
  @ZodSerializerDto(activationInfoSchema)
  info(@Param() { token }: ActivationParams): Promise<ActivationInfo> {
    return this.invites.info(token)
  }

  @Public()
  @Post(':token')
  @HttpCode(204)
  activate(@Param() { token }: ActivationParams, @Body() body: ActivationBody): Promise<void> {
    return this.invites.activate(token, body)
  }
}

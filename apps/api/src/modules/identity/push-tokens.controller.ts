import {
  type PushRegistration,
  pushRegistrationSchema,
  pushTokenBodySchema,
  pushTokenRemoveBodySchema,
} from '@liver-care/contracts'
import { Body, Controller, HttpCode, Post, Put, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { Authenticated } from '../../common/authenticated.decorator'
import { Public } from '../../common/public.decorator'
import { clock } from '../../platform/clock'
import type { AuthedRequest } from './jwt.strategy'
import { PushTokenService } from './push-tokens'

class PushTokenBody extends createZodDto(pushTokenBodySchema) {}
class PushTokenRemoveBody extends createZodDto(pushTokenRemoveBodySchema) {}

@Controller()
export class PushTokensController {
  constructor(private readonly tokens: PushTokenService) {}

  @Authenticated()
  @Put('me/push-token')
  @ZodSerializerDto(pushRegistrationSchema)
  register(@Req() req: AuthedRequest, @Body() body: PushTokenBody): Promise<PushRegistration> {
    return this.tokens.register(req.user, req.sessionId, body, clock.now())
  }

  /** Public: the phone has no session left. The key is a random secret and can only remove (D-27). */
  @Public()
  @Post('push-tokens/remove')
  @HttpCode(204)
  remove(@Body() { removeKey }: PushTokenRemoveBody): Promise<void> {
    return this.tokens.remove(removeKey)
  }
}

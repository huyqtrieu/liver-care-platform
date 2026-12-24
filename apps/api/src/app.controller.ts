import { Controller, Get, Res } from '@nestjs/common'
import type { Response } from 'express'
import { AppService, HealthStatus } from './app.service'
import { Public } from './common/public.decorator'
import { AlertMonitor } from './ops/alert-monitor'

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly monitor: AlertMonitor,
  ) {}

  @Public()
  @Get('health')
  getHealth(): HealthStatus {
    return this.appService.getHealth()
  }

  /** NFR-061 (M5-R4): for a monitoring system on another machine; the WAF lets only that one in. Never says what is wrong. */
  @Public()
  @Get('health/alerts')
  async alerts(@Res({ passthrough: true }) res: Response): Promise<{ ok: boolean }> {
    const ok = await this.monitor.ok()
    if (!ok) res.status(503)
    return { ok }
  }
}

import { CanActivate, ExecutionContext, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ENV, type Env } from '../platform/env'
import { IS_AI_GATE_KEY } from './ai-gate.decorator'

// Short so an ops switch (AI_EXTRACTOR_ENABLED) applies within seconds, long enough to spare one health call per request.
const HEALTH_TTL_MS = 5_000
// A health read is a flag lookup on the private network; slower than this means the service is not usable.
const HEALTH_TIMEOUT_MS = 2_000

/**
 * FR-406/FR-407 first gate: on @AiGate() routes, 503 SERVICE_UNAVAILABLE when `ai-extractor` is unset, off or
 * unreachable, before AuthGuard (registered first in app.module). Other routes never call the health endpoint.
 */
@Injectable()
export class AiGateGuard implements CanActivate {
  private cached?: { until: number; enabled: Promise<boolean> }

  constructor(
    private readonly reflector: Reflector,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.reflector.getAllAndOverride<boolean>(IS_AI_GATE_KEY, [context.getHandler(), context.getClass()]))
      return true
    if (await this.enabled()) return true
    throw new ServiceUnavailableException({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Dịch vụ đọc tài liệu tạm ngừng',
    })
  }

  // Caches the promise, not the value, so concurrent requests share one health call.
  private enabled(): Promise<boolean> {
    const base = this.env.AI_EXTRACTOR_URL
    if (!base) return Promise.resolve(false)
    const now = Date.now()
    if (this.cached && now < this.cached.until) return this.cached.enabled
    const enabled = fetch(new URL('/health', base), { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) })
      .then(async (res) => res.ok && ((await res.json()) as { enabled?: unknown }).enabled === true)
      .catch(() => false)
    this.cached = { until: now + HEALTH_TTL_MS, enabled }
    return enabled
  }
}

import { SetMetadata } from '@nestjs/common'

export const IS_AI_GATE_KEY = 'isAiGate'
/**
 * Route that needs AI reading (FR-406/FR-407): AiGateGuard answers 503 SERVICE_UNAVAILABLE before auth when
 * `ai-extractor` is not configured or reports itself off. The route scan in auth-guard.test.mjs pins the list.
 */
export const AiGate = (): MethodDecorator & ClassDecorator => SetMetadata(IS_AI_GATE_KEY, true)

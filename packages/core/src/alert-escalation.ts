/*
 * Danger alert state machine and escalation steps, SRS 4.1e and FR-1207 (M5-L2, D-04, D-10, D-12, D-13).
 * Pure: the API passes the clock, T and who can be reached. T has no default anywhere (OQ-032).
 * Safety logic (HZ-01, HZ-43, HZ-67): sign-off by khoa pending (gate before UAT M7).
 */

export type AlertStatusValue = 'open' | 'acknowledged' | 'resolved'

/**
 * `unchanged` = already acknowledged: answer with the first acknowledgement (D-04).
 * API mapping of the refusals: both → 409 INVALID_TRANSITION.
 */
export type AlertTransitionResult =
  { ok: true; to: AlertStatusValue; unchanged?: true } | { ok: false; denial: 'notAcknowledged' | 'alreadyResolved' }

/** `open` → `acknowledged` → `resolved`; nothing closes an alert nobody acknowledged. */
export function alertTransition(from: AlertStatusValue, action: 'ack' | 'resolve'): AlertTransitionResult {
  if (from === 'resolved') return { ok: false, denial: 'alreadyResolved' }
  if (action === 'ack') return { ok: true, to: 'acknowledged', ...(from === 'acknowledged' && { unchanged: true }) }
  return from === 'acknowledged' ? { ok: true, to: 'resolved' } : { ok: false, denial: 'notAcknowledged' }
}

/** `timeout`: people were told and let T run out. `passedOn`: the level before had nobody, so no time was lost. */
export type EscalationCauseValue = 'timeout' | 'passedOn' | 'noRecipient' | 'repeat'
export interface EscalationStep {
  level: number
  cause: EscalationCauseValue
  recipientCount: number
}

export interface EscalationInput {
  /** Current level, 1-based. */
  level: number
  /** People who can be reached now at each level of the chain, level 1 first. */
  reachable: readonly number[]
  ackTimeoutMs: number
  now: number
}

export interface Escalation {
  level: number
  /**
   * now + T, never the old deadline + T: a worker that was down does not run through the chain at once. With nobody to
   * tell it is `now`: nobody is using that T, and an automatic lock may end any minute (HZ-53).
   */
  escalateAt: number
  /** The chain ran out: someone has to phone (D-13). */
  exhausted: boolean
  /** One row per level entered or found empty, in order; the last one names the level to tell, on `repeat` maybe a lower one. */
  steps: EscalationStep[]
}

/** Next step of an `open` alert whose deadline has passed. Call it only then; see `isDue`. */
export function nextEscalation({ level, reachable, ackTimeoutMs, now }: EscalationInput): Escalation {
  if (!reachable.length) throw new Error('Escalation chain is empty')
  if (!(ackTimeoutMs > 0)) throw new Error('Acknowledgement timeout must be positive')
  const escalateAt = now + ackTimeoutMs
  const last = reachable.length
  const steps: EscalationStep[] = []
  // Nobody was there to answer: say so, or the history reads as if somebody let T run out.
  const nobodyHere = reachable[level - 1] === 0
  if (nobodyHere) steps.push({ level, cause: 'noRecipient', recipientCount: 0 })
  // A shorter chain may have been loaded since the alert was raised, so the level can sit past the end.
  for (let next = level + 1; next <= last; next++) {
    const recipientCount = reachable[next - 1]
    if (recipientCount > 0) {
      steps.push({ level: next, cause: nobodyHere ? 'passedOn' : 'timeout', recipientCount })
      return { level: next, escalateAt, exhausted: false, steps }
    }
    // D-12: an empty level is skipped at once; waiting T would leave the alert with nobody told.
    steps.push({ level: next, cause: 'noRecipient', recipientCount: 0 })
  }
  // The end of the chain may be empty too (head locked out): tell the highest level that still has someone.
  let told = last
  while (told > 1 && reachable[told - 1] === 0) told--
  if (reachable[told - 1] === 0) told = last
  steps.push({ level: told, cause: 'repeat', recipientCount: reachable[told - 1] })
  const nobody = reachable.every((count) => count === 0)
  return { level: last, escalateAt: nobody ? now : escalateAt, exhausted: true, steps }
}

/** Due at the deadline itself, not one tick later. `null` = no policy loaded, so never due (D-09). */
export const isDue = (escalateAt: number | null, now: number): boolean => escalateAt !== null && escalateAt <= now

/** First deadline of a new alert: at once when level 1 has nobody, so the next sweep moves it on (D-12). */
export const firstDeadline = (input: { receivedAt: number; ackTimeoutMs: number; reachable: number }): number =>
  input.reachable > 0 ? input.receivedAt + input.ackTimeoutMs : input.receivedAt

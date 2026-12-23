/**
 * FR-1601, GAP-05, HZ-59 (M2-L17): consent is asked per record. The gate never stands between the family and help:
 * the emergency screen, the "Gọi khoa" call and sending a symptom report (a Danger report included) stay open for a
 * record that has no consent yet, and one record's missing consent never blocks another record already consented.
 */
export const consentPolicy = {
  /** Age from which the child is asked too, through the parent. Prototype value, not approved — OQ-026/OQ-019, before M8. */
  childOpinionMinMonths: 84,
} as const

/** Screens the consent gate never blocks (the call button lives on them and on the consent screen itself). */
export const CONSENT_FREE_PATHS = ['/patient/record/emergency', '/patient/symptoms'] as const

export type ConsentGate = { kind: 'open' } | { kind: 'ask'; queue: string[] }

/**
 * `pending`: records this account decides for and has not consented to yet (server: `consentNeeded`). `selectedId`: the
 * record being opened. The queue puts the selected record first, so an interrupted loop resumes where it stands.
 */
export function consentGate({
  pending,
  selectedId,
  path,
}: {
  pending: readonly string[]
  selectedId?: string
  path?: string
}): ConsentGate {
  if (path && CONSENT_FREE_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return { kind: 'open' }
  if (!pending.length) return { kind: 'open' }
  if (selectedId && !pending.includes(selectedId)) return { kind: 'open' }
  const queue = selectedId ? [selectedId, ...pending.filter((id) => id !== selectedId)] : [...pending]
  return { kind: 'ask', queue }
}

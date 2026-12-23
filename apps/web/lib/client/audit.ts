import type { AuditCategory, AuditEventList } from '@liver-care/contracts'
import { bff } from './fetch'

export interface AuditFilter {
  categories: AuditCategory[]
  outcome?: 'ok' | 'denied'
  since: string
  cursor?: string
}

/** GET /v1/audit-events through the BFF (M2-L12). */
export function auditEvents({ categories, outcome, since, cursor }: AuditFilter) {
  const p = new URLSearchParams({ since, limit: '50' })
  if (categories.length) p.set('category', categories.join(','))
  if (outcome) p.set('outcome', outcome)
  if (cursor) p.set('cursor', cursor)
  return bff<AuditEventList>(`/api/v1/audit-events?${p}`)
}

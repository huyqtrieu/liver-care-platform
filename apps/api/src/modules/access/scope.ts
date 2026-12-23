import type { Me } from '@liver-care/core'
import { type AnyColumn, type SQL, sql } from 'drizzle-orm'
import { patientLinks as l, accessPatientScopeV as v } from './schema'

export type ScopeSubject = Pick<Me, 'id' | 'role' | 'status'>

/**
 * WHERE condition: `patientId` is one `me` may read at `now` — the SQL twin of `can(me, 'record:read', p, now)`
 * (SRS 6.7; HZ-54: keep both in step, the test in test/int/access-scope.test.mjs compares them). Take `now` from the
 * DB once per request so list and detail decide with the same instant. Other patient-scoped perms also need
 * `hasPerm(me, perm)`. Scope logic: proposal, pending Tech lead + CSO review.
 */
export function scopeFilter(me: ScopeSubject, now: Date, patientId: AnyColumn | SQL): SQL {
  if (me.status !== 'active') return sql`false`
  if (me.role === 'head') return sql`true`
  // Caregiver (M2-L8a): records with an `active` link not past `validUntil`, as loadLinks() builds `Me.links`.
  if (me.role === 'caregiver')
    return sql`${patientId} in (select ${l.patientId} from ${l} where ${l.userId} = ${me.id} and ${l.status} = 'active' and (${l.validUntil} is null or ${l.validUntil} > ${now}))`
  // admin never sees patient data.
  if (me.role !== 'doctor' && me.role !== 'nurse') return sql`false`
  return sql`${patientId} in (select ${v.patientId} from ${v} where ${v.staffId} = ${me.id} and (${v.validUntil} is null or ${v.validUntil} > ${now}))`
}

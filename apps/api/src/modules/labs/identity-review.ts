import type { IdentityReview, ReadIdentity } from '@liver-care/contracts'
import { can, identityCheck, type Me, parentMatches } from '@liver-care/core'
import type { FieldCrypto } from '../../platform/crypto'
import type { Db } from '../../platform/db'
import { caregiverLinks } from '../access'
import { accountNames } from '../identity'
import { patientDirectory } from '../patients'

/**
 * HZ-18 server-side identity check of an AI read against its record, for approval (M3.11) and the review screen
 * (M3.13). Core `identityCheck` against each caregiver of the record (verified `active` links, SRS 4 `PatientLink`):
 * any mismatch blocks with no override (D21). A mother-name-only match ("CON BÀ …") with DOB and code not matched is
 * counted per D26: every record hospital-wide whose caregiver account or emergency contact bears that name, plus
 * every record linked to an account of this one, no scope filter; ≥ 2 or undetermined → blocked, 1 → tick.
 */
export async function reviewIdentity(
  db: Pick<Db, 'select'>,
  crypto: Pick<FieldCrypto, 'decrypt'>,
  me: Me,
  now: Date,
  patientId: string,
  read: ReadIdentity | null,
  codePrefix: string,
): Promise<IdentityReview> {
  const [people, links] = await Promise.all([patientDirectory(db, crypto), caregiverLinks(db)])
  const names = await accountNames(db, [...new Set(links.map((l) => l.userId))])
  const target = people.get(patientId)
  if (!target) throw new Error('reviewIdentity: unknown patient')
  // Contract nulls → core's optional fields (a null birthYear must stay "not printed", not a mismatch).
  const sheet = read
    ? {
        name: read.name ?? undefined,
        dob: read.dob ?? undefined,
        birthYear: read.birthYear ?? undefined,
        code: read.code ?? undefined,
      }
    : undefined
  const caregivers = links
    .filter((l) => l.patientId === patientId && l.status === 'active')
    .map((l) => names.get(l.userId) ?? '')
  const checks = (caregivers.length ? caregivers : ['']).map((name) =>
    identityCheck({ ...target, caregiver: { name, relation: '', phone: '' } }, sheet, codePrefix),
  )
  const check = checks.find((c) => c.nameVia === 'child') ?? checks.find((c) => c.nameVia === 'parent') ?? checks[0]
  const { name, dob, code, codeOutside, nameVia, blocked, needsTick } = check
  const base = { name, dob, code, codeOutside, nameVia, blocked, needsTick, parentOnly: null }
  if (nameVia !== 'parent' || blocked || dob === 'match' || code === 'match' || !sheet?.name) return base

  const sheetName = sheet.name
  const accounts = new Set(links.filter((l) => l.patientId === patientId).map((l) => l.userId))
  const records = new Set([patientId])
  for (const l of links)
    if (accounts.has(l.userId) || parentMatches(sheetName, names.get(l.userId) ?? '')) records.add(l.patientId)
  let undetermined = false
  for (const [id, p] of people) {
    if (p.contactName === undefined) undetermined = true
    else if (p.contactName && parentMatches(sheetName, p.contactName)) records.add(id)
  }
  records.delete(patientId)
  const others = [...records].map((id) => ({ id, ...(people.get(id) as NonNullable<typeof target>) }))
  const inScope = others.filter((p) => can(me, 'record:read', { id: p.id, teamId: p.teamId }, now))
  const refused = undetermined || others.length >= 1
  return {
    ...base,
    blocked: refused,
    needsTick: !refused,
    parentOnly: {
      siblings: inScope.map((p) => ({ id: p.id, code: p.code, name: p.name, dob: p.dob })),
      othersOutOfScope: others.length - inScope.length,
      undetermined,
    },
  }
}

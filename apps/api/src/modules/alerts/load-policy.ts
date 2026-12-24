import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { max, sql } from 'drizzle-orm'
import { z } from 'zod'
import { type Audit, createAudit } from '../../platform/audit'
import { createDb, type Db } from '../../platform/db'
import { parseEnv } from '../../platform/env'
import { describeError } from '../../platform/logging'
import { staffAccounts } from '../identity'
import { shiftsAt } from './recipients'
import { type ChainLevel, escalationPolicies, type Shift } from './schema'

const ORDER: ChainLevel[] = ['team', 'onDuty', 'head']
const instant = z.iso.datetime({ offset: true })
const policyFileSchema = z.strictObject({
  chain: z
    .array(z.enum(['team', 'onDuty', 'head']))
    .min(1)
    // SRS FR-1207 order; a level may be left out. A free order would make an alert that is on its way skip somebody.
    .refine(
      (c) => c.every((l, i) => i === 0 || ORDER.indexOf(l) > ORDER.indexOf(c[i - 1])),
      'order: team, onDuty, head',
    ),
  // The maximum catches typing errors; it is not a clinical limit (OQ-032).
  ackTimeoutMin: z.number().int().min(1).max(1440),
  rota: z.array(
    z
      .strictObject({ from: instant, to: instant, staffIds: z.array(z.uuid()).min(1) })
      .refine((s) => Date.parse(s.from) < Date.parse(s.to), 'a shift must end after it starts'),
  ),
})

/** A refusal whose text is safe to print: paths and staff ids, no names and no values from the file. */
export class PolicyRefused extends Error {}

export type PolicyLoaded = {
  version: number
  /** False = nobody is on duty at this moment: wrong year, past shifts or an empty rota show here. */
  rotaCoversNow: boolean
  rotaEndsAt: string | null
  gaps: { from: string; to: string }[]
}

/** Times between the first and the last shift that nobody covers. */
export function rotaGaps(rota: Shift[]): { from: string; to: string }[] {
  const gaps: { from: string; to: string }[] = []
  const sorted = [...rota].sort((a, b) => Date.parse(a.from) - Date.parse(b.from))
  let covered = sorted[0]?.to
  for (const shift of sorted.slice(1)) {
    if (Date.parse(shift.from) > Date.parse(covered)) gaps.push({ from: covered, to: shift.from })
    if (Date.parse(shift.to) > Date.parse(covered)) covered = shift.to
  }
  return gaps
}

/**
 * Stores T, the chain and the rota as a new policy version (D-08). The values come from khoa + BGĐ (OQ-032); nothing
 * here supplies one. `by` is declared by whoever can run commands on the server, not a sign-in. Open alerts without a
 * deadline get one at the next sweep (D-09).
 */
export async function loadPolicy(
  db: Db,
  audit: Audit,
  input: { file: unknown; by: string; reason: string; now: Date },
): Promise<PolicyLoaded> {
  const parsed = policyFileSchema.safeParse(input.file)
  if (!parsed.success)
    throw new PolicyRefused(
      parsed.error.issues
        // zod's own messages can quote the file; the ones written above cannot.
        .map((i) => `${i.path.join('.') || 'file'}: ${i.code === 'custom' ? i.message : i.code}`)
        .join('; '),
    )
  const reason = input.reason.trim()
  if (!reason || reason.length > 500) throw new PolicyRefused('--reason must have 1 to 500 characters')
  const [by] = await staffAccounts(db, { username: input.by }, input.now)
  if (by?.status !== 'active') throw new PolicyRefused('--by is not an active staff username')
  const { chain, ackTimeoutMin, rota } = parsed.data
  const ids = [...new Set(rota.flatMap((s) => s.staffIds))]
  const onDuty = (await staffAccounts(db, { ids }, input.now)).filter(
    (a) => a.status === 'active' && (a.role === 'doctor' || a.role === 'head'),
  )
  const unknown = ids.filter((id) => !onDuty.some((a) => a.id === id))
  if (unknown.length) throw new PolicyRefused(`rota: not an active doctor or head: ${unknown.join(', ')}`)
  const version = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('alerts.escalation_policies'))`)
    const [last] = await tx.select({ version: max(escalationPolicies.version) }).from(escalationPolicies)
    const next = (last.version ?? 0) + 1
    await tx.insert(escalationPolicies).values({ version: next, chain, ackTimeoutMin, rota, loadedBy: by.id, reason })
    await audit.record(tx, {
      actor: { kind: 'staff', id: by.id, name: by.name, role: by.role },
      category: 'alert',
      action: 'alert.policyLoad',
      outcome: 'ok',
      targetId: `policy:${next}`,
      reason,
    })
    return next
  })
  const used = chain.includes('onDuty') ? rota : []
  const ends = used.map((s) => s.to).sort((a, b) => Date.parse(b) - Date.parse(a))
  return {
    version,
    rotaCoversNow: !chain.includes('onDuty') || shiftsAt(used, input.now).length > 0,
    rotaEndsAt: ends[0] ?? null,
    gaps: rotaGaps(used),
  }
}

// `pnpm --filter @liver-care/api ops:escalation-policy <file.json> --by <username> --reason "<why>"` (after `build`).
// The reason is kept in the audit log for good: no patient names in it.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { by: { type: 'string' }, reason: { type: 'string' } },
  })
  const [path] = positionals
  if (positionals.length !== 1 || !values.by || !values.reason) {
    console.error('usage: ops:escalation-policy <file.json> --by <username> --reason "<why>"')
    process.exit(2)
  }
  const { by, reason } = values
  const db = createDb(parseEnv(process.env).DATABASE_URL)
  Promise.resolve()
    .then(() => JSON.parse(readFileSync(path, 'utf8')) as unknown)
    .then((file) => loadPolicy(db, createAudit(db), { file, by, reason, now: new Date() }))
    .then((result) => console.log(JSON.stringify(result)))
    .catch((err: unknown) => {
      console.error(`escalation policy not loaded: ${err instanceof PolicyRefused ? err.message : describeError(err)}`)
      process.exitCode = 1
    })
    .finally(() => db.$client.end())
}

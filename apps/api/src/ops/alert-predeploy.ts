import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { contacts, FAMILY_WAIT } from '@liver-care/core'
import { currentPolicy } from '../modules/alerts'
import { rulesetInForce } from '../modules/triage'
import { createDb, type Db } from '../platform/db'
import { type Env, parseEnv } from '../platform/env'
import { describeError } from '../platform/logging'

/** What must be in place before families can report (M5-L11; HZ-22, HZ-69, HZ-70). Empty = ready. */
export async function missingForReporting(
  db: Db,
  {
    reportingOpen,
    staffAppsDeployed,
    phone,
    familyWaitApproved,
  }: { reportingOpen: boolean; staffAppsDeployed: boolean; phone: string; familyWaitApproved: boolean },
): Promise<string[]> {
  return [
    !(await currentPolicy(db)) && 'policy',
    !(await rulesetInForce(db)) && 'ruleset',
    // The number in the build (packages/core labels.ts) until khoa gives the real one (G9, OQ-051).
    /0{7}/.test(phone.replace(/\D/g, '')) && 'phone',
    // How long a family waits before the app tells them to call: the value in this build, the app has its own (OQ-108).
    !familyWaitApproved && 'familyWait',
    reportingOpen && !staffAppsDeployed && 'staffApps',
  ].filter((m): m is string => !!m)
}

const isOpen = (env: Env) => env.SYMPTOM_REPORTING_ENABLED ?? env.NODE_ENV !== 'production'

// `pnpm --filter @liver-care/api ops:alert-predeploy [--staff-apps-deployed]` (after `build` and `db:migrate`): one JSON
// line; exit 0 = ready, 1 = something is missing. The flag is the deployer's word that the web and staff app with the
// alert screens (M5-L8b, L9b) are out; nothing can check a phone from here.
if (require.main === module) {
  if (existsSync('.env')) process.loadEnvFile('.env')
  const { values } = parseArgs({ options: { 'staff-apps-deployed': { type: 'boolean', default: false } } })
  const env = parseEnv(process.env)
  const db = createDb(env.DATABASE_URL)
  missingForReporting(db, {
    reportingOpen: isOpen(env),
    staffAppsDeployed: values['staff-apps-deployed'],
    phone: contacts.department,
    familyWaitApproved: FAMILY_WAIT.approved,
  })
    .then((missing) => {
      console.log(JSON.stringify({ ok: !missing.length, missing }))
      if (missing.length) process.exitCode = 1
    })
    .catch((err: unknown) => {
      console.error(`alert-predeploy failed: ${describeError(err)}`)
      process.exitCode = 1
    })
    .finally(() => db.$client.end())
}

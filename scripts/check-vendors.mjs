// ADR-019: vendor SDKs and names stay inside the adapters. Part of `pnpm lint`.
// vendor-baseline.json lists what is left to clean up (matching lines per file); its numbers only go down.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

// Adding a vendor adds its name here. `expo-notifications` is not a vendor service: it sets reminders on the phone.
const VENDOR =
  /livekit|expo(?!rt)[a-z()? -]{0,8}push|expo-server-sdk|DeviceNotRegistered|@aws-sdk|bullmq|ioredis|\bredis\b|zalo|zns/i
const SCANNED = [
  'apps/api/src',
  'apps/web',
  'apps/mobile',
  'packages/contracts/src',
  'packages/core/src',
  'packages/ui/src',
]
const ADAPTERS = [
  'apps/api/src/platform/',
  'apps/web/components/video/',
  'apps/mobile/src/lib/video/',
  'apps/mobile/src/lib/pushToken.ts',
]
const BASELINE = 'scripts/vendor-baseline.json'

for (const bad of [
  "from 'livekit-client'",
  '/^Expo(nent)?PushToken/',
  'getExpoPushTokenAsync()',
  "from 'ioredis'",
  'this.redis.del(key)',
  'sendZns(phone)',
])
  assert.match(bad, VENDOR)
for (const fine of ["import * as Notifications from 'expo-notifications'", 'export type PushDevice'])
  assert.doesNotMatch(fine, VENDOR)

// -o: a new file counts before it is staged.
const files = execFileSync('git', ['ls-files', '-z', '-co', '--exclude-standard', '--', ...SCANNED], {
  encoding: 'utf8',
})
  .split('\0')
  .filter(
    (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !ADAPTERS.some((a) => f.startsWith(a)) && existsSync(f),
  )
assert.ok(files.length > 0, 'no files scanned: run from the repository root')

const allowed = JSON.parse(readFileSync(BASELINE, 'utf8'))
const found = new Map()
for (const file of files) {
  const hits = readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, i) => (VENDOR.test(line) ? [`  ${file}:${i + 1}: ${line.trim().slice(0, 120)}`] : []))
  if (hits.length) found.set(file, hits)
}

const errors = []
for (const file of new Set([...found.keys(), ...Object.keys(allowed)])) {
  const hits = found.get(file) ?? []
  const max = allowed[file] ?? 0
  if (hits.length > max)
    errors.push(`${file}: ${hits.length} vendor lines, ${max} allowed. Move them into an adapter.\n${hits.join('\n')}`)
  if (hits.length < max)
    errors.push(
      `${file}: ${hits.length} vendor lines left. Lower ${max} to ${hits.length} in ${BASELINE} (0: remove it).`,
    )
}
if (errors.length) {
  console.error(`Vendor check failed (ADR-019):\n\n${errors.join('\n\n')}`)
  process.exit(1)
}
const left = [...found.values()].reduce((n, h) => n + h.length, 0)
console.log(`Vendor check: nothing new; ${left} lines in ${found.size} files still to clean up.`)

// M3.5a: clamd INSTREAM client against the compose ClamAV (D10: real ClamAV runs locally only, CI uses the fake).

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { connect } from 'node:net'
import { Readable } from 'node:stream'
import { test } from 'vitest'
import { TEST_ENV } from '../env.mjs'

const require = createRequire(import.meta.url)
const { parseEnv } = require('../../dist/platform/env.js')
const { createClamd } = require('../../dist/platform/clamd.js')

const CLAMAV_PORT = Number(process.env.CLAMAV_PORT ?? 3310)
const scanner = createClamd(parseEnv({ ...TEST_ENV, CLAMAV_PORT }))
// CI starts no ClamAV (D10): skip instead of failing when the port is closed.
const clamdUp = await new Promise((resolve) => {
  const s = connect({ host: '127.0.0.1', port: CLAMAV_PORT })
  s.once('connect', () => {
    s.destroy()
    resolve(true)
  })
  s.once('error', () => resolve(false))
})
// Standard EICAR test string (harmless), split so no scanner flags this file.
const EICAR = `X5O!P%@AP[4\\PZX54(P^)7CC)7}$${'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'}`

test.skipIf(!clamdUp)('real clamd: synthetic bytes → clean, EICAR → infected', async () => {
  assert.deepEqual(await scanner.scan(Readable.from([Buffer.alloc(200_000, 7)])), { status: 'clean' })
  const result = await scanner.scan(Readable.from([Buffer.from(EICAR)]))
  assert.equal(result.status, 'infected')
  assert.match(result.signature, /Eicar/i)
})

// FR-1005 (OQ-006 open): the `http` SMS provider posts `{ to, text }` JSON (the dev sink of the test stack); a non-2xx
// answer rejects without the number or the text in the error; SMS_PROVIDER=http needs SMS_HTTP_URL.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { test } from 'vitest'
import { TEST_ENV } from './env.mjs'

const require = createRequire(import.meta.url)
const { createSms } = require('../dist/platform/sms.js')
const { parseEnv } = require('../dist/platform/env.js')

const sink = async (status) => {
  const got = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => {
      body += c
    })
    req.on('end', () => {
      got.push({ type: req.headers['content-type'], body: JSON.parse(body) })
      res.writeHead(status).end()
    })
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  return { got, url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }
}

test('http provider posts { to, text } as JSON', async () => {
  const s = await sink(204)
  await createSms({ SMS_PROVIDER: 'http', SMS_HTTP_URL: s.url }).send('0900000001', 'Ma dang nhap: 123456')
  s.close()
  assert.deepEqual(s.got, [{ type: 'application/json', body: { to: '0900000001', text: 'Ma dang nhap: 123456' } }])
})

test('a non-2xx answer rejects with the status only', async () => {
  const s = await sink(503)
  await assert.rejects(
    createSms({ SMS_PROVIDER: 'http', SMS_HTTP_URL: s.url }).send('0900000001', 'Ma dang nhap: 123456'),
    (e) => e.message === 'SMS provider answered 503',
  )
  s.close()
})

test('SMS_PROVIDER=http without SMS_HTTP_URL fails at start-up', () => {
  assert.throws(() => parseEnv({ ...TEST_ENV, SMS_PROVIDER: 'http' }), /SMS_HTTP_URL: required when SMS_PROVIDER=http/)
})

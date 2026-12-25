// FR-1005, ADR-019 (OQ-006 open): the `http` SMS provider posts `{ to, text }`, the `http` ZNS provider posts
// `{ to, template, params }` for the kinds that have a template, and SMS takes over whatever ZNS did not take. A failure
// never carries the number or the text.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { test } from 'vitest'
import { TEST_ENV } from './env.mjs'

const require = createRequire(import.meta.url)
const { createMessages } = require('../dist/platform/messages.js')
const { parseEnv } = require('../dist/platform/env.js')

const PHONE = '0900000001'
const otp = { kind: 'otp', text: 'Ma dang nhap: 123456', params: { code: '123456', minutes: '5' } }
const link = { kind: 'staffLink', text: 'Moi kich hoat: http://x/activate/t', params: { url: 'http://x/activate/t' } }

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
const sender = (env) => createMessages(parseEnv({ ...TEST_ENV, ...env }))
const sms = (s) => ({ SMS_PROVIDER: 'http', SMS_HTTP_URL: s.url })
const zns = (s) => ({ ZNS_PROVIDER: 'http', ZNS_HTTP_URL: s.url, ZNS_TEMPLATES: '{"otp":"mau-1"}' })

test('http SMS provider posts { to, text } as JSON', async () => {
  const s = await sink(204)
  await sender(sms(s)).send(PHONE, otp)
  s.close()
  assert.deepEqual(s.got, [{ type: 'application/json', body: { to: PHONE, text: otp.text } }])
})

test('a non-2xx answer rejects with the status only', async () => {
  const s = await sink(503)
  await assert.rejects(sender(sms(s)).send(PHONE, otp), (e) => e.message === 'SMS provider answered 503')
  s.close()
})

test('ZNS carries only the kinds that have a template, with its parameters and no text', async () => {
  const [s, z] = [await sink(204), await sink(204)]
  const messages = sender({ ...sms(s), ...zns(z) })
  await messages.send(PHONE, otp)
  await messages.send(PHONE, link)
  s.close()
  z.close()
  assert.deepEqual(
    z.got.map((g) => g.body),
    [{ to: PHONE, template: 'mau-1', params: otp.params }],
  )
  assert.deepEqual(
    s.got.map((g) => g.body),
    [{ to: PHONE, text: link.text }],
  )
})

test('SMS takes over what ZNS refuses; both refusing rejects', async () => {
  const [s, z, down] = [await sink(204), await sink(400), await sink(503)]
  await sender({ ...sms(s), ...zns(z) }).send(PHONE, otp)
  assert.deepEqual([z.got.length, s.got.map((g) => g.body)], [1, [{ to: PHONE, text: otp.text }]])
  await assert.rejects(sender({ ...sms(down), ...zns(z) }).send(PHONE, otp), /^Error: SMS provider answered 503$/)
  for (const x of [s, z, down]) x.close()
})

test('a danger alert goes by SMS only, and may not be given a ZNS template', async () => {
  const [s, z] = [await sink(204), await sink(204)]
  await sender({ ...sms(s), ...zns(z) }).send(PHONE, { kind: 'alert', text: 'Tin tổng hợp', params: {} })
  s.close()
  z.close()
  assert.deepEqual([z.got, s.got.map((g) => g.body)], [[], [{ to: PHONE, text: 'Tin tổng hợp' }]])
  assert.throws(() => parseEnv({ ...TEST_ENV, ZNS_TEMPLATES: '{"alert":"x"}' }), /ZNS_TEMPLATES/)
})

test('the stand-in keeps messages, and refuses them in production', async () => {
  const fake = sender({})
  await fake.send(PHONE, otp)
  assert.deepEqual(fake.sent, [{ phone: PHONE, ...otp }])
  const live = createMessages({ NODE_ENV: 'production', SMS_PROVIDER: 'fake' })
  await assert.rejects(live.send(PHONE, otp), /No SMS provider/)
  assert.deepEqual(live.sent, [])
})

test('incomplete settings fail at start-up; an empty ZNS_PROVIDER is off', () => {
  const bad = (env, message) => assert.throws(() => parseEnv({ ...TEST_ENV, ...env }), message)
  bad({ SMS_PROVIDER: 'http' }, /SMS_HTTP_URL: required when SMS_PROVIDER=http/)
  bad({ ZNS_PROVIDER: 'http' }, /ZNS_HTTP_URL: required when ZNS_PROVIDER=http/)
  bad({ ZNS_TEMPLATES: '{otp' }, /ZNS_TEMPLATES: must be JSON/)
  bad({ ZNS_TEMPLATES: '{"dangerAlert":"x"}' }, /ZNS_TEMPLATES/)
  assert.equal(parseEnv({ ...TEST_ENV, ZNS_PROVIDER: '' }).ZNS_PROVIDER, undefined)
})

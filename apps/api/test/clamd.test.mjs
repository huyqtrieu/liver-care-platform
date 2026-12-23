// M3.5a: clamd INSTREAM client (D10) against a fake clamd over TCP that parses the real framing. No Docker.

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { Readable } from 'node:stream'
import { afterEach, test } from 'vitest'

const require = createRequire(import.meta.url)
const { createClamd } = require('../dist/platform/clamd.js')

// Standard EICAR anti-virus test string (harmless), split so no scanner flags this file.
const EICAR = `X5O!P%@AP[4\\PZX54(P^)7CC)7}$${'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'}`

const servers = []
afterEach(() => {
  for (const s of servers.splice(0)) s.close()
})

/** Fake clamd: reads `zINSTREAM\0` + length-prefixed chunks; `decide(bytes, socket)` answers or misbehaves. */
const fakeClamd = async (decide) => {
  const seen = { command: '', chunks: 0, bytes: Buffer.alloc(0) }
  const server = createServer((socket) => {
    let buf = Buffer.alloc(0)
    socket.on('error', () => {})
    socket.on('data', (d) => {
      buf = Buffer.concat([buf, d])
      if (!seen.command) {
        const nul = buf.indexOf(0)
        if (nul < 0) return
        seen.command = buf.subarray(0, nul + 1).toString()
        buf = buf.subarray(nul + 1)
      }
      while (buf.length >= 4) {
        const len = buf.readUInt32BE(0)
        if (len === 0) return decide(seen.bytes, socket)
        if (buf.length < 4 + len) return
        seen.bytes = Buffer.concat([seen.bytes, buf.subarray(4, 4 + len)])
        seen.chunks++
        buf = buf.subarray(4 + len)
      }
    })
  })
  servers.push(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const scanner = createClamd({
    CLAMAV_HOST: '127.0.0.1',
    CLAMAV_PORT: server.address().port,
    CLAMAV_SCAN_TIMEOUT_MS: 300,
  })
  return { scanner, seen }
}

const signatureScan = (bytes, socket) =>
  socket.end(bytes.includes('EICAR-STANDARD') ? 'stream: Eicar-Test-Signature FOUND\0' : 'stream: OK\0')

test('clean bytes over several chunks → clean, framed as zINSTREAM + length-prefixed chunks', async () => {
  const { scanner, seen } = await fakeClamd(signatureScan)
  const parts = [Buffer.from('%PDF-1.7 synthetic '), Buffer.alloc(100_000, 7), Buffer.from('end')]
  assert.deepEqual(await scanner.scan(Readable.from(parts)), { status: 'clean' })
  assert.equal(seen.command, 'zINSTREAM\0')
  assert.equal(seen.chunks, 3)
  assert.ok(seen.bytes.equals(Buffer.concat(parts)))
})

test('EICAR → infected with the signature name only', async () => {
  const { scanner } = await fakeClamd(signatureScan)
  const result = await scanner.scan(Readable.from([Buffer.from(EICAR)]))
  assert.deepEqual(result, { status: 'infected', signature: 'Eicar-Test-Signature' })
})

test('size-limit reply → error, even when clamd closes mid-upload', async () => {
  const { scanner } = await fakeClamd(() => {})
  const server = servers[0]
  server.removeAllListeners('connection')
  server.on('connection', (socket) => {
    socket.on('error', () => {})
    socket.once('data', () => socket.end('INSTREAM size limit exceeded. ERROR\0'))
  })
  const big = Readable.from(Array.from({ length: 200 }, () => Buffer.alloc(64 * 1024, 1)))
  await assert.rejects(scanner.scan(big), /INSTREAM size limit exceeded/)
})

test('server closes without a reply → error', async () => {
  const { scanner } = await fakeClamd((_, socket) => socket.destroy())
  await assert.rejects(scanner.scan(Readable.from([Buffer.from('x')])), /closed without a reply/)
})

test('server never answers → timeout error', async () => {
  const { scanner } = await fakeClamd(() => {})
  await assert.rejects(scanner.scan(Readable.from([Buffer.from('x')])), /no reply within 300 ms/)
})

test('clamd unreachable → error', async () => {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  server.close()
  const scanner = createClamd({ CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: port, CLAMAV_SCAN_TIMEOUT_MS: 1000 })
  await assert.rejects(scanner.scan(Readable.from([Buffer.from('x')])), /closed without a reply/)
})

test('source stream error → error', async () => {
  const { scanner } = await fakeClamd(() => {})
  const input = new Readable({ read() {} })
  setTimeout(() => input.destroy(new Error('s3 reset')), 20)
  await assert.rejects(scanner.scan(input), /source stream failed/)
})

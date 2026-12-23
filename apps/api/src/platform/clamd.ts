import { once } from 'node:events'
import { connect, type Socket } from 'node:net'
import type { Readable } from 'node:stream'
import type { Env } from './env'

type ClamdEnv = Pick<Env, 'CLAMAV_HOST' | 'CLAMAV_PORT' | 'CLAMAV_SCAN_TIMEOUT_MS'>

/** `infected` carries only clamd's signature name, never file content. */
export type ScanResult = { status: 'clean' } | { status: 'infected'; signature: string }

/** Virus scan over clamd `INSTREAM` (D10). Rejects on timeout, connection loss, size limit or any clamd error. */
export type VirusScanner = { scan(input: Readable): Promise<ScanResult> }

// clamd reply after `zINSTREAM`: `stream: OK`, `stream: <signature> FOUND` or `<message> ERROR` (NUL-terminated).
const parseReply = (raw: string): ScanResult => {
  const reply = raw.replace(/\0.*$/s, '').replace(/^stream: /, '')
  if (reply === 'OK') return { status: 'clean' }
  if (reply.endsWith(' FOUND')) return { status: 'infected', signature: reply.slice(0, -' FOUND'.length) }
  throw new Error(`clamd: ${reply.slice(0, 200) || 'empty reply'}`)
}

// Frame: 4-byte big-endian length + bytes; a zero length ends the stream.
const pump = async (socket: Socket, input: Readable, signal: AbortSignal) => {
  socket.write('zINSTREAM\0')
  for await (const chunk of input) {
    const bytes = chunk as Uint8Array
    const head = Buffer.alloc(4)
    head.writeUInt32BE(bytes.byteLength)
    if (!socket.write(Buffer.concat([head, bytes]))) await once(socket, 'drain', { signal })
  }
  socket.write(Buffer.alloc(4))
}

export function createClamd(env: ClamdEnv): VirusScanner {
  const scan = (input: Readable) =>
    new Promise<ScanResult>((resolve, reject) => {
      const socket = connect({ host: env.CLAMAV_HOST, port: env.CLAMAV_PORT })
      const abort = new AbortController()
      let reply = ''
      let socketError: Error | undefined
      let settled = false
      const finish = (err?: Error) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        abort.abort()
        socket.destroy()
        input.destroy()
        if (err) return reject(err)
        try {
          resolve(parseReply(reply))
        } catch (e) {
          reject(e)
        }
      }
      const timer = setTimeout(
        () => finish(new Error(`clamd: no reply within ${env.CLAMAV_SCAN_TIMEOUT_MS} ms`)),
        env.CLAMAV_SCAN_TIMEOUT_MS,
      )
      socket.setEncoding('latin1')
      socket.on('data', (d: string) => {
        reply += d
        if (reply.includes('\0')) finish()
      })
      // clamd answers the size limit then closes, so a write error (EPIPE) must not hide that reply: decide on close.
      socket.on('error', (err) => {
        socketError = err
      })
      socket.on('close', () =>
        finish(reply ? undefined : new Error('clamd: connection closed without a reply', { cause: socketError })),
      )
      input.on('error', (err) => finish(new Error('clamd: source stream failed', { cause: err })))
      socket.once('connect', () => {
        pump(socket, input, abort.signal).catch(() => {}) // failures surface through close/timeout above
      })
    })
  return { scan }
}

export const VIRUS_SCANNER = Symbol('VIRUS_SCANNER')

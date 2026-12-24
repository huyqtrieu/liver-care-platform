// M4-L7c: in-process stub of the LiveKit server API (Twirp JSON over HTTP, `livekit.RoomService`) that LIVEKIT_URL
// points to in tests (D-32), so no test needs a real LiveKit. Answers like livekit-server v1.9 (checked against the
// container): ListParticipants on a missing room → [], DeleteRoom/RemoveParticipant on a missing one → 404 not_found.
import { createServer } from 'node:http'

/** `rooms`: room name → participants `{identity, attributes}`; `fail`: method names answered with a 500. */
export async function startLivekitStub() {
  const rooms = new Map()
  const fail = new Set()
  const calls = []
  /** Runs before a call is answered, to put another request in the middle of a token issue. */
  const hooks = {}
  const notFound = (res, msg) =>
    res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ code: 'not_found', msg }))
  const server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => {
      raw += c
    })
    req.on('end', async () => {
      const method = req.url.replace('/twirp/livekit.RoomService/', '')
      const body = raw ? JSON.parse(raw) : {}
      calls.push({ method, body, authorized: /^Bearer .+/.test(req.headers.authorization ?? '') })
      await hooks[method]?.()
      if (fail.has(method))
        return res.writeHead(500, { 'content-type': 'application/json' }).end('{"code":"internal","msg":"stub"}')
      const json = (data) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(data))
      switch (method) {
        case 'ListParticipants':
          return json({ participants: rooms.get(body.room) ?? [] })
        case 'CreateRoom':
          if (!rooms.has(body.name)) rooms.set(body.name, [])
          return json({ name: body.name })
        case 'ListRooms':
          return json({ rooms: (body.names ?? []).filter((n) => rooms.has(n)).map((name) => ({ name })) })
        case 'DeleteRoom':
          if (!rooms.delete(body.room)) return notFound(res, 'requested room does not exist')
          return json({})
        case 'RemoveParticipant': {
          const list = rooms.get(body.room) ?? []
          const i = list.findIndex((p) => p.identity === body.identity)
          if (i < 0) return notFound(res, 'participant not found')
          list.splice(i, 1)
          return json({})
        }
        default:
          return notFound(res, 'unknown method')
      }
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    rooms,
    fail,
    calls,
    hooks,
    /** Puts a device of `accountId` into room `appt-{appointmentId}` with the attributes L7a signs into its token. */
    join: (appointmentId, accountId, deviceId) => {
      const name = `appt-${appointmentId}`
      rooms.set(name, [...(rooms.get(name) ?? []), { identity: `${accountId}:${deviceId}`, attributes: { accountId } }])
    },
    reset: () => {
      rooms.clear()
      fail.clear()
      calls.length = 0
      for (const k of Object.keys(hooks)) delete hooks[k]
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

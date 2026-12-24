// ADR-019: the video rules run unchanged on a stand-in platform, so they depend on the port only (FR-1302; HZ-64).
import '../env.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, beforeEach, inject, test } from 'vitest'

const require = createRequire(import.meta.url)
require('reflect-metadata')
const { createAudit } = require('../../dist/platform/audit.js')
const { fieldCrypto } = require('../../dist/platform/crypto.js')
const { createDb } = require('../../dist/platform/db.js')
const { parseEnv } = require('../../dist/platform/env.js')
const { AppointmentsService } = require('../../dist/modules/appointments/appointments.service.js')
const { VideoRooms } = require('../../dist/modules/appointments/video-rooms.js')

/** Rooms in memory; a ticket is plain JSON and an event is signed with the word `signed`. */
const fakeVideo = () => {
  const rooms = new Map()
  return {
    rooms,
    openRoom: async (room) => void (rooms.has(room) || rooms.set(room, [])),
    closeRoom: async (room) => void rooms.delete(room),
    openRooms: async (names) => names.filter((n) => rooms.has(n)),
    people: async (room) => rooms.get(room) ?? [],
    removePerson: async (room, identity) =>
      void rooms.set(
        room,
        rooms.get(room).filter((p) => p.identity !== identity),
      ),
    ticket: async (request) => ({ url: 'fake://video', token: JSON.stringify(request) }),
    readEvent: async (body, authorization) => (authorization === 'signed' ? JSON.parse(body.toString()) : null),
  }
}

let db
let me
let patientId
let video
let service
const q = async (text, params) => (await db.$client.query(text, params)).rows
const book = async () =>
  (
    await q(
      "INSERT INTO appointments (patient_id, at, kind, mode, status, created_by) VALUES ($1, $2, 'taiKham', 'video', 'daXacNhan', $1) RETURNING id",
      [patientId, new Date(Math.floor(Date.now() / 1000) * 1000)],
    )
  )[0].id

beforeAll(async () => {
  db = createDb(inject('databaseUrl'))
  const [team] = await q("INSERT INTO care_teams (name) VALUES ('Nhóm video giả') RETURNING id")
  ;[{ id: patientId }] = await q(
    "INSERT INTO patients (code, name, dob, sex, diagnosis, team_id) VALUES ($1, 'Bé Tổng Hợp', '2024-01-01', 'nu', 'Teo đường mật', $2) RETURNING id",
    [`T-${randomUUID()}`, team.id],
  )
  me = {
    id: randomUUID(),
    kind: 'staff',
    role: 'doctor',
    name: 'BS Tổng Hợp',
    status: 'active',
    teamIds: [team.id],
    links: [],
    grants: [],
  }
})
beforeEach(() => {
  const env = parseEnv(process.env)
  video = fakeVideo()
  service = new AppointmentsService(db, createAudit(db), env, fieldCrypto(env), new VideoRooms(db, video), video)
})
afterAll(() => db?.$client.end())

test('a video visit can be booked', async () => {
  const at = Date.now() + 86_400_000
  const booked = await service.create(me, new Date(), { patientId, at, kind: 'taiKham', mode: 'video' })
  assert.equal(booked.mode, 'video')
})

test('ticket: room, identity, attributes and expiry are decided here, the platform only signs them', async () => {
  const id = await book()
  const device = randomUUID()
  const res = await service.videoToken(me, new Date(), id, device)
  assert.equal(res.url, 'fake://video')
  assert.equal(res.roomName, `appt-${id}`)
  assert.ok(video.rooms.has(`appt-${id}`))
  const { ttlSec, ...ticket } = JSON.parse(res.token)
  assert.deepEqual(ticket, {
    room: `appt-${id}`,
    identity: `${me.id}:${device}`,
    name: me.name,
    attributes: { accountId: me.id, role: 'doctor', accessBasis: 'team' },
  })
  assert.ok(Math.abs(Date.parse(res.expiresAt) - Date.now() - ttlSec * 1000) < 5000)
})

test('second device refused; completing the visit closes the room', async () => {
  const id = await book()
  video.rooms.set(`appt-${id}`, [{ identity: `${me.id}:${randomUUID()}`, attributes: { accountId: me.id } }])
  await assert.rejects(service.videoToken(me, new Date(), id, randomUUID()), (e) => {
    assert.equal(e.getStatus(), 403)
    return e.getResponse().details[0].code === 'otherDevice'
  })
  await service.transition(me, new Date(), id, { to: 'hoanTat', version: 1 })
  assert.equal(video.rooms.size, 0)
})

test('joined and left are audited once per event; unsigned → 401, nothing written', async () => {
  const id = await book()
  const send = (event, authorization = 'signed') =>
    service.videoWebhook(Buffer.from(JSON.stringify(event)), authorization)
  const event = (type) => ({
    id: `FAKE_${randomUUID()}`,
    type,
    room: `appt-${id}`,
    person: { identity: `${me.id}:${randomUUID()}`, attributes: { role: 'doctor', accessBasis: 'team' } },
  })
  const joined = event('joined')
  await send(joined)
  await send(joined)
  await send(event('left'))
  await send(event('other'))
  await assert.rejects(send(event('joined'), 'wrong'), (e) => e.getStatus() === 401)
  const rows = await q(
    "SELECT action FROM audit_events WHERE action LIKE 'video.participant%' AND target_id = $1 ORDER BY at, id",
    [id],
  )
  assert.deepEqual(
    rows.map((r) => r.action),
    ['video.participantJoined', 'video.participantLeft'],
  )
})

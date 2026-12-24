// M4-L10 (D-21, D-35; HZ-64): room participant line from server-signed attributes.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Core src imports are extensionless ('./labels'); resolve them to the .ts file as core.test.ts does.
registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })

const { roomOutcome, roomParticipant } = await import('./video-room.ts')
const { videoDeniedMessage } = await import('./video-window.ts')

// DisconnectReason.ROOM_DELETED of livekit-client.
const ROOM_DELETED = 5

test('role and access basis come from the attributes', () => {
  assert.deepEqual(roomParticipant('BS. An', { accountId: 'x', role: 'doctor', accessBasis: 'team' }), {
    name: 'BS. An',
    role: 'Bác sĩ điều trị',
    basis: 'Nhóm điều trị',
  })
  assert.equal(roomParticipant('Trưởng khoa', { role: 'head', accessBasis: 'head' }).basis, 'Trưởng khoa')
  assert.equal(
    roomParticipant('BS', { role: 'doctor', accessBasis: 'breakGlass' }).basis,
    'Truy cập khẩn cấp (break-glass)',
  )
  assert.equal(roomParticipant('Mẹ', { role: 'caregiver', accessBasis: 'caregiver' }).role, 'Người bệnh / người nhà')
})

test('missing or unknown values are labelled unknown, not guessed', () => {
  assert.deepEqual(roomParticipant('', {}), {
    name: 'Không rõ tên',
    role: 'Không rõ vai trò',
    basis: 'Không rõ căn cứ truy cập',
  })
  assert.equal(roomParticipant('X', { role: 'superuser', accessBasis: 'onCall' }).role, 'Không rõ vai trò')
  assert.equal(roomParticipant('X', { role: 'superuser', accessBasis: 'onCall' }).basis, 'Không rõ căn cứ truy cập')
  assert.equal(roomParticipant('X', { role: 'toString' }).role, 'Không rõ vai trò')
  assert.equal(roomParticipant('X', { accessBasis: 'toString' }).basis, 'Không rõ căn cứ truy cập')
})

test('a refused or missing camera/micro keeps the person in the room, on web and React Native', () => {
  const dom = (name: string) => Object.assign(new Error('x'), { name })
  for (const error of [
    dom('NotAllowedError'),
    dom('NotFoundError'),
    dom('NotReadableError'),
    dom('AbortError'),
    // React Native WebRTC rejects with a plain object, sometimes with the DOM name only in `message`.
    { name: 'SecurityError', message: 'Permission denied.' },
    { name: 'DOMException', message: 'AbortError' },
  ])
    assert.deepEqual(roomOutcome({ type: 'error', error }, 'daXacNhan'), { stay: true })
  // livekit's MediaDeviceFailure.getFailure answers 'Other' for this one too: it must still end the call.
  const lost = roomOutcome({ type: 'error', error: dom('ConnectionError') }, 'daXacNhan')
  assert.equal(!lost.stay && lost.title, 'Không kết nối được phòng khám video')
})

test('an ended visit shows its real status, whatever cut the call', () => {
  const events = [
    { type: 'disconnected', reason: ROOM_DELETED },
    { type: 'disconnected', reason: 1 },
    { type: 'disconnected' },
    { type: 'error', error: new Error('refused') },
    { type: 'encryption' },
    { type: 'denied', reason: 'notConfirmed' },
    { type: 'denied' },
  ] as const
  for (const e of events) {
    const done = roomOutcome(e, 'hoanTat')
    const cancelled = roomOutcome(e, 'huy')
    assert.equal(!done.stay && done.title, 'Buổi khám đã hoàn tất')
    assert.equal(!cancelled.stay && cancelled.title, 'Lịch hẹn đã hủy')
    for (const o of [done, cancelled])
      assert.doesNotMatch(JSON.stringify(o), /chưa được khoa xác nhận|gián đoạn|Vào lại/)
  }
})

test('room deleted while the status still reads confirmed: closed, not a broken connection', () => {
  const o = roomOutcome({ type: 'disconnected', reason: ROOM_DELETED }, 'daXacNhan')
  assert.equal(!o.stay && o.title, 'Phòng khám video đã đóng')
  assert.doesNotMatch(JSON.stringify(o), /gián đoạn|Vào lại/)
})

test('a lost connection on a confirmed visit offers to rejoin', () => {
  const o = roomOutcome({ type: 'disconnected' }, 'daXacNhan')
  assert.equal(!o.stay && o.title, 'Mất kết nối phòng khám video')
  assert.match(JSON.stringify(o), /Vào lại phòng/)
})

test('a refused token keeps its own reason while the visit is not over', () => {
  const pending = roomOutcome({ type: 'denied', reason: 'notConfirmed' }, 'choXacNhan')
  assert.equal(!pending.stay && pending.title, 'Lịch hẹn chưa được khoa xác nhận')
  const early = roomOutcome({ type: 'denied', reason: 'early' }, 'daXacNhan')
  assert.equal(!early.stay && early.title, 'Chưa đến giờ vào phòng')
  const generic = roomOutcome({ type: 'denied' }, 'daXacNhan')
  assert.equal(!generic.stay && generic.title, 'Không vào được phòng khám video')
})

test('every message that replaces the call carries the in-person/phone fallback', () => {
  const { fallback, phone } = videoDeniedMessage(null)
  for (const status of ['choXacNhan', 'daXacNhan', 'hoanTat', 'huy'] as const)
    for (const e of [
      { type: 'disconnected', reason: ROOM_DELETED },
      { type: 'disconnected' },
      { type: 'error', error: new Error('x') },
      { type: 'encryption' },
      { type: 'encryptionSetup' },
      { type: 'denied', reason: 'notConfirmed' },
    ] as const) {
      const o = roomOutcome(e, status)
      assert.ok(!o.stay && o.fallback === fallback && o.phone === phone, `${e.type} ${status}`)
    }
})

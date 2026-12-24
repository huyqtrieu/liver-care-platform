// M4-L10 (D-21, D-35; HZ-64): room participant line from server-signed attributes.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Core src imports are extensionless ('./labels'); resolve them to the .ts file as core.test.ts does.
registerHooks({ resolve: (s, c, next) => next(s.startsWith('./') && !/\.[cm]?[jt]s$/.test(s) ? `${s}.ts` : s, c) })

const { roomParticipant } = await import('./video-room.ts')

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

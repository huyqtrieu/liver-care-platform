// M3.13: AI review rules (FR-404, FR-405, FR-409; GAP-06; HZ-05, HZ-06, HZ-18, HZ-20). Synthetic values only.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ExtractedValue, IdentityReview } from '@liver-care/contracts'
import {
  type AiReviewDraft,
  aiReviewFailure,
  checkAiReview,
  identityBanner,
  initAiReviewDraft,
  isoToDayText,
} from './aiReview.ts'

const NOW = new Date('2026-12-24T05:00:00Z')
const CHILD = '2023-03-15'
const ADULT = '2008-01-09'
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const value = (n: number, over: Partial<ExtractedValue> = {}): ExtractedValue => ({
  id: ID(n),
  key: 'bilirubin',
  value: 1.4,
  text: null,
  unit: 'mg/dL',
  sourceText: 'Bilirubin TP 1.4 mg/dL',
  confidence: 0.95,
  ref: null,
  flag: null,
  page: 0,
  flags: ['scoreInput'],
  decision: 'pending',
  ...over,
})
const OK_ID: IdentityReview = {
  name: 'match',
  dob: 'match',
  code: 'match',
  codeOutside: false,
  nameVia: 'child',
  blocked: false,
  needsTick: false,
  parentOnly: null,
}
const read = (values: ExtractedValue[], identityCheck: IdentityReview | null = OK_ID) => ({
  values,
  version: 3,
  identityCheck,
  sheetDate: '2026-12-22',
})
const approve = (x: ReturnType<typeof read>, over: Partial<AiReviewDraft> = {}, row = {}): AiReviewDraft => {
  const d = initAiReviewDraft(x)
  return {
    ...d,
    sampledAtConfirmed: true,
    rows: Object.fromEntries(
      Object.keys(d.rows).map((id) => [
        id,
        { ...d.rows[id], decision: 'approve' as const, unit: 'mg/dL' as const, ...row },
      ]),
    ),
    ...over,
  }
}

test('init: every row undecided, no unit, date only suggested from the sheet (GAP-06, HZ-04, HZ-05)', () => {
  const x = read([value(1), value(2, { decision: 'approved' })])
  const d = initAiReviewDraft(x)
  assert.deepEqual(d.rows, { [ID(1)]: { outOfRangeConfirmed: false } })
  assert.equal(d.sampledAt, '22/12/2026')
  assert.equal(d.sampledAtConfirmed, false)
  assert.equal(initAiReviewDraft({ ...x, sheetDate: null }).sampledAt, '')
  assert.equal(isoToDayText(null), '')
  const c = checkAiReview(x, d, CHILD, { now: NOW })
  assert.equal(c.errors.decisions, 'Chọn duyệt hoặc hủy ít nhất một giá trị.')
  assert.equal(c.body, undefined)
})

test('unit: approve disabled until a unit is picked; preview converts mg/dL (FR-409)', () => {
  const x = read([value(1)])
  const d = initAiReviewDraft(x)
  let c = checkAiReview(x, d, CHILD, { now: NOW })
  assert.equal(c.rows[ID(1)].canApprove, false)
  assert.equal(c.rows[ID(1)].preview, undefined)
  c = checkAiReview(
    x,
    { ...approve(x), rows: { [ID(1)]: { outOfRangeConfirmed: false, decision: 'approve' } } },
    CHILD,
    {
      now: NOW,
    },
  )
  assert.equal(c.rows[ID(1)].errors.unit, 'Chọn đơn vị in trên phiếu.')
  assert.equal(c.body, undefined)
  c = checkAiReview(x, approve(x), CHILD, { now: NOW })
  assert.equal(c.rows[ID(1)].canApprove, true)
  assert.ok(Math.abs((c.rows[ID(1)].preview?.value ?? 0) - 23.94) < 1e-9)
  assert.equal(c.rows[ID(1)].preview?.unit, 'µmol/L')
  assert.deepEqual(c.body, {
    version: 3,
    sampledAt: '2026-12-22',
    decisions: [{ valueId: ID(1), action: 'approve', unit: 'mg/dL' }],
  })
})

test('flags come from the server: confidence 0.79 flagged, 0.8 not; score inputs flagged (FR-405, D6)', () => {
  const x = read([
    value(1, { key: 'ast', confidence: 0.79, flags: ['lowConfidence'] }),
    value(2, { key: 'ast', confidence: 0.8, flags: [] }),
    value(3, { key: 'inr', confidence: 0.99, flags: ['scoreInput'] }),
  ])
  const c = checkAiReview(x, initAiReviewDraft(x), CHILD, { now: NOW })
  assert.equal(c.rows[ID(1)].lowConfidence, true)
  assert.equal(c.rows[ID(2)].lowConfidence, false)
  assert.equal(c.rows[ID(2)].scoreInput, false)
  assert.equal(c.rows[ID(3)].scoreInput, true)
})

test('sample date: required and confirmed for an approval; not after today (HZ-04)', () => {
  const x = read([value(1)])
  let c = checkAiReview(x, approve(x, { sampledAt: '' }), CHILD, { now: NOW })
  assert.ok(c.errors.sampledAt)
  c = checkAiReview(x, approve(x, { sampledAt: '25/12/2026' }), CHILD, { now: NOW })
  assert.ok(c.errors.sampledAt)
  c = checkAiReview(x, approve(x, { sampledAtConfirmed: false }), CHILD, { now: NOW })
  assert.equal(c.errors.sampledAtConfirmed, 'Xác nhận ngày lấy mẫu đã đối chiếu với phiếu gốc.')
  assert.equal(c.body, undefined)
})

test('reject only: no date needed, nothing stored, body still valid', () => {
  const x = read([value(1), value(2)])
  const d = initAiReviewDraft(x)
  const all = {
    ...d,
    sampledAt: '',
    rows: {
      [ID(1)]: { outOfRangeConfirmed: false, decision: 'reject' as const },
      [ID(2)]: { outOfRangeConfirmed: false, decision: 'reject' as const },
    },
  }
  const c = checkAiReview(x, all, CHILD, { now: NOW })
  assert.equal(c.rejecting, 2)
  assert.deepEqual(c.body?.decisions, [
    { valueId: ID(1), action: 'reject' },
    { valueId: ID(2), action: 'reject' },
  ])
  assert.equal(c.body?.sampledAt, '2026-12-24')
})

test('partial review: undecided rows are not sent (FR-404)', () => {
  const x = read([value(1), value(2)])
  const d = approve(x)
  const c = checkAiReview(x, { ...d, rows: { ...d.rows, [ID(2)]: { outOfRangeConfirmed: false } } }, CHILD, {
    now: NOW,
  })
  assert.deepEqual(
    c.body?.decisions.map((r) => r.valueId),
    [ID(1)],
  )
})

test('dialysis: asked for MELD-group creatinine only, required to approve (HZ-20)', () => {
  const x = read([value(1, { key: 'creatinine', value: 1.1 })])
  let c = checkAiReview(x, approve(x), ADULT, { now: NOW })
  assert.equal(c.rows[ID(1)].dialysisAsked, true)
  assert.equal(c.rows[ID(1)].errors.dialysis, 'Chọn có hay không lọc máu.')
  c = checkAiReview(x, approve(x, {}, { dialysis: false }), ADULT, { now: NOW })
  assert.deepEqual(c.body?.decisions, [{ valueId: ID(1), action: 'approve', unit: 'mg/dL', dialysis: false }])
  c = checkAiReview(x, approve(x), CHILD, { now: NOW })
  assert.equal(c.rows[ID(1)].dialysisAsked, false)
  assert.ok(c.body)
})

test('out of range: confirmation required by the range table or by the server (FR-409, D5)', () => {
  const x = read([value(1)])
  const ranges = { bilirubin: { max: 20 } }
  let c = checkAiReview(x, approve(x), CHILD, { now: NOW, ranges })
  assert.equal(c.rows[ID(1)].confirmAsked, true)
  assert.ok(c.rows[ID(1)].errors.outOfRangeConfirmed)
  c = checkAiReview(x, approve(x, {}, { outOfRangeConfirmed: true }), CHILD, { now: NOW, ranges })
  assert.deepEqual(c.body?.decisions, [{ valueId: ID(1), action: 'approve', unit: 'mg/dL', outOfRangeConfirmed: true }])
  // Empty table (OQ-025): no confirmation unless the server asked for it.
  c = checkAiReview(x, approve(x), CHILD, { now: NOW })
  assert.equal(c.rows[ID(1)].confirmAsked, false)
  c = checkAiReview(x, approve(x), CHILD, { now: NOW, serverAskedConfirm: new Set([ID(1)]) })
  assert.equal(c.rows[ID(1)].confirmAsked, true)
  assert.equal(c.body, undefined)
})

test('a value with no number or an unknown key can only be rejected', () => {
  const x = read([value(1, { key: 'hbsag', value: null, text: 'Âm tính', flags: [] }), value(2, { key: 'unknownKey' })])
  const c = checkAiReview(x, approve(x), CHILD, { now: NOW })
  assert.equal(c.rows[ID(1)].approvable, false)
  assert.equal(c.rows[ID(2)].approvable, false)
  assert.ok(c.rows[ID(1)].errors.decision)
  assert.equal(c.body, undefined)
})

test('identity: blocked stops approval but not rejection; needsTick requires the tick (HZ-18, D21)', () => {
  const blocked = { ...OK_ID, dob: 'mismatch' as const, blocked: true }
  let x = read([value(1)], blocked)
  let c = checkAiReview(x, approve(x), CHILD, { now: NOW })
  assert.equal(c.identity.tone, 'blocked')
  assert.equal(c.body, undefined)
  c = checkAiReview(
    x,
    { ...approve(x), rows: { [ID(1)]: { outOfRangeConfirmed: false, decision: 'reject' } } },
    CHILD,
    {
      now: NOW,
    },
  )
  assert.ok(c.body)
  x = read([value(1)], { ...OK_ID, dob: 'unsure', code: 'unsure', needsTick: true })
  c = checkAiReview(x, approve(x), CHILD, { now: NOW })
  assert.equal(c.identity.tone, 'tick')
  assert.ok(c.errors.identityConfirmed)
  c = checkAiReview(x, approve(x, { identityConfirmed: true }), CHILD, { now: NOW })
  assert.equal(c.body?.identityConfirmed, true)
  assert.equal(checkAiReview(read([value(1)], null), approve(x), CHILD, { now: NOW }).identity.tone, 'blocked')
})

test('identity banner: mother name only with siblings in scope and others counted (D26)', () => {
  const sib = { id: ID(302), code: 'GN-9002', name: 'Bé Hai', dob: '2022-11-02' }
  const one = identityBanner({
    ...OK_ID,
    dob: 'unsure',
    code: 'unsure',
    nameVia: 'parent',
    needsTick: true,
    parentOnly: { siblings: [], othersOutOfScope: 0, undetermined: false },
  })
  assert.equal(one.tone, 'tick')
  assert.equal(one.parentOnly, true)
  const many = identityBanner({
    ...OK_ID,
    dob: 'unsure',
    code: 'unsure',
    nameVia: 'parent',
    blocked: true,
    parentOnly: { siblings: [sib], othersOutOfScope: 2, undetermined: false },
  })
  assert.equal(many.tone, 'blocked')
  assert.match(many.title, /chỉ khớp tên mẹ/)
  assert.deepEqual(many.siblings, [sib])
  assert.equal(many.othersOutOfScope, 2)
  assert.equal(identityBanner(OK_ID).tone, 'ok')
})

test('failures: 409/403/503 kinds; 400 details back on their value ids', () => {
  const body = {
    version: 1,
    sampledAt: '2026-12-22',
    decisions: [
      { valueId: ID(1), action: 'reject' as const },
      { valueId: ID(2), action: 'approve' as const, unit: 'mg/dL' as const },
    ],
  }
  assert.deepEqual(aiReviewFailure({ status: 409, code: 'VERSION_CONFLICT' }, body), { kind: 'conflict' })
  assert.deepEqual(aiReviewFailure({ status: 409, code: 'INVALID_TRANSITION' }, body), { kind: 'conflict' })
  assert.deepEqual(aiReviewFailure({ status: 409, code: 'IDENTITY_MISMATCH' }, body), { kind: 'identity' })
  assert.deepEqual(aiReviewFailure({ status: 403, code: 'CONSENT_REQUIRED' }, body), { kind: 'consent' })
  assert.deepEqual(aiReviewFailure({ status: 403, code: 'SCOPE_DENIED' }, body), { kind: 'denied' })
  assert.deepEqual(aiReviewFailure({ status: 503 }, body), { kind: 'unavailable' })
  assert.deepEqual(
    aiReviewFailure(
      { status: 400, details: ['decisions.1.outOfRangeConfirmed:outOfRange', 'decisions.1.dialysis:required'] },
      body,
    ),
    { kind: 'validation', rows: { [ID(2)]: ['outOfRangeConfirmed', 'dialysis'] }, confirm: [ID(2)], other: false },
  )
  assert.deepEqual(aiReviewFailure({ status: 400, details: ['identityConfirmed:required'] }, body), {
    kind: 'validation',
    rows: {},
    confirm: [],
    other: true,
  })
})

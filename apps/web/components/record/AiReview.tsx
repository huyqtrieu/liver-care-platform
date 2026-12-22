'use client'

import {
  type ExtractedLab,
  fmt,
  type LabKey,
  labDefaultRef,
  labKeys,
  labMeta,
  labStatus,
  labValueText,
  type MedicalDocument,
  type Patient,
} from '@liver-care/core'
import { Body, Btn, Caption, flagMark, Num, Pill, parseDecimal, TextField } from '@liver-care/ui'
import { useState } from 'react'
import { Input, Text, XStack, YStack } from 'tamagui'

/** Default reason sent to the patient app when the reviewer asks for a new photo without typing one. */
export const DEFAULT_REJECT = 'Ảnh chưa rõ, xin chụp lại trang này.'

/** One row as the reviewer edits it: `input` is the typed text; `keep` undefined means "default" (off for a duplicate). */
export type ReviewRow = ExtractedLab & { input: string; keep?: boolean }
export interface Draft {
  rows: ReviewRow[]
  findings: string
  conclusion: string
}

export function initDraft(doc: MedicalDocument): Draft {
  const labs = doc.extracted?.labs ?? []
  return {
    // Demo values were not read from the file: every row starts unticked so nothing is saved by one click.
    rows: labs.map((l) => ({
      ...l,
      input: fmt.num(l.value, labMeta[l.key].digits),
      keep: doc.reader === 'demo' ? false : undefined,
    })),
    findings: doc.extracted?.findings ?? '',
    conclusion: doc.conclusion ?? '',
  }
}

export const isKept = (r: ReviewRow, dups?: Set<LabKey>) => r.keep ?? !dups?.has(r.key)

/** Rows to save; `invalid` when a kept row has no readable number. */
export function savedLabs(d: Draft, dups?: Set<LabKey>): { labs: ExtractedLab[]; invalid: boolean } {
  const kept = d.rows.filter((r) => isKept(r, dups))
  const parsed = kept.map((r) => parseDecimal(r.input))
  return {
    invalid: parsed.some((v) => v === undefined),
    labs: kept.flatMap(({ input: _i, keep: _k, ...l }, i) =>
      parsed[i] === undefined ? [] : [{ ...l, value: parsed[i]! }],
    ),
  }
}

// Serology needs the printed word as well as the index; typed by hand it is easy to get wrong.
// shortcut: qualitative tests cannot be added by hand; add a word picker when the department asks.
const ADDABLE = labKeys.filter((k) => !labMeta[k].qual)

/**
 * Reviewer check of what the AI read, controlled by the review page (which owns Approve).
 * Low-confidence rows come first; each row shows the last recorded value so a misread stands out.
 */
export function AiReview({
  doc,
  patient,
  draft,
  onChange,
  focused,
  onFocusRow,
  dups,
  readOnly,
  allowAdd,
  adult = false,
}: {
  doc: MedicalDocument
  patient?: Patient
  draft: Draft
  onChange?: (d: Draft) => void
  focused?: LabKey
  onFocusRow?: (k: LabKey, page?: number) => void
  dups?: Set<LabKey>
  readOnly?: boolean
  allowAdd?: boolean
  adult?: boolean
}) {
  const [adding, setAdding] = useState(false)
  const [addKey, setAddKey] = useState<LabKey>()
  const [addValue, setAddValue] = useState('')
  const rows = draft.rows
  const set = (i: number, p: Partial<ReviewRow>) =>
    onChange?.({ ...draft, rows: rows.map((r, j) => (j === i ? { ...r, ...p } : r)) })
  const low = rows.filter((l) => l.confidence < 0.8).length
  // Low-confidence rows first; i stays the index into rows.
  const order = [...rows.keys()].sort((a, b) => Number(rows[a].confidence >= 0.8) - Number(rows[b].confidence >= 0.8))
  const at = doc.sheetDate ?? doc.at
  const free = ADDABLE.filter((k) => !rows.some((r) => r.key === k))
  const addParsed = parseDecimal(addValue)

  function addRow() {
    if (!addKey || addParsed === undefined) return
    onChange?.({
      ...draft,
      rows: [...rows, { key: addKey, value: addParsed, input: addValue, confidence: 1, sourceText: 'Nhập tay' }],
    })
    setAddKey(undefined)
    setAddValue('')
    setAdding(false)
  }

  const inputStyle = {
    height: 32,
    width: 96,
    paddingHorizontal: 10,
    borderRadius: 8,
    fontFamily: '$body',
    fontSize: '$2',
    color: '$ink',
    backgroundColor: '$surface',
    borderWidth: 1,
  } as const

  return (
    <YStack gap={10}>
      {low && !readOnly ? (
        <Caption color="$caution" fontWeight="600">
          {low} chỉ số cần đối chiếu bản gốc
        </Caption>
      ) : null}

      {rows.length > 0 && (
        <YStack borderWidth={1} borderColor="$line" borderRadius={12} overflow="hidden">
          <XStack
            paddingHorizontal={12}
            paddingVertical={6}
            gap={10}
            backgroundColor="$surfaceMuted"
            alignItems="center"
          >
            {!readOnly && <YStack width={18} />}
            <Caption flex={1} minWidth={120} fontWeight="600">
              Chỉ số
            </Caption>
            <Caption width={96} fontWeight="600">
              Giá trị
            </Caption>
            <YStack width={12} />
            <Caption width={72} textAlign="right" fontWeight="600">
              Lần trước
            </Caption>
            {!readOnly && (
              <Caption width={48} textAlign="right" fontWeight="600">
                Tin cậy
              </Caption>
            )}
          </XStack>
          {order.map((i) => {
            const l = rows[i]
            const m = labMeta[l.key]
            const flagged = !readOnly && l.confidence < 0.8
            const keep = readOnly || isKept(l, dups)
            const parsed = parseDecimal(l.input)
            const bad = keep && parsed === undefined
            // Same rule as LabTable: the sheet's own flag wins, catalogue limits fill the gap.
            const flag = labStatus(l.key, { at, ...l, value: parsed ?? l.value }, adult)
            const mark = flag && !m.qual ? flagMark[flag] : undefined
            const prev = patient?.labs[l.key]?.filter((p) => p.at < at && p.docId !== doc.id).at(-1)
            const ref = labDefaultRef(l.key, adult)
            const dup = !readOnly && dups?.has(l.key)
            return (
              <YStack
                key={l.key}
                paddingHorizontal={12}
                paddingVertical={6}
                gap={2}
                borderTopWidth={1}
                borderColor="$line"
                opacity={keep ? 1 : 0.5}
                backgroundColor={focused === l.key ? '$brandSoft' : flagged ? '$cautionSoft' : 'transparent'}
                onPress={() => onFocusRow?.(l.key, l.page)}
              >
                <XStack gap={10} alignItems="center">
                  {!readOnly && (
                    <XStack
                      role="checkbox"
                      aria-checked={keep}
                      aria-label={`Lưu ${m.label}`}
                      tabIndex={0}
                      onPress={() => set(i, { keep: !keep })}
                      width={18}
                      height={18}
                      borderRadius={5}
                      borderWidth={1.5}
                      borderColor={keep ? '$brand' : '$lineStrong'}
                      backgroundColor={keep ? '$brand' : '$surface'}
                      alignItems="center"
                      justifyContent="center"
                      cursor="pointer"
                    >
                      {keep && (
                        <Text color="$surface" fontSize={11} lineHeight="11px" fontWeight="600">
                          ✓
                        </Text>
                      )}
                    </XStack>
                  )}
                  <Text flex={1} minWidth={120} fontFamily="$body" fontSize="$2" color="$ink" numberOfLines={1}>
                    {m.label}
                    {m.unit && !m.qual ? <Text color="$inkSubtle"> {m.unit}</Text> : null}
                  </Text>
                  {readOnly ? (
                    <Num scale="small" width={96} fontWeight={mark ? '600' : '400'} color={mark?.color ?? '$ink'}>
                      {labValueText(l.key, l, false)}
                    </Num>
                  ) : (
                    <Input
                      {...inputStyle}
                      value={l.input}
                      onChangeText={(v) => set(i, { input: v })}
                      onFocus={() => onFocusRow?.(l.key, l.page)}
                      inputMode="decimal"
                      aria-label={`${m.label}${m.unit ? ` (${m.unit})` : ''}${mark ? `, ${mark.word}` : ''}`}
                      aria-invalid={bad}
                      borderColor={bad ? '$danger' : { default: '$line', focus: '$brand' }}
                      color={mark?.color ?? '$ink'}
                    />
                  )}
                  <Text
                    width={12}
                    fontFamily="$body"
                    fontSize="$2"
                    fontWeight="600"
                    color={mark?.color ?? 'transparent'}
                    aria-hidden
                  >
                    {mark?.sign ?? ''}
                  </Text>
                  <Num
                    scale="small"
                    width={72}
                    textAlign="right"
                    color="$inkMuted"
                    {...({ title: prev ? `${fmt.date(prev.at)}${ref ? ` · BT ${ref}` : ''}` : undefined } as object)}
                  >
                    {/* Serology: the word alone fits the 72px column; the index is on the sheet. */}
                    {prev ? (m.qual && prev.text ? prev.text : labValueText(l.key, prev, false)) : '–'}
                  </Num>
                  {!readOnly && (
                    <Num
                      scale="small"
                      width={48}
                      textAlign="right"
                      fontWeight={flagged ? '600' : '400'}
                      color={flagged ? '$caution' : '$inkSubtle'}
                    >
                      {Math.round(l.confidence * 100)}%
                    </Num>
                  )}
                </XStack>
                {!readOnly && (
                  <XStack gap={8} alignItems="center" paddingLeft={28}>
                    {dup && <Pill>Đã có trong hồ sơ</Pill>}
                    {/* The serology word as the sheet prints it. */}
                    {m.qual && l.text ? (
                      <Caption fontWeight="600" color={/dương/i.test(l.text) ? '$danger' : '$inkMuted'}>
                        {l.text}
                      </Caption>
                    ) : null}
                    <Caption flex={1} numberOfLines={1}>
                      {l.page !== undefined ? `Trang ${l.page + 1} · ` : ''}“{l.sourceText}”
                    </Caption>
                  </XStack>
                )}
              </YStack>
            )
          })}
        </YStack>
      )}

      {allowAdd &&
        !readOnly &&
        free.length > 0 &&
        (adding ? (
          <XStack gap={8} alignItems="center" flexWrap="wrap">
            <select
              aria-label="Chỉ số cần thêm"
              value={addKey ?? ''}
              onChange={(e) => setAddKey((e.target.value || undefined) as LabKey | undefined)}
              style={{
                height: 32,
                borderRadius: 8,
                border: '1px solid #E3E8F0',
                padding: '0 8px',
                fontFamily: 'inherit',
                fontSize: 14,
                background: '#fff',
              }}
            >
              <option value="">Chọn chỉ số…</option>
              {free.map((k) => (
                <option key={k} value={k}>
                  {labMeta[k].label}
                  {labMeta[k].unit ? ` (${labMeta[k].unit})` : ''}
                </option>
              ))}
            </select>
            <Input
              {...inputStyle}
              value={addValue}
              onChangeText={setAddValue}
              inputMode="decimal"
              aria-label="Giá trị"
              placeholder="Giá trị"
              borderColor={{ default: '$line', focus: '$brand' }}
            />
            <Btn tone="secondary" size="sm" onPress={addRow} disabled={!addKey || addParsed === undefined}>
              Thêm
            </Btn>
            <Btn tone="quiet" size="sm" onPress={() => setAdding(false)}>
              Hủy
            </Btn>
          </XStack>
        ) : (
          <XStack>
            <Btn tone="quiet" size="sm" onPress={() => setAdding(true)}>
              + Thêm chỉ số
            </Btn>
          </XStack>
        ))}

      {(doc.kind !== 'xetNghiem' || !!draft.findings) &&
        (readOnly ? (
          draft.findings ? (
            <YStack gap={2}>
              <Caption fontWeight="600">Mô tả trên phiếu</Caption>
              <Body small>{draft.findings}</Body>
            </YStack>
          ) : null
        ) : (
          <TextField
            label="Mô tả trên phiếu"
            multiline
            value={draft.findings}
            onChangeText={(v) => onChange?.({ ...draft, findings: v })}
          />
        ))}

      {readOnly ? (
        draft.conclusion ? (
          <YStack gap={2}>
            <Caption fontWeight="600">Kết luận</Caption>
            <Body small>{draft.conclusion}</Body>
          </YStack>
        ) : null
      ) : (
        <YStack gap={6}>
          <Caption>Kết luận (người bệnh sẽ thấy)</Caption>
          <Input
            height={36}
            paddingHorizontal={12}
            borderRadius={10}
            fontFamily="$body"
            fontSize="$2"
            color="$ink"
            backgroundColor="$surface"
            borderWidth={1}
            borderColor={{ default: '$line', focus: '$brand' }}
            value={draft.conclusion}
            onChangeText={(v) => onChange?.({ ...draft, conclusion: v })}
            placeholder="Kết luận, hướng xử trí gửi người bệnh/gia đình (không bắt buộc)"
            placeholderTextColor="$inkSubtle"
            aria-label="Kết luận và hướng xử trí gửi người bệnh/gia đình"
          />
        </YStack>
      )}
    </YStack>
  )
}

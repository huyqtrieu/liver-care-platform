'use client'

import type { PatientSummary } from '@liver-care/contracts'
import { Caption, Notice, SearchField, SkeletonList, useQuery } from '@liver-care/ui'
import { useEffect, useState } from 'react'
import { YStack } from 'tamagui'
import { apiPatients } from '@/lib/client/patients'
import { SelectField } from './SelectField'

/** GAP-28 bridge: picks the API record explicitly, while the screen around it still shows the mock patient. */
export function RecordPicker({
  selected,
  onSelect,
}: {
  selected?: PatientSummary
  onSelect: (p?: PatientSummary) => void
}) {
  const [text, setText] = useState('')
  const [term, setTerm] = useState('')
  // One request per pause in typing, not per key.
  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])
  const patients = useQuery(() => apiPatients(term), [term])
  const found = patients.data?.data ?? []
  const total = patients.data?.pagination.totalItems ?? 0
  // The chosen record stays in view when the search no longer matches it.
  const shown = selected && !found.some((p) => p.id === selected.id) ? [selected, ...found] : found

  return (
    <YStack gap={8}>
      <SearchField
        value={text}
        onChangeText={(v) => setText(v.slice(0, 100))}
        placeholder="Tìm theo tên hoặc mã, gõ đủ dấu"
        label="Tìm hồ sơ trên hệ thống"
        width="100%"
      />
      {patients.error ? (
        <Notice text="Không tải được danh sách hồ sơ. Thử lại." onRetry={patients.reload} />
      ) : !patients.data ? (
        <SkeletonList rows={2} label="Đang tải hồ sơ" />
      ) : (
        <Caption role="status">
          {total === 0
            ? 'Không có hồ sơ khớp trong phạm vi của bạn.'
            : total > found.length
              ? `Hiện ${found.length} trên ${total} hồ sơ. Gõ thêm tên hoặc mã để thu hẹp.`
              : `${total} hồ sơ`}
        </Caption>
      )}
      <SelectField
        label="Hồ sơ trên hệ thống"
        placeholder="Chọn hồ sơ…"
        value={selected?.id}
        onChange={(id) => onSelect(shown.find((p) => p.id === id))}
      >
        {shown.map((p) => (
          <option key={p.id} value={p.id}>{`${p.name} · ${p.code}`}</option>
        ))}
      </SelectField>
    </YStack>
  )
}

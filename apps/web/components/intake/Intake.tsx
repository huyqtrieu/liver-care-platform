'use client'

import { api, type DocKind, docKindLabel, fmt, type MedicalDocument } from '@liver-care/core'
import {
  Avatar,
  Btn,
  Caption,
  FieldLabel,
  Icon,
  Notice,
  pressKeys,
  SearchField,
  SectionHead,
  Segmented,
  Surface,
  TextField,
  useQuery,
} from '@liver-care/ui'
import { FileText, X } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { ConsentPill } from './ConsentPill'
import { useIntake } from './useIntake'

const KINDS: DocKind[] = ['xetNghiem', 'sieuAm', 'noiSoi', 'ctMri', 'toaThuoc']

/**
 * Mock/demo intake: drop, paste or pick pages; one mock document goes to review, read by the labelled demo reader
 * (with consent) or typed in by staff. No OCR from the web tier (GAP-20); the real API intake is RealDocuments.
 */
export function Intake({ patientId, onUploaded }: { patientId?: string; onUploaded: (d: MedicalDocument) => void }) {
  const [picked, setPicked] = useState<{ id: string; name: string; code: string }>()
  const pid = patientId ?? picked?.id
  const it = useIntake(pid, onUploaded)
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  // Paste anywhere on the page while a patient is chosen.
  useEffect(() => {
    if (!pid) return
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])]
      if (files.length) it.add(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [pid, it.add]) // eslint-disable-line react-hooks/exhaustive-deps

  const ready = it.pages.length

  return (
    <Surface padding={16} gap={12}>
      <SectionHead title="Nhập tài liệu" action={<ConsentPill consent={it.consent} />} />

      {!patientId && <PatientPicker picked={picked} onPick={setPicked} locked={it.busy} />}

      {pid && (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(false)
              it.add([...e.dataTransfer.files])
            }}
          >
            <YStack
              role="button"
              tabIndex={0}
              aria-label="Chọn tệp ảnh hoặc PDF"
              onPress={() => input.current?.click()}
              {...pressKeys(() => input.current?.click())}
              minHeight={64}
              paddingVertical={12}
              borderRadius={12}
              borderWidth={1}
              borderStyle="dashed"
              borderColor={over ? '$brand' : '$control'}
              backgroundColor={over ? '$brandSoft' : { default: '$surface', hover: '$paper' }}
              alignItems="center"
              justifyContent="center"
              gap={4}
              cursor="pointer"
              outlineColor={{ 'focus-visible': '$brand' }}
              outlineWidth={{ 'focus-visible': 2 }}
              outlineStyle={{ 'focus-visible': 'solid' }}
            >
              <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$ink" textAlign="center">
                Kéo thả ảnh hoặc PDF, dán (Ctrl+V), hoặc{' '}
                <Text fontWeight="600" color="$brand">
                  Chọn tệp
                </Text>
              </Text>
              <Caption>JPG, PNG, WEBP, PDF · tối đa 20 MB</Caption>
            </YStack>
          </div>
          <input
            ref={input}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            hidden
            onChange={(e) => {
              it.add([...(e.target.files ?? [])])
              e.target.value = ''
            }}
          />
        </>
      )}

      {it.errors.map((e) => (
        <Caption key={e} color="$danger">
          {e}
        </Caption>
      ))}

      {it.pages.length > 0 && (
        <YStack gap={12}>
          <XStack gap={12} flexWrap="wrap" alignItems="flex-end">
            <YStack gap={6}>
              <FieldLabel>Loại tài liệu</FieldLabel>
              <Segmented
                label="Loại tài liệu"
                options={KINDS.map((k) => ({ value: k, label: docKindLabel[k] }))}
                value={it.kind}
                onChange={it.setKind}
              />
            </YStack>
            <TextField label="Tên tài liệu" value={it.title} onChangeText={it.setTitle} width={320} />
          </XStack>

          <XStack gap={12} flexWrap="wrap" role="list" aria-label="Các trang đã chọn">
            {it.pages.map((p, i) => (
              <YStack key={p.id} role="listitem" width={96} gap={4}>
                <YStack
                  position="relative"
                  width={72}
                  height={96}
                  borderRadius={8}
                  borderWidth={1}
                  borderColor="$line"
                  overflow="hidden"
                  backgroundColor="$surfaceMuted"
                  alignItems="center"
                  justifyContent="center"
                >
                  {p.mime === 'application/pdf' ? (
                    <Icon as={FileText} size={28} />
                  ) : (
                    <img
                      src={p.uri}
                      alt={`Trang ${i + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}
                  {!it.busy && (
                    <XStack
                      role="button"
                      aria-label={`Bỏ trang ${i + 1}`}
                      tabIndex={0}
                      onPress={() => it.remove(p.id)}
                      {...pressKeys(() => it.remove(p.id))}
                      position="absolute"
                      top={4}
                      right={4}
                      width={22}
                      height={22}
                      borderRadius={9999}
                      backgroundColor="$surface"
                      alignItems="center"
                      justifyContent="center"
                      cursor="pointer"
                    >
                      <Icon as={X} size={14} color="$ink" />
                    </XStack>
                  )}
                </YStack>
                <Caption>Trang {i + 1}</Caption>
              </YStack>
            ))}
          </XStack>
          {it.pages.some((p) => p.small) && (
            <Caption color="$caution">
              {it.pages.flatMap((p, i) => (p.small ? [`Trang ${i + 1}`] : [])).join(', ')}: Ảnh nhỏ, có thể khó đọc
            </Caption>
          )}
          <XStack>
            <Btn size="sm" onPress={() => it.send()} disabled={!ready || it.busy || !it.consent}>
              {it.busy ? 'Đang gửi…' : `Gửi ${ready} trang`}
            </Btn>
          </XStack>
        </YStack>
      )}

      {it.demo && (
        <Notice
          tone="info"
          text="Chưa bật AI đọc thật: số liệu là mẫu minh họa, không đọc từ tệp."
          onClose={() => it.setDemo(false)}
        />
      )}
      {it.error && <Notice text={it.error} onClose={() => it.setError(undefined)} />}
    </Surface>
  )
}

function PatientPicker({
  picked,
  onPick,
  locked,
}: {
  picked?: { id: string; name: string; code: string }
  onPick: (p?: { id: string; name: string; code: string }) => void
  locked?: boolean
}) {
  const [q, setQ] = useState('')
  const list = useQuery(() => api.patients())
  if (picked)
    return (
      <XStack gap={10} alignItems="center">
        <Avatar name={picked.name} size={28} />
        <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$ink">
          {picked.name}
        </Text>
        <Caption>{picked.code}</Caption>
        {/* No switching while pages are being sent for this patient. */}
        <Btn tone="quiet" size="sm" disabled={locked} onPress={() => onPick(undefined)}>
          Đổi người bệnh
        </Btn>
      </XStack>
    )
  const needle = q.trim().toLowerCase()
  const hits = needle
    ? (list.data ?? []).filter((p) => `${p.name} ${p.code}`.toLowerCase().includes(needle)).slice(0, 5)
    : []
  return (
    <YStack gap={6}>
      <SearchField
        value={q}
        onChangeText={setQ}
        placeholder="Tìm người bệnh theo tên hoặc mã hồ sơ"
        label="Người bệnh của tài liệu"
        width={420}
      />
      {!!list.error && <Notice text={list.error} onRetry={list.reload} />}
      {!!needle && !hits.length && !list.loading && (
        <Caption>Không tìm thấy người bệnh trong danh sách bạn phụ trách.</Caption>
      )}
      {hits.map((p) => (
        <XStack
          key={p.id}
          role="button"
          tabIndex={0}
          onPress={() => onPick({ id: p.id, name: p.name, code: p.code })}
          {...pressKeys(() => onPick({ id: p.id, name: p.name, code: p.code }))}
          gap={10}
          alignItems="center"
          paddingHorizontal={10}
          height={40}
          borderRadius={8}
          cursor="pointer"
          backgroundColor={{ default: 'transparent', hover: '$paper' }}
        >
          <Avatar name={p.name} size={24} />
          <Text fontFamily="$body" fontSize="$2" color="$ink">
            {p.name}
          </Text>
          <Caption>
            {fmt.age(p.dob)} · {p.code}
          </Caption>
        </XStack>
      ))}
    </YStack>
  )
}

'use client'

import type { PatientImportResult } from '@liver-care/contracts'
import {
  Body,
  Btn,
  Caption,
  EmptyState,
  FieldLabel,
  Heading,
  Notice,
  Segmented,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { BffError } from '@/lib/client/fetch'
import { careTeams, createPatient, importPatients } from '@/lib/client/patients'
import { REAL_AUTH } from '@/lib/mode'

/**
 * FR-109 (M2-L16): new record, one by one or from a CSV in the interim template (OQ-022, not approved). Real sign-in
 * only: the prototype mock has no record creation. The record code is optional — kept as given, made by the server
 * otherwise (owner decision 2026-12-23).
 */
const TEMPLATE = 'hoTen,ngaySinh,gioiTinh,chanDoan,nhom,maBV,maHoSo'
// Reasons the API sends in details[] (path:code), in words.
const REASON: Record<string, string> = {
  'patient:duplicateSuspected': 'Nghi trùng với một hồ sơ đã có (cùng mã bệnh viện, hoặc cùng họ tên và ngày sinh).',
  'code:taken': 'Mã hồ sơ này đã được dùng.',
  'teamId:unknownTeam': 'Nhóm không tồn tại.',
  'dob:future': 'Ngày sinh ở tương lai.',
  'dob:invalid_format': 'Ngày sinh không hợp lệ.',
}
// CSV row reasons (field, code) in words.
const ROW_CODE: Record<string, string> = {
  duplicateSuspected: 'nghi trùng hồ sơ đã có',
  taken: 'mã đã được dùng',
  unknownTeam: 'không có nhóm này',
  notYourTeam: 'không phải nhóm của bạn',
  future: 'ở tương lai',
  invalid_format: 'sai định dạng',
  invalid_value: 'giá trị không hợp lệ',
  invalid_type: 'còn trống',
  too_small: 'còn trống',
  too_big: 'quá dài',
}
const rowReason = (e: { field: string; code: string }) =>
  `${e.field === 'patient' ? 'hồ sơ' : e.field} ${ROW_CODE[e.code] ?? `(${e.code})`}`
const isoDate = (s: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s.trim()
}
const why = (e: unknown) =>
  e instanceof BffError && e.status === 400
    ? e.details.map((d) => REASON[d] ?? `Kiểm tra lại: ${d.split(':')[0]}.`).join(' ')
    : e instanceof BffError && e.status === 403
      ? 'Bạn chỉ tạo được hồ sơ cho nhóm của mình.'
      : 'Không lưu được. Thử lại.'

export default function NewPatientPage() {
  return (
    <Shell need="patient:create">
      <PageHead title="Tạo hồ sơ người bệnh" />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={20} maxWidth={760}>
        {REAL_AUTH ? (
          <>
            <OneRecord />
            <CsvImport />
          </>
        ) : (
          <EmptyState title="Chưa có ở bản mẫu" body="Tạo hồ sơ chỉ chạy khi đăng nhập bằng tài khoản thật." />
        )}
      </YStack>
    </Shell>
  )
}

// Two fields a row, one on phones.
const half = { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0 } as const

function OneRecord() {
  const me = useMe()
  const teams = useQuery(() => careTeams(), [])
  const mine = teams.data?.data.filter((t) => t.member || me?.role === 'head') ?? []
  const [f, setF] = useState({ name: '', dob: '', sex: '', diagnosis: '', teamId: '', hospitalCode: '', code: '' })
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v })
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok?: string; error?: string }>({})
  const teamId = f.teamId || (mine.length === 1 ? mine[0].id : '')
  const ready = f.name.trim() && f.dob.trim() && f.sex && f.diagnosis.trim() && teamId

  const save = async () => {
    if (!ready || busy || (f.sex !== 'nam' && f.sex !== 'nu')) return
    setBusy(true)
    setResult({})
    try {
      const p = await createPatient({
        name: f.name.trim(),
        dob: isoDate(f.dob),
        sex: f.sex,
        diagnosis: f.diagnosis.trim(),
        teamId,
        hospitalCode: f.hospitalCode.trim() || undefined,
        code: f.code.trim() || undefined,
      })
      setResult({ ok: `Đã tạo hồ sơ ${p.name}, mã ${p.code}.` })
      setF({ name: '', dob: '', sex: '', diagnosis: '', teamId: f.teamId, hospitalCode: '', code: '' })
    } catch (e) {
      setResult({ error: why(e) })
    } finally {
      setBusy(false)
    }
  }

  if (teams.loading) return <SkeletonList rows={3} label="Đang tải nhóm" />
  if (teams.error) return <Notice text="Không tải được danh sách nhóm. Thử lại." onRetry={teams.reload} />
  return (
    <Surface padding={20} gap={14}>
      <Heading>Một hồ sơ</Heading>
      {result.ok && <Notice tone="info" text={result.ok} onClose={() => setResult({})} />}
      {result.error && <Notice text={result.error} onClose={() => setResult({})} />}
      <XStack gap={16} flexWrap="wrap" alignItems="flex-start">
        <YStack {...half}>
          <TextField label="Họ và tên" value={f.name} onChangeText={set('name')} />
        </YStack>
        <YStack {...half}>
          <TextField
            label="Ngày sinh"
            hint="Ngày/tháng/năm, ví dụ 15/03/2023"
            value={f.dob}
            onChangeText={set('dob')}
          />
        </YStack>
        <YStack {...half} gap={6}>
          <FieldLabel>Giới tính</FieldLabel>
          <Segmented
            label="Giới tính"
            value={f.sex || undefined}
            onChange={set('sex')}
            options={[
              { value: 'nam', label: 'Nam' },
              { value: 'nu', label: 'Nữ' },
            ]}
          />
        </YStack>
        <YStack {...half} gap={6}>
          <FieldLabel>Nhóm điều trị</FieldLabel>
          {mine.length > 1 ? (
            <Segmented
              label="Nhóm điều trị"
              value={teamId || undefined}
              onChange={set('teamId')}
              options={mine.map((t) => ({ value: t.id, label: t.name }))}
            />
          ) : (
            <Body>{mine[0]?.name ?? 'Bạn chưa thuộc nhóm nào'}</Body>
          )}
        </YStack>
        <YStack width="100%">
          <TextField label="Chẩn đoán" value={f.diagnosis} onChangeText={set('diagnosis')} />
        </YStack>
        <YStack {...half}>
          <TextField
            label="Mã người bệnh của bệnh viện (nếu có)"
            value={f.hospitalCode}
            onChangeText={set('hospitalCode')}
          />
        </YStack>
        <YStack {...half}>
          <TextField
            label="Mã hồ sơ (nếu đã có)"
            hint="Để trống thì hệ thống tự cấp mã."
            value={f.code}
            onChangeText={set('code')}
          />
        </YStack>
      </XStack>
      <Btn onPress={save} disabled={!ready || busy} alignSelf="flex-start">
        {busy ? 'Đang lưu…' : 'Tạo hồ sơ'}
      </Btn>
    </Surface>
  )
}

function CsvImport() {
  const [csv, setCsv] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<PatientImportResult>()
  const run = async () => {
    setBusy(true)
    setError(undefined)
    setResult(undefined)
    try {
      setResult(await importPatients(csv))
    } catch (e) {
      setError(
        e instanceof BffError && e.status === 400
          ? `Tệp không nhập được: ${e.details.join(', ')}. Dòng đầu phải là ${TEMPLATE}.`
          : 'Không nhập được. Thử lại.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Surface padding={20} gap={14}>
      <Heading>Nhập danh sách (CSV)</Heading>
      <Caption>
        Mẫu tạm, chưa được khoa duyệt. Dòng đầu: {TEMPLATE}. Cột nhom là tên nhóm; ngày sinh dạng 15/03/2023; giới tính
        nam hoặc nữ. Dòng lỗi hoặc nghi trùng được bỏ qua và liệt kê bên dưới.
      </Caption>
      <TextField label="Nội dung CSV" multiline value={csv} onChangeText={setCsv} />
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {result && (
        <YStack gap={6}>
          <Body strong>
            Đã tạo {result.created.length} hồ sơ{result.failed.length ? `, bỏ qua ${result.failed.length} dòng` : ''}.
          </Body>
          {result.created.map((c) => (
            <Caption key={c.id}>
              Dòng {c.row}: mã {c.code}
            </Caption>
          ))}
          {result.failed.map((f) => (
            <Caption key={f.row} color="$danger">
              Dòng {f.row}: {f.errors.map(rowReason).join(', ')}
            </Caption>
          ))}
        </YStack>
      )}
      <Btn tone="secondary" onPress={run} disabled={!csv.trim() || busy} alignSelf="flex-start">
        {busy ? 'Đang nhập…' : 'Nhập danh sách'}
      </Btn>
    </Surface>
  )
}

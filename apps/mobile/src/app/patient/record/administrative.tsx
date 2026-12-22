import { api, type Caregiver, fmt, type Patient } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Field,
  Heading,
  Notice,
  Num,
  Skeleton,
  Surface,
  TextField,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { type ReactNode, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'
import { isSelf } from '@/lib/who'

/** Label left, value right: short facts take one line instead of a stacked block. */
function KV({ label, value, num, first }: { label: string; value: ReactNode; num?: boolean; first?: boolean }) {
  const V = num ? Num : Body
  return (
    <XStack
      justifyContent="space-between"
      alignItems="baseline"
      gap={12}
      paddingVertical={8}
      borderTopWidth={first ? 0 : 1}
      borderColor="$line"
    >
      <Caption>{label}</Caption>
      <V textAlign="right" flexShrink={1}>
        {value}
      </V>
    </XStack>
  )
}

const phoneOk = (s: string) => /^[0-9 ]{9,13}$/.test(s.trim())
const phoneHint = 'Số điện thoại gồm 10 chữ số, ví dụ 0903 412 118.'

export default function Profile() {
  const pid = usePid()
  const q = useQuery(() => api.patient(pid), [pid])
  const opt = useOptimistic(q.data, q.setData as (p: Patient) => void)
  const canEdit = useCan('profile:edit')
  const p = q.data
  const self = !!p && isSelf(p)
  const [draft, setDraft] = useState<{ address: string; phone: string; insuranceNo: string; ec: Caregiver }>()

  const phoneError = draft && !phoneOk(draft.phone) ? phoneHint : undefined
  // The emergency contact is optional, but once a name is given the phone must be callable.
  const ecPhoneError =
    draft && (draft.ec.phone.trim() || draft.ec.name.trim()) && !phoneOk(draft.ec.phone) ? phoneHint : undefined
  const ecNameError = draft && draft.ec.phone.trim() && !draft.ec.name.trim() ? 'Nhập họ tên người thân.' : undefined

  const save = () => {
    if (!p || !draft || phoneError || ecPhoneError || ecNameError) return
    const ec = { name: draft.ec.name.trim(), relation: draft.ec.relation.trim(), phone: draft.ec.phone.trim() }
    const patch = {
      address: draft.address.trim(),
      insuranceNo: draft.insuranceNo.trim(),
      caregiver: { ...p.caregiver, phone: draft.phone.trim() },
      ...(self && ec.name ? { emergencyContact: ec } : {}),
    }
    setDraft(undefined)
    opt.run({ ...p, ...patch }, () => api.updateProfile(p.id, patch))
  }

  return (
    <Page>
      <ScreenHeader back="Hồ sơ" title="Thông tin hành chính" description="Địa chỉ, số điện thoại và bảo hiểm y tế" />
      {opt.error && <Notice text={`${opt.error} Thông tin cũ đã được giữ lại.`} onClose={opt.clearError} />}

      {!p ? (
        <YStack gap={16}>
          {[0, 1, 2, 3].map((i) => (
            <YStack key={i} gap={6}>
              <Skeleton width={90} height={12} />
              <Skeleton width="70%" height={18} />
            </YStack>
          ))}
        </YStack>
      ) : draft ? (
        <YStack gap={16}>
          <TextField
            label="Địa chỉ"
            value={draft.address}
            onChangeText={(address) => setDraft({ ...draft, address })}
          />
          <TextField
            label="Số điện thoại liên hệ"
            value={draft.phone}
            onChangeText={(phone) => setDraft({ ...draft, phone })}
            inputMode="tel"
            error={phoneError}
            hint="Khoa gọi số này khi cần báo kết quả hoặc dời lịch."
          />
          <TextField
            label="Số thẻ bảo hiểm y tế"
            value={draft.insuranceNo}
            onChangeText={(insuranceNo) => setDraft({ ...draft, insuranceNo })}
          />
          {self && (
            <YStack gap={16}>
              <Heading>Người thân liên hệ khi khẩn cấp</Heading>
              <TextField
                label="Họ tên"
                value={draft.ec.name}
                onChangeText={(name) => setDraft({ ...draft, ec: { ...draft.ec, name } })}
                error={ecNameError}
              />
              <TextField
                label="Quan hệ"
                value={draft.ec.relation}
                onChangeText={(relation) => setDraft({ ...draft, ec: { ...draft.ec, relation } })}
                placeholder="Ví dụ: vợ, con trai"
              />
              <TextField
                label="Số điện thoại"
                value={draft.ec.phone}
                onChangeText={(phone) => setDraft({ ...draft, ec: { ...draft.ec, phone } })}
                inputMode="tel"
                error={ecPhoneError}
                hint="Khoa gọi số này khi không liên lạc được với bạn."
              />
            </YStack>
          )}
          <XStack gap={12}>
            <Btn onPress={save} disabled={!!phoneError || !!ecPhoneError || !!ecNameError}>
              Lưu thay đổi
            </Btn>
            <Btn tone="quiet" onPress={() => setDraft(undefined)}>
              Hủy
            </Btn>
          </XStack>
        </YStack>
      ) : (
        <>
          {/* Identity facts the family cannot edit sit apart from contact facts they can. */}
          <Surface paddingHorizontal={16} paddingVertical={8} gap={0}>
            <KV first label="Họ tên" value={p.name} />
            <KV label="Ngày sinh" value={fmt.date(p.dob)} num />
            <KV label="Nhóm máu" value={p.bloodGroup} />
            <KV label="Mã hồ sơ" value={p.code} num />
          </Surface>
          <Surface paddingHorizontal={16} paddingVertical={8} gap={0}>
            <KV
              first
              label={self ? 'Người dùng ứng dụng' : `Người liên hệ (${p.caregiver.relation.toLowerCase()})`}
              value={p.caregiver.name}
            />
            <KV label="Số điện thoại" value={p.caregiver.phone} num />
            <KV label="Bảo hiểm y tế" value={p.insuranceNo} num />
            {/* Addresses are long, so this one stays a full-width stacked field. */}
            <YStack gap={14} paddingVertical={8} borderTopWidth={1} borderColor="$line">
              <Field label="Địa chỉ">{p.address}</Field>
              {canEdit && (
                <Btn
                  tone="secondary"
                  size="sm"
                  alignSelf="flex-start"
                  onPress={() =>
                    setDraft({
                      address: p.address,
                      phone: p.caregiver.phone,
                      insuranceNo: p.insuranceNo,
                      ec: p.emergencyContact ?? { name: '', relation: '', phone: '' },
                    })
                  }
                >
                  Sửa thông tin liên hệ
                </Btn>
              )}
            </YStack>
          </Surface>
          {self && (
            <YStack gap={8}>
              <Heading>Người thân liên hệ khi khẩn cấp</Heading>
              {p.emergencyContact ? (
                <Surface paddingHorizontal={16} paddingVertical={8} gap={0}>
                  <KV first label="Họ tên" value={p.emergencyContact.name} />
                  {p.emergencyContact.relation ? <KV label="Quan hệ" value={p.emergencyContact.relation} /> : null}
                  <KV label="Số điện thoại" value={p.emergencyContact.phone} num />
                </Surface>
              ) : (
                <Body muted>Chưa có. Thêm một người thân để khoa gọi khi không liên lạc được với bạn.</Body>
              )}
            </YStack>
          )}
        </>
      )}
    </Page>
  )
}

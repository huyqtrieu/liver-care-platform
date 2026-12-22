import { api, type Consent, type ConsentKind, fmt } from '@liver-care/core'
import { Caption, Notice, Skeleton, Surface, useQuery } from '@liver-care/ui'
import { useState } from 'react'
import { YStack } from 'tamagui'
import { ConsentRows } from '@/lib/ConsentRows'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'

/** Consents are append-only records; the newest per kind is the current choice. */
function current(list: Consent[]) {
  const latest = (k: ConsentKind) =>
    list
      .filter((c) => c.kind === k)
      .sort((a, b) => a.at.localeCompare(b.at))
      .pop()
  const care = latest('care')
  const ai = latest('aiReading')
  const research = latest('research')
  return {
    value: { care: care?.granted ?? true, aiReading: ai?.granted ?? false, research: research?.granted ?? false },
    last: [care, ai, research]
      .filter((c): c is Consent => !!c)
      .sort((a, b) => a.at.localeCompare(b.at))
      .pop(),
  }
}

export default function Privacy() {
  const pid = usePid()
  const canManage = useCan('consent:manage')
  const q = useQuery(() => api.consents(pid), [pid])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  // Pessimistic: the switch moves only after the server has stored the new consent record.
  const change = async (kind: ConsentKind, granted: boolean) => {
    setSaving(true)
    setError(undefined)
    try {
      await api.setConsents(pid, { [kind]: granted })
      q.reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const c = q.data && current(q.data)

  return (
    <Page>
      <ScreenHeader
        back="Hồ sơ"
        title="Quyền riêng tư"
        description="Khoa được dùng thông tin trong hồ sơ vào việc gì."
      />
      {q.error ? (
        <Notice text={q.error} onRetry={q.reload} />
      ) : !c ? (
        <Surface padding={16} gap={18} aria-busy aria-label="Đang tải">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="70%" height={16} />
          ))}
        </Surface>
      ) : (
        <YStack gap={8}>
          <ConsentRows value={c.value} onChange={change} disabled={!canManage || saving} />
          {!canManage ? (
            <Caption>Chỉ người bệnh hoặc người giám hộ thay đổi được.</Caption>
          ) : saving ? (
            <Caption>Đang lưu</Caption>
          ) : null}
          {c.last ? (
            <Caption>
              Thay đổi gần nhất {fmt.date(c.last.at)}, theo thông báo {c.last.noticeVersion}
            </Caption>
          ) : null}
        </YStack>
      )}
      {error ? <Notice text={error} onClose={() => setError(undefined)} /> : null}
    </Page>
  )
}

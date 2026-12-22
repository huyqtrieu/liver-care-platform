import { contacts } from '@liver-care/core'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { usePid } from '@/lib/session'
import { Thread } from '@/lib/Thread'

export default function Messages() {
  const pid = usePid()
  return (
    <Thread
      patientId={pid}
      header={
        <ScreenHeader
          title="Tin nhắn với khoa"
          description={`Trả lời trong giờ hành chính. Khẩn cấp gọi ${contacts.emergency}.`}
        />
      }
      emptyBody="Hỏi về thuốc, ăn uống hoặc dấu hiệu bất thường. Có thể gửi kèm ảnh, ví dụ ảnh chân phù, vết bầm hay màu phân."
    />
  )
}

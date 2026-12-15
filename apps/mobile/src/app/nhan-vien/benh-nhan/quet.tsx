import { useLocalSearchParams } from 'expo-router'
import { ScanFlow } from '@/lib/ScanFlow'

/** Staff scan for one patient. Static `quet` wins over `[id]` in this Stack. */
export default function StaffScan() {
  const { patientId } = useLocalSearchParams<{ patientId: string }>()
  return <ScanFlow staff patientId={patientId} />
}

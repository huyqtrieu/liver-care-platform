import { useLocalSearchParams } from 'expo-router'
import { ScanFlow } from '@/lib/ScanFlow'
import { usePid } from '@/lib/session'

/** `?kind=` prefills the result type when re-sending a rejected result. */
export default function Upload() {
  const { kind } = useLocalSearchParams<{ kind?: string }>()
  return <ScanFlow patientId={usePid()} initialKind={kind} />
}

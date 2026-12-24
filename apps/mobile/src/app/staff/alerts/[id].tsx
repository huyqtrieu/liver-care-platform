import { useLocalSearchParams } from 'expo-router'
import { ReportDetail } from '@/lib/alerts/ReportDetail'

/** M5-L9b: one report or alert; never the record screen, which is still sample data (D-17). */
export default function AlertScreen() {
  const { id, alert } = useLocalSearchParams<{ id: string; alert?: string }>()
  return <ReportDetail key={id} reportId={id} alertId={alert} />
}

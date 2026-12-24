import { Redirect } from 'expo-router'
import { REAL_API } from '@/lib/api/mode'
import { RealReport } from '@/lib/report/RealReport'

/** D-21, HZ-59: a symptom report never waits for the consent; the tabs open only after it. */
export default function ReportBeforeConsent() {
  return REAL_API ? <RealReport standalone /> : <Redirect href="/" />
}

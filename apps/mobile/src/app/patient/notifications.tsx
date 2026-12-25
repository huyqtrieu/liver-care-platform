import { Redirect } from 'expo-router'
import { REAL_API } from '@/lib/api/mode'
import { RealInbox } from '@/lib/RealInbox'

/** The demo keeps its bell on the messages screen (GAP-03). */
export default function Notifications() {
  return REAL_API ? <RealInbox /> : <Redirect href="/patient/messages" />
}

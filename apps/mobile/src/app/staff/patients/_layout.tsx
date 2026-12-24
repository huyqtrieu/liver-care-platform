import { palette } from '@liver-care/ui'
import { Stack } from 'expo-router'

/** Links into this tab open above its first screen, so the tab and the back arrow always reach it. */
export const unstable_settings = { anchor: 'index' }

export default function PatientsStack() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.paper },
      }}
    />
  )
}

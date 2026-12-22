import { palette } from '@liver-care/ui'
import { Stack } from 'expo-router'

export default function RecordStack() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.paper },
      }}
    />
  )
}

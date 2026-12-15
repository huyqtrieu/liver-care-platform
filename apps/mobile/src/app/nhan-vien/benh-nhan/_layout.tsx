import { palette } from '@gan/ui'
import { Stack } from 'expo-router'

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

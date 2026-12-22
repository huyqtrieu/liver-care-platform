'use client'

import { config } from '@liver-care/ui'
import { useServerInsertedHTML } from 'next/navigation'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { TamaguiProvider } from 'tamagui'

export function Providers({ children }: { children: ReactNode }) {
  useServerInsertedHTML(() => {
    // @ts-expect-error react-native-web exposes getSheet on web only
    const sheet = StyleSheet.getSheet()
    return <style dangerouslySetInnerHTML={{ __html: sheet.textContent }} id={sheet.id} />
  })
  return (
    <TamaguiProvider config={config} defaultTheme="light">
      {children}
    </TamaguiProvider>
  )
}

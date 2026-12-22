'use client'

import { homeFor } from '@liver-care/core'
import { SkeletonList, Surface } from '@liver-care/ui'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { YStack } from 'tamagui'
import { restore } from '@/lib/demoSession'

export default function Home() {
  const router = useRouter()
  useEffect(() => {
    restore().then((me) => router.replace(me ? homeFor(me) : '/login'))
  }, [router])
  return (
    <YStack padding={24} alignItems="center">
      <Surface width="100%" maxWidth={640} paddingVertical={8}>
        <SkeletonList rows={4} />
      </Surface>
    </YStack>
  )
}

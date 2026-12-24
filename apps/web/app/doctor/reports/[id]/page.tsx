'use client'

import { useParams, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { ReportDetail } from '@/components/alerts/ReportDetail'

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense>
      <Report />
    </Suspense>
  )
}

function Report() {
  const { id } = useParams<{ id: string }>()
  return <ReportDetail reportId={id} alertId={useSearchParams().get('alert') ?? undefined} />
}

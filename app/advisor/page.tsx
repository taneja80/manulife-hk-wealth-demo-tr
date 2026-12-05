import { Suspense } from 'react'
import { AdvisorPageClient } from '@/components/advisor-page-client'

export default function AdvisorPage() {
  return (
    <Suspense fallback={<main className="content"><p className="empty-state">Loading advisor workbench…</p></main>}>
      <AdvisorPageClient />
    </Suspense>
  )
}

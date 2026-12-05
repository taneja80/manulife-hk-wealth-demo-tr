import { Suspense } from 'react'
import { ClientPageClient } from '@/components/client-page-client'

export default function PortalPage() {
  return (
    <Suspense fallback={<main className="content"><p className="empty-state">Loading your financial picture…</p></main>}>
      <ClientPageClient />
    </Suspense>
  )
}

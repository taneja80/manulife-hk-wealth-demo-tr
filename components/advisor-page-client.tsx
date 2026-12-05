'use client'

import { useSearchParams } from 'next/navigation'
import { AppShell } from '@/components/app-shell'
import { AdvisorHost } from '@/components/advisor-host'

export function AdvisorPageClient() {
  const searchParams = useSearchParams()
  const embed = searchParams.get('embed')
  const clientId = searchParams.get('clientId') || undefined
  const embedStage = embed === 'stage'

  return (
    <AppShell selectedId={clientId} embed={embedStage ? 'stage' : null}>
      <AdvisorHost embedStage={embedStage} clientId={clientId} />
    </AppShell>
  )
}

'use client'

import { useSearchParams } from 'next/navigation'
import { AppShell } from '@/components/app-shell'
import { ClientPortal } from '@/components/client-portal'

export function ClientPageClient() {
  const searchParams = useSearchParams()
  const embed = searchParams.get('embed')
  const clientId =
    searchParams.get('clientId') || searchParams.get('persona') || undefined
  const embedMobile = embed === 'mobile'

  return (
    <AppShell selectedId={clientId} embed={embedMobile ? 'mobile' : null}>
      <ClientPortal key={clientId || 'default'} id={clientId} embedMobile={embedMobile} />
    </AppShell>
  )
}

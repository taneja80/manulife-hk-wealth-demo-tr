import { AppShell } from '@/components/app-shell'
import { CoBrowse } from '@/components/co-browse'

export default async function CoBrowsePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ clientId?: string }>
}) {
  const { id } = await params
  const query = await searchParams
  const resolvedId = query.clientId || id
  return (
    <AppShell>
      <CoBrowse id={resolvedId} />
    </AppShell>
  )
}

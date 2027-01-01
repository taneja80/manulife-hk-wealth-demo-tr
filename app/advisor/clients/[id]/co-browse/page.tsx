import { AppShell } from '@/components/app-shell'
import { CoBrowse } from '@/components/co-browse'

export default async function CoBrowsePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ clientId?: string; embed?: string }>
}) {
  const { id } = await params
  const query = await searchParams
  const resolvedId = query.clientId || id
  const embedStage = query.embed === 'stage'
  return (
    <AppShell embed={embedStage ? 'stage' : null}>
      <CoBrowse key={resolvedId} id={resolvedId} embedStage={embedStage} />
    </AppShell>
  )
}

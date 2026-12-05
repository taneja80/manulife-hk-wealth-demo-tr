import { NextRequest, NextResponse } from 'next/server'
import { requireDemoMutationAccess, resolveDemoSurface } from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const authBlock = await requireDemoMutationAccess(req)
  if (authBlock) return authBlock

  const surface = await resolveDemoSurface(req)
  if (surface !== 'advisor') {
    return NextResponse.json(
      { error: 'Forbidden: Internal Competitor Battlecards are restricted to Advisor Workbench.' },
      { status: 403 },
    )
  }
  try {
    const supabase = getSupabaseAdmin()
    const { data, error } = await supabase.from('competitor_battlecards').select('*').eq('is_active', true)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ battlecards: data })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load battlecards'
    return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
  }
}

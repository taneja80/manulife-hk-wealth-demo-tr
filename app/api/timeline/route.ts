import { NextRequest, NextResponse } from 'next/server'
import { appendCaseTimeline } from '@/lib/case-timeline'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function apiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
}

export async function GET(req: NextRequest) {
  try {
    const clientId = req.nextUrl.searchParams.get('clientId')
    const caseId = req.nextUrl.searchParams.get('caseId')
    if (!clientId && !caseId) return NextResponse.json({ error: 'clientId or caseId is required' }, { status: 400 })
    const supabase = getSupabaseAdmin()
    let query = supabase.from('case_timeline_events').select('*').order('created_at', { ascending: false })
    if (clientId) query = query.eq('client_id', clientId)
    if (caseId) query = query.eq('case_id', caseId)
    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ events: data || [] })
  } catch (error) {
    return apiError(error, 'Unable to load timeline')
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Record<string, unknown>
    const clientId = String(body.client_id || body.clientId || '')
    const title = String(body.title || '')
    const eventType = String(body.event_type || body.eventType || '')
    const statusBadge = String(body.status_badge || body.statusBadge || '')
    const sourceSystem = String(body.source_system || body.sourceSystem || '')
    if (!clientId || !title || !eventType || !statusBadge || !sourceSystem) {
      return NextResponse.json({ error: 'client_id, event_type, title, status_badge, and source_system are required' }, { status: 400 })
    }
    const event = await appendCaseTimeline({
      case_id: body.case_id || body.caseId ? String(body.case_id || body.caseId) : null,
      client_id: clientId,
      pillar: String(body.pillar || 'all'),
      actor_role: String(body.actor_role || body.actorRole || 'System'),
      event_type: eventType,
      title,
      status_badge: statusBadge,
      source_system: sourceSystem,
      next_actor: body.next_actor || body.nextActor ? String(body.next_actor || body.nextActor) : null,
      payload: body.payload && typeof body.payload === 'object' ? body.payload as Record<string, unknown> : {},
    })
    return NextResponse.json({ event }, { status: 201 })
  } catch (error) {
    return apiError(error, 'Unable to append timeline event')
  }
}

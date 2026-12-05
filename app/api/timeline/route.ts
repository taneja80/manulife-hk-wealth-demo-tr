import { NextRequest, NextResponse } from 'next/server'
import { appendCaseTimeline } from '@/lib/case-timeline'
import { requireDemoMutationAccess } from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BOOK_SAFE_COLUMNS =
  'id, client_id, case_id, pillar, actor_role, event_type, title, status_badge, source_system, next_actor, created_at, is_seed_data'

function apiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
}

function sanitizeBookEvents<T extends Record<string, unknown>>(events: T[]) {
  return events
    .filter((event) => {
      const type = String(event.event_type || '')
      const title = String(event.title || '').toLowerCase()
      // Never surface private health claim payloads / diagnosis probes in the book feed.
      if (/diagnosis|hospital bill|mri|receipt|medical detail/i.test(title)) return false
      if (type === 'health_claim_detail' || type === 'health_claim_document') return false
      return true
    })
    .map((event) => {
      const type = String(event.event_type || '')
      if (type.startsWith('health_claim')) {
        return {
          ...event,
          title: 'Health service request open (details private to client)',
          payload: undefined,
        }
      }
      const { payload: _payload, ...rest } = event as T & { payload?: unknown }
      return rest
    })
}

export async function GET(req: NextRequest) {
  try {
    const clientId = req.nextUrl.searchParams.get('clientId')
    const caseId = req.nextUrl.searchParams.get('caseId')
    const limitRaw = Number(req.nextUrl.searchParams.get('limit') || '25')
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 100) : 25
    const supabase = getSupabaseAdmin()

    // Book-wide feed for AdvisorNotificationsPopover (/api/timeline?limit=25)
    if (!clientId && !caseId) {
      const { data, error } = await supabase
        .from('case_timeline_events')
        .select(BOOK_SAFE_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(limit)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ events: sanitizeBookEvents((data || []) as Record<string, unknown>[]) })
    }

    let query = supabase.from('case_timeline_events').select('*').order('created_at', { ascending: false })
    if (clientId) query = query.eq('client_id', clientId)
    if (caseId) query = query.eq('case_id', caseId)
    const { data, error } = await query.limit(limit)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ events: data || [] })
  } catch (error) {
    return apiError(error, 'Unable to load timeline')
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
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

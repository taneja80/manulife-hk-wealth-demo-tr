import { NextRequest, NextResponse } from 'next/server'
import { apiErrorResponse, readJsonBody, verifyCaseBelongsToClient } from '@/lib/api-helpers'
import { appendCaseTimeline } from '@/lib/case-timeline'
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { isConsentActive, type ConsentRecord, type PillarKey } from '@/lib/quant/holisticSummary'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CONSENTED_PILLARS = new Set<PillarKey>(['life', 'health', 'ilp', 'mpf', 'investment'])

async function filterEventsByConsent<T extends Record<string, unknown>>(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  events: T[],
): Promise<T[]> {
  if (events.length === 0) return events
  const uniqueClientIds = Array.from(new Set(events.map((ev) => String(ev.client_id || '')).filter(Boolean)))
  if (uniqueClientIds.length === 0) return events
  const { data: consentRows } = await supabase
    .from('consents')
    .select('client_id, pillar, shared_with_advisor, expires_at')
    .in('client_id', uniqueClientIds)
  const consentsByClient = new Map<string, ConsentRecord[]>()
  for (const row of (consentRows || []) as Array<{
    client_id: string
    pillar: string
    shared_with_advisor: boolean
    expires_at?: string | null
  }>) {
    const pillar = String(row.pillar || '').toLowerCase() as PillarKey
    if (!CONSENTED_PILLARS.has(pillar)) continue
    const list = consentsByClient.get(row.client_id) || []
    list.push({
      pillar,
      shared_with_advisor: Boolean(row.shared_with_advisor),
      expires_at: row.expires_at ?? undefined,
    })
    consentsByClient.set(row.client_id, list)
  }
  return events.filter((ev) => {
    const pillar = String(ev.pillar || '').toLowerCase() as PillarKey
    if (!CONSENTED_PILLARS.has(pillar)) return true
    const list = consentsByClient.get(String(ev.client_id || '')) || []
    return isConsentActive(list, pillar, 'advisor')
  })
}

const BOOK_SAFE_COLUMNS =
  'id, client_id, case_id, pillar, actor_role, event_type, title, status_badge, source_system, next_actor, created_at, is_seed_data'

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
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const rawClientId = req.nextUrl.searchParams.get('clientId')
    const clientId = rawClientId ? resolveClientUuid(rawClientId) : null
    const caseId = req.nextUrl.searchParams.get('caseId')
    const limitRaw = Number(req.nextUrl.searchParams.get('limit') || '25')
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 100) : 25
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    const surface = await resolveDemoSurface(req)
    const supabase = getSupabaseAdmin()

    // Book-wide feed for AdvisorNotificationsPopover (/api/timeline?limit=25)
    if (!clientId && !caseId) {
      if (surface !== 'advisor') {
        return NextResponse.json({ error: 'Forbidden: book-wide timeline is advisor-only' }, { status: 403 })
      }
      const { data, error } = await supabase
        .from('case_timeline_events')
        .select(BOOK_SAFE_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(limit)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      const safeEvents = sanitizeBookEvents((data || []) as Record<string, unknown>[])
      const filtered = await filterEventsByConsent(supabase, safeEvents)
      return NextResponse.json({ events: filtered })
    }

    if (clientId && !isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client timeline access denied' }, { status: 403 })
    }

    let query = supabase.from('case_timeline_events').select('*').order('created_at', { ascending: false })
    if (clientId) query = query.eq('client_id', clientId)
    if (caseId) query = query.eq('case_id', caseId)
    const { data, error } = await query.limit(limit)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const rows = (data || []) as Array<Record<string, unknown>>
    if (!clientId && !localBypass && session?.role === 'client') {
      const hasUnauthorized = rows.some((row) => !isClientAuthorizedForId(session, String(row.client_id || ''), false))
      if (hasUnauthorized) {
        return NextResponse.json({ error: 'Forbidden: cross-client timeline access denied' }, { status: 403 })
      }
    }
    if (surface !== 'client' && rows.length > 0) {
      const filtered = await filterEventsByConsent(supabase, rows)
      return NextResponse.json({ events: filtered })
    }
    return NextResponse.json({ events: rows })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to load timeline')
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const rawClientId = String(body.client_id || body.clientId || '')
    const title = String(body.title || '')
    const eventType = String(body.event_type || body.eventType || '')
    const statusBadge = String(body.status_badge || body.statusBadge || '')
    const sourceSystem = String(body.source_system || body.sourceSystem || '')
    if (!rawClientId || !title || !eventType || !statusBadge || !sourceSystem) {
      return NextResponse.json({ error: 'client_id, event_type, title, status_badge, and source_system are required' }, { status: 400 })
    }
    const clientId = resolveClientUuid(rawClientId)
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client timeline write denied' }, { status: 403 })
    }
    const surface = await resolveDemoSurface(req)
    if (surface === 'client' && statusBadge.trim().toLowerCase() === 'confirmed') {
      return NextResponse.json({ error: 'Forbidden: clients cannot record Confirmed provider events' }, { status: 403 })
    }
    const normalizedCaseId = body.case_id || body.caseId ? String(body.case_id || body.caseId).trim() : ''
    if (normalizedCaseId) {
      const caseBlock = await verifyCaseBelongsToClient(getSupabaseAdmin(), normalizedCaseId, clientId)
      if (caseBlock) return caseBlock
    }
    const event = await appendCaseTimeline({
      case_id: normalizedCaseId || null,
      client_id: clientId,
      pillar: String(body.pillar || 'all'),
      actor_role: surface === 'advisor' ? 'Advisor' : 'Client',
      event_type: eventType,
      title,
      status_badge: statusBadge,
      source_system: sourceSystem,
      next_actor: body.next_actor || body.nextActor ? String(body.next_actor || body.nextActor) : null,
      payload: body.payload && typeof body.payload === 'object' ? body.payload as Record<string, unknown> : {},
    })
    return NextResponse.json({ event }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to append timeline event')
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers'
import { appendCaseTimeline } from '@/lib/case-timeline'
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PILLARS = ['life', 'health', 'ilp', 'mpf', 'investment'] as const

export async function GET(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const rawClientId = req.nextUrl.searchParams.get('clientId')
    if (!rawClientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    const clientId = resolveClientUuid(rawClientId)
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client consent access denied' }, { status: 403 })
    }
    const supabase = getSupabaseAdmin()
    const [consentsRes, eventsRes] = await Promise.all([
      supabase.from('consents').select('*').eq('client_id', clientId).order('pillar', { ascending: true }),
      supabase.from('consent_events').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
    ])
    const failure = consentsRes.error || eventsRes.error
    if (failure) return NextResponse.json({ error: failure.message }, { status: 500 })
    const events = eventsRes.data || []
    return NextResponse.json({ consents: consentsRes.data || [], events, consent_events: events })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to load consents')
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const rawClientId = String(body.clientId || body.client_id || '')
    const pillar = String(body.pillar || '')
    if (!rawClientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    const clientId = resolveClientUuid(rawClientId)
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client consent mutation denied' }, { status: 403 })
    }
    if (!PILLARS.includes(pillar as (typeof PILLARS)[number])) return NextResponse.json({ error: 'pillar must be life, health, ilp, mpf, or investment' }, { status: 400 })

    const toggling = body.shared_with_advisor !== undefined || body.sharedWithAdvisor !== undefined
      || body.action === 'granted' || body.action === 'withdrawn'
    const requesting = body.requestAccess === true || body.action === 'requested_by_advisor' || body.requested_by_advisor === true
    if (!toggling && !requesting) return NextResponse.json({ error: 'Provide shared_with_advisor or requestAccess' }, { status: 400 })
    if (toggling && requesting) {
      return NextResponse.json(
        { error: 'Cannot toggle consent and request advisor access in the same request' },
        { status: 400 },
      )
    }
    const surface = await resolveDemoSurface(req)
    if (toggling && surface !== 'client') {
      return NextResponse.json(
        { error: 'Forbidden: only the client surface may grant or withdraw consent' },
        { status: 403 },
      )
    }
    if (requesting && surface !== 'advisor') {
      return NextResponse.json(
        { error: 'Forbidden: only the advisor surface may request consent access' },
        { status: 403 },
      )
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: existingError } = await supabase
      .from('consents')
      .select('*')
      .eq('client_id', clientId)
      .eq('pillar', pillar)
      .maybeSingle()
    if (existingError) return NextResponse.json({ error: existingError.message }, { status: 500 })

    const now = new Date().toISOString()
    const shared = toggling
      ? body.action === 'granted'
        ? true
        : body.action === 'withdrawn'
          ? false
          : Boolean(body.shared_with_advisor ?? body.sharedWithAdvisor)
      : existing
        ? Boolean(existing.shared_with_advisor)
        : false
    const purpose = String(body.purpose || existing?.purpose || 'Holistic Annual Review & Portfolio Advisory')
    const row = {
      client_id: clientId,
      pillar,
      shared_with_advisor: shared,
      purpose,
      version: existing ? Number(existing.version || 1) + (toggling ? 1 : 0) : 1,
      // Client grant clears pending advisor request; advisor request never flips shared_with_advisor
      access_requested_at: requesting
        ? now
        : toggling && shared
          ? null
          : existing?.access_requested_at ?? null,
      updated_at: now,
    }
    const { data: consent, error: upsertError } = await supabase
      .from('consents')
      .upsert(row, { onConflict: 'client_id,pillar' })
      .select('*')
      .single()
    if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 })

    const consentEvents = []
    if (toggling) {
      const action = shared ? 'granted' : 'withdrawn'
      const { data, error } = await supabase.from('consent_events').insert({
        client_id: clientId,
        pillar,
        action,
        actor_role: 'Client',
        purpose,
      }).select('*').single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      consentEvents.push(data)
    }
    if (requesting) {
      const { data, error } = await supabase.from('consent_events').insert({
        client_id: clientId,
        pillar,
        action: 'requested_by_advisor',
        actor_role: 'Advisor',
        purpose,
      }).select('*').single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      consentEvents.push(data)
    }

    const { data: caseRows } = await supabase.from('cases').select('id').eq('client_id', clientId).order('updated_at', { ascending: false }).limit(1)
    const caseId = (caseRows || [])[0]?.id as string | undefined
    const timeline = []
    if (toggling) {
      timeline.push(await appendCaseTimeline({
        case_id: caseId,
        client_id: clientId,
        pillar: 'consent',
        actor_role: 'Client',
        event_type: shared ? 'consent_granted' : 'consent_withdrawn',
        title: shared ? `${pillar.toUpperCase()} sharing granted` : `${pillar.toUpperCase()} sharing withdrawn`,
        status_badge: 'Fact',
        source_system: 'Consent Centre',
        next_actor: shared ? 'Advisor' : 'Client',
        payload: { pillar, shared_with_advisor: shared },
      }))
    }
    if (requesting) {
      timeline.push(await appendCaseTimeline({
        case_id: caseId,
        client_id: clientId,
        pillar: 'consent',
        actor_role: 'Advisor',
        event_type: 'consent_access_requested',
        title: `Purpose-based access requested for ${pillar.toUpperCase()}`,
        status_badge: 'Awaiting confirmation',
        source_system: 'Consent Centre',
        next_actor: 'Client',
        payload: { pillar, access_requested_at: now },
      }))
    }

    return NextResponse.json({ consent, consent_events: consentEvents, timeline })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to update consent')
  }
}

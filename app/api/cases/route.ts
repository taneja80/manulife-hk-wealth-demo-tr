import { NextRequest, NextResponse } from 'next/server'
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers'
import { appendCaseTimeline } from '@/lib/case-timeline'
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveCanonicalClientIdentifiers,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type CaseAction = 'confirm_fact_find' | 'acknowledge_review' | 'renew_risk_profile' | 'bump_plan_version'

type CaseRow = {
  id: string
  client_id: string
  plan_version: number
  status: string
  fact_find_snapshot: Record<string, unknown>
  risk_profile_expires_at: string | null
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function normalizeAction(raw: string): CaseAction | null {
  if (raw === 'confirm_fact_find') return 'confirm_fact_find'
  if (raw === 'acknowledge_review' || raw === 'acknowledge_annual_review') return 'acknowledge_review'
  if (raw === 'renew_risk_profile') return 'renew_risk_profile'
  if (raw === 'bump_plan_version') return 'bump_plan_version'
  return null
}

function actionsFromBody(body: Record<string, unknown>): CaseAction[] {
  const actions: CaseAction[] = []
  const named = normalizeAction(String(body.action || ''))
  if (named) actions.push(named)
  if (body.confirmFactFind === true || body.confirm_fact_find === true) actions.push('confirm_fact_find')
  if (
    body.acknowledgeAnnualReview === true
    || body.acknowledge_annual_review === true
    || body.acknowledge_review === true
    || body.acknowledgeReview === true
  ) {
    actions.push('acknowledge_review')
  }
  if (body.renewRiskProfile === true || body.renew_risk_profile === true) actions.push('renew_risk_profile')
  if (body.bumpPlanVersion === true || body.bump_plan_version === true) actions.push('bump_plan_version')
  return [...new Set(actions)]
}

function confirmedSnapshot(existing: Record<string, unknown>, incoming: unknown) {
  const source = incoming && typeof incoming === 'object' ? incoming as Record<string, unknown> : existing
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      next[key] = { ...(value as Record<string, unknown>), verified: true }
    } else {
      next[key] = value
    }
  }
  return next
}

export async function GET(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const rawClientId = req.nextUrl.searchParams.get('clientId')
    const clientId = rawClientId ? resolveClientUuid(rawClientId) : null
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (clientId && !isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client case access denied' }, { status: 403 })
    }

    const supabase = getSupabaseAdmin()
    let query = supabase.from('cases').select('*').order('updated_at', { ascending: false })
    if (clientId) {
      query = query.eq('client_id', clientId)
    } else if (!localBypass && session?.role === 'client') {
      if (!session.clientId) {
        return NextResponse.json({ error: 'Forbidden: client session is not bound to a client' }, { status: 403 })
      }
      const canonicalIds = Array.from(resolveCanonicalClientIdentifiers(session.clientId))
      const uuidIds = canonicalIds.filter((id) => UUID_RE.test(id))
      if (uuidIds.length === 1) {
        query = query.eq('client_id', uuidIds[0])
      } else if (uuidIds.length > 1) {
        query = query.in('client_id', uuidIds)
      } else {
        query = query.eq('client_id', session.clientId)
      }
    }

    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const rows = (data || []) as Array<Record<string, unknown>>
    const scoped =
      !localBypass && session?.role === 'client'
        ? rows.filter((row) => isClientAuthorizedForId(session, String(row.client_id || ''), false))
        : rows
    return NextResponse.json({ cases: scoped })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to load cases')
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const caseId = String(body.id || body.caseId || body.case_id || '')
    const rawClientId = String(body.clientId || body.client_id || '')
    const clientId = rawClientId ? resolveClientUuid(rawClientId) : ''
    const actions = actionsFromBody(body)
    if (!caseId && !clientId) return NextResponse.json({ error: 'case id or clientId is required' }, { status: 400 })
    if (actions.length === 0) return NextResponse.json({ error: 'No case action supplied' }, { status: 400 })

    const supabase = getSupabaseAdmin()
    let lookup = supabase.from('cases').select('*')
    lookup = caseId ? lookup.eq('id', caseId) : lookup.eq('client_id', clientId)
    const { data: found, error: findError } = await lookup.order('updated_at', { ascending: false }).limit(1)
    if (findError) return NextResponse.json({ error: findError.message }, { status: 500 })
    const current = ((found || []) as CaseRow[])[0]
    if (!current) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, current.client_id, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client case update denied' }, { status: 403 })
    }
    const surface = await resolveDemoSurface(req)
    const actorRole = surface === 'advisor' ? 'Advisor' : 'Client'
    if (actions.includes('bump_plan_version') && surface !== 'advisor') {
      return NextResponse.json({ error: 'Forbidden: plan version publishing is advisor-only' }, { status: 403 })
    }

    const now = new Date().toISOString()
    const patch: Record<string, unknown> = { updated_at: now }
    const events: Array<Parameters<typeof appendCaseTimeline>[0]> = []

    if (actions.includes('confirm_fact_find')) {
      const snapshot = confirmedSnapshot(
        current.fact_find_snapshot || {},
        body.factFindSnapshot ?? body.fact_find_snapshot,
      )
      patch.fact_find_confirmed_at = now
      patch.fact_find_snapshot = snapshot
      if (current.status === 'Review Due') patch.status = 'In Progress'
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'all',
        actor_role: actorRole,
        event_type: 'fact_find_confirmed',
        title: 'Client confirmed fact-find chips',
        status_badge: 'Fact',
        source_system: 'One Manulife Case Orchestrator',
        next_actor: 'Advisor: Continue the annual review',
        payload: { factFindSnapshot: snapshot },
      })
    }

    if (actions.includes('acknowledge_review')) {
      patch.annual_review_acknowledged = true
      patch.annual_review_acknowledged_at = now
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'all',
        actor_role: actorRole,
        event_type: 'annual_review_acknowledged',
        title: 'Annual review acknowledged — acknowledgement is not a product order',
        status_badge: 'Fact',
        source_system: 'One Manulife Case Orchestrator',
        next_actor: 'Advisor',
        payload: {
          acknowledgedAt: now,
          note: 'Acknowledgement records discussion of the holistic review only. It is not a product order or fund switch.',
        },
      })
    }

    if (actions.includes('renew_risk_profile')) {
      const expires = new Date()
      expires.setUTCDate(expires.getUTCDate() + 365)
      const riskProfile = String(body.riskProfile || body.risk_profile || '')
      patch.risk_profile_expires_at = expires.toISOString()
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'investment',
        actor_role: actorRole,
        event_type: 'risk_profile_renewed',
        title: 'Risk profile renewed — recommendations unlocked',
        status_badge: 'Fact',
        source_system: 'GWAM Suitability Registry',
        next_actor: 'Advisor: Continue portfolio recommendations',
        payload: { expiresAt: expires.toISOString(), ...(riskProfile ? { riskProfile } : {}) },
      })
      if (riskProfile) {
        const { error: profileError } = await supabase.from('clients').update({ risk_profile: riskProfile }).eq('id', current.client_id)
        if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 })
      }
    }

    if (actions.includes('bump_plan_version')) {
      const requested = Number(body.plan_version ?? body.planVersion)
      const nextVersion = Number.isFinite(requested) && requested > 0
        ? requested
        : Number(current.plan_version || 1) + 1
      patch.plan_version = nextVersion
      patch.status = 'Plan Published'
      patch.annual_review_acknowledged = false
      patch.annual_review_acknowledged_at = null
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'all',
        actor_role: actorRole,
        event_type: 'plan_version_bumped',
        title: String(body.summary || `Plan version published as v${nextVersion}`),
        status_badge: 'Recommendation',
        source_system: 'One Manulife Case Orchestrator',
        next_actor: 'Client: Review & e-sign Approvals Inbox',
        payload: { planVersion: nextVersion },
      })
    }

    const { data: updated, error: updateError } = await supabase.from('cases').update(patch).eq('id', current.id).select('*').single()
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })
    const timeline = []
    for (const event of events) timeline.push(await appendCaseTimeline(event))
    return NextResponse.json({ case: updated, timeline })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to update case')
  }
}

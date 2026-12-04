import { NextRequest, NextResponse } from 'next/server'
import { appendCaseTimeline } from '@/lib/case-timeline'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type CaseAction = 'confirm_fact_find' | 'acknowledge_annual_review' | 'renew_risk_profile' | 'bump_plan_version'

type CaseRow = {
  id: string
  client_id: string
  plan_version: number
  status: string
  fact_find_snapshot: Record<string, unknown>
  risk_profile_expires_at: string | null
}

function apiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
}

function actionsFromBody(body: Record<string, unknown>): CaseAction[] {
  const actions: CaseAction[] = []
  const named = String(body.action || '')
  if (named === 'confirm_fact_find' || named === 'acknowledge_annual_review' || named === 'renew_risk_profile' || named === 'bump_plan_version') {
    actions.push(named)
  }
  if (body.confirmFactFind === true || body.confirm_fact_find === true) actions.push('confirm_fact_find')
  if (body.acknowledgeAnnualReview === true || body.acknowledge_annual_review === true) actions.push('acknowledge_annual_review')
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
    const clientId = req.nextUrl.searchParams.get('clientId')
    const supabase = getSupabaseAdmin()
    let query = supabase.from('cases').select('*').order('updated_at', { ascending: false })
    if (clientId) query = query.eq('client_id', clientId)
    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ cases: data || [] })
  } catch (error) {
    return apiError(error, 'Unable to load cases')
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json() as Record<string, unknown>
    const caseId = String(body.id || body.caseId || body.case_id || '')
    const clientId = String(body.clientId || body.client_id || '')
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
        actor_role: 'Client',
        event_type: 'fact_find_confirmed',
        title: 'Client confirmed fact-find chips',
        status_badge: 'Fact',
        source_system: 'One Manulife Case Orchestrator',
        next_actor: 'Advisor: Continue the annual review',
        payload: { factFindSnapshot: snapshot },
      })
    }

    if (actions.includes('acknowledge_annual_review')) {
      patch.annual_review_acknowledged = true
      patch.annual_review_acknowledged_at = now
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'all',
        actor_role: 'Client',
        event_type: 'annual_review_acknowledged',
        title: 'Annual review acknowledged',
        status_badge: 'Fact',
        source_system: 'One Manulife Case Orchestrator',
        next_actor: 'Advisor',
        payload: { acknowledgedAt: now },
      })
    }

    if (actions.includes('renew_risk_profile')) {
      const expires = new Date()
      expires.setUTCFullYear(expires.getUTCFullYear() + 1)
      const riskProfile = String(body.riskProfile || body.risk_profile || '')
      patch.risk_profile_expires_at = expires.toISOString()
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'investment',
        actor_role: 'Client',
        event_type: 'risk_profile_renewed',
        title: 'Risk profile renewed — recommendations unblocked',
        status_badge: 'Fact',
        source_system: 'GWAM Suitability Registry',
        next_actor: 'Advisor',
        payload: { expiresAt: expires.toISOString(), ...(riskProfile ? { riskProfile } : {}) },
      })
      if (riskProfile) {
        const { error: profileError } = await supabase.from('clients').update({ risk_profile: riskProfile }).eq('id', current.client_id)
        if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 })
      }
    }

    if (actions.includes('bump_plan_version')) {
      const nextVersion = Number(current.plan_version || 1) + 1
      patch.plan_version = nextVersion
      events.push({
        case_id: current.id,
        client_id: current.client_id,
        pillar: 'all',
        actor_role: String(body.actorRole || body.actor_role || 'Advisor'),
        event_type: 'plan_version_bumped',
        title: `Plan version advanced to v${nextVersion}`,
        status_badge: 'Recommendation',
        source_system: 'One Manulife Case Orchestrator',
        next_actor: 'Client',
        payload: { planVersion: nextVersion },
      })
    }

    const { data: updated, error: updateError } = await supabase.from('cases').update(patch).eq('id', current.id).select('*').single()
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })
    const timeline = []
    for (const event of events) timeline.push(await appendCaseTimeline(event))
    return NextResponse.json({ case: updated, timeline })
  } catch (error) {
    return apiError(error, 'Unable to update case')
  }
}

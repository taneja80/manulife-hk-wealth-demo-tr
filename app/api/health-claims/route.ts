import { NextRequest, NextResponse } from 'next/server'
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers'
import { appendCaseTimeline } from '@/lib/case-timeline'
import {
  getDemoSession,
  hasClientPrivateAccess,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { advisorHealthClaimSummary } from '@/lib/health-claim-privacy'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function summaryResponse(rows: Array<{ status: string; allow_status_flag_for_advisor: boolean }>) {
  return NextResponse.json(advisorHealthClaimSummary(rows))
}

function generateClaimRef() {
  const suffix = String(Math.floor(10000 + Math.random() * 90000))
  return `CLM-2026-${suffix}`
}

export async function GET(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const rawClientId = req.nextUrl.searchParams.get('clientId')
    if (!rawClientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    const clientId = resolveClientUuid(rawClientId)

    const surface = await resolveDemoSurface(req)
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    const privateOk = await hasClientPrivateAccess(req, clientId)
    const supabase = getSupabaseAdmin()

    // Full diagnosis / provider rows require a subject-bound client-role session — spoofing
    // x-demo-surface or requesting another clientId is rejected (IDOR & advisor isolation).
    if (surface === 'client') {
      if (privateOk) {
        const { data, error } = await supabase
          .from('health_claims')
          .select('*')
          .eq('client_id', clientId)
          .order('submitted_at', { ascending: false })
        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ claims: data || [] })
      }
      if (!localBypass && session?.role === 'client') {
        return NextResponse.json(
          { error: 'Forbidden: cross-client private health access denied' },
          { status: 403 },
        )
      }
    }

    const { data, error } = await supabase
      .from('health_claims')
      .select('status, allow_status_flag_for_advisor')
      .eq('client_id', clientId)
      .eq('allow_status_flag_for_advisor', true)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return summaryResponse(data || [])
  } catch (error) {
    return apiErrorResponse(error, 'Unable to load health claims')
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const rawClientId = String(body.clientId || body.client_id || '')
    const diagnosis = String(body.diagnosis_or_treatment_private || '')
    const provider = String(body.provider_name || '')
    const amount = Number(body.amount_hkd)
    if (!rawClientId || !diagnosis || !provider || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'client_id, diagnosis_or_treatment_private, provider_name, and positive amount_hkd are required' },
        { status: 400 },
      )
    }
    const clientId = resolveClientUuid(rawClientId)

    if ((await resolveDemoSurface(req)) !== 'client' || !(await hasClientPrivateAccess(req, clientId))) {
      return NextResponse.json(
        { error: 'Private health claims can only be submitted for the authenticated client' },
        { status: 403 },
      )
    }

    const claimRef = String(body.claim_ref || body.claimRef || '').trim() || generateClaimRef()
    const allowStatusFlag = body.allow_status_flag_for_advisor !== false
    const supabase = getSupabaseAdmin()
    const row = {
      client_id: clientId,
      claim_ref: claimRef,
      diagnosis_or_treatment_private: diagnosis,
      provider_name: provider,
      amount_hkd: amount,
      status: String(body.status || 'In Review'),
      allow_status_flag_for_advisor: allowStatusFlag,
      is_seed_data: false,
      submitted_at: new Date().toISOString(),
    }
    const { data, error } = await supabase.from('health_claims').insert(row).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (allowStatusFlag) {
      const { data: caseRows } = await supabase
        .from('cases')
        .select('id')
        .eq('client_id', clientId)
        .order('updated_at', { ascending: false })
        .limit(1)
      const caseId = (caseRows || [])[0]?.id as string | undefined
      await appendCaseTimeline({
        case_id: caseId,
        client_id: clientId,
        pillar: 'health',
        actor_role: 'Client',
        event_type: 'health_service_request_open',
        title: 'Health service request open (details private to client)',
        status_badge: 'Private',
        source_system: 'LifeCo Health & Claims',
        next_actor: 'LifeCo Health',
        payload: { claim_ref: claimRef, status_flag_only: true },
      })
    }

    return NextResponse.json({ claim: data }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to record health claim')
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { apiErrorResponse, readJsonBody, verifyCaseBelongsToClient } from '@/lib/api-helpers'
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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const emptyImpact = { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: 0, monthlyIncomeBoostHkd: 0 }
const ADVISOR_ONLY_PROPOSAL_STATUSES = new Set([
  'Sent',
  'Advisor Signed-Off',
  'Approved',
  'Approved for Execution',
  'Supervisor Approved',
  'With Provider: Awaiting confirmation',
  'Confirmed',
  'Ops Exception',
])

function applyClientIdFilter<
  T extends { eq: (col: string, val: string) => T; in: (col: string, vals: string[]) => T },
>(query: T, idOrSlug: string): T {
  const canonicalIds = Array.from(resolveCanonicalClientIdentifiers(idOrSlug))
  const uuidIds = canonicalIds.filter((id) => UUID_RE.test(id))
  if (uuidIds.length === 1) return query.eq('client_id', uuidIds[0])
  if (uuidIds.length > 1) return query.in('client_id', uuidIds)
  return query.eq('client_id', idOrSlug)
}

async function boostClientDraft(clientId: string, initiatedBy: string) {
  if (initiatedBy !== 'Client') return
  const supabase = getSupabaseAdmin()
  await supabase.from('clients').update({ digital_intent_score: 96 }).eq('id', clientId)
}

export async function GET(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    const surface = await resolveDemoSurface(req)
    const clientId = req.nextUrl.searchParams.get('clientId')
    if (clientId && !isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client proposals access denied' }, { status: 403 })
    }
    if (!clientId && !localBypass && session?.role === 'client' && !session.clientId) {
      return NextResponse.json({ error: 'Forbidden: client session unbound' }, { status: 403 })
    }

    const supabase = getSupabaseAdmin()
    let query = supabase.from('proposals').select('*').order('updated_at', { ascending: false })
    if (clientId) {
      query = applyClientIdFilter(query, clientId)
    } else if (!localBypass && session?.role === 'client' && session.clientId) {
      query = applyClientIdFilter(query, session.clientId)
    }
    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const rows = (data || []).filter((p) => {
      if (!isClientAuthorizedForId(session, String((p as { client_id?: string }).client_id || ''), localBypass)) {
        return false
      }
      if (surface === 'client') {
        const rec = p as { status?: string; rail_status?: string; initiated_by?: string }
        const effectiveStatus = rec.rail_status || rec.status || 'Draft'
        if (effectiveStatus === 'Draft' && rec.initiated_by === 'Advisor') return false
      }
      return true
    })
    return NextResponse.json({ proposals: rows })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to load proposals')
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const rawClientId = String(body.client_id || '').trim()
    if (!rawClientId || !body.title) return NextResponse.json({ error: 'client_id and title are required' }, { status: 400 })
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, rawClientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client proposal creation denied' }, { status: 403 })
    }
    const clientId = resolveClientUuid(rawClientId)
    const surface = await resolveDemoSurface(req)
    const isAdvisor = surface === 'advisor'

    const requestedStatus = body.status ? String(body.status) : 'Draft'
    const requestedRailStatus =
      body.rail_status !== undefined || body.railStatus !== undefined
        ? String(body.rail_status ?? body.railStatus)
        : undefined

    if (!isAdvisor) {
      if (
        ADVISOR_ONLY_PROPOSAL_STATUSES.has(requestedStatus) ||
        (requestedRailStatus !== undefined && ADVISOR_ONLY_PROPOSAL_STATUSES.has(requestedRailStatus))
      ) {
        return NextResponse.json(
          { error: 'Forbidden: advisor privileges required for this proposal status' },
          { status: 403 },
        )
      }
    }

    const initiatedBy = isAdvisor
      ? body.initiated_by === 'Client' ? 'Client' : 'Advisor'
      : 'Client'
    const supabase = getSupabaseAdmin()
    const rawCaseId = body.case_id ?? body.caseId
    const normalizedCaseId =
      rawCaseId !== undefined && rawCaseId !== null ? String(rawCaseId).trim() : ''
    if (normalizedCaseId) {
      const caseBlock = await verifyCaseBelongsToClient(
        supabase,
        normalizedCaseId,
        clientId,
      )
      if (caseBlock) return caseBlock
    }
    const row: Record<string, unknown> = {
      id: crypto.randomUUID(),
      client_id: clientId,
      title: String(body.title),
      initiated_by: initiatedBy,
      status: isAdvisor ? requestedStatus : 'Draft',
      recommended_actions: body.recommended_actions || [],
      projected_impact: body.projected_impact || emptyImpact,
      advisor_suitability_rationale: isAdvisor
        ? body.advisor_suitability_rationale || 'Advisor suitability sign-off is still required. No transaction is executed by this draft.'
        : 'Client draft submitted for advisor suitability review. No transaction is executed by this draft.',
      pdf_email_draft: body.pdf_email_draft || '',
      is_seed_data: false,
      updated_at: new Date().toISOString(),
    }
    if (normalizedCaseId) {
      row.case_id = normalizedCaseId
    } else if (rawCaseId === null) {
      row.case_id = null
    }
    if (body.plan_version !== undefined || body.planVersion !== undefined) {
      const parsedVer = Number(body.plan_version ?? body.planVersion)
      if (Number.isFinite(parsedVer) && parsedVer >= 1) {
        row.plan_version = Math.round(parsedVer)
      }
    }
    if (body.pillar !== undefined) row.pillar = body.pillar
    if (requestedRailStatus !== undefined) {
      row.rail_status = isAdvisor ? requestedRailStatus : 'Draft'
    }
    if (body.external_rail_name !== undefined || body.externalRailName !== undefined) {
      row.external_rail_name = body.external_rail_name ?? body.externalRailName
    }
    if (body.no_change_baseline !== undefined || body.noChangeBaseline !== undefined) {
      row.no_change_baseline = body.no_change_baseline ?? body.noChangeBaseline
    }
    if (body.custom_cover_note !== undefined || body.customCoverNote !== undefined) {
      row.custom_cover_note = body.custom_cover_note ?? body.customCoverNote
    }
    if (body.delivery_channels !== undefined || body.deliveryChannels !== undefined) {
      row.delivery_channels = body.delivery_channels ?? body.deliveryChannels
    }
    if (body.gl27_mode !== undefined || body.gl27Mode !== undefined) {
      row.gl27_mode = body.gl27_mode ?? body.gl27Mode
    }
    const { error } = await supabase.from('proposals').insert(row)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    await boostClientDraft(clientId, initiatedBy)
    return NextResponse.json({ proposal: row }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to create proposal')
  }
}

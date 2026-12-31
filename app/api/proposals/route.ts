import { NextRequest, NextResponse } from 'next/server'
import { deterministicUuid } from '@/data/ids'
import { apiErrorResponse, readJsonBody, verifyCaseBelongsToClient } from '@/lib/api-helpers'
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveCanonicalClientIdentifiers,
} from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const emptyImpact = { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: 0, monthlyIncomeBoostHkd: 0 }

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
    const clientId = req.nextUrl.searchParams.get('clientId')
    if (clientId && !isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client proposals access denied' }, { status: 403 })
    }
    if (!clientId && !localBypass && session?.role === 'client' && !session.clientId) {
      return NextResponse.json({ error: 'Forbidden: client session unbound' }, { status: 403 })
    }

    const supabase = getSupabaseAdmin()
    let query = supabase.from('proposals').select('*, proposal_comments(*)').order('updated_at', { ascending: false })
    if (clientId) {
      query = applyClientIdFilter(query, clientId)
    } else if (!localBypass && session?.role === 'client' && session.clientId) {
      query = applyClientIdFilter(query, session.clientId)
    }
    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const rows = (data || []).filter((p) =>
      isClientAuthorizedForId(session, String((p as { client_id?: string }).client_id || ''), localBypass),
    )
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
    if (!body.client_id || !body.title) return NextResponse.json({ error: 'client_id and title are required' }, { status: 400 })
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, String(body.client_id), localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client proposal creation denied' }, { status: 403 })
    }
    const initiatedBy = body.initiated_by === 'Client' ? 'Client' : 'Advisor'
    const supabase = getSupabaseAdmin()
    const rawCaseId = body.case_id ?? body.caseId
    const normalizedCaseId =
      rawCaseId !== undefined && rawCaseId !== null ? String(rawCaseId).trim() : ''
    if (normalizedCaseId) {
      const caseBlock = await verifyCaseBelongsToClient(
        supabase,
        normalizedCaseId,
        String(body.client_id),
      )
      if (caseBlock) return caseBlock
    }
    const row: Record<string, unknown> = {
      id: deterministicUuid(`proposal:${body.client_id}:${Date.now()}`),
      client_id: body.client_id,
      title: String(body.title),
      initiated_by: initiatedBy,
      status: body.status || 'Draft',
      recommended_actions: body.recommended_actions || [],
      projected_impact: body.projected_impact || emptyImpact,
      advisor_suitability_rationale: body.advisor_suitability_rationale || 'Advisor suitability sign-off is still required. No transaction is executed by this draft.',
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
      row.plan_version = Number(body.plan_version ?? body.planVersion)
    }
    if (body.pillar !== undefined) row.pillar = body.pillar
    if (body.rail_status !== undefined || body.railStatus !== undefined) {
      row.rail_status = body.rail_status ?? body.railStatus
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
    await boostClientDraft(String(row.client_id), initiatedBy)
    const comment =
      body.comment && typeof body.comment === 'object' && !Array.isArray(body.comment)
        ? (body.comment as { message?: unknown; author_role?: unknown })
        : null
    if (comment?.message) {
      await supabase.from('proposal_comments').insert({
        proposal_id: row.id,
        author_role: comment.author_role || initiatedBy,
        message: String(comment.message),
      })
    }
    return NextResponse.json({ proposal: row }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to create proposal')
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    if (!body.id) return NextResponse.json({ error: 'Proposal id is required' }, { status: 400 })
    const supabase = getSupabaseAdmin()
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    const { data: existingProposal, error: lookupError } = await supabase
      .from('proposals')
      .select('id, client_id')
      .eq('id', body.id)
      .maybeSingle()
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 })
    if (!existingProposal) return NextResponse.json({ error: 'Proposal not found' }, { status: 404 })
    if (!isClientAuthorizedForId(session, String(existingProposal.client_id), localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client proposal update denied' }, { status: 403 })
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    for (const key of ['title', 'status', 'initiated_by', 'recommended_actions', 'projected_impact', 'advisor_suitability_rationale', 'pdf_email_draft'] as const) {
      if (body[key] !== undefined) patch[key] = body[key]
    }
    const { data, error } = await supabase.from('proposals').update(patch).eq('id', body.id).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const initiatedBy = String(body.initiated_by || data.initiated_by || '')
    if (initiatedBy === 'Client' || body.client_draft === true) await boostClientDraft(data.client_id, 'Client')
    const comment =
      body.comment && typeof body.comment === 'object' && !Array.isArray(body.comment)
        ? (body.comment as { message?: unknown; author_role?: unknown })
        : null
    if (comment?.message) {
      await supabase.from('proposal_comments').insert({
        proposal_id: body.id,
        author_role: comment.author_role || 'Advisor',
        message: String(comment.message),
      })
    }
    return NextResponse.json({ proposal: data })
  } catch (error) {
    return apiErrorResponse(error, 'Unable to update proposal')
  }
}

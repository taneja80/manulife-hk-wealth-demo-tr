import { NextRequest, NextResponse } from 'next/server'
import { deterministicUuid } from '@/data/ids'
import { requireDemoMutationAccess } from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const emptyImpact = { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: 0, monthlyIncomeBoostHkd: 0 }

async function boostClientDraft(clientId: string, initiatedBy: string) {
  if (initiatedBy !== 'Client') return
  const supabase = getSupabaseAdmin()
  await supabase.from('clients').update({ digital_intent_score: 96 }).eq('id', clientId)
}

export async function GET(req: NextRequest) {
  try {
    const clientId = req.nextUrl.searchParams.get('clientId')
    const supabase = getSupabaseAdmin()
    let query = supabase.from('proposals').select('*, proposal_comments(*)').order('updated_at', { ascending: false })
    if (clientId) query = query.eq('client_id', clientId)
    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ proposals: data || [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load proposals'
    return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const body = await req.json()
    if (!body.client_id || !body.title) return NextResponse.json({ error: 'client_id and title are required' }, { status: 400 })
    const initiatedBy = body.initiated_by === 'Client' ? 'Client' : 'Advisor'
    const supabase = getSupabaseAdmin()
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
    if (body.case_id !== undefined || body.caseId !== undefined) row.case_id = body.case_id ?? body.caseId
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
    if (body.comment?.message) {
      await supabase.from('proposal_comments').insert({
        proposal_id: row.id,
        author_role: body.comment.author_role || initiatedBy,
        message: String(body.comment.message),
      })
    }
    return NextResponse.json({ proposal: row }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create proposal'
    return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const body = await req.json()
    if (!body.id) return NextResponse.json({ error: 'Proposal id is required' }, { status: 400 })
    const supabase = getSupabaseAdmin()
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    for (const key of ['title', 'status', 'initiated_by', 'recommended_actions', 'projected_impact', 'advisor_suitability_rationale', 'pdf_email_draft'] as const) {
      if (body[key] !== undefined) patch[key] = body[key]
    }
    const { data, error } = await supabase.from('proposals').update(patch).eq('id', body.id).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const initiatedBy = String(body.initiated_by || data.initiated_by || '')
    if (initiatedBy === 'Client' || body.client_draft === true) await boostClientDraft(data.client_id, 'Client')
    if (body.comment?.message) {
      await supabase.from('proposal_comments').insert({
        proposal_id: body.id,
        author_role: body.comment.author_role || 'Advisor',
        message: String(body.comment.message),
      })
    }
    return NextResponse.json({ proposal: data })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update proposal'
    return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { requireDemoMutationAccess, resolveDemoSurface } from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request)
    if (authBlock) return authBlock

    const surface = await resolveDemoSurface(request)
    if (surface !== 'advisor') {
      return NextResponse.json(
        { error: 'Forbidden: provider rail callbacks are advisor-only in this demo.' },
        { status: 403 },
      )
    }

    const body = await request.json()
    const { proposal_id, client_id, case_id, outcome, external_rail_name } = body

    if (!proposal_id || !client_id || !outcome) {
      return NextResponse.json(
        { error: 'proposal_id, client_id, and outcome ("confirmed" | "exception") are required' },
        { status: 400 },
      )
    }

    if (outcome !== 'confirmed' && outcome !== 'exception') {
      return NextResponse.json({ error: 'Invalid outcome' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: proposal, error: proposalError } = await supabase
      .from('proposals')
      .select('id, client_id')
      .eq('id', proposal_id)
      .maybeSingle()
    if (proposalError) throw proposalError
    if (!proposal || proposal.client_id !== client_id) {
      return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 })
    }

    const railName = external_rail_name || 'LifeCo ILAS Policy Admin'

    if (outcome === 'confirmed') {
      const { error } = await supabase
        .from('proposals')
        .update({ rail_status: 'Confirmed', status: 'Approved' })
        .eq('id', proposal_id)
        .eq('client_id', client_id)
      if (error) throw error

      await supabase.from('case_timeline_events').insert({
        case_id: case_id || null,
        client_id,
        pillar: 'ilp',
        actor_role: 'Provider Rail',
        event_type: 'rail_confirmed',
        title: `Confirmed by ${railName}: Instruction settled and policy records updated`,
        status_badge: 'Confirmed',
        source_system: railName,
        next_actor: 'None — Completed (Documents archived in vault)',
        payload: { proposal_id, outcome: 'confirmed' },
        is_seed_data: false,
      })

      return NextResponse.json({ ok: true, rail_status: 'Confirmed' })
    }

    const { error } = await supabase
      .from('proposals')
      .update({ rail_status: 'Ops Exception' })
      .eq('id', proposal_id)
      .eq('client_id', client_id)
    if (error) throw error

    await supabase.from('case_timeline_events').insert({
      case_id: case_id || null,
      client_id,
      pillar: 'ilp',
      actor_role: 'Ops',
      event_type: 'rail_ops_exception',
      title: `Exception from ${railName}: Unit cut-off / mandate verification required — routed to Ops queue (no blind retry)`,
      status_badge: 'Ops Exception',
      source_system: `${railName} · Service & Ops`,
      next_actor: 'Ops Team: Execute recovery runbook & notify advisor',
      payload: { proposal_id, outcome: 'exception', blindRetryAllowed: false },
      is_seed_data: false,
    })

    return NextResponse.json({ ok: true, rail_status: 'Ops Exception' })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Callback processing error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

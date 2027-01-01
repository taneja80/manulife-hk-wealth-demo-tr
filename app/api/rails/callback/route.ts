import { NextRequest, NextResponse } from 'next/server'
import { apiErrorResponse, readJsonBody, verifyCaseBelongsToClient } from '@/lib/api-helpers'
import { requireDemoMutationAccess, resolveClientUuid, resolveDemoSurface } from '@/lib/demo-auth'
import { computeConfirmedPortfolioShift } from '@/lib/quant/confirmOutcome'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { Goal, Holding } from '@/lib/types'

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

    const parsed = await readJsonBody<{
      proposal_id?: string
      client_id?: string
      case_id?: string | null
      outcome?: string
      external_rail_name?: string
    }>(request)
    if (!parsed.ok) return parsed.response
    const { proposal_id, client_id: rawClientId, case_id, outcome, external_rail_name } = parsed.data

    if (!proposal_id || !rawClientId || !outcome) {
      return NextResponse.json(
        { error: 'proposal_id, client_id, and outcome ("confirmed" | "exception") are required' },
        { status: 400 },
      )
    }
    const client_id = resolveClientUuid(rawClientId)

    if (outcome !== 'confirmed' && outcome !== 'exception') {
      return NextResponse.json({ error: 'Invalid outcome' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const normalizedCaseId = typeof case_id === 'string' ? case_id.trim() : ''
    if (normalizedCaseId) {
      const caseBlock = await verifyCaseBelongsToClient(supabase, normalizedCaseId, client_id)
      if (caseBlock) return caseBlock
    }

    const { data: proposal, error: proposalError } = await supabase
      .from('proposals')
      .select('id, client_id, title, pillar, rail_status, recommended_actions, no_change_baseline')
      .eq('id', proposal_id)
      .maybeSingle()
    if (proposalError) throw proposalError
    if (!proposal || proposal.client_id !== client_id) {
      return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 })
    }
    if (
      proposal.rail_status !== 'With Provider: Awaiting confirmation' &&
      proposal.rail_status !== 'Ops Exception'
    ) {
      return NextResponse.json(
        { error: 'Callback rejected: proposal is not awaiting provider confirmation' },
        { status: 409 },
      )
    }

    const railName = external_rail_name || 'LifeCo ILAS Policy Admin'
    const nowIso = new Date().toISOString()

    if (outcome === 'confirmed') {
      const [holdingsRes, goalsRes] = await Promise.all([
        supabase.from('holdings').select('*').eq('client_id', client_id),
        supabase.from('goals').select('*').eq('client_id', client_id),
      ])
      if (holdingsRes.error) throw holdingsRes.error
      if (goalsRes.error) throw goalsRes.error

      const existingHoldingIds = ((holdingsRes.data || []) as Holding[]).map((h) => h.id)
      const shift = computeConfirmedPortfolioShift({
        proposal: proposal as {
          id: string
          title: string
          pillar?: string | null
          recommended_actions?: Array<{ actionType: string; description: string; amountHkd: number }>
          no_change_baseline?: Record<string, number | string> | null
        },
        clientId: client_id,
        currentHoldings: (holdingsRes.data || []) as Holding[],
        currentGoals: (goalsRes.data || []) as Goal[],
        confirmedAtIso: nowIso,
      })

      if (shift.outcome.changesApplied.length > 0) {
        if (shift.nextHoldings.length > 0) {
          const holdingRows = shift.nextHoldings.map((h) => ({
            id: h.id,
            client_id,
            category: h.category,
            product_name: h.product_name,
            currency: h.currency || 'HKD',
            market_value_hkd: Number(h.market_value_hkd),
            cost_basis_hkd: Number(h.cost_basis_hkd),
            annual_fee_pct: Number(h.annual_fee_pct),
            asset_class: h.asset_class,
            maturity_date: h.maturity_date ?? null,
            pillar: h.pillar ?? 'investment',
            source_system: h.source_system ?? railName,
            as_of_at: h.as_of_at ?? nowIso,
            future_premium_allocation_pct: h.future_premium_allocation_pct ?? null,
          }))
          const { error: upsertHoldingsErr } = await supabase
            .from('holdings')
            .upsert(holdingRows, { onConflict: 'id' })
          if (upsertHoldingsErr) throw upsertHoldingsErr
        }

        const nextHoldingIds = new Set(shift.nextHoldings.map((h) => h.id))
        const obsoleteIds = existingHoldingIds.filter((id) => !nextHoldingIds.has(id))
        if (obsoleteIds.length > 0) {
          const { error: delHoldingsErr } = await supabase
            .from('holdings')
            .delete()
            .eq('client_id', client_id)
            .in('id', obsoleteIds)
          if (delHoldingsErr) throw delHoldingsErr
        }

        for (const g of shift.nextGoals) {
          const { error: gErr } = await supabase
            .from('goals')
            .update({
              monthly_contribution_hkd: Number(g.monthly_contribution_hkd),
              current_allocated_hkd: Number(g.current_allocated_hkd),
            })
            .eq('id', g.id)
            .eq('client_id', client_id)
          if (gErr) throw gErr
        }
      }

      const { error } = await supabase
        .from('proposals')
        .update({ rail_status: 'Confirmed', status: 'Approved', updated_at: nowIso })
        .eq('id', proposal_id)
        .eq('client_id', client_id)
      if (error) throw error

      if (normalizedCaseId) {
        const { error: caseErr } = await supabase
          .from('cases')
          .update({ status: 'Completed', updated_at: nowIso })
          .eq('id', normalizedCaseId)
          .eq('client_id', client_id)
        if (caseErr) throw caseErr
      }

      const { error: tlErr } = await supabase.from('case_timeline_events').insert({
        case_id: normalizedCaseId || null,
        client_id,
        pillar: proposal.pillar || 'ilp',
        actor_role: 'Provider Rail',
        event_type: 'rail_confirmed',
        title: `Confirmed by ${railName}: ${shift.outcome.headlineDelta}`,
        status_badge: 'Confirmed',
        source_system: railName,
        next_actor: 'None — Completed (Holdings & goals refreshed)',
        payload: { proposal_id, outcome: 'confirmed', confirmedOutcome: shift.outcome },
        is_seed_data: false,
      })
      if (tlErr) throw tlErr

      return NextResponse.json({
        ok: true,
        rail_status: 'Confirmed',
        confirmedOutcome: shift.outcome,
      })
    }

    const { error } = await supabase
      .from('proposals')
      .update({ rail_status: 'Ops Exception' })
      .eq('id', proposal_id)
      .eq('client_id', client_id)
    if (error) throw error

    const { error: tlErr } = await supabase.from('case_timeline_events').insert({
      case_id: normalizedCaseId || null,
      client_id,
      pillar: proposal.pillar || 'ilp',
      actor_role: 'Ops',
      event_type: 'rail_ops_exception',
      title: `Exception from ${railName}: Unit cut-off / mandate verification required — routed to Ops queue (no blind retry)`,
      status_badge: 'Ops Exception',
      source_system: `${railName} · Service & Ops`,
      next_actor: 'Ops Team: Execute recovery runbook & notify advisor',
      payload: { proposal_id, outcome: 'exception', blindRetryAllowed: false },
      is_seed_data: false,
    })
    if (tlErr) throw tlErr

    return NextResponse.json({ ok: true, rail_status: 'Ops Exception' })
  } catch (err) {
    return apiErrorResponse(err, 'Callback processing error')
  }
}

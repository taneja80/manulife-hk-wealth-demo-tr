import { NextRequest, NextResponse } from 'next/server'
import { deterministicUuid } from '@/data/ids'
import { SEED_PERSONAS } from '@/data/seed-hk-personas'
import { KELVIN_INITIAL_CASE, KELVIN_PROPOSAL_ID, KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong'
import { apiErrorResponse } from '@/lib/api-helpers'
import { requireDemoMutationAccess, resolveDemoSurface } from '@/lib/demo-auth'
import { inferHoldingPillar, inferPolicyPillar } from '@/lib/quant/holisticSummary'
import { ensureVelocityPersonas } from '@/lib/seed/ensure-velocity-personas'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request)
    if (authBlock) return authBlock
    if ((await resolveDemoSurface(request)) !== 'advisor') {
      return NextResponse.json({ error: 'Forbidden: Reset Demo is advisor-only' }, { status: 403 })
    }

    const supabase = getSupabaseAdmin()
    const tables = ['case_timeline_events', 'health_claims', 'cases', 'proposals', 'external_policy_scans', 'clients'] as const
    for (const table of tables) {
      const { error } = await supabase.from(table).delete().eq('is_seed_data', false)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Clear ephemeral audit/event logs so repeated resets return to a clean baseline.
    for (const ephemTable of ['consent_events', 'demo_events'] as const) {
      const { error } = await supabase.from(ephemTable).delete().not('id', 'is', null)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Restore seeded advisor discussion notes — delete non-seed crm_notes only.
    const { error: notesError } = await supabase.from('crm_notes').delete().eq('is_seed_data', false)
    if (notesError) return NextResponse.json({ error: notesError.message }, { status: 500 })

    const restored = await Promise.all(
      SEED_PERSONAS.map(async (person) => {
        const { error: cErr } = await supabase
          .from('clients')
          .update({
            digital_intent_score: person.digital_intent_score,
            annual_income_hkd: person.annual_income_hkd,
            household_summary: person.household_summary ?? null,
            risk_profile: person.risk_profile,
            lapse_risk_flag: Boolean(person.lapse_risk_flag),
            days_since_last_contact: person.days_since_last_contact,
          })
          .eq('id', person.id)
        if (cErr) return { error: cErr }

        const [delH, delP, delG, delN] = await Promise.all([
          supabase.from('holdings').delete().eq('client_id', person.id),
          supabase.from('policies').delete().eq('client_id', person.id),
          supabase.from('goals').delete().eq('client_id', person.id),
          supabase.from('crm_notes').delete().eq('client_id', person.id),
        ])
        const delErr = delH.error || delP.error || delG.error || delN.error
        if (delErr) return { error: delErr }

        if (person.policies.length > 0) {
          const { error: pErr } = await supabase.from('policies').insert(
            person.policies.map((p) => {
              const pillar = inferPolicyPillar(p)
              const sourceSystem =
                pillar === 'health' ? 'LifeCo Health & Claims' : 'LifeCo Policy Admin'
              return {
                id: p.id,
                client_id: person.id,
                policy_type: p.policy_type,
                plan_name: p.plan_name,
                sum_assured_hkd: p.sum_assured_hkd,
                annual_premium_hkd: p.annual_premium_hkd,
                status: p.status || 'Active',
                tax_deductible: Boolean(p.tax_deductible),
                covered_person: p.covered_person || 'Self',
                pillar,
                source_system: sourceSystem,
                payment_mode: p.payment_mode ?? 'Autopay',
                as_of_at: new Date().toISOString(),
              }
            }),
          )
          if (pErr) return { error: pErr }
        }

        if (person.holdings.length > 0) {
          const { error: hErr } = await supabase.from('holdings').insert(
            person.holdings.map((h) => {
              const pillar = inferHoldingPillar(h)
              const sourceSystem =
                pillar === 'mpf'
                  ? 'HK Retirement / eMPF'
                  : pillar === 'ilp'
                  ? 'LifeCo ILAS Policy Admin'
                  : pillar === 'life'
                  ? 'LifeCo Policy Admin'
                  : 'GWAM iFUNDS / InvestChoice'
              return {
                id: h.id,
                client_id: person.id,
                category: h.category,
                product_name: h.product_name,
                currency: h.currency || 'HKD',
                market_value_hkd: h.market_value_hkd,
                cost_basis_hkd: h.cost_basis_hkd,
                annual_fee_pct: h.annual_fee_pct,
                asset_class: h.asset_class,
                maturity_date: h.maturity_date ?? null,
                pillar,
                source_system: sourceSystem,
                as_of_at: new Date().toISOString(),
              }
            }),
          )
          if (hErr) return { error: hErr }
        }

        if (person.goals.length > 0) {
          const { error: gErr } = await supabase.from('goals').insert(
            person.goals.map((g) => ({
              id: g.id,
              client_id: person.id,
              title: g.title,
              target_amount_hkd: g.target_amount_hkd,
              current_allocated_hkd: g.current_allocated_hkd,
              target_year: g.target_year,
              monthly_contribution_hkd: g.monthly_contribution_hkd,
            })),
          )
          if (gErr) return { error: gErr }
        }

        if (person.crm_notes.length > 0) {
          const { error: nErr } = await supabase.from('crm_notes').insert(
            person.crm_notes.map((n) => ({
              ...n,
              client_id: person.id,
              is_seed_data: true,
            })),
          )
          if (nErr) return { error: nErr }
        }

        return { error: null }
      }),
    )
    const restoreError = restored.find((result) => result.error)?.error
    if (restoreError) return NextResponse.json({ error: restoreError.message }, { status: 500 })

    // Restore Kelvin Wong baseline (holdings, goals, crm_notes, case, initial proposal & consents)
    const { error: kelvinClientError } = await supabase
      .from('clients')
      .update({
        annual_income_hkd: KELVIN_WONG_PERSONA.annual_income_hkd,
        household_summary: KELVIN_WONG_PERSONA.household_summary,
        digital_intent_score: KELVIN_WONG_PERSONA.digital_intent_score,
        risk_profile: KELVIN_WONG_PERSONA.risk_profile,
        lapse_risk_flag: Boolean(KELVIN_WONG_PERSONA.lapse_risk_flag),
        days_since_last_contact: KELVIN_WONG_PERSONA.days_since_last_contact,
      })
      .eq('id', KELVIN_WONG_PERSONA.id)
    if (kelvinClientError) return NextResponse.json({ error: kelvinClientError.message }, { status: 500 })

    const [kDelH, kDelP, kDelG, kDelN] = await Promise.all([
      supabase.from('holdings').delete().eq('client_id', KELVIN_WONG_PERSONA.id),
      supabase.from('policies').delete().eq('client_id', KELVIN_WONG_PERSONA.id),
      supabase.from('goals').delete().eq('client_id', KELVIN_WONG_PERSONA.id),
      supabase.from('crm_notes').delete().eq('client_id', KELVIN_WONG_PERSONA.id),
    ])
    const kDelErr = kDelH.error || kDelP.error || kDelG.error || kDelN.error
    if (kDelErr) return NextResponse.json({ error: kDelErr.message }, { status: 500 })

    const { error: kelvinPoliciesErr } = await supabase.from('policies').insert(
      KELVIN_WONG_PERSONA.policies.map((p, i) => ({
        id: deterministicUuid(`kelvin-policy:${i}`),
        ...p,
        ...KELVIN_WONG_PERSONA.policy_meta[i],
        client_id: KELVIN_WONG_PERSONA.id,
        as_of_at: new Date().toISOString(),
      })),
    )
    if (kelvinPoliciesErr) return NextResponse.json({ error: kelvinPoliciesErr.message }, { status: 500 })

    const { error: kelvinHoldingsErr } = await supabase.from('holdings').insert(
      KELVIN_WONG_PERSONA.holdings.map((h, i) => ({
        id: deterministicUuid(`kelvin-holding:${i}`),
        ...h,
        ...KELVIN_WONG_PERSONA.holding_meta[i],
        client_id: KELVIN_WONG_PERSONA.id,
        as_of_at: new Date().toISOString(),
      })),
    )
    if (kelvinHoldingsErr) return NextResponse.json({ error: kelvinHoldingsErr.message }, { status: 500 })

    const { error: kelvinGoalsErr } = await supabase.from('goals').insert(
      KELVIN_WONG_PERSONA.goals.map((g, i) => ({
        id: deterministicUuid(`kelvin-goal:${i}`),
        ...g,
        client_id: KELVIN_WONG_PERSONA.id,
      })),
    )
    if (kelvinGoalsErr) return NextResponse.json({ error: kelvinGoalsErr.message }, { status: 500 })

    if (KELVIN_WONG_PERSONA.crm_notes.length > 0) {
      const { error: kelvinNotesErr } = await supabase.from('crm_notes').insert(
        KELVIN_WONG_PERSONA.crm_notes.map((n, i) => ({
          id: deterministicUuid(`kelvin-note:${i}`),
          ...n,
          client_id: KELVIN_WONG_PERSONA.id,
          is_seed_data: true,
        })),
      )
      if (kelvinNotesErr) return NextResponse.json({ error: kelvinNotesErr.message }, { status: 500 })
    }

    if (KELVIN_WONG_PERSONA.initial_proposals?.[0]) {
      const kp = KELVIN_WONG_PERSONA.initial_proposals[0]
      const { error: kpErr } = await supabase.from('proposals').upsert(
        {
          ...kp,
          id: KELVIN_PROPOSAL_ID,
          client_id: KELVIN_WONG_PERSONA.id,
          case_id: KELVIN_INITIAL_CASE.id,
          plan_version: 1,
          pillar: 'ilp',
          rail_status: 'Draft',
          external_rail_name: 'LifeCo ILAS Policy Admin',
          external_rail_ref: null,
          custom_cover_note: null,
          no_change_baseline: {},
          gl27_mode: 'none',
        },
        { onConflict: 'id' },
      )
      if (kpErr) return NextResponse.json({ error: kpErr.message }, { status: 500 })
    }

    const { error: kelvinError } = await supabase.from('cases').upsert(
      { ...KELVIN_INITIAL_CASE, annual_review_acknowledged_at: null, updated_at: new Date().toISOString() },
      { onConflict: 'id' },
    )
    if (kelvinError) return NextResponse.json({ error: kelvinError.message }, { status: 500 })

    // Restore / ensure the 4 velocity personas (Catherine, Patrick, Marcus, Vivian)
    await ensureVelocityPersonas(supabase)

    // Default all consents to shared first
    const { error: shareError } = await supabase
      .from('consents')
      .update({
        shared_with_advisor: true,
        version: 1,
        expires_at: null,
        access_requested_at: null,
        updated_at: new Date().toISOString(),
      })
      .not('client_id', 'is', null)
    if (shareError) return NextResponse.json({ error: shareError.message }, { status: 500 })

    // Realism: Set 3 representative HK MPF clients (Pre-Retiree Patrick Cheung in Top-8,
    // Young Digital Chloe Tam, and Joint Household Raymond & Michelle Chan) to MPF unshared
    // so cross-entity HK PDPO / MPFA consent workflows are immediately visible & testable.
    const { data: mpfUnsharedClients, error: mpfLookupError } = await supabase
      .from('clients')
      .select('id, full_name')
      .or('full_name.ilike.%Patrick Cheung%,full_name.ilike.%Chloe Tam%,full_name.ilike.%Raymond%,full_name.ilike.%Michelle Chan%')
    if (mpfLookupError) return NextResponse.json({ error: mpfLookupError.message }, { status: 500 })

    const mpfUnsharedIds = (mpfUnsharedClients || []).map((row) => row.id as string)
    if (mpfUnsharedIds.length > 0) {
      const { error: mpfError } = await supabase
        .from('consents')
        .update({
          shared_with_advisor: false,
          version: 1,
          expires_at: null,
          access_requested_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('pillar', 'mpf')
        .in('client_id', mpfUnsharedIds)
      if (mpfError) return NextResponse.json({ error: mpfError.message }, { status: 500 })
    }

    const { count, error: countError } = await supabase
      .from('clients')
      .select('*', { count: 'exact', head: true })
    if (countError) return NextResponse.json({ error: countError.message }, { status: 500 })

    return NextResponse.json({
      status: 'reset_complete',
      clientCount: count ?? 0,
      mpfConsentPendingCount: mpfUnsharedIds.length,
    })
  } catch (error) {
    return apiErrorResponse(error, 'Reset failed')
  }
}

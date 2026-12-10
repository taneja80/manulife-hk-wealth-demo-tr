import { NextRequest, NextResponse } from 'next/server'
import { SEED_PERSONAS } from '@/data/seed-hk-personas'
import { KELVIN_INITIAL_CASE, KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong'
import { requireDemoMutationAccess, resolveDemoSurface } from '@/lib/demo-auth'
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

    // Restore seeded advisor discussion notes — delete non-seed crm_notes only.
    const { error: notesError } = await supabase.from('crm_notes').delete().eq('is_seed_data', false)
    if (notesError) return NextResponse.json({ error: notesError.message }, { status: 500 })

    const restored = await Promise.all(
      SEED_PERSONAS.map((person) =>
        supabase
          .from('clients')
          .update({
            digital_intent_score: person.digital_intent_score,
            annual_income_hkd: person.annual_income_hkd,
            household_summary: person.household_summary ?? null,
          })
          .eq('id', person.id),
      ),
    )
    const restoreError = restored.find((result) => result.error)?.error
    if (restoreError) return NextResponse.json({ error: restoreError.message }, { status: 500 })

    // Restore Kelvin Wong baseline (all 5 consents shared so 12-scene storyboard Beat 1-4 starts cleanly)
    const { error: kelvinClientError } = await supabase
      .from('clients')
      .update({
        annual_income_hkd: KELVIN_WONG_PERSONA.annual_income_hkd,
        household_summary: KELVIN_WONG_PERSONA.household_summary,
        digital_intent_score: KELVIN_WONG_PERSONA.digital_intent_score,
      })
      .eq('id', KELVIN_WONG_PERSONA.id)
    if (kelvinClientError) return NextResponse.json({ error: kelvinClientError.message }, { status: 500 })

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
      .update({ shared_with_advisor: true, access_requested_at: null, updated_at: new Date().toISOString() })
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
        .update({ shared_with_advisor: false, access_requested_at: null, updated_at: new Date().toISOString() })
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
    const message = error instanceof Error ? error.message : 'Reset failed'
    const status = message.startsWith('Missing runtime secret') ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

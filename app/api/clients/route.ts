import { NextRequest, NextResponse } from 'next/server'
import { deterministicUuid } from '@/data/ids'
import { isCohort } from '@/data/seed-hk-personas'
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { getEnrichedClient, listEnrichedClients } from '@/lib/enrich-client'
import { withFederatedView } from '@/lib/federated-view'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DEFAULT_CONSENT_PILLARS = ['life', 'health', 'ilp', 'mpf', 'investment'] as const

export async function GET(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    // Consent filtering uses auth-bound surface resolution — header alone cannot elevate to advisor.
    const surface = await resolveDemoSurface(req)
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    const id = req.nextUrl.searchParams.get('id')
    if (id) {
      if (!isClientAuthorizedForId(session, id, localBypass)) {
        return NextResponse.json({ error: 'Forbidden: cross-client access denied' }, { status: 403 })
      }
      const client = await getEnrichedClient(id)
      if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 })
      if (!isClientAuthorizedForId(session, client.id, localBypass, client.slug)) {
        return NextResponse.json({ error: 'Forbidden: cross-client access denied' }, { status: 403 })
      }
      const [view] = await withFederatedView([client], surface)
      return NextResponse.json({ client: view })
    }
    const rawClients = await listEnrichedClients()
    const visibleClients =
      !localBypass && session?.role === 'client'
        ? rawClients.filter((c) => isClientAuthorizedForId(session, c.id, false, c.slug))
        : rawClients
    const clients = await withFederatedView(visibleClients, surface)
    return NextResponse.json({ clients })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load clients'
    const status = message.startsWith('Missing runtime secret') ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const surface = await resolveDemoSurface(req)
    if (surface !== 'advisor') {
      return NextResponse.json({ error: 'Forbidden: client creation is advisor-only' }, { status: 403 })
    }

    const body = await req.json()
    const fullName = String(body.full_name || '').trim()
    if (!fullName) return NextResponse.json({ error: 'Client name is required' }, { status: 400 })
    const cohort = isCohort(String(body.cohort || '')) ? String(body.cohort) : 'cross_sell'
    const age = Number(body.age) || 45
    const income = Number(body.annual_income_hkd) || 900000
    const supabase = getSupabaseAdmin()
    const id = deterministicUuid(`live:${fullName}:${Date.now()}`)
    const { error } = await supabase.from('clients').insert({
      id,
      full_name: fullName,
      age,
      cohort,
      occupation: body.occupation || 'Live boardroom client',
      household_summary: body.household_summary || 'Created from the executive demo bar.',
      annual_income_hkd: income,
      risk_profile: body.risk_profile || 'Moderate',
      preferred_currency: body.preferred_currency || 'HKD',
      days_since_last_contact: 0,
      digital_intent_score: 20,
      lapse_risk_flag: false,
      is_seed_data: false,
    })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const openingValue = Number(body.opening_balance_hkd) || 1000000
    const holding = {
      id: deterministicUuid(`live-holding:${id}`),
      client_id: id,
      category: 'MPF',
      pillar: 'mpf',
      product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)',
      source_system: 'HK Retirement / eMPF',
      currency: 'HKD',
      market_value_hkd: openingValue,
      cost_basis_hkd: openingValue,
      annual_fee_pct: 0.72,
      asset_class: 'Money Market',
      maturity_date: null,
    }
    const { error: holdingError } = await supabase.from('holdings').insert(holding)
    if (holdingError) return NextResponse.json({ error: holdingError.message }, { status: 500 })

    const caseSuffix = id.replace(/-/g, '').slice(-4).toUpperCase()
    const caseRow = {
      id: deterministicUuid(`live-case:${id}`),
      case_number: `CASE-2026-HK-${caseSuffix}`,
      client_id: id,
      plan_version: 1,
      status: 'Review Due',
      risk_profile_expires_at: '2027-08-01T00:00:00Z',
      is_seed_data: false,
    }
    const { error: caseError } = await supabase.from('cases').insert(caseRow)
    if (caseError) return NextResponse.json({ error: caseError.message }, { status: 500 })

    const consentRows = DEFAULT_CONSENT_PILLARS.map((pillar) => ({
      client_id: id,
      pillar,
      shared_with_advisor: true,
      purpose: 'Holistic Annual Review & Cross-Line Advisory',
      version: 1,
    }))
    const { error: consentError } = await supabase.from('consents').upsert(consentRows, {
      onConflict: 'client_id,pillar',
    })
    if (consentError) return NextResponse.json({ error: consentError.message }, { status: 500 })

    const client = await getEnrichedClient(id)
    return NextResponse.json({ client }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create client'
    const status = message.startsWith('Missing runtime secret') ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

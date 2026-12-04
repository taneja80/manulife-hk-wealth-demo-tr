import { NextRequest, NextResponse } from 'next/server'
import { deterministicUuid } from '@/data/ids'
import { isCohort } from '@/data/seed-hk-personas'
import { demoSurface } from '@/lib/demo-surface'
import { getEnrichedClient, listEnrichedClients } from '@/lib/enrich-client'
import { withFederatedView } from '@/lib/federated-view'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const surface = demoSurface(req)
    const id = req.nextUrl.searchParams.get('id')
    if (id) {
      const client = await getEnrichedClient(id)
      if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 })
      const [view] = await withFederatedView([client], surface)
      return NextResponse.json({ client: view })
    }
    const clients = await withFederatedView(await listEnrichedClients(), surface)
    return NextResponse.json({ clients })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load clients'
    const status = message.startsWith('Missing runtime secret') ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(req: NextRequest) {
  try {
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
    const holding = {
      id: deterministicUuid(`live-holding:${id}`),
      client_id: id,
      category: 'Cash/Time Deposit',
      product_name: 'Opening HKD balance',
      currency: 'HKD',
      market_value_hkd: Number(body.opening_balance_hkd) || 1000000,
      cost_basis_hkd: Number(body.opening_balance_hkd) || 1000000,
      annual_fee_pct: 0,
      asset_class: 'Cash',
      maturity_date: null,
    }
    const { error: holdingError } = await supabase.from('holdings').insert(holding)
    if (holdingError) return NextResponse.json({ error: holdingError.message }, { status: 500 })
    const client = await getEnrichedClient(id)
    return NextResponse.json({ client }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create client'
    const status = message.startsWith('Missing runtime secret') ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { demoSurface } from '@/lib/demo-surface'
import { advisorHealthClaimSummary } from '@/lib/health-claim-privacy'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function apiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
}

function summaryResponse(rows: Array<{ status: string; allow_status_flag_for_advisor: boolean }>) {
  return NextResponse.json(advisorHealthClaimSummary(rows))
}

export async function GET(req: NextRequest) {
  try {
    const clientId = req.nextUrl.searchParams.get('clientId')
    if (!clientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    const surface = demoSurface(req)
    const supabase = getSupabaseAdmin()
    if (surface !== 'client') {
      const { data, error } = await supabase
        .from('health_claims')
        .select('status, allow_status_flag_for_advisor')
        .eq('client_id', clientId)
        .eq('allow_status_flag_for_advisor', true)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return summaryResponse(data || [])
    }
    const { data, error } = await supabase
      .from('health_claims')
      .select('*')
      .eq('client_id', clientId)
      .order('submitted_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ claims: data || [] })
  } catch (error) {
    return apiError(error, 'Unable to load health claims')
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Record<string, unknown>
    const clientId = String(body.clientId || body.client_id || '')
    const claimRef = String(body.claim_ref || body.claimRef || '')
    const diagnosis = String(body.diagnosis_or_treatment_private || '')
    const provider = String(body.provider_name || '')
    const amount = Number(body.amount_hkd)
    if (!clientId || !claimRef || !diagnosis || !provider || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'client_id, claim_ref, diagnosis_or_treatment_private, provider_name, and amount_hkd are required' }, { status: 400 })
    }
    const supabase = getSupabaseAdmin()
    const row = {
      client_id: clientId,
      claim_ref: claimRef,
      diagnosis_or_treatment_private: diagnosis,
      provider_name: provider,
      amount_hkd: amount,
      status: String(body.status || 'In Review'),
      allow_status_flag_for_advisor: body.allow_status_flag_for_advisor !== false,
      is_seed_data: false,
      submitted_at: new Date().toISOString(),
    }
    const { data, error } = await supabase.from('health_claims').insert(row).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (demoSurface(req) !== 'client') {
      const { data: flags, error: flagError } = await supabase
        .from('health_claims')
        .select('status, allow_status_flag_for_advisor')
        .eq('client_id', clientId)
        .eq('allow_status_flag_for_advisor', true)
      if (flagError) return NextResponse.json({ error: flagError.message }, { status: 500 })
      return summaryResponse(flags || [])
    }
    return NextResponse.json({ claim: data }, { status: 201 })
  } catch (error) {
    return apiError(error, 'Unable to record health claim')
  }
}

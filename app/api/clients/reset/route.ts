import { NextResponse } from 'next/server'
import { SEED_PERSONAS } from '@/data/seed-hk-personas'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const supabase = getSupabaseAdmin()
    const deleted = await Promise.all([
      supabase.from('clients').delete().eq('is_seed_data', false),
      supabase.from('proposals').delete().eq('is_seed_data', false),
      supabase.from('external_policy_scans').delete().eq('is_seed_data', false),
    ])
    const failure = deleted.find((result) => result.error)
    if (failure?.error) return NextResponse.json({ error: failure.error.message }, { status: 500 })
    const restored = await Promise.all(
      SEED_PERSONAS.map((person) =>
        supabase.from('clients').update({ digital_intent_score: person.digital_intent_score }).eq('id', person.id),
      ),
    )
    const restoreError = restored.find((result) => result.error)?.error
    if (restoreError) return NextResponse.json({ error: restoreError.message }, { status: 500 })
    return NextResponse.json({ status: 'reset_complete' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Reset failed'
    const status = message.startsWith('Missing runtime secret') ? 503 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

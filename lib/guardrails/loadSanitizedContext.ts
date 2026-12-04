import { buildSanitizedAiContext, type SanitizedAiClientContext } from '@/lib/guardrails/aiContextFilter'
import type { ConsentRecord } from '@/lib/quant/holisticSummary'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { DemoSurface } from '@/lib/demo-surface'
import type { EnrichedClient } from '@/lib/types'

export async function loadSanitizedAiContext(client: EnrichedClient, surface: DemoSurface): Promise<SanitizedAiClientContext> {
  const supabase = getSupabaseAdmin()
  const [consentsRes, claimsRes, caseRes] = await Promise.all([
    supabase.from('consents').select('pillar, shared_with_advisor, purpose, expires_at, access_requested_at').eq('client_id', client.id),
    supabase.from('health_claims').select('status, allow_status_flag_for_advisor').eq('client_id', client.id),
    supabase.from('cases').select('risk_profile_expires_at').eq('client_id', client.id).order('updated_at', { ascending: false }).limit(1),
  ])
  const failure = consentsRes.error || claimsRes.error || caseRes.error
  if (failure) throw new Error(failure.message)

  const expiresAt = ((caseRes.data || []) as Array<{ risk_profile_expires_at: string | null }>)[0]?.risk_profile_expires_at ?? null
  return buildSanitizedAiContext({
    surface,
    client: {
      id: client.id,
      full_name: client.full_name,
      age: client.age,
      occupation: client.occupation || undefined,
      household_summary: client.household_summary || undefined,
      annual_income_hkd: client.annual_income_hkd,
      risk_profile: client.risk_profile,
    },
    holdings: client.holdings,
    policies: client.policies,
    goals: client.goals,
    consents: (consentsRes.data || []) as ConsentRecord[],
    healthClaims: (claimsRes.data || []) as Array<{ status: string; allow_status_flag_for_advisor: boolean }>,
    riskProfileExpiresAt: expiresAt,
  })
}

export function vertexClientFacts(client: EnrichedClient, sanitized: SanitizedAiClientContext) {
  const facts: Record<string, unknown> = {
    privacyFiltered: true,
    auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
    client: sanitized.client,
    sharedPillars: sanitized.sharedPillars,
    excludedPillars: sanitized.excludedPillars,
    holdings: sanitized.holdings,
    policies: sanitized.policies,
    goals: sanitized.goals,
    healthStatusFlagOnly: sanitized.healthStatusFlagOnly,
    cohort: client.cohort_label,
    digital_intent_score: client.digital_intent_score,
    lapse_risk_flag: client.lapse_risk_flag,
    days_since_last_contact: client.days_since_last_contact,
  }
  if (sanitized.excludedPillars.length === 0) {
    facts.verifiedMetrics = client.health
    facts.tax = client.tax
    facts.drawdown = client.drawdown
  }
  return facts
}

export function refusalSurface(surface: DemoSurface): 'client' | 'advisor' {
  return surface === 'client' ? 'client' : 'advisor'
}

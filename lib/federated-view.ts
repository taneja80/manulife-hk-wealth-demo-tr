import { buildHolisticSummary, inferHoldingPillar, inferPolicyPillar, type ConsentRecord, type PillarKey } from '@/lib/quant/holisticSummary'
import { calculateProtection360 } from '@/lib/quant/protection360'
import { calculateRetirementReadiness, generateContextualNudges } from '@/lib/quant/retirementReadiness'
import { calculateClosingPriority } from '@/lib/quant/priorityScore'
import { advisorHealthClaimSummary, type HealthClaimFlag } from '@/lib/health-claim-privacy'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { DemoSurface } from '@/lib/demo-surface'
import type { EnrichedClient } from '@/lib/types'

type CaseRow = {
  id: string
  client_id: string
  risk_profile_expires_at: string | null
  [key: string]: unknown
}

type ConsentRow = ConsentRecord & {
  id?: string
  client_id: string
  pillar: PillarKey
}

const PILLARS: PillarKey[] = ['life', 'health', 'ilp', 'mpf', 'investment']

function hasDependants(summary: string | null) {
  return /son|daughter|child|dependant|spouse|married|wife|husband|family/i.test(summary || '')
}

function isShared(consents: ConsentRow[], pillar: PillarKey, surface: DemoSurface) {
  if (surface === 'client') return true
  const record = consents.find((consent) => consent.pillar === pillar)
  return record ? record.shared_with_advisor : true
}

export async function withFederatedView(clients: EnrichedClient[], surface: DemoSurface) {
  if (clients.length === 0) return []
  const supabase = getSupabaseAdmin()
  const ids = clients.map((client) => client.id)
  const [casesRes, consentsRes, claimsRes, handoffRes] = await Promise.all([
    supabase.from('cases').select('*').in('client_id', ids),
    supabase.from('consents').select('*').in('client_id', ids),
    supabase.from('health_claims').select('client_id, status, allow_status_flag_for_advisor').in('client_id', ids),
    supabase
      .from('case_timeline_events')
      .select('client_id, event_type, title, created_at')
      .in('client_id', ids)
      .or('event_type.eq.ai_warm_handoff_to_advisor,title.ilike.%warm ai handoff%')
      .order('created_at', { ascending: false }),
  ])
  const failure = [casesRes.error, consentsRes.error, claimsRes.error].find(Boolean)
  if (failure) throw new Error(failure.message)
  // Handoff lookup is best-effort; missing rows must not block the book view.
  const handoffRows = handoffRes.error ? [] : ((handoffRes.data || []) as Array<{ client_id: string }>)
  const warmHandoffIds = new Set(handoffRows.map((row) => row.client_id))

  const cases = (casesRes.data || []) as CaseRow[]
  const consents = (consentsRes.data || []) as ConsentRow[]
  const claims = (claimsRes.data || []) as Array<HealthClaimFlag & { client_id: string }>

  return clients.map((client) => {
    const clientCases = cases
      .filter((row) => row.client_id === client.id)
      .slice()
      .sort((a, b) => {
        const aTs = new Date(String(a.updated_at || a.created_at || 0)).getTime()
        const bTs = new Date(String(b.updated_at || b.created_at || 0)).getTime()
        return bTs - aTs
      })
    const clientConsents = consents.filter((row) => row.client_id === client.id)
    const summary = advisorHealthClaimSummary(claims.filter((row) => row.client_id === client.id))
    const sharedHoldings = client.holdings.filter((holding) => isShared(clientConsents, inferHoldingPillar(holding), surface))
    const sharedPolicies = client.policies.filter((policy) => isShared(clientConsents, inferPolicyPillar(policy), surface))
    const unsharedPillars = surface === 'client'
      ? []
      : PILLARS.filter((pillar) => !isShared(clientConsents, pillar, surface))
    const riskProfileExpiresAt = clientCases.find((row) => row.risk_profile_expires_at)?.risk_profile_expires_at || null
    const riskProfileExpired = clientCases.some((row) => row.risk_profile_expires_at && new Date(row.risk_profile_expires_at).getTime() < Date.now())
    const retirementMonthly = client.goals
      .filter((goal) => /retire/i.test(goal.title))
      .reduce((sum, goal) => sum + Number(goal.monthly_contribution_hkd), 0)
    const ilpAccountValueHkd = sharedHoldings
      .filter((holding) => inferHoldingPillar(holding) === 'ilp')
      .reduce((sum, holding) => sum + Number(holding.market_value_hkd), 0)

    const closingPriority = calculateClosingPriority({
      id: client.id,
      full_name: client.full_name,
      age: client.age,
      annual_income_hkd: client.annual_income_hkd,
      risk_profile: client.risk_profile,
      digital_intent_score: client.digital_intent_score,
      days_since_last_contact: client.days_since_last_contact,
      holdings: client.holdings,
      policies: client.policies,
      consents: clientConsents,
      riskProfileExpiresAt,
      hasWarmHandoff: warmHandoffIds.has(client.id),
      hasExternalPolicyScan: (client.external_policy_scans || []).length > 0,
    })

    return {
      ...client,
      // Advisor discussion notes never leave the advisor surface via the clients API.
      crm_notes: surface === 'advisor' ? client.crm_notes || [] : [],
      // External policy scan payloads stay advisor/co-browse only (masked downstream where needed).
      external_policy_scans:
        surface === 'client' ? [] : client.external_policy_scans || [],
      cases: clientCases,
      consents: clientConsents,
      priority: {
        ...closingPriority,
        urgencyTag: closingPriority.primaryTrigger,
      },
      // Boolean flag is advisor / co-browse only — never leak claim payload, only the flag
      ...(surface !== 'client' ? { hasOpenHealthRequest: summary.hasOpenHealthRequest } : {}),
      computed: {
        holisticSummary: buildHolisticSummary({
          holdings: client.holdings,
          policies: client.policies,
          consents: clientConsents,
          surface,
          hasOpenHealthRequest: summary.hasOpenHealthRequest,
        }),
        protection360: calculateProtection360({
          annualIncomeHkd: client.annual_income_hkd,
          hasDependants: hasDependants(client.household_summary),
          policies: sharedPolicies,
          ilpAccountValueHkd,
        }),
        retirementReadiness: calculateRetirementReadiness({
          age: client.age,
          annualIncomeHkd: client.annual_income_hkd,
          holdings: sharedHoldings,
          mpfShared: isShared(clientConsents, 'mpf', surface),
          ...(retirementMonthly > 0 ? { monthlyRetirementContributionHkd: retirementMonthly } : {}),
        }),
        contextualNudges: generateContextualNudges({
          holdings: sharedHoldings,
          goals: client.goals,
          unsharedPillars,
          riskProfileExpired,
        }),
        closingPriority,
      },
    }
  })
}

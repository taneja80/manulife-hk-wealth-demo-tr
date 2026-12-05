import { buildHolisticSummary, inferHoldingPillar, inferPolicyPillar, type ConsentRecord, type PillarKey } from '@/lib/quant/holisticSummary'
import { calculateProtection360 } from '@/lib/quant/protection360'
import { calculateRetirementReadiness, generateContextualNudges } from '@/lib/quant/retirementReadiness'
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
  const [casesRes, consentsRes, claimsRes] = await Promise.all([
    supabase.from('cases').select('*').in('client_id', ids),
    supabase.from('consents').select('*').in('client_id', ids),
    supabase.from('health_claims').select('client_id, status, allow_status_flag_for_advisor').in('client_id', ids),
  ])
  const failure = [casesRes.error, consentsRes.error, claimsRes.error].find(Boolean)
  if (failure) throw new Error(failure.message)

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
    const riskProfileExpired = clientCases.some((row) => row.risk_profile_expires_at && new Date(row.risk_profile_expires_at).getTime() < Date.now())
    const retirementMonthly = client.goals
      .filter((goal) => /retire/i.test(goal.title))
      .reduce((sum, goal) => sum + Number(goal.monthly_contribution_hkd), 0)
    const ilpAccountValueHkd = sharedHoldings
      .filter((holding) => inferHoldingPillar(holding) === 'ilp')
      .reduce((sum, holding) => sum + Number(holding.market_value_hkd), 0)

    return {
      ...client,
      cases: clientCases,
      consents: clientConsents,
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
      },
    }
  })
}

import {
  buildHolisticSummary,
  inferHoldingPillar,
  inferPolicyPillar,
  isConsentActive,
  type ConsentRecord,
  type PillarKey,
} from '@/lib/quant/holisticSummary'
import { calculateProtection360 } from '@/lib/quant/protection360'
import { calculateRetirementReadiness, generateContextualNudges } from '@/lib/quant/retirementReadiness'
import { calculateClosingPriority } from '@/lib/quant/priorityScore'
import { calculatePortfolioHealth } from '@/lib/quant/healthScore'
import { calculateThreeForwardPaths } from '@/lib/quant/drawdownPaths'
import { calculateHkTaxOptimization } from '@/lib/quant/hkTax'
import { advisorHealthClaimSummary, type HealthClaimFlag } from '@/lib/health-claim-privacy'
import { maskExternalPolicyForSurface } from '@/data/sample-external-policies'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { DemoSurface } from '@/lib/demo-surface'
import type { EnrichedClient, ExternalScan } from '@/lib/types'

export type CaseRow = {
  id: string
  client_id: string
  risk_profile_expires_at: string | null
  [key: string]: unknown
}

export type ConsentRow = ConsentRecord & {
  id?: string
  client_id?: string
  pillar: PillarKey
}

const PILLARS: PillarKey[] = ['life', 'health', 'ilp', 'mpf', 'investment']

function maskScanForCoBrowse(scan: ExternalScan): ExternalScan {
  const terms = (scan.extracted_terms || {}) as Record<string, unknown>
  const masked = maskExternalPolicyForSurface(
    {
      id: scan.id,
      client_id: scan.client_id,
      insurer_name_internal: String(scan.insurer_name || terms.insurerName || 'External Insurer'),
      policy_category: scan.policy_category || 'Protection',
      plan_name: String(terms.planName || scan.file_name || 'External Policy'),
      sum_assured_hkd: Number(terms.sumAssuredHkd || 0),
      annual_premium_hkd: Number(terms.annualPremiumHkd || 0),
      key_gaps: Array.isArray(terms.keyGaps) ? (terms.keyGaps as string[]) : [],
      manulife_additive_option: {
        title: String(scan.deterministic_gaps?.recommendedManulifeSolution || 'Additive Manulife option'),
        recommendedActionType: 'New Policy',
        description: '',
        indicativeAmountHkd: 0,
        estimatedAnnualPremiumOrFeeDelta: '',
        gl27Mode: 'additive_layer',
      },
      internal_battlecard_points: [],
      uploaded_at: scan.created_at,
    },
    'co_browse',
  )
  const cleanTerms = { ...terms }
  delete cleanTerms.internal_battlecard_points
  delete cleanTerms.insurer_name_internal
  cleanTerms.insurerName = masked.display_provider_label
  cleanTerms.planName = masked.plan_name
  return {
    ...scan,
    id: masked.id,
    file_name: scan.file_name.replace(/\b(AIA|Prudential|Sun Life|AXA|FWD)\b/gi, 'External'),
    insurer_name: masked.display_provider_label,
    extracted_terms: cleanTerms as ExternalScan['extracted_terms'],
  }
}

function redactMpfFromSnapshot(snapshot: unknown): unknown {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return snapshot
  const cleaned: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(snapshot as Record<string, unknown>)) {
    if (/(mpf|tvc|empf)/i.test(key)) continue
    cleaned[key] = value
  }
  return cleaned
}

function hasDependants(summary: string | null) {
  return /son|daughter|child|dependant|spouse|married|wife|husband|family/i.test(summary || '')
}

function consentedOpportunity(
  client: EnrichedClient,
  health: EnrichedClient['health'],
  tax: EnrichedClient['tax'],
): string {
  if (client.lapse_risk_flag) return 'CI policy is in grace period'
  if (client.full_name === 'Kenneth Wong' && health.isUnderwaterAlert) return '-28.4% ILAS drawdown'
  if (health.isUnderwaterAlert) return `${health.unrealizedPnlPct}% unrealized vs cost`
  if (tax.remainingQdapTvcCapHkd >= 60000) return `HK$${tax.remainingQdapTvcCapHkd.toLocaleString('en-HK')} QDAP/TVC headroom`
  const maturity = health.diagnostics.find((item) => item.status === 'Alert')
  return maturity?.detail || 'Routine planning review'
}

function consentedNextAction(
  client: EnrichedClient,
  health: EnrichedClient['health'],
  priorityTag: string,
): string {
  if (client.lapse_risk_flag) return 'Prepare the retention call before grace ends'
  if (health.isUnderwaterAlert) return 'Open the drawdown workbench before the meeting'
  if (priorityTag.startsWith('Policy Maturing')) return 'Discuss reinvestment before maturity'
  if (client.digital_intent_score >= 80) return 'Review the client draft today'
  if (health.cashDragPct > 35) return 'Show how SHK125 over-allocation loses purchasing power'
  return 'Schedule a routine review'
}

/**
 * Pure server-side allowlist projection for a single client.
 * Physically strips unconsented holdings, policies, CRM notes, and recomputes all
 * derived metrics (health, tax, drawdown, pillars, closingPriority) strictly from
 * active, non-expired consented data.
 */
export function projectFederatedClient(
  client: EnrichedClient,
  params: {
    cases: CaseRow[]
    consents: ConsentRow[]
    claims: Array<HealthClaimFlag & { client_id?: string }>
    hasWarmHandoff: boolean
    surface: DemoSurface
    nowMs?: number
  },
): EnrichedClient {
  const { cases, consents, claims, hasWarmHandoff, surface, nowMs = Date.now() } = params

  const clientCases = cases
    .slice()
    .sort((a, b) => {
      const aTs = new Date(String(a.updated_at || a.created_at || 0)).getTime()
      const bTs = new Date(String(b.updated_at || b.created_at || 0)).getTime()
      return bTs - aTs
    })

  const healthAllowed = isConsentActive(consents, 'health', surface, nowMs)
  const mpfAllowed = isConsentActive(consents, 'mpf', surface, nowMs)
  const summary = advisorHealthClaimSummary(healthAllowed ? claims : [])
  const hasOpenHealthRequest = healthAllowed && summary.hasOpenHealthRequest

  const sharedHoldings = client.holdings.filter((holding) =>
    isConsentActive(consents, inferHoldingPillar(holding), surface, nowMs),
  )
  const sharedPolicies = client.policies.filter((policy) =>
    isConsentActive(consents, inferPolicyPillar(policy), surface, nowMs),
  )
  const advisorUnsharedPillars = PILLARS.filter(
    (pillar) => !isConsentActive(consents, pillar, 'advisor', nowMs),
  )

  const latestCase = clientCases[0]
  const riskProfileExpiresAt = latestCase?.risk_profile_expires_at || null
  const riskProfileExpired = Boolean(
    riskProfileExpiresAt && new Date(riskProfileExpiresAt).getTime() < nowMs,
  )

  const projectedCases =
    surface !== 'client' && !mpfAllowed
      ? clientCases.map((row) =>
          row.fact_find_snapshot
            ? { ...row, fact_find_snapshot: redactMpfFromSnapshot(row.fact_find_snapshot) }
            : row,
        )
      : clientCases

  const projectedProposals =
    surface === 'client'
      ? (client.proposals || [])
          .filter((p) => {
            const state = String(p.rail_status || p.status || 'Draft')
            return !(state === 'Draft' && p.initiated_by === 'Advisor')
          })
          .map((p) => ({ ...p, advisor_suitability_rationale: null }))
      : !mpfAllowed
      ? (client.proposals || []).filter((p) => (p as { pillar?: string }).pillar !== 'mpf')
      : client.proposals || []

  const retirementMonthly = client.goals
    .filter((goal) => /retire/i.test(goal.title))
    .reduce((sum, goal) => sum + Number(goal.monthly_contribution_hkd), 0)

  const ilpAccountValueHkd = sharedHoldings
    .filter((holding) => inferHoldingPillar(holding) === 'ilp')
    .reduce((sum, holding) => sum + Number(holding.market_value_hkd), 0)

  const consentedHealth = calculatePortfolioHealth(sharedHoldings, sharedPolicies)
  const consentedDrawdown = calculateThreeForwardPaths(consentedHealth.totalAumHkd)
  const joint = client.full_name.includes('&')
  const existingVhis = sharedPolicies
    .filter((policy) => policy.policy_type === 'VHIS')
    .reduce((sum, policy) => sum + Number(policy.annual_premium_hkd || 0), 0)
  const existingQdap = sharedPolicies
    .filter((policy) => policy.policy_type === 'QDAP Annuity')
    .reduce((sum, policy) => sum + Number(policy.annual_premium_hkd || 0), 0)
  const existingTvc = mpfAllowed
    ? client.goals
        .filter((item) => /tvc/i.test(item.title))
        .reduce((sum, item) => sum + Number(item.monthly_contribution_hkd || 0) * 12, 0)
    : 0
  const consentedTax = calculateHkTaxOptimization({
    annualIncomeHkd: client.annual_income_hkd,
    isJointHousehold: joint,
    eligibleVhisMembers: joint ? 2 : 1,
    existingTvcContributionHkd: existingTvc,
    existingQdapPremiumHkd: existingQdap,
    existingVhisPremiumHkd: existingVhis,
  })
  const consentedPillars = {
    wealth: sharedHoldings
      .filter((holding) => holding.category !== 'MPF')
      .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0),
    retirement: sharedHoldings
      .filter((holding) => holding.category === 'MPF')
      .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0),
    health: sharedPolicies
      .filter((policy) => policy.policy_type === 'VHIS')
      .reduce((sum, policy) => sum + Number(policy.sum_assured_hkd || 0), 0),
    protection: sharedPolicies
      .filter((policy) => policy.policy_type !== 'VHIS')
      .reduce((sum, policy) => sum + Number(policy.sum_assured_hkd || 0), 0),
  }

  // Strictly use sharedHoldings & sharedPolicies so unconsented balances never leak into priority score or opportunity value.
  const closingPriority = calculateClosingPriority({
    id: client.id,
    full_name: client.full_name,
    age: client.age,
    annual_income_hkd: client.annual_income_hkd,
    risk_profile: client.risk_profile,
    digital_intent_score: client.digital_intent_score,
    days_since_last_contact: client.days_since_last_contact,
    holdings: sharedHoldings,
    policies: sharedPolicies,
    consents,
    riskProfileExpiresAt,
    hasWarmHandoff,
    hasExternalPolicyScan:
      surface === 'client' ? false : (client.external_policy_scans || []).length > 0,
  })

  return {
    id: client.id,
    slug: client.slug,
    full_name: client.full_name,
    age: client.age,
    age_label: client.age_label,
    initials: client.initials,
    cohort: client.cohort,
    cohort_label: client.cohort_label,
    occupation: client.occupation,
    household_summary: client.household_summary,
    annual_income_hkd: client.annual_income_hkd,
    risk_profile: client.risk_profile,
    preferred_currency: client.preferred_currency,
    days_since_last_contact: client.days_since_last_contact,
    digital_intent_score: client.digital_intent_score,
    lapse_risk_flag: client.lapse_risk_flag,
    is_seed_data: client.is_seed_data,
    intent_label: client.intent_label,
    last_activity: client.last_activity,
    opportunity: consentedOpportunity(client, consentedHealth, consentedTax),
    next_action: consentedNextAction(client, consentedHealth, closingPriority.primaryTrigger),
    color: client.color,
    holdings: sharedHoldings,
    policies: sharedPolicies,
    goals: client.goals,
    proposals: projectedProposals,
    // Advisor discussion notes never leave the advisor surface via the clients API.
    crm_notes: surface === 'advisor' ? client.crm_notes || [] : [],
    // External policy scan payloads stay advisor-only unmasked; co_browse is masked; client is empty.
    external_policy_scans:
      surface === 'client'
        ? []
        : surface === 'co_browse'
        ? (client.external_policy_scans || []).map(maskScanForCoBrowse)
        : client.external_policy_scans || [],
    health: consentedHealth,
    tax: consentedTax,
    drawdown: consentedDrawdown,
    pillars: consentedPillars,
    cases: projectedCases,
    consents,
    priority: {
      ...closingPriority,
      urgencyTag: closingPriority.primaryTrigger,
    },
    // Boolean flag is advisor / co-browse only — never leak claim payload, only the flag
    ...(surface !== 'client' ? { hasOpenHealthRequest } : {}),
    computed: {
      holisticSummary: buildHolisticSummary({
        holdings: client.holdings,
        policies: client.policies,
        consents,
        surface,
        hasOpenHealthRequest,
        nowMs,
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
        mpfShared: mpfAllowed,
        ...(retirementMonthly > 0 ? { monthlyRetirementContributionHkd: retirementMonthly } : {}),
      }),
      contextualNudges: generateContextualNudges({
        holdings: sharedHoldings,
        goals: client.goals,
        unsharedPillars: advisorUnsharedPillars,
        riskProfileExpired,
      }),
      closingPriority,
    },
  }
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
  const nowMs = Date.now()

  return clients.map((client) =>
    projectFederatedClient(client, {
      cases: cases.filter((row) => row.client_id === client.id),
      consents: consents.filter((row) => row.client_id === client.id),
      claims: claims.filter((row) => row.client_id === client.id),
      hasWarmHandoff: warmHandoffIds.has(client.id),
      surface,
      nowMs,
    }),
  )
}

import { SEED_PERSONAS } from '@/data/seed-hk-personas'
import { KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong'
import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas'
import { getSupabaseAdmin } from '@/lib/supabase'
import { calculateThreeForwardPaths } from '@/lib/quant/drawdownPaths'
import { calculatePortfolioHealth } from '@/lib/quant/healthScore'
import { calculateHkTaxOptimization } from '@/lib/quant/hkTax'
import { calculatePriorityScore } from '@/lib/quant/priorityScore'
import { COHORT_LABELS, type Cohort, type CrmNote, type EnrichedClient, type ExternalScan, type Goal, type Holding, type Policy, type Proposal, type ProposalComment } from '@/lib/types'

type ClientRow = {
  id: string
  full_name: string
  age: number
  cohort: string
  occupation: string | null
  household_summary: string | null
  annual_income_hkd: number | string
  risk_profile: string
  preferred_currency: string | null
  days_since_last_contact: number | null
  digital_intent_score: number | null
  lapse_risk_flag: boolean | null
  is_seed_data: boolean | null
}

const num = (value: number | string | null | undefined) => Number(value ?? 0)

/** Deterministic URL slug for all 20 seeded clients (UUID routes still work). */
function nameToSlug(fullName: string): string {
  return fullName
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const SLUG_BY_ID = new Map<string, string>([
  ...SEED_PERSONAS.map((p) => [p.id, p.slug] as const),
  [KELVIN_WONG_PERSONA.id, KELVIN_WONG_PERSONA.slug || 'kelvin-wong'],
  ...VELOCITY_PERSONA_BUNDLES.map(
    (b) => [b.persona.id, b.persona.slug || nameToSlug(b.persona.full_name)] as const,
  ),
])

function resolveClientSlug(id: string, fullName: string): string {
  return SLUG_BY_ID.get(id) || nameToSlug(fullName)
}

function initials(name: string) {
  const withoutTitle = name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '')
  if (withoutTitle.includes('&')) {
    const [left, right] = withoutTitle.split('&')
    const last = right.trim().split(/\s+/).pop() || ''
    return `${left.trim()[0] || ''}${last[0] || ''}`.toUpperCase()
  }
  const parts = withoutTitle.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function ageLabel(age: number, summary: string | null) {
  const match = summary?.match(/ages\s+(\d+\s*\/\s*\d+)/i)
  return match ? match[1].replace(/\s+/g, ' ') : String(age)
}

function lastActivity(days: number) {
  if (days <= 1) return 'Today'
  if (days <= 7) return 'This week'
  return `${days}d ago`
}

function opportunity(client: { lapse_risk_flag: boolean; full_name: string }, health: EnrichedClient['health'], tax: EnrichedClient['tax']) {
  if (client.lapse_risk_flag) return 'CI policy is in grace period'
  if (client.full_name === 'Kenneth Wong') return '-28.4% ILAS drawdown'
  if (health.isUnderwaterAlert) return `${health.unrealizedPnlPct}% unrealized vs cost`
  if (tax.remainingQdapTvcCapHkd >= 60000) return `HK$${tax.remainingQdapTvcCapHkd.toLocaleString('en-HK')} QDAP/TVC headroom`
  const maturity = health.diagnostics.find((item) => item.status === 'Alert')
  return maturity?.detail || 'Routine planning review'
}

function nextAction(client: { lapse_risk_flag: boolean; digital_intent_score: number }, health: EnrichedClient['health'], priorityTag: string) {
  if (client.lapse_risk_flag) return 'Prepare the retention call before grace ends'
  if (health.isUnderwaterAlert) return 'Open the drawdown workbench before the meeting'
  if (priorityTag.startsWith('Policy Maturing')) return 'Discuss reinvestment before maturity'
  if (client.digital_intent_score >= 80) return 'Review the client draft today'
  if (health.cashDragPct > 35) return 'Show how SHK125 over-allocation loses purchasing power'
  return 'Schedule a routine review'
}

export function enrichClient(
  row: ClientRow,
  holdings: Holding[],
  policies: Policy[],
  goals: Goal[],
  proposals: Proposal[],
  crmNotes: CrmNote[],
  scans: ExternalScan[],
  color: string,
): EnrichedClient {
  const normalizedHoldings = holdings.map((holding) => ({
    ...holding,
    market_value_hkd: num(holding.market_value_hkd),
    cost_basis_hkd: num(holding.cost_basis_hkd),
    annual_fee_pct: num(holding.annual_fee_pct),
  }))
  const normalizedPolicies = policies.map((policy) => ({
    ...policy,
    sum_assured_hkd: num(policy.sum_assured_hkd),
    annual_premium_hkd: num(policy.annual_premium_hkd),
    tax_deductible: Boolean(policy.tax_deductible),
  }))
  const health = calculatePortfolioHealth(normalizedHoldings, normalizedPolicies)
  const joint = row.full_name.includes('&')
  const existingVhis = normalizedPolicies.filter((policy) => policy.policy_type === 'VHIS').reduce((sum, policy) => sum + policy.annual_premium_hkd, 0)
  const existingQdap = normalizedPolicies.filter((policy) => policy.policy_type === 'QDAP Annuity').reduce((sum, policy) => sum + policy.annual_premium_hkd, 0)
  const existingTvc = goals.filter((item) => /tvc/i.test(item.title)).reduce((sum, item) => sum + num(item.monthly_contribution_hkd) * 12, 0)
  const tax = calculateHkTaxOptimization({
    annualIncomeHkd: num(row.annual_income_hkd),
    isJointHousehold: joint,
    eligibleVhisMembers: joint ? 2 : 1,
    existingTvcContributionHkd: existingTvc,
    existingQdapPremiumHkd: existingQdap,
    existingVhisPremiumHkd: existingVhis,
  })
  const priorityInput = {
    lapse_risk_flag: Boolean(row.lapse_risk_flag),
    digital_intent_score: row.digital_intent_score ?? 0,
    days_since_last_contact: row.days_since_last_contact ?? 0,
    holdings: normalizedHoldings,
    policies: normalizedPolicies,
  }
  const priority = calculatePriorityScore(priorityInput)
  const drawdown = calculateThreeForwardPaths(health.totalAumHkd)
  const cohort = (row.cohort in COHORT_LABELS ? row.cohort : 'cross_sell') as Cohort
  const digital = row.digital_intent_score ?? 0
  const base = {
    lapse_risk_flag: priorityInput.lapse_risk_flag,
    full_name: row.full_name,
    digital_intent_score: digital,
  }
  return {
    id: row.id,
    slug: resolveClientSlug(row.id, row.full_name),
    full_name: row.full_name,
    age: row.age,
    age_label: ageLabel(row.age, row.household_summary),
    initials: initials(row.full_name),
    cohort: row.cohort,
    cohort_label: COHORT_LABELS[cohort],
    occupation: row.occupation,
    household_summary: row.household_summary,
    annual_income_hkd: num(row.annual_income_hkd),
    risk_profile: row.risk_profile,
    preferred_currency: row.preferred_currency || 'HKD',
    days_since_last_contact: priorityInput.days_since_last_contact,
    digital_intent_score: digital,
    lapse_risk_flag: priorityInput.lapse_risk_flag,
    is_seed_data: Boolean(row.is_seed_data),
    intent_label: digital >= 80 ? 'High intent' : 'Engaged',
    last_activity: lastActivity(priorityInput.days_since_last_contact),
    opportunity: opportunity(base, health, tax),
    next_action: nextAction(base, health, priority.urgencyTag),
    color,
    holdings: normalizedHoldings,
    policies: normalizedPolicies,
    goals: goals.map((item) => ({ ...item, target_amount_hkd: num(item.target_amount_hkd), current_allocated_hkd: num(item.current_allocated_hkd), monthly_contribution_hkd: num(item.monthly_contribution_hkd) })),
    proposals,
    crm_notes: crmNotes,
    external_policy_scans: scans,
    health,
    priority,
    tax,
    drawdown,
    pillars: {
      wealth: normalizedHoldings.filter((holding) => holding.category !== 'MPF').reduce((sum, holding) => sum + holding.market_value_hkd, 0),
      retirement: normalizedHoldings.filter((holding) => holding.category === 'MPF').reduce((sum, holding) => sum + holding.market_value_hkd, 0),
      health: normalizedPolicies.filter((policy) => policy.policy_type === 'VHIS').reduce((sum, policy) => sum + policy.sum_assured_hkd, 0),
      protection: normalizedPolicies.filter((policy) => policy.policy_type !== 'VHIS').reduce((sum, policy) => sum + policy.sum_assured_hkd, 0),
    },
  }
}

const COLORS = ['mint', 'blue', 'lavender', 'sand']
const KELVIN_WONG_ID = '11111111-1111-4111-8111-000000000000'

export async function listEnrichedClients(): Promise<EnrichedClient[]> {
  const supabase = getSupabaseAdmin()
  const { data: clients, error } = await supabase.from('clients').select('*').order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  const rows = (clients || []) as ClientRow[]
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.id)
  const [holdingsRes, policiesRes, goalsRes, proposalsRes, notesRes, scansRes] = await Promise.all([
    supabase.from('holdings').select('*').in('client_id', ids),
    supabase.from('policies').select('*').in('client_id', ids),
    supabase.from('goals').select('*').in('client_id', ids),
    supabase.from('proposals').select('*').in('client_id', ids).order('updated_at', { ascending: false }),
    supabase.from('crm_notes').select('*').in('client_id', ids).order('created_at', { ascending: false }),
    supabase.from('external_policy_scans').select('*').in('client_id', ids).order('created_at', { ascending: false }),
  ])
  const firstError = [holdingsRes, policiesRes, goalsRes, proposalsRes, notesRes, scansRes].find((result) => result.error)?.error
  if (firstError) throw new Error(firstError.message)
  const proposalIds = ((proposalsRes.data || []) as Proposal[]).map((proposal) => proposal.id)
  const commentsRes = proposalIds.length
    ? await supabase.from('proposal_comments').select('*').in('proposal_id', proposalIds).order('created_at', { ascending: true })
    : { data: [], error: null }
  if (commentsRes.error) throw new Error(commentsRes.error.message)
  const comments = (commentsRes.data || []) as ProposalComment[]
  const order = new Map(SEED_PERSONAS.map((person, index) => [person.id, index]))
  return rows
    .slice()
    .sort((a, b) => {
      if (a.id === KELVIN_WONG_ID) return -1
      if (b.id === KELVIN_WONG_ID) return 1
      return (order.get(a.id) ?? 1000) - (order.get(b.id) ?? 1000)
    })
    .map((row, index) => {
      const proposals = ((proposalsRes.data || []) as Proposal[])
        .filter((proposal) => proposal.client_id === row.id)
        .map((proposal) => ({
          ...proposal,
          recommended_actions: Array.isArray(proposal.recommended_actions) ? proposal.recommended_actions : [],
          projected_impact: proposal.projected_impact || { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: 0, monthlyIncomeBoostHkd: 0 },
          comments: comments.filter((comment) => comment.proposal_id === proposal.id),
        }))
      return enrichClient(
        row,
        ((holdingsRes.data || []) as Holding[]).filter((holding) => holding.client_id === row.id),
        ((policiesRes.data || []) as Policy[]).filter((policy) => policy.client_id === row.id),
        ((goalsRes.data || []) as Goal[]).filter((item) => item.client_id === row.id),
        proposals,
        ((notesRes.data || []) as CrmNote[]).filter((item) => item.client_id === row.id),
        ((scansRes.data || []) as ExternalScan[]).filter((scan) => scan.client_id === row.id),
        COLORS[index % COLORS.length],
      )
    })
}

export async function getEnrichedClient(id: string) {
  const clients = await listEnrichedClients()
  return clients.find((client) => client.id === id || client.slug === id) || null
}

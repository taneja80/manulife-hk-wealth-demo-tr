export const COHORTS = [
  'difficult_conversation',
  'cross_sell',
  'long_tail',
  'hnw_nextgen',
  'specialized',
] as const

export type Cohort = (typeof COHORTS)[number]

export const COHORT_LABELS: Record<Cohort, string> = {
  difficult_conversation: 'Paper-Loss Recovery',
  cross_sell: 'Insurance-to-Wealth & Tax',
  long_tail: 'Long-Tail Autopilot',
  hnw_nextgen: 'HNW & Next-Gen',
  specialized: 'Specialized HK',
}

export type QuantHolding = {
  market_value_hkd: number
  cost_basis_hkd: number
  annual_fee_pct: number
  asset_class: string
  maturity_date?: string | null
}

export type QuantPolicy = {
  policy_type: string
  annual_premium_hkd?: number
  sum_assured_hkd?: number
  status?: string
  tax_deductible?: boolean
  covered_person?: string
}

export type Holding = QuantHolding & {
  id: string
  client_id?: string
  category: string
  product_name: string
  currency: string
  pillar?: string | null
  source_system?: string | null
  as_of_at?: string | null
  future_premium_allocation_pct?: number | null
}

export type Policy = QuantPolicy & {
  id: string
  client_id?: string
  policy_type: string
  plan_name: string
  sum_assured_hkd: number
  annual_premium_hkd: number
  status: string
  tax_deductible: boolean
  covered_person: string
  pillar?: string | null
  source_system?: string | null
  as_of_at?: string | null
  payment_mode?: string | null
}

export type Goal = {
  id: string
  client_id?: string
  title: string
  target_amount_hkd: number
  current_allocated_hkd: number
  target_year: number
  monthly_contribution_hkd: number
}

export type RecommendedAction = {
  actionType: string
  description: string
  amountHkd: number
}

export type ProjectedImpact = {
  annualFeeDeltaPct: number
  estimatedTaxSavingHkd: number
  monthlyIncomeBoostHkd: number
  protectionGapClosedHkd?: number
}

export type ProposalComment = {
  id: string
  proposal_id?: string
  author_role: 'Advisor' | 'Client' | string
  message: string
  created_at?: string
}

export type Proposal = {
  id: string
  client_id: string
  title: string
  initiated_by: 'Advisor' | 'Client' | string
  status: string
  recommended_actions: RecommendedAction[]
  projected_impact: ProjectedImpact
  advisor_suitability_rationale: string | null
  pdf_email_draft: string | null
  is_seed_data: boolean
  updated_at?: string
  created_at?: string
  comments?: ProposalComment[]
  case_id?: string | null
  plan_version?: number | null
  pillar?: string | null
  rail_status?: string | null
  external_rail_name?: string | null
  external_rail_ref?: string | null
  no_change_baseline?: Record<string, number | string> | null
  custom_cover_note?: string | null
  delivery_channels?: string[] | null
  gl27_mode?: string | null
}

export type CrmNote = {
  id: string
  client_id?: string
  channel: string
  summary: string
  suitability_audit_log: Record<string, string> | null
  include_in_ai_memory?: boolean
  contains_health_redaction_flag?: boolean
  note_category?: string | null
  is_seed_data?: boolean
  created_at?: string
}

export type ExtractedPolicyTerms = {
  insurerName: string | null
  planName: string | null
  policyCategory: 'VHIS / Medical' | 'Critical Illness' | 'Savings / Participating' | string
  currency: string
  annualLimitHkdEquiv: number | null
  lifetimeLimitHkdEquiv: number | null
  deductibleHkdEquiv: number | null
  roomWardTier: string | null
  hasSurgicalSubLimits: boolean
  surgicalSubLimitNote: string | null
  outpatientCancerCovered: boolean | null
  outpatientCancerLimitHkdEquiv: number | null
  earlyStageCiCovered: boolean | null
  multiPayCiCount: number | null
  nonGuaranteedRatioPct: number | null
  keyExclusionsOrWaitingPeriods: string[]
  citations: Array<{ field: string; pageOrSection: string; verbatimSnippet: string }>
  extractionConfidence: string
}

export type ExternalPolicyGapResult = {
  hkBenchmarkLabel: string
  hkBenchmarkAmountHkd: number
  existingEffectiveCoverHkd: number
  estimatedOutOfPocketGapHkd: number
  severity: 'Critical' | 'Moderate' | 'Low'
  recommendedManulifeSolution: string
  keyFindings: string[]
}

export type ExternalScan = {
  id: string
  client_id?: string
  file_name: string
  insurer_name: string
  policy_category: string
  extracted_terms: ExtractedPolicyTerms
  deterministic_gaps: ExternalPolicyGapResult
  source_confidence: string
  is_seed_data: boolean
  created_at?: string
}

export type HealthDiagnostic = {
  label: string
  score: number
  status: 'Healthy' | 'Watch' | 'Alert'
  detail: string
}

export type PortfolioHealthResult = {
  overallScore: number
  totalAumHkd: number
  totalUnrealizedPnlHkd: number
  unrealizedPnlPct: number
  weightedFeePct: number
  hkChinaConcentrationPct: number
  cashDragPct: number
  isUnderwaterAlert: boolean
  diagnostics: HealthDiagnostic[]
}

export type HkTaxOptimizationResult = {
  marginalTaxRatePct: number
  currentQdapTvcUsedHkd: number
  remainingQdapTvcCapHkd: number
  potentialQdapTvcTaxSavingHkd: number
  currentVhisUsedHkd: number
  eligibleVhisMembers: number
  remainingVhisCapHkd: number
  potentialVhisTaxSavingHkd: number
  totalPotentialTaxSavingHkd: number
}

export type DrawdownPathProjection = {
  year: number
  pathA_HoldRebalance: number
  pathB_PivotIncomeTotalWealth: number
  pathB_CumulativeCashIncome: number
  pathC_PhasedDcaExit: number
}

export type DrawdownPathsResult = {
  projections: DrawdownPathProjection[]
  pathBMonthlyIncomeHkd: number
  volatilityReductionPct: number
}

export type PriorityResult = {
  score: number
  urgencyTag: string
} & Partial<import('@/lib/quant/priorityScore').ClosingPriorityAssessment>

export type SeedPersona = {
  id: string
  slug: string
  full_name: string
  age: number
  cohort: Cohort
  occupation: string
  household_summary: string
  annual_income_hkd: number
  risk_profile: string
  preferred_currency: string
  days_since_last_contact: number
  digital_intent_score: number
  lapse_risk_flag: boolean
  is_seed_data: true
  holdings: Holding[]
  policies: Policy[]
  goals: Goal[]
  proposals: Proposal[]
  crm_notes: CrmNote[]
}

export type ConsentPillar = 'life' | 'health' | 'ilp' | 'mpf' | 'investment'

export type ClientConsent = {
  id?: string
  client_id?: string
  pillar: ConsentPillar
  shared_with_advisor: boolean
  purpose?: string
  expires_at?: string | null
  access_requested_at?: string | null
  version?: number
}

export type HolisticComputed = {
  holisticSummary: import('@/lib/quant/holisticSummary').HolisticFinancialSummary
  protection360?: import('@/lib/quant/protection360').Protection360Report
  retirementReadiness?: import('@/lib/quant/retirementReadiness').RetirementReadinessReport
  contextualNudges?: import('@/lib/quant/retirementReadiness').ContextualNudge[]
  closingPriority?: import('@/lib/quant/priorityScore').ClosingPriorityAssessment
}

export type EnrichedClient = {
  id: string
  slug: string | null
  full_name: string
  age: number
  age_label: string
  initials: string
  cohort: string
  cohort_label: string
  occupation: string | null
  household_summary: string | null
  annual_income_hkd: number
  risk_profile: string
  preferred_currency: string
  days_since_last_contact: number
  digital_intent_score: number
  lapse_risk_flag: boolean
  is_seed_data: boolean
  intent_label: string
  last_activity: string
  opportunity: string
  next_action: string
  color: string
  holdings: Holding[]
  policies: Policy[]
  goals: Goal[]
  proposals: Proposal[]
  crm_notes: CrmNote[]
  external_policy_scans: ExternalScan[]
  health: PortfolioHealthResult
  priority: PriorityResult
  tax: HkTaxOptimizationResult
  drawdown: DrawdownPathsResult
  pillars: { wealth: number; retirement: number; health: number; protection: number }
  consents?: ClientConsent[]
  hasOpenHealthRequest?: boolean
  cases?: Array<Record<string, unknown>>
  computed?: HolisticComputed
}

export type Battlecard = {
  id: string
  category: string
  competitor_archetype: string
  last_verified_quarter: string
  where_they_win: string[]
  where_manulife_wins: string[]
  compliance_guardrail: string
  pivot_questions: string[]
  is_active: boolean
}

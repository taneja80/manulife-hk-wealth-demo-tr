import type { ExtractedPolicyTerms } from '@/lib/types'

export type SampleCompetitorPolicy = {
  key: string
  fileName: string
  label: string
  extractedTerms: ExtractedPolicyTerms
}

const citation = (field: string, pageOrSection: string, verbatimSnippet: string) => ({ field, pageOrSection, verbatimSnippet })

export const SAMPLE_COMPETITOR_POLICIES: Record<string, SampleCompetitorPolicy> = {
  legacy_vhis_sublimit: {
    key: 'legacy_vhis_sublimit',
    fileName: 'Legacy_Bank_VHIS_Standard.pdf',
    label: 'Legacy Bank VHIS Standard',
    extractedTerms: {
      insurerName: 'Legacy Bank Insurance',
      planName: 'VHIS Standard — Ward',
      policyCategory: 'VHIS / Medical',
      currency: 'HKD',
      annualLimitHkdEquiv: 420000,
      lifetimeLimitHkdEquiv: 2000000,
      deductibleHkdEquiv: 0,
      roomWardTier: 'Ward',
      hasSurgicalSubLimits: true,
      surgicalSubLimitNote: 'Surgeon fee capped at HK$48,000 per procedure; operating theatre capped at HK$18,000',
      outpatientCancerCovered: true,
      outpatientCancerLimitHkdEquiv: 80000,
      earlyStageCiCovered: null,
      multiPayCiCount: null,
      nonGuaranteedRatioPct: null,
      keyExclusionsOrWaitingPeriods: ['180-day waiting period for specified illnesses', 'Congenital conditions excluded'],
      citations: [
        citation('annualLimitHkdEquiv', 'Schedule p. 4 · Annual benefit limit', 'Annual benefit limit: HK$420,000'),
        citation('surgicalSubLimitNote', 'Schedule p. 4 · Surgical fees', 'Surgeon’s fee shall not exceed HK$48,000 per procedure'),
        citation('roomWardTier', 'Schedule p. 3 · Room and board', 'Room and board benefit: Standard Ward'),
        citation('outpatientCancerLimitHkdEquiv', 'Schedule p. 6 · Cancer treatment', 'Non-surgical cancer treatment: HK$80,000 per policy year'),
      ],
      extractionConfidence: 'High',
    },
  },
  single_pay_ci: {
    key: 'single_pay_ci',
    fileName: 'Competitor_Single_Pay_CI.pdf',
    label: 'Competitor Single-Pay CI',
    extractedTerms: {
      insurerName: 'Harbour Mutual',
      planName: 'Single-Pay Critical Illness',
      policyCategory: 'Critical Illness',
      currency: 'HKD',
      annualLimitHkdEquiv: 1000000,
      lifetimeLimitHkdEquiv: 1000000,
      deductibleHkdEquiv: 0,
      roomWardTier: null,
      hasSurgicalSubLimits: false,
      surgicalSubLimitNote: null,
      outpatientCancerCovered: null,
      outpatientCancerLimitHkdEquiv: null,
      earlyStageCiCovered: false,
      multiPayCiCount: 1,
      nonGuaranteedRatioPct: null,
      keyExclusionsOrWaitingPeriods: ['Policy terminates on payment of the major critical illness benefit', 'Carcinoma-in-situ is not a covered condition'],
      citations: [
        citation('annualLimitHkdEquiv', 'Schedule p. 7 · Sum assured', 'Critical illness benefit: HK$1,000,000'),
        citation('earlyStageCiCovered', 'Policy provisions p. 7 · Exclusions', 'Carcinoma-in-situ and early-stage cancers are excluded'),
        citation('multiPayCiCount', 'Policy provisions p. 8 · Termination', 'The policy ends when the critical illness benefit is paid'),
      ],
      extractionConfidence: 'High',
    },
  },
  high_irr_par: {
    key: 'high_irr_par',
    fileName: 'Rival_High_IRR_Par_Plan.pdf',
    label: 'Rival High-IRR Par Plan',
    extractedTerms: {
      insurerName: 'Pacific Life Illustration',
      planName: 'Participating Savings — Illustrated',
      policyCategory: 'Savings / Participating',
      currency: 'HKD',
      annualLimitHkdEquiv: null,
      lifetimeLimitHkdEquiv: null,
      deductibleHkdEquiv: null,
      roomWardTier: null,
      hasSurgicalSubLimits: false,
      surgicalSubLimitNote: null,
      outpatientCancerCovered: null,
      outpatientCancerLimitHkdEquiv: null,
      earlyStageCiCovered: null,
      multiPayCiCount: null,
      nonGuaranteedRatioPct: 82,
      keyExclusionsOrWaitingPeriods: ['Illustrated non-guaranteed bonuses are not guaranteed and may be paid from capital'],
      citations: [
        citation('nonGuaranteedRatioPct', 'Illustration p. 12 · Maturity value', 'Of the illustrated maturity value, 82% is non-guaranteed terminal bonus'),
        citation('keyExclusionsOrWaitingPeriods', 'Illustration p. 1 · Important notes', 'Non-guaranteed benefits are not guaranteed and may be paid out of capital'),
      ],
      extractionConfidence: 'High',
    },
  },
}

export const SAMPLE_POLICY_LIST = Object.values(SAMPLE_COMPETITOR_POLICIES)

import type { ExternalPolicyGapResult, ExtractedPolicyTerms } from '@/lib/types'

export function calculateExternalPolicyGap(terms: ExtractedPolicyTerms): ExternalPolicyGapResult {
  if (terms.policyCategory === 'VHIS / Medical') {
    const hkPrivateOncologyBenchmark = 850000
    const effectiveLimit = terms.hasSurgicalSubLimits
      ? Math.min(terms.annualLimitHkdEquiv ?? 420000, 370000)
      : (terms.annualLimitHkdEquiv ?? 420000)
    const gap = Math.max(0, hkPrivateOncologyBenchmark - effectiveLimit)
    const findings: string[] = []
    if (terms.hasSurgicalSubLimits) {
      findings.push(`Itemized surgical sub-limits detected (${terms.surgicalSubLimitNote || 'capped per procedure'}).`)
    }
    if ((terms.outpatientCancerLimitHkdEquiv ?? 0) < 300000) {
      findings.push(`Outpatient non-surgical cancer cover is limited to HK$${(terms.outpatientCancerLimitHkdEquiv ?? 0).toLocaleString()}.`)
    }
    if (terms.roomWardTier === 'Ward') {
      findings.push('Ward-level room tier exposes client to steep co-payments if upgraded to Semi-Private.')
    }
    return {
      hkBenchmarkLabel: 'HK Private Hospital Major Surgical & Oncology Benchmark',
      hkBenchmarkAmountHkd: hkPrivateOncologyBenchmark,
      existingEffectiveCoverHkd: effectiveLimit,
      estimatedOutOfPocketGapHkd: gap,
      severity: gap >= 300000 ? 'Critical' : gap > 0 ? 'Moderate' : 'Low',
      recommendedManulifeSolution: 'Manulife VHIS Flexi / High-End Medical Top-Up (Full Cover, Semi-Private + Cashless)',
      keyFindings: findings,
    }
  }

  if (terms.policyCategory === 'Critical Illness') {
    const benchmark = 2500000
    const existing = terms.annualLimitHkdEquiv ?? 1000000
    const gap = Math.max(0, benchmark - existing)
    const findings: string[] = []
    if (terms.earlyStageCiCovered === false) findings.push('Excludes Early-Stage Cancer / Carcinoma-in-situ.')
    if ((terms.multiPayCiCount ?? 1) <= 1) findings.push('Single-pay policy terminates after 1st claim (zero relapse cover).')
    return {
      hkBenchmarkLabel: 'Recommended Multi-Stage CI Income Replacement Benchmark',
      hkBenchmarkAmountHkd: benchmark,
      existingEffectiveCoverHkd: existing,
      estimatedOutOfPocketGapHkd: gap,
      severity: gap >= 1000000 || terms.earlyStageCiCovered === false ? 'Critical' : 'Moderate',
      recommendedManulifeSolution: 'Manulife Multi-Stage Critical Illness Shield (Early-Stage + Relapse Protection)',
      keyFindings: findings,
    }
  }

  const nonGuaranteed = terms.nonGuaranteedRatioPct ?? 75
  return {
    hkBenchmarkLabel: 'Guaranteed Value Stability Threshold (Target <= 60% Non-Guaranteed)',
    hkBenchmarkAmountHkd: 100,
    existingEffectiveCoverHkd: 100 - nonGuaranteed,
    estimatedOutOfPocketGapHkd: Math.max(0, nonGuaranteed - 60),
    severity: nonGuaranteed >= 75 ? 'Critical' : 'Moderate',
    recommendedManulifeSolution: 'Multi-Currency Guaranteed Income / Fulfillment-Tracked Diversification Strategy',
    keyFindings: [
      `${nonGuaranteed}% of illustrated maturity value is non-guaranteed.`,
      'Recommend stress-testing payout assumptions at 70%–80% fulfillment.',
    ],
  }
}

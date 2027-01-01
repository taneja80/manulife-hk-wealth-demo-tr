import type { HoldingRow } from './holisticSummary';
import { inferHoldingPillar } from './holisticSummary';
import type { ExplainableRule } from './protection360';

export interface RetirementReadinessReport {
  badge: 'ILLUSTRATION';
  score: number; // 0 - 100
  isPartial: boolean;
  projectedNestEggHkd: number;
  targetNestEggHkd: number;
  projectedMonthlyIncomeHkd: number;
  targetMonthlyIncomeHkd: number;
  monthlyIncomeGapHkd: number;
  yearsToRetirement: number;
  assumptions: {
    targetRetirementAge: number;
    drawdownYears: number;
    illustrativeRealReturnPct: number;
    hkBenchmarkNote: string;
  };
  consentValueExchangePrompt: string | null;
  whyAmISeeingThis: ExplainableRule;
}

export interface ContextualNudge {
  id: string;
  pillar: 'ilp' | 'retirement' | 'investment' | 'consent' | 'protection';
  severity: 'High' | 'Medium' | 'Info';
  title: string;
  detail: string;
  suggestedActionLabel: string;
  whyAmISeeingThis: ExplainableRule;
}

export function calculateRetirementReadiness(params: {
  age: number;
  annualIncomeHkd: number;
  holdings: HoldingRow[];
  mpfShared: boolean;
  monthlyRetirementContributionHkd?: number;
  targetRetirementAge?: number;
  targetMonthlyIncomeHkd?: number;
}): RetirementReadinessReport {
  const {
    age,
    annualIncomeHkd,
    holdings,
    mpfShared,
    monthlyRetirementContributionHkd = 15000,
    targetRetirementAge = 65,
  } = params;

  const safeAge = Number.isFinite(Number(age)) ? Number(age) : 45;
  const safeTargetAge = Number.isFinite(Number(targetRetirementAge)) ? Number(targetRetirementAge) : 65;
  const safeIncome = Math.max(0, Number.isFinite(Number(annualIncomeHkd)) ? Number(annualIncomeHkd) : 0);
  const safeMonthly = Math.max(0, Number.isFinite(Number(monthlyRetirementContributionHkd)) ? Number(monthlyRetirementContributionHkd) : 15000);

  const yearsToRetirement = Math.max(0, safeTargetAge - safeAge);
  const drawdownYears = 23; // HK longevity planning (to age ~88)
  const realReturn = 0.04; // 4% illustrative net real growth

  // Target monthly income: user override or 50% of current income (bounded HK$25k - HK$65k)
  const rawOverrideTarget = Number(params.targetMonthlyIncomeHkd);
  const targetMonthlyIncomeHkd =
    params.targetMonthlyIncomeHkd !== undefined && Number.isFinite(rawOverrideTarget) && rawOverrideTarget > 0
      ? rawOverrideTarget
      : Math.min(65000, Math.max(25000, Math.round((safeIncome * 0.45) / 12 / 1000) * 1000));
  const targetNestEggHkd = Math.max(6480000, targetMonthlyIncomeHkd * 12 * drawdownYears * 0.85);

  const mpfVal = mpfShared
    ? holdings
        .filter((h) => inferHoldingPillar(h) === 'mpf')
        .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0)
    : 0;
  const nonMpfWealth = holdings
    .filter((h) => inferHoldingPillar(h) !== 'mpf')
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);

  // Assume 70% of consented non-MPF wealth + 100% of consented MPF contributes to retirement pool
  const currentBase = mpfVal + nonMpfWealth * 0.7;

  // Compound current base + monthly contributions (no compounding when already at/past target age)
  const fvBase = yearsToRetirement === 0 ? currentBase : currentBase * Math.pow(1 + realReturn, yearsToRetirement);
  const fvContrib =
    yearsToRetirement === 0
      ? 0
      : safeMonthly * 12 * ((Math.pow(1 + realReturn, yearsToRetirement) - 1) / realReturn);

  const projectedNestEggHkd = Math.round(fvBase + fvContrib);
  const projectedMonthlyIncomeHkd = Math.round(projectedNestEggHkd / (drawdownYears * 12 * 0.85));
  const monthlyIncomeGapHkd = Math.max(0, targetMonthlyIncomeHkd - projectedMonthlyIncomeHkd);
  const score = Math.min(100, Math.max(10, Math.round((projectedNestEggHkd / targetNestEggHkd) * 100)));

  return {
    badge: 'ILLUSTRATION',
    score,
    isPartial: !mpfShared,
    projectedNestEggHkd,
    targetNestEggHkd,
    projectedMonthlyIncomeHkd,
    targetMonthlyIncomeHkd,
    monthlyIncomeGapHkd,
    yearsToRetirement,
    assumptions: {
      targetRetirementAge: safeTargetAge,
      drawdownYears,
      illustrativeRealReturnPct: 4.0,
      hkBenchmarkNote: 'Anchored to HK retirement reserve guideline (HK$6.48M+ baseline, longevity to age 88).',
    },
    consentValueExchangePrompt: !mpfShared
      ? 'Partial View — MPF not shared. Share your Manulife MPF balance with your advisor to unlock your complete Retirement Readiness Index, fee-overlap check, and HK$60,000 TVC tax optimization. Health & claims data remains strictly private.'
      : null,
    whyAmISeeingThis: {
      ruleName: 'Retirement Readiness Index (Illustrative Projection)',
      dataUsed: [
        `Age ${safeAge} -> Target Age ${safeTargetAge} (${yearsToRetirement} yrs)`,
        mpfShared ? `Consented MPF Balance: HK$${mpfVal.toLocaleString()}` : 'MPF Excluded (Not Shared)',
        `Consented Wealth Base (70% retirement weighting): HK$${Math.round(nonMpfWealth * 0.7).toLocaleString()}`,
      ],
      excludedNotice: 'Excluded: Private health claims and unconsented pillars are never used.',
      disclaimer: 'Hypothetical illustration assuming 4.0% p.a. real return; actual market outcomes vary.',
    },
  };
}

export function generateContextualNudges(params: {
  holdings: HoldingRow[];
  goals: Array<{ title: string; target_amount_hkd: number; current_allocated_hkd: number; target_year: number; monthly_contribution_hkd: number }>;
  unsharedPillars: string[];
  riskProfileExpired: boolean;
}): ContextualNudge[] {
  const nudges: ContextualNudge[] = [];

  if (params.riskProfileExpired) {
    nudges.push({
      id: 'nudge-risk-expired',
      pillar: 'investment',
      severity: 'High',
      title: 'Risk Profile Expired — Required Before New Recommendations',
      detail: 'Your suitability risk profile is over 12 months old. Renewing takes 2 minutes and unlocks approved model portfolios.',
      suggestedActionLabel: 'Renew Risk Profile',
      whyAmISeeingThis: {
        ruleName: 'SFC / IA Suitability Currency Rule',
        dataUsed: ['Risk Profile Expiry Date > 12 months'],
        excludedNotice: 'Health & claims data excluded.',
        disclaimer: 'Compliance gate — blocks product recommendations until renewed.',
      },
    });
  }

  // ILP Concentration & Future Premium Mismatch Nudge
  const ilpHoldings = params.holdings.filter((h) => inferHoldingPillar(h) === 'ilp');
  const ilpTotal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);
  if (ilpTotal > 0) {
    const asiaTotal = ilpHoldings
      .filter((h) => h.asset_class === 'HK/China Equity')
      .reduce((s, h) => s + Number(h.market_value_hkd), 0);
    const asiaPct = Math.round((asiaTotal / ilpTotal) * 100);
    const futureAsiaPct = ilpHoldings
      .filter((h) => h.asset_class === 'HK/China Equity')
      .reduce((s, h) => s + Number(h.future_premium_allocation_pct || 0), 0);

    if (asiaPct >= 50 || futureAsiaPct >= 80) {
      nudges.push({
        id: 'nudge-ilp-concentration',
        pillar: 'ilp',
        severity: 'High',
        title: `ILP Concentration Flag (${asiaPct}% HK/China & Asia Equities)`,
        detail:
          futureAsiaPct >= 80
            ? `Existing holdings are ${asiaPct}% concentrated and ${futureAsiaPct}% of future premiums still flow into the same regional funds.`
            : `Existing ILP holdings exceed the 50% single-region diversification threshold.`,
        suggestedActionLabel: 'Review ILP Holdings & Future Premiums',
        whyAmISeeingThis: {
          ruleName: 'ILP Regional Concentration & Allocation Drift Check',
          dataUsed: [`ILP HK/China Exposure: ${asiaPct}%`, `Future Premium Split: ${futureAsiaPct}%`],
          excludedNotice: 'Health & claims data excluded.',
          disclaimer: 'Diagnostic flag only — not a recommendation to switch funds.',
        },
      });
    }
  }

  // MPF Consolidation Nudge
  const mpfHoldings = params.holdings.filter((h) => inferHoldingPillar(h) === 'mpf');
  if (mpfHoldings.length >= 2) {
    nudges.push({
      id: 'nudge-mpf-consolidate',
      pillar: 'retirement',
      severity: 'Medium',
      title: `${mpfHoldings.length} Separate MPF Accounts Detected`,
      detail: 'Consolidating legacy employer accounts simplifies asset mix tracking and lets you compare Fund Expense Ratios before using eMPF.',
      suggestedActionLabel: 'Review MPF & eMPF Handoff',
      whyAmISeeingThis: {
        ruleName: 'Fragmented MPF Account Check',
        dataUsed: [`MPF Account Count: ${mpfHoldings.length}`],
        excludedNotice: 'Health & claims data excluded.',
        disclaimer: 'Educational flag only; consolidation executes on Hong Kong eMPF Platform.',
      },
    });
  }

  // Regular Savings Plan (RSP) Goal Nudge
  const underfundedNoRsp = params.goals.find(
    (g) => Number(g.monthly_contribution_hkd) === 0 && Number(g.current_allocated_hkd) < Number(g.target_amount_hkd) * 0.5
  );
  if (underfundedNoRsp) {
    const gap = Math.max(0, Number(underfundedNoRsp.target_amount_hkd) - Number(underfundedNoRsp.current_allocated_hkd));
    const yearsLeft = Math.max(1, Number(underfundedNoRsp.target_year) - 2026);
    const estMonthly = Math.round(gap / (yearsLeft * 12) / 500) * 500;
    nudges.push({
      id: 'nudge-rsp-goal',
      pillar: 'investment',
      severity: 'Medium',
      title: `Start a Regular Savings Plan for "${underfundedNoRsp.title}"`,
      detail: `Currently HK$0/month scheduled toward a HK$${Number(underfundedNoRsp.target_amount_hkd).toLocaleString()} target (${underfundedNoRsp.target_year}). Automating ~HK$${Math.min(15000, Math.max(2000, estMonthly)).toLocaleString()}/mo helps close the gap systematically.`,
      suggestedActionLabel: 'Model Monthly RSP',
      whyAmISeeingThis: {
        ruleName: 'Unfunded Goal Contribution Rule',
        dataUsed: [`Goal: ${underfundedNoRsp.title}`, 'Current Monthly Contribution: HK$0'],
        excludedNotice: 'Health & claims data excluded.',
        disclaimer: 'Illustration only — subject to suitability & current risk profile.',
      },
    });
  }

  // Value-Exchange Client Consent Nudge
  if (params.unsharedPillars.length > 0) {
    nudges.push({
      id: 'nudge-cross-lob-consent',
      pillar: 'consent',
      severity: 'Info',
      title: 'Unlock Holistic Cross-Line Advisory View',
      detail: `You currently keep ${params.unsharedPillars.map((p) => p.toUpperCase()).join(', ')} separate. Sharing lets your advisor check fee overlap, tax caps, and retirement readiness in one meeting — revocable in 1 tap.`,
      suggestedActionLabel: 'Manage Sharing in Consent Centre',
      whyAmISeeingThis: {
        ruleName: 'Purpose-Based Consent Completeness Notice',
        dataUsed: [`Unshared Pillars: ${params.unsharedPillars.join(', ')}`],
        excludedNotice: 'Declining never affects standalone service. Health claims stay private.',
        disclaimer: 'Voluntary preference under HK PDPO.',
      },
    });
  }

  return nudges;
}

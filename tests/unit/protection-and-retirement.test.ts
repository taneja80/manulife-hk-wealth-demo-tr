import { describe, it, expect } from 'vitest';
import { calculateProtection360 } from '@/lib/quant/protection360';
import {
  calculateRetirementReadiness,
  generateContextualNudges,
} from '@/lib/quant/retirementReadiness';
import type { HoldingRow, PolicyRow } from '@/lib/quant/holisticSummary';
import { KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong';

const KELVIN_HOLDINGS: HoldingRow[] = KELVIN_WONG_PERSONA.holdings.map((h, i) => ({
  ...h,
  ...KELVIN_WONG_PERSONA.holding_meta[i],
}));

const KELVIN_POLICIES: PolicyRow[] = KELVIN_WONG_PERSONA.policies.map((p, i) => ({
  policy_type: p.policy_type,
  plan_name: p.plan_name,
  sum_assured_hkd: p.sum_assured_hkd,
  annual_premium_hkd: p.annual_premium_hkd,
  status: p.status ?? 'Active',
  tax_deductible: p.tax_deductible ?? false,
  covered_person: p.covered_person,
  ...KELVIN_WONG_PERSONA.policy_meta[i],
}));

const KELVIN_GOALS = KELVIN_WONG_PERSONA.goals.map((g) => ({
  title: g.title,
  target_amount_hkd: g.target_amount_hkd,
  current_allocated_hkd: g.current_allocated_hkd,
  target_year: g.target_year,
  monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
}));

describe('Protection 360 Wheel (Deterministic Illustration)', () => {
  it('flags Kelvin Wong CI & Life income-replacement gaps while marking Medical/VHIS covered', () => {
    const report = calculateProtection360({
      annualIncomeHkd: KELVIN_WONG_PERSONA.annual_income_hkd,
      hasDependants: true,
      policies: KELVIN_POLICIES,
      ilpAccountValueHkd: 1450000,
    });

    expect(report.badge).toBe('ILLUSTRATION');
    expect(report.quadrants).toHaveLength(4);
    expect(report.overallScore).toBeGreaterThan(0);
    expect(report.overallScore).toBeLessThanOrEqual(100);

    const medical = report.quadrants.find((q) => q.key === 'medical');
    const ci = report.quadrants.find((q) => q.key === 'critical_illness');
    const life = report.quadrants.find((q) => q.key === 'life_income');
    const disability = report.quadrants.find((q) => q.key === 'disability_accident');

    expect(medical?.status).toBe('Covered');
    expect(ci?.status).toBe('Partial Gap'); // 1M vs 3x 1.68M (5.04M)
    expect(life?.status).toBe('Partial Gap'); // 3.52M vs 5x 1.68M (8.4M)
    expect(disability?.status).toBe('Unprotected');
    expect(report.whyAmISeeingThis.excludedNotice.toLowerCase()).toContain('private health claims');
  });
});

describe('Retirement Readiness Index & Contextual Nudges', () => {
  it('computes a 0-100 score and surfaces an inline consent value-exchange prompt when MPF is unshared', () => {
    const full = calculateRetirementReadiness({
      age: KELVIN_WONG_PERSONA.age,
      annualIncomeHkd: KELVIN_WONG_PERSONA.annual_income_hkd,
      holdings: KELVIN_HOLDINGS,
      mpfShared: true,
      monthlyRetirementContributionHkd: 18000,
      targetRetirementAge: 65,
      targetMonthlyIncomeHkd: 45000,
    });

    const partial = calculateRetirementReadiness({
      age: KELVIN_WONG_PERSONA.age,
      annualIncomeHkd: KELVIN_WONG_PERSONA.annual_income_hkd,
      holdings: KELVIN_HOLDINGS,
      mpfShared: false,
      monthlyRetirementContributionHkd: 18000,
      targetRetirementAge: 65,
      targetMonthlyIncomeHkd: 45000,
    });

    expect(full.badge).toBe('ILLUSTRATION');
    expect(full.isPartial).toBe(false);
    expect(full.consentValueExchangePrompt).toBeNull();
    expect(full.score).toBeGreaterThanOrEqual(10);
    expect(full.score).toBeLessThanOrEqual(100);

    expect(partial.isPartial).toBe(true);
    expect(partial.projectedNestEggHkd).toBeLessThan(full.projectedNestEggHkd);
    expect(partial.consentValueExchangePrompt).toContain('Partial View');
    expect(partial.consentValueExchangePrompt).toContain('Health & claims data remains strictly private');
  });

  it('triggers all expected deterministic nudges for Kelvin Wong with explainability drawers', () => {
    const nudges = generateContextualNudges({
      holdings: KELVIN_HOLDINGS,
      goals: KELVIN_GOALS,
      unsharedPillars: ['mpf'],
      riskProfileExpired: true,
    });

    const ids = nudges.map((n) => n.id);
    expect(ids).toContain('nudge-risk-expired');
    expect(ids).toContain('nudge-ilp-concentration');
    expect(ids).toContain('nudge-mpf-consolidate');
    expect(ids).toContain('nudge-rsp-goal');
    expect(ids).toContain('nudge-cross-lob-consent');

    for (const nudge of nudges) {
      expect(nudge.whyAmISeeingThis.ruleName.length).toBeGreaterThan(3);
      expect(nudge.whyAmISeeingThis.dataUsed.length).toBeGreaterThan(0);
    }
  });
});

import { describe, it, expect } from 'vitest';
import {
  buildHolisticSummary,
  type ConsentRecord,
  type HoldingRow,
  type PolicyRow,
} from '@/lib/quant/holisticSummary';
import { KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong';

const ALL_SHARED_CONSENTS: ConsentRecord[] = [
  { pillar: 'life', shared_with_advisor: true },
  { pillar: 'health', shared_with_advisor: true },
  { pillar: 'ilp', shared_with_advisor: true },
  { pillar: 'mpf', shared_with_advisor: true },
  { pillar: 'investment', shared_with_advisor: true },
];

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

describe('buildHolisticSummary (Principles 3, 4 & 8)', () => {
  it('separates Managed Wealth AUM from Protection Coverage and includes 105% ILP death benefit', () => {
    const summary = buildHolisticSummary({
      holdings: KELVIN_HOLDINGS,
      policies: KELVIN_POLICIES,
      consents: ALL_SHARED_CONSENTS,
      surface: 'advisor',
      hasOpenHealthRequest: true,
    });

    // Kelvin: ILP 1,450,000 + MPF 1,220,000 + iFUNDS 320,000 = 2,990,000
    expect(summary.managedWealthAum.policyWrappedIlpHkd).toBe(1450000);
    expect(summary.managedWealthAum.preservedRetirementMpfHkd).toBe(1220000);
    expect(summary.managedWealthAum.liquidInvestmentsHkd).toBe(320000);
    expect(summary.managedWealthAum.totalConsentedAumHkd).toBe(2990000);
    expect(summary.managedWealthAum.excludedPillars).toEqual([]);

    // Protection is strictly separate: Whole Life (2,000,000) + 105% ILP death benefit (1,522,500)
    expect(summary.protectionCoverage.ilpDeathBenefitIncludedHkd).toBe(1522500);
    expect(summary.protectionCoverage.lifeSumAssuredHkd).toBe(3522500);
    expect(summary.protectionCoverage.criticalIllnessSumAssuredHkd).toBe(1000000);
    expect(summary.protectionCoverage.medicalAnnualLimitHkd).toBe(6000000);

    // Confirm all 4 distinct pillar cards are present with FACT badges
    expect(summary.pillars).toHaveLength(4);
    expect(summary.pillars.every((p) => p.badge === 'FACT')).toBe(true);

    // Health status flag is neutral — no medical details
    const protCard = summary.pillars.find((p) => p.key === 'protection');
    expect(protCard?.secondaryDetail).toContain('Health service request open');
    expect(protCard?.secondaryDetail.toLowerCase()).not.toContain('mri');
    expect(protCard?.secondaryDetail.toLowerCase()).not.toContain('gleneagles');
  });

  it('masks MPF from Advisor view when withdrawn while preserving full Client standalone visibility (J9)', () => {
    const mpfWithdrawn: ConsentRecord[] = ALL_SHARED_CONSENTS.map((c) =>
      c.pillar === 'mpf' ? { ...c, shared_with_advisor: false } : c
    );

    const advisorSummary = buildHolisticSummary({
      holdings: KELVIN_HOLDINGS,
      policies: KELVIN_POLICIES,
      consents: mpfWithdrawn,
      surface: 'advisor',
    });

    expect(advisorSummary.managedWealthAum.excludedPillars).toEqual(['mpf']);
    expect(advisorSummary.managedWealthAum.preservedRetirementMpfHkd).toBe(0);
    // 2,990,000 - 1,220,000 MPF = 1,770,000
    expect(advisorSummary.managedWealthAum.totalConsentedAumHkd).toBe(1770000);

    const advisorRetCard = advisorSummary.pillars.find((p) => p.key === 'retirement');
    expect(advisorRetCard?.sharingState).toBe('Not Shared by Client');
    expect(advisorRetCard?.primaryMetricValueHkd).toBeNull();

    // Client surface ALWAYS retains standalone MPF visibility
    const clientSummary = buildHolisticSummary({
      holdings: KELVIN_HOLDINGS,
      policies: KELVIN_POLICIES,
      consents: mpfWithdrawn,
      surface: 'client',
    });

    expect(clientSummary.managedWealthAum.preservedRetirementMpfHkd).toBe(1220000);
    expect(clientSummary.managedWealthAum.totalConsentedAumHkd).toBe(2990000);
    const clientRetCard = clientSummary.pillars.find((p) => p.key === 'retirement');
    expect(clientRetCard?.sharingState).toBe('Shared');
    expect(clientRetCard?.primaryMetricValueHkd).toBe(1220000);
  });

  it('distinguishes Unlinked pillars from zero balances', () => {
    const summary = buildHolisticSummary({
      holdings: [],
      policies: [],
      consents: ALL_SHARED_CONSENTS,
      surface: 'advisor',
    });

    const ilpCard = summary.pillars.find((p) => p.key === 'ilp');
    const retCard = summary.pillars.find((p) => p.key === 'retirement');
    const invCard = summary.pillars.find((p) => p.key === 'investment');

    expect(ilpCard?.sharingState).toBe('Unlinked');
    expect(ilpCard?.primaryMetricValueHkd).toBeNull();
    expect(retCard?.sharingState).toBe('Unlinked');
    expect(invCard?.sharingState).toBe('Unlinked');
  });
});

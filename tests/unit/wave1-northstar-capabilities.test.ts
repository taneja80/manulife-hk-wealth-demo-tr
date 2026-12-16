import { describe, expect, it } from 'vitest';
import { MARKET_BRIEFINGS } from '@/data/market-briefings';
import {
  KELVIN_INITIAL_CASE,
  KELVIN_PROPOSAL_ID,
  KELVIN_WONG_ID,
  KELVIN_WONG_PERSONA,
} from '@/data/seed-kelvin-wong';
import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas';
import { enrichClient } from '@/lib/enrich-client';
import { projectFederatedClient } from '@/lib/federated-view';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';
import { computeConfirmedPortfolioShift } from '@/lib/quant/confirmOutcome';
import { evaluateGoalTrajectory } from '@/lib/quant/goalTracker';
import {
  buildPortfolioBreakdown,
  type PortfolioDimension,
} from '@/lib/quant/portfolioAnalytics';
import { buildTodayIntelligenceCockpit } from '@/lib/quant/todayIntelligence';
import type { Goal, Holding, Policy, Proposal } from '@/lib/types';

function makeKelvinFixtures(): {
  holdings: Holding[];
  policies: Policy[];
  goals: Goal[];
} {
  const holdings: Holding[] = KELVIN_WONG_PERSONA.holdings.map((h, i) => ({
    ...h,
    ...KELVIN_WONG_PERSONA.holding_meta[i],
    id: `k-h-${i}`,
    currency: h.currency ?? 'HKD',
    as_of_at: '2026-12-16T08:00:00.000Z',
  }));
  const policies: Policy[] = KELVIN_WONG_PERSONA.policies.map((p, i) => ({
    ...p,
    ...KELVIN_WONG_PERSONA.policy_meta[i],
    id: `k-p-${i}`,
    status: p.status ?? 'Active',
    tax_deductible: p.tax_deductible ?? false,
    covered_person: p.covered_person ?? 'Self',
    as_of_at: '2026-12-16T08:00:00.000Z',
  }));
  const goals: Goal[] = KELVIN_WONG_PERSONA.goals.map((g, i) => ({
    ...g,
    id: `k-g-${i}`,
    monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
  }));
  return { holdings, policies, goals };
}

describe('Wave 1: Drillable AUM & Portfolio Visualisation (5 Dimensions)', () => {
  it('reconciles identical totalAumHkd across all 5 dimensions and flags Kelvin ILP dual-view concentration', () => {
    const { holdings } = makeKelvinFixtures();
    const dimensions: PortfolioDimension[] = [
      'asset_class',
      'product',
      'fund',
      'account',
      'currency',
    ];

    const reports = dimensions.map((dim) =>
      buildPortfolioBreakdown(
        holdings,
        KELVIN_WONG_PERSONA.risk_profile,
        dim,
        new Date('2026-12-16T12:00:00.000Z').getTime(),
      ),
    );

    // Every dimension must report exact reconciled total HK$2,990,000
    for (const rep of reports) {
      expect(rep.totalAumHkd).toBe(2990000);
      expect(rep.benchmarkModelCode).toBe('MNL-BB-05');
      expect(rep.freshness.status).toBe('known');
      expect(rep.slices.reduce((s, x) => s + x.valueHkd, 0)).toBe(2990000);
    }

    const assetClassReport = reports[0];
    const hkRow = assetClassReport.targetVsCurrent.find(
      (r) => r.assetClass === 'HK/China Equity',
    );
    expect(hkRow?.status).toBe('Overweight');
    expect(hkRow?.currentPct).toBeGreaterThan(40);
    expect(assetClassReport.ilpDualView.hasIlp).toBe(true);
    expect(assetClassReport.ilpDualView.existingAsiaPct).toBe(70);
    expect(assetClassReport.ilpDualView.futureAsiaPct).toBe(100);
  });
});

describe('Wave 1: Persistent Goals Operating System', () => {
  it('evaluates Kelvin 2036 University goal with explicit fee/inflation math, what-if upside, and monotonic bands', () => {
    const { holdings, goals } = makeKelvinFixtures();
    const eduGoal = goals.find((g) => g.title.includes('2036'))!;

    const baseline = evaluateGoalTrajectory({
      goal: eduGoal,
      holdings,
      mpfShared: true,
    });
    expect(baseline.status).toBe('Off Track');
    expect(baseline.projectedConservativeHkd).toBeLessThan(baseline.projectedBaseHkd);
    expect(baseline.projectedBaseHkd).toBeLessThan(baseline.projectedOptimisticHkd);
    expect(baseline.assumptions.weightedFeePct).toBeGreaterThan(1.4);
    expect(baseline.assumptions.netRealReturnPct).toBeLessThan(
      baseline.assumptions.grossNominalReturnPct,
    );

    const whatIf = evaluateGoalTrajectory({
      goal: eduGoal,
      holdings,
      mpfShared: true,
      overrides: { monthlyContributionHkd: 18000 },
    });
    expect(whatIf.hasScenarioOverrides).toBe(true);
    expect(whatIf.projectedBaseHkd).toBeGreaterThan(baseline.projectedBaseHkd);
    expect(whatIf.scenarioDeltaHkd).toBeGreaterThan(2000000);
  });

  it('marks retirement goals as Partial when MPF consent is withdrawn', () => {
    const { holdings, goals } = makeKelvinFixtures();
    const retireGoal = goals.find((g) => g.title.toLowerCase().includes('retire'))!;

    const full = evaluateGoalTrajectory({
      goal: retireGoal,
      holdings,
      mpfShared: true,
    });
    const partial = evaluateGoalTrajectory({
      goal: retireGoal,
      holdings,
      mpfShared: false,
    });

    expect(full.isPartial).toBe(false);
    expect(partial.isPartial).toBe(true);
    expect(partial.partialNotice).toContain('MPF');
    expect(partial.currentAllocatedHkd).toBeLessThan(full.currentAllocatedHkd);
  });
});

describe('Wave 1: 4-Lane Today Intelligence Cockpit & Consent-Safe Market Matching', () => {
  const nowMs = new Date('2026-12-16T12:00:00.000Z').getTime();

  it('populates all 4 lanes, excludes unconsented MPF clients from MPF market briefings, and keeps zero banking terms', () => {
    const { holdings, policies, goals } = makeKelvinFixtures();
    const kelvinBase = enrichClient(
      {
        id: KELVIN_WONG_ID,
        full_name: KELVIN_WONG_PERSONA.full_name,
        age: KELVIN_WONG_PERSONA.age,
        cohort: KELVIN_WONG_PERSONA.cohort,
        occupation: KELVIN_WONG_PERSONA.occupation ?? null,
        household_summary: KELVIN_WONG_PERSONA.household_summary ?? null,
        annual_income_hkd: KELVIN_WONG_PERSONA.annual_income_hkd,
        risk_profile: KELVIN_WONG_PERSONA.risk_profile,
        preferred_currency: KELVIN_WONG_PERSONA.preferred_currency ?? null,
        days_since_last_contact: KELVIN_WONG_PERSONA.days_since_last_contact,
        digital_intent_score: KELVIN_WONG_PERSONA.digital_intent_score,
        lapse_risk_flag: false,
        is_seed_data: true,
      },
      holdings,
      policies,
      goals,
      [
        {
          id: 'prop-ops-1',
          client_id: KELVIN_WONG_ID,
          title: 'Ops Exception Test Proposal',
          initiated_by: 'Advisor',
          status: 'Submitted',
          rail_status: 'Ops Exception',
          recommended_actions: [],
          projected_impact: { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: 0, monthlyIncomeBoostHkd: 0 },
          advisor_suitability_rationale: null,
          pdf_email_draft: null,
          is_seed_data: true,
        } as Proposal,
      ],
      [],
      [],
      'mint',
    );
    const kelvinProjected = projectFederatedClient(kelvinBase, {
      cases: [KELVIN_INITIAL_CASE],
      consents: [
        { pillar: 'life', shared_with_advisor: true },
        { pillar: 'health', shared_with_advisor: true },
        { pillar: 'ilp', shared_with_advisor: true },
        { pillar: 'mpf', shared_with_advisor: true },
        { pillar: 'investment', shared_with_advisor: true },
      ],
      claims: [],
      hasWarmHandoff: false,
      surface: 'advisor',
      nowMs,
    });

    const patrickBundle = VELOCITY_PERSONA_BUNDLES.find(
      (b) => b.persona.full_name === 'Patrick Cheung',
    )!;
    const patrickBase = enrichClient(
      {
        id: patrickBundle.persona.id,
        full_name: patrickBundle.persona.full_name,
        age: patrickBundle.persona.age,
        cohort: patrickBundle.persona.cohort,
        occupation: patrickBundle.persona.occupation ?? null,
        household_summary: patrickBundle.persona.household_summary ?? null,
        annual_income_hkd: patrickBundle.persona.annual_income_hkd,
        risk_profile: patrickBundle.persona.risk_profile,
        preferred_currency: patrickBundle.persona.preferred_currency ?? null,
        days_since_last_contact: patrickBundle.persona.days_since_last_contact,
        digital_intent_score: patrickBundle.persona.digital_intent_score,
        lapse_risk_flag: false,
        is_seed_data: true,
      },
      patrickBundle.persona.holdings.map((h, i) => ({
        ...h,
        ...patrickBundle.persona.holding_meta[i],
        id: `p-h-${i}`,
        currency: h.currency ?? 'HKD',
        as_of_at: '2026-12-16T08:00:00.000Z',
      })),
      patrickBundle.persona.policies.map((p, i) => ({
        ...p,
        ...patrickBundle.persona.policy_meta[i],
        id: `p-p-${i}`,
        status: p.status ?? 'Active',
        tax_deductible: p.tax_deductible ?? false,
        covered_person: p.covered_person ?? 'Self',
        as_of_at: '2026-12-16T08:00:00.000Z',
      })),
      patrickBundle.persona.goals.map((g, i) => ({
        ...g,
        id: `p-g-${i}`,
        monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
      })),
      [],
      [],
      [],
      'blue',
    );
    const patrickProjected = projectFederatedClient(patrickBase, {
      cases: [patrickBundle.caseRecord],
      consents: [
        { pillar: 'life', shared_with_advisor: true },
        { pillar: 'health', shared_with_advisor: true },
        { pillar: 'ilp', shared_with_advisor: true },
        { pillar: 'mpf', shared_with_advisor: false },
        { pillar: 'investment', shared_with_advisor: true },
      ],
      claims: [],
      hasWarmHandoff: false,
      surface: 'advisor',
      nowMs,
    });

    const cockpit = buildTodayIntelligenceCockpit(
      [kelvinProjected, patrickProjected],
      [],
      nowMs,
    );

    expect(cockpit.clientImpact.length).toBeGreaterThan(0);
    expect(cockpit.marketBriefings).toHaveLength(4);
    expect(cockpit.serviceExceptions.some((e) => e.signalId.includes('risk-exp'))).toBe(true);
    expect(cockpit.serviceExceptions.some((e) => e.signalId.includes('exc-ops'))).toBe(true);
    expect(cockpit.meetingsAndObligations.length).toBeGreaterThan(0);

    // MPF briefing must match Kelvin (consented) and MUST NOT include Patrick (unconsented MPF)
    const mpfMatch = cockpit.marketBriefings.find(
      (m) => m.briefing.ruleType === 'mpf_portability_check',
    )!;
    expect(mpfMatch.affectedClients.some((c) => c.clientId === KELVIN_WONG_ID)).toBe(true);
    expect(mpfMatch.affectedClients.some((c) => c.clientId === patrickBundle.persona.id)).toBe(
      false,
    );

    expect(findProhibitedBankingTerms(JSON.stringify(MARKET_BRIEFINGS))).toEqual([]);
    expect(findProhibitedBankingTerms(JSON.stringify(cockpit))).toEqual([]);
  });
});

describe('Wave 1: Closed-Loop Provider Confirmation Outcome Shift', () => {
  it('rebalances Kelvin ILP holdings from 70% to 10% HK/China, lowers weighted fee, preserves ILP value, and funds 2036 RSP', () => {
    const { holdings, goals } = makeKelvinFixtures();
    const proposal = KELVIN_WONG_PERSONA.initial_proposals![0];

    const shift = computeConfirmedPortfolioShift({
      proposal: {
        id: KELVIN_PROPOSAL_ID,
        title: proposal.title,
        pillar: 'ilp',
        recommended_actions: proposal.recommended_actions,
        no_change_baseline: { selectedModelCode: 'MNL-BB-05' },
      },
      clientId: KELVIN_WONG_ID,
      currentHoldings: holdings,
      currentGoals: goals,
      confirmedAtIso: '2026-12-16T14:00:00.000Z',
    });

    expect(shift.outcome.before.asiaConcentrationPct).toBe(70);
    expect(shift.outcome.after.asiaConcentrationPct).toBe(10);
    expect(shift.outcome.after.weightedFeePct).toBe(1.38);

    const ilpAfterTotal = shift.nextHoldings
      .filter((h) => h.category === 'ILAS')
      .reduce((s, h) => s + Number(h.market_value_hkd), 0);
    expect(ilpAfterTotal).toBe(1450000);

    const eduAfter = shift.nextGoals.find((g) => g.title.includes('2036'))!;
    expect(eduAfter.monthly_contribution_hkd).toBe(8000);
    expect(findProhibitedBankingTerms(JSON.stringify(shift))).toEqual([]);
  });
});

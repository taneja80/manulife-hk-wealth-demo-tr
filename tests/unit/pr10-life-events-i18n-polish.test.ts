import { describe, it, expect } from 'vitest';
import {
  simulateLifeEventImpact,
  LIFE_EVENT_DEFINITIONS,
} from '@/lib/quant/lifeEvents';
import { HK_COPY } from '@/lib/i18n/hkCopy';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';
import { KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong';

const KELVIN_POLICIES = KELVIN_WONG_PERSONA.policies.map((p, i) => ({
  ...p,
  ...KELVIN_WONG_PERSONA.policy_meta[i],
}));

describe('PR 10: Interactive Client Life Event Simulator (Journey J3)', () => {
  it('recalculates Protection 360° Wheel immediately for Promotion (+20% income) with ILLUSTRATION badge', () => {
    const res = simulateLifeEventImpact({
      eventKey: 'promotion_20',
      currentAnnualIncomeHkd: KELVIN_WONG_PERSONA.annual_income_hkd, // 1,680,000
      currentHouseholdSummary: KELVIN_WONG_PERSONA.household_summary,
      policies: KELVIN_POLICIES,
      ilpAccountValueHkd: 1450000,
    });

    expect(res.badge).toBe('ILLUSTRATION');
    expect(res.afterIncomeHkd).toBe(2016000);
    expect(res.lifeShortfallDeltaHkd).toBeGreaterThan(0);
    expect(res.ciShortfallDeltaHkd).toBeGreaterThan(0);
    expect(res.afterProtection360.overallScore).toBeLessThanOrEqual(
      res.beforeProtection360.overallScore
    );
    expect(res.afterProtection360.whyAmISeeingThis.excludedNotice.toLowerCase()).toContain(
      'private health claims'
    );
  });

  it('adds HK$2M family obligation on New Baby and HK$4M mortgage shield on Home Purchase', () => {
    const baby = simulateLifeEventImpact({
      eventKey: 'new_baby',
      currentAnnualIncomeHkd: 1200000,
      currentHouseholdSummary: 'Single professional',
      policies: KELVIN_POLICIES,
      ilpAccountValueHkd: 0,
    });
    expect(baby.beforeHasDependants).toBe(false);
    expect(baby.afterHasDependants).toBe(true);
    expect(baby.extraLifeLiabilityHkd).toBe(2000000);
    expect(baby.lifeShortfallDeltaHkd).toBeGreaterThan(2000000);

    const home = simulateLifeEventImpact({
      eventKey: 'home_purchase',
      currentAnnualIncomeHkd: 1680000,
      currentHouseholdSummary: KELVIN_WONG_PERSONA.household_summary,
      policies: KELVIN_POLICIES,
      ilpAccountValueHkd: 1450000,
    });
    expect(home.extraLifeLiabilityHkd).toBe(4000000);
    expect(home.lifeShortfallDeltaHkd).toBe(4000000);
  });

  it('contains zero prohibited retail-banking terms in life event definitions', () => {
    expect(findProhibitedBankingTerms(JSON.stringify(LIFE_EVENT_DEFINITIONS))).toEqual([]);
  });
});

describe('PR 10: Complete EN / 繁體中文 / 粵語 Coverage & Zero Banking Language', () => {
  it('provides full trilingual translations for KPI cards, all 10 filter pills, pillars, life events & 21 Dec 2026 MPF Full Portability', () => {
    const locales = ['en', 'zh-HK', 'yue-HK'] as const;
    const expectedFilterKeys = [
      'all',
      'ready_to_close',
      'maturing_policy',
      'premium_step_up',
      'pre_retirement',
      'zero_protection',
      'underwater',
      'ilp_concentration',
      'risk_expired',
      'warm_handoff',
    ] as const;

    for (const loc of locales) {
      const d = HK_COPY[loc];
      expect(d.advisorOverview.kpiBookAum.length).toBeGreaterThan(2);
      expect(d.advisorOverview.kpiProtectionInForce.length).toBeGreaterThan(2);
      expect(d.advisorOverview.kpiUnderwaterClients.length).toBeGreaterThan(2);
      expect(d.advisorOverview.kpiActiveProposals.length).toBeGreaterThan(2);

      for (const k of expectedFilterKeys) {
        expect(d.advisorOverview.filterPills[k].length).toBeGreaterThan(1);
      }

      expect(d.pillars.subLabels.totalWealthAum.length).toBeGreaterThan(3);
      expect(d.pillars.subLabels.totalProtectionCover.length).toBeGreaterThan(3);
      expect(d.lifeEvents.milestones.new_baby.label.length).toBeGreaterThan(1);
      expect(d.lifeEvents.milestones.promotion_20.label.length).toBeGreaterThan(1);
      expect(d.lifeEvents.milestones.home_purchase.label.length).toBeGreaterThan(1);
      expect(d.lifeEvents.milestones.planning_retirement.label.length).toBeGreaterThan(1);
      expect(d.mpfPortability.dateBadge).toContain('2026');
      expect(d.mpfPortability.title.length).toBeGreaterThan(5);
    }

    // Verify zh-HK and yue-HK are genuinely localized (not English placeholders)
    expect(HK_COPY['zh-HK'].advisorOverview.kpiProtectionInForce).not.toBe(
      HK_COPY.en.advisorOverview.kpiProtectionInForce
    );
    expect(HK_COPY['yue-HK'].lifeEvents.milestones.new_baby.label).not.toBe(
      HK_COPY.en.lifeEvents.milestones.new_baby.label
    );

    // Zero banking terminology in entire i18n dictionary
    expect(findProhibitedBankingTerms(JSON.stringify(HK_COPY))).toEqual([]);
  });
});

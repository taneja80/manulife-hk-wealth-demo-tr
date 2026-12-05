import { describe, it, expect } from 'vitest';
import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';
import { calculateProtection360 } from '@/lib/quant/protection360';

describe('4 New High-Velocity HK Personas (Zero Banking Data)', () => {
  it('defines 4 distinct personas with zero bank/time-deposit references', () => {
    expect(VELOCITY_PERSONA_BUNDLES).toHaveLength(4);
    const serialized = JSON.stringify(VELOCITY_PERSONA_BUNDLES).toLowerCase();
    expect(serialized).not.toContain('time deposit');
    expect(serialized).not.toContain('fixed deposit');
    expect(serialized).not.toContain('bank balance');
    expect(serialized).not.toContain('savings account');
  });

  it('scores Catherine Leung (Maturity), Patrick Cheung (Pre-Retiree), Marcus Ho (Age-50 Step-Up) & Vivian Kwok (Zero Protection) cleanly above flat 55', () => {
    const scores = VELOCITY_PERSONA_BUNDLES.map((b) => {
      const holdings = b.persona.holdings.map((h, i) => ({
        ...h,
        ...b.persona.holding_meta[i],
      }));
      const policies = b.persona.policies.map((p, i) => ({
        ...p,
        ...b.persona.policy_meta[i],
      }));
      return {
        name: b.persona.full_name,
        assessment: calculateClosingPriority({
          id: b.persona.id,
          full_name: b.persona.full_name,
          age: b.persona.age,
          annual_income_hkd: b.persona.annual_income_hkd,
          risk_profile: b.persona.risk_profile,
          digital_intent_score: b.persona.digital_intent_score,
          days_since_last_contact: b.persona.days_since_last_contact,
          holdings,
          policies,
          riskProfileExpiresAt: b.caseRecord.risk_profile_expires_at,
          hasExternalPolicyScan: Boolean(b.externalPolicyScan),
        }),
      };
    });

    const catherine = scores.find((s) => s.name === 'Catherine Leung')!;
    const patrick = scores.find((s) => s.name === 'Patrick Cheung')!;
    const marcus = scores.find((s) => s.name === 'Marcus Ho')!;
    const vivian = scores.find((s) => s.name === 'Vivian Kwok')!;

    expect(catherine.assessment.score).toBeGreaterThanOrEqual(88);
    expect(catherine.assessment.filterTags).toContain('maturing_policy');
    expect(catherine.assessment.isReadyToClose).toBe(true);

    expect(patrick.assessment.score).toBeGreaterThanOrEqual(85);
    expect(patrick.assessment.filterTags).toContain('pre_retirement');

    expect(marcus.assessment.score).toBeGreaterThanOrEqual(85);
    expect(marcus.assessment.filterTags).toContain('premium_step_up');

    expect(vivian.assessment.score).toBeGreaterThanOrEqual(82);
    expect(vivian.assessment.filterTags).toContain('zero_protection');
  });

  it('confirms Vivian Kwok holds HK$2.19M Manulife wealth with 0 Protection 360 coverage', () => {
    const vivian = VELOCITY_PERSONA_BUNDLES.find((b) => b.persona.full_name === 'Vivian Kwok')!;
    expect(vivian.persona.policies).toHaveLength(0);
    const totalWealth = vivian.persona.holdings.reduce((s, h) => s + h.market_value_hkd, 0);
    expect(totalWealth).toBe(2190000);

    const p360 = calculateProtection360({
      annualIncomeHkd: vivian.persona.annual_income_hkd,
      hasDependants: true,
      policies: [],
      ilpAccountValueHkd: 0,
    });
    expect(p360.overallScore).toBe(0);
    expect(p360.quadrants.every((q) => q.status === 'Unprotected')).toBe(true);
  });
});

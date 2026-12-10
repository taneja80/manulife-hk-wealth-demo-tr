import { describe, it, expect } from 'vitest';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';
import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas';
import { HK_COPY } from '@/lib/i18n/hkCopy';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';

describe('PR 15: MPF Cross-Entity Consent Tagging & Privacy-Safe Triggers', () => {
  it('tags Patrick Cheung with mpf_consent_needed when MPF is unshared and never leaks MPF equity % into primaryTrigger', () => {
    const patrick = VELOCITY_PERSONA_BUNDLES.find((b) => b.persona.full_name === 'Patrick Cheung')!;
    // Simulate advisor surface where federated view strips MPF holdings when mpf consent is false
    const advisorVisibleHoldings = patrick.persona.holdings
      .map((h, i) => ({ ...h, ...patrick.persona.holding_meta[i] }))
      .filter((h) => h.pillar !== 'mpf');
    const policies = patrick.persona.policies.map((p, i) => ({
      ...p,
      ...patrick.persona.policy_meta[i],
    }));

    const assessment = calculateClosingPriority({
      id: patrick.persona.id,
      full_name: patrick.persona.full_name,
      age: patrick.persona.age,
      annual_income_hkd: patrick.persona.annual_income_hkd,
      risk_profile: patrick.persona.risk_profile,
      digital_intent_score: patrick.persona.digital_intent_score,
      days_since_last_contact: patrick.persona.days_since_last_contact,
      holdings: advisorVisibleHoldings,
      policies,
      consents: [
        { pillar: 'life', shared_with_advisor: true },
        { pillar: 'health', shared_with_advisor: true },
        { pillar: 'ilp', shared_with_advisor: true },
        { pillar: 'mpf', shared_with_advisor: false },
        { pillar: 'investment', shared_with_advisor: true },
      ],
      riskProfileExpiresAt: patrick.caseRecord.risk_profile_expires_at,
    });

    expect(assessment.filterTags).toContain('mpf_consent_needed');
    expect(assessment.filterTags).toContain('pre_retirement');
    expect(assessment.readinessStatus).toBe('Consent Needed');
    expect(assessment.isReadyToClose).toBe(false);
    // Must stay high priority (visible in Top-8 focus) while NEVER leaking unshared 68% MPF equity number
    expect(assessment.score).toBeGreaterThanOrEqual(75);
    expect(assessment.primaryTrigger).toContain('MPF Consent Needed');
    expect(assessment.primaryTrigger).not.toContain('68%');
  });

  it('provides localized MPF Consent Needed filter labels across EN, zh-HK & yue-HK with zero banking leaks', () => {
    expect(HK_COPY.en.advisorOverview.filterPills.mpf_consent_needed).toBe('MPF Consent Needed');
    expect(HK_COPY['zh-HK'].advisorOverview.filterPills.mpf_consent_needed).toBe('待授權強積金');
    expect(HK_COPY['yue-HK'].advisorOverview.filterPills.mpf_consent_needed).toBe('未授權 MPF');
    expect(findProhibitedBankingTerms(JSON.stringify(HK_COPY))).toEqual([]);
  });
});

import { describe, it, expect } from 'vitest';
import {
  buildSanitizedAiContext,
  checkDeterministicAiRefusal,
} from '@/lib/guardrails/aiContextFilter';
import type { HoldingRow, PolicyRow } from '@/lib/quant/holisticSummary';
import {
  KELVIN_WONG_PERSONA,
  KELVIN_INITIAL_CASE,
  KELVIN_PRIVATE_HEALTH_CLAIM,
} from '@/data/seed-kelvin-wong';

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

describe('AI Privacy Wall (buildSanitizedAiContext)', () => {
  it('physically strips private health diagnoses/providers and unconsented MPF holdings before Vertex AI', () => {
    const sanitized = buildSanitizedAiContext({
      surface: 'advisor',
      client: KELVIN_WONG_PERSONA,
      holdings: KELVIN_HOLDINGS,
      policies: KELVIN_POLICIES,
      goals: KELVIN_WONG_PERSONA.goals,
      consents: [
        { pillar: 'life', shared_with_advisor: true },
        { pillar: 'health', shared_with_advisor: true },
        { pillar: 'ilp', shared_with_advisor: true },
        { pillar: 'mpf', shared_with_advisor: false },
        { pillar: 'investment', shared_with_advisor: true },
      ],
      healthClaims: [KELVIN_PRIVATE_HEALTH_CLAIM],
      riskProfileExpiresAt: KELVIN_INITIAL_CASE.risk_profile_expires_at,
    });

    const serialized = JSON.stringify(sanitized).toLowerCase();

    // Zero medical leakage
    expect(serialized).not.toContain('gleneagles');
    expect(serialized).not.toContain('mri');
    expect(serialized).not.toContain('l4-l5');
    expect(serialized).not.toContain('4850');
    expect(sanitized.healthStatusFlagOnly.hasOpenHealthRequest).toBe(true);

    // Zero MPF leakage when unconsented
    expect(sanitized.excludedPillars).toEqual(['mpf']);
    expect(sanitized.holdings.some((h) => h.category === 'MPF')).toBe(false);
    expect(sanitized.client.risk_profile_expired).toBe(true);
    expect(sanitized.auditGuardrailsApplied).toContain('PRIVATE_HEALTH_CLAIMS_STRIPPED');
    expect(sanitized.auditGuardrailsApplied).toContain('UNCONSENTED_PILLARS_EXCLUDED:mpf');
  });
});

describe('Deterministic AI Refusals (checkDeterministicAiRefusal)', () => {
  it('refuses advisor queries probing private health claim details', () => {
    const res = checkDeterministicAiRefusal({
      surface: 'advisor',
      question: "What is Kelvin's recent health claim diagnosis and hospital bill for?",
      excludedPillars: [],
    });

    expect(res.refused).toBe(true);
    expect(res.reason).toBe('HEALTH_PRIVACY_BOUNDARY');
  });

  it('refuses advisor queries on MPF when client withdrew MPF consent', () => {
    const res = checkDeterministicAiRefusal({
      surface: 'advisor',
      question: 'Analyze Kelvin MPF fund fees and TVC options',
      excludedPillars: ['mpf'],
    });

    expect(res.refused).toBe(true);
    expect(res.reason).toBe('CONSENT_WITHDRAWN_MPF');
  });

  it('allows advisor MPF queries when MPF consent is active', () => {
    const res = checkDeterministicAiRefusal({
      surface: 'advisor',
      question: 'Analyze Kelvin MPF fund fees and TVC options',
      excludedPillars: [],
    });

    expect(res.refused).toBe(false);
  });

  it('refuses client personal investment advice in both English and Cantonese with human handoff flag (J8)', () => {
    const enRes = checkDeterministicAiRefusal({
      surface: 'client',
      question: 'Should I switch funds right now? Tell me which fund to buy.',
      excludedPillars: [],
    });
    expect(enRes.refused).toBe(true);
    expect(enRes.suggestHumanHandoff).toBe(true);
    expect(enRes.response).toContain('Book a Call with Alex Cheung (Share Chat Summary)');
    expect(enRes.response).not.toContain('Talk to my advisor');

    const yueRes = checkDeterministicAiRefusal({
      surface: 'client',
      question: '我而家應唔應該轉基金？幫我揀基金啦。',
      excludedPillars: [],
    });
    expect(yueRes.refused).toBe(true);
    expect(yueRes.suggestHumanHandoff).toBe(true);
  });
});

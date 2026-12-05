import { describe, it, expect } from 'vitest';
import {
  SAMPLE_EXTERNAL_POLICIES,
  maskExternalPolicyForSurface,
  evaluateGl27Guidance,
} from '@/data/sample-external-policies';
import { buildFallbackTalkingPoints } from '@/lib/ai/talkingPointsBuilder';
import { buildSanitizedAiContext } from '@/lib/guardrails/aiContextFilter';
import { KELVIN_WONG_PERSONA, KELVIN_PRIVATE_HEALTH_CLAIM } from '@/data/seed-kelvin-wong';
import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';

describe('PR 8: External Policy X-Ray Masking & HK IA GL27 Guardrails', () => {
  it('masks competitor insurer names and strips internal battlecards completely on client and co_browse surfaces', () => {
    const aiaPreset = SAMPLE_EXTERNAL_POLICIES[0];

    const advisorView = maskExternalPolicyForSurface(aiaPreset, 'advisor');
    expect(advisorView.display_provider_label).toContain('AIA');
    expect(advisorView.internal_battlecard_points.length).toBeGreaterThan(0);

    for (const safeSurface of ['client', 'co_browse'] as const) {
      const masked = maskExternalPolicyForSurface(aiaPreset, safeSurface);
      expect(masked.display_provider_label).toBe('Existing External Policy');
      expect(masked.internal_battlecard_points).toEqual([]);
      expect(JSON.stringify(masked).toLowerCase()).not.toContain('aia');
    }
  });

  it('enforces HK IA GL27 IFS-PR warning for policy replacement while marking additive layering & conversion GL27-safe', () => {
    const additive = evaluateGl27Guidance('additive_layer');
    expect(additive.requiresIfsPr).toBe(false);
    expect(additive.coolingOffDays).toBe(21);

    const conversion = evaluateGl27Guidance('contractual_conversion');
    expect(conversion.requiresIfsPr).toBe(false);

    const replacement = evaluateGl27Guidance('policy_replacement');
    expect(replacement.requiresIfsPr).toBe(true);
    expect(replacement.coolingOffDays).toBe(21);
    expect(replacement.summary).toContain('IFS-PR');
  });
});

describe('PR 8: Verbatim Read-Aloud Call Scripts (EN / 繁體 / 粵語) & Zero Health Leakage', () => {
  it('generates complete 4-part spoken scripts in EN, zh-HK & yue-HK without leaking private health claims', () => {
    const sanitized = buildSanitizedAiContext({
      surface: 'advisor',
      client: KELVIN_WONG_PERSONA,
      holdings: KELVIN_WONG_PERSONA.holdings,
      policies: KELVIN_WONG_PERSONA.policies,
      goals: KELVIN_WONG_PERSONA.goals,
      consents: [
        { pillar: 'life', shared_with_advisor: true },
        { pillar: 'health', shared_with_advisor: true },
        { pillar: 'ilp', shared_with_advisor: true },
        { pillar: 'mpf', shared_with_advisor: true },
        { pillar: 'investment', shared_with_advisor: true },
      ],
      healthClaims: [KELVIN_PRIVATE_HEALTH_CLAIM],
      riskProfileExpiresAt: '2025-10-01T00:00:00Z',
    });

    for (const locale of ['en', 'zh-HK', 'yue-HK'] as const) {
      const script = buildFallbackTalkingPoints({ sanitized, priority: null, locale });
      expect(script.openerSpoken.length).toBeGreaterThan(20);
      expect(script.valueContrastSpoken.length).toBeGreaterThan(20);
      expect(script.objections).toHaveLength(3);
      expect(script.softCloseSpoken.length).toBeGreaterThan(20);
      expect(script.whatsappDraft.length).toBeGreaterThan(15);

      const serialized = JSON.stringify(script).toLowerCase();
      expect(serialized).not.toContain('gleneagles');
      expect(serialized).not.toContain('mri');
      expect(serialized).not.toContain('l4-l5');
    }
  });

  it('tailors spoken opener specifically for Catherine Leung policy maturity without banking references', () => {
    const catherine = VELOCITY_PERSONA_BUNDLES[0];
    const holdings = catherine.persona.holdings.map((h, i) => ({ ...h, ...catherine.persona.holding_meta[i] }));
    const policies = catherine.persona.policies.map((p, i) => ({ ...p, ...catherine.persona.policy_meta[i] }));

    const sanitized = buildSanitizedAiContext({
      surface: 'advisor',
      client: catherine.persona,
      holdings,
      policies,
      goals: catherine.persona.goals,
      consents: [{ pillar: 'life', shared_with_advisor: true }],
      riskProfileExpiresAt: catherine.caseRecord.risk_profile_expires_at,
    });

    const priority = calculateClosingPriority({
      id: catherine.persona.id,
      full_name: catherine.persona.full_name,
      age: catherine.persona.age,
      annual_income_hkd: catherine.persona.annual_income_hkd,
      risk_profile: catherine.persona.risk_profile,
      digital_intent_score: catherine.persona.digital_intent_score,
      holdings,
      policies,
      riskProfileExpiresAt: catherine.caseRecord.risk_profile_expires_at,
    });

    const script = buildFallbackTalkingPoints({ sanitized, priority, locale: 'en' });
    expect(script.openerSpoken).toContain('28 days');
    expect(script.valueContrastSpoken).toContain('MNL-CI-01');
    expect(JSON.stringify(script).toLowerCase()).not.toContain('time deposit');
  });
});

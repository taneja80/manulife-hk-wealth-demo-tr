import { describe, it, expect } from 'vitest';
import {
  selectHumanDiscussionNoteForSpeech,
  buildFallbackTalkingPoints,
} from '@/lib/ai/talkingPointsBuilder';
import { buildSanitizedAiContext } from '@/lib/guardrails/aiContextFilter';
import { KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';

describe('PR 12: Spoken Call Script Filters Automated Digital Signals', () => {
  it('skips automated Digital Signal alerts and picks the latest human discussion note for speech', () => {
    const ctx = buildSanitizedAiContext({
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
      crmNotes: [
        {
          id: 'sys-1',
          channel: 'Digital Signal',
          summary: 'Annual policy anniversary triggered Holistic Review (CASE-2026-HK-0045).',
          include_in_ai_memory: true,
          created_at: '2026-12-06T09:00:00Z',
        },
        {
          id: 'human-1',
          channel: 'Telephone',
          summary: 'Kelvin wants to fund son overseas university in 2036 with zero lock-in.',
          include_in_ai_memory: true,
          created_at: '2026-12-05T09:00:00Z',
        },
      ],
    });

    const picked = selectHumanDiscussionNoteForSpeech(ctx.advisorDiscussionNotes);
    expect(picked?.id).toBe('human-1');

    const script = buildFallbackTalkingPoints({ sanitized: ctx, priority: null, locale: 'en' });
    expect(script.openerSpoken).toContain('overseas university in 2036');
    expect(script.openerSpoken).not.toContain('Annual policy anniversary triggered Holistic Review');
    expect(script.emailBody).not.toContain('Alex Chan');
    expect(script.emailBody).toContain('Alex Cheung');
    expect(findProhibitedBankingTerms(JSON.stringify(script))).toEqual([]);
  });
});

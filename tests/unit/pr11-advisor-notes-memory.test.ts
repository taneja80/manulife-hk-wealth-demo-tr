import { describe, it, expect } from 'vitest';
import {
  detectHealthPhiInNote,
  filterAdvisorNotesForAi,
  formatAdvisorNotesXmlBlock,
  structureRawShorthandDeterministic,
  type AdvisorCrmNote,
} from '@/lib/guardrails/advisorNotesGuard';
import { buildSanitizedAiContext } from '@/lib/guardrails/aiContextFilter';
import { buildFallbackTalkingPoints } from '@/lib/ai/talkingPointsBuilder';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';
import { KELVIN_WONG_PERSONA, KELVIN_PRIVATE_HEALTH_CLAIM } from '@/data/seed-kelvin-wong';

const SAMPLE_ADVISOR_NOTES: AdvisorCrmNote[] = [
  {
    id: 'note-goal-1',
    channel: 'F2F Meeting',
    note_category: 'Life Goal',
    pillar_tag: 'investment',
    summary: 'Kelvin wants son to target Imperial College London in 2036 and prefers zero lock-in RSP.',
    structured_bullets: ['Target Imperial College London 2036', 'Prefers HK$8,000/mo RSP with zero lock-in'],
    include_in_ai_memory: true,
    contains_health_redaction_flag: false,
    created_at: '2026-12-05T09:00:00Z',
  },
  {
    id: 'note-mpf-2',
    channel: 'Telephone',
    note_category: 'Preference',
    pillar_tag: 'mpf',
    summary: 'Interested in consolidating legacy employer MPF into Manulife Core Accumulation Fund (DIS148).',
    include_in_ai_memory: true,
    contains_health_redaction_flag: false,
    created_at: '2026-12-04T15:00:00Z',
  },
  {
    id: 'note-phi-3',
    channel: 'Telephone',
    note_category: 'Meeting Summary',
    pillar_tag: 'all',
    summary: 'Client mentioned Gleneagles Hospital MRI follow-up and L4-L5 diagnosis.',
    include_in_ai_memory: true, // Even if erroneously set true, server guardrail MUST block!
    contains_health_redaction_flag: false,
    created_at: '2026-12-05T10:00:00Z',
  },
  {
    id: 'note-off-4',
    channel: 'F2F Meeting',
    note_category: 'Objection',
    pillar_tag: 'all',
    summary: 'Internal advisor reminder: do not include this rough draft in AI memory.',
    include_in_ai_memory: false,
    contains_health_redaction_flag: false,
    created_at: '2026-12-03T10:00:00Z',
  },
];

describe('PR 11: Medical-PHI Auto-Blocker (EN & Traditional Chinese)', () => {
  it('detects English and Chinese medical/health claim terms reliably', () => {
    expect(detectHealthPhiInNote('Client had MRI scan at Gleneagles Hospital').hasHealthPhi).toBe(true);
    expect(detectHealthPhiInNote('Submitted HK$4,850 health claim receipt for surgery').hasHealthPhi).toBe(true);
    expect(detectHealthPhiInNote('客戶提及住院手術及醫療索償單據').hasHealthPhi).toBe(true);
    expect(detectHealthPhiInNote('Met Kelvin, son targeting Imperial College London in 2036, call Tue 3pm').hasHealthPhi).toBe(false);
  });

  it('physically blocks PHI-containing notes and AI-OFF notes from entering Advisor AI memory', () => {
    const res = filterAdvisorNotesForAi({
      surface: 'advisor',
      notes: SAMPLE_ADVISOR_NOTES,
      excludedPillars: [],
    });

    expect(res.excludedCounts.healthPhiBlocked).toBe(1);
    expect(res.excludedCounts.disabledByAdvisor).toBe(1);
    expect(res.eligibleNotes.map((n) => n.id)).toEqual(['note-goal-1', 'note-mpf-2']);

    const serialized = JSON.stringify(res.eligibleNotes).toLowerCase();
    expect(serialized).not.toContain('gleneagles');
    expect(serialized).not.toContain('mri');
    expect(serialized).not.toContain('l4-l5');
    expect(serialized).not.toContain('rough draft');
  });
});

describe('PR 11: Zero-Leakage Surface Isolation & Consent-Aware Note Memory', () => {
  it('blocks ALL private advisor notes on client and co_browse surfaces inside buildSanitizedAiContext', () => {
    for (const restrictedSurface of ['client', 'co_browse'] as const) {
      const ctx = buildSanitizedAiContext({
        surface: restrictedSurface,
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
        crmNotes: SAMPLE_ADVISOR_NOTES,
      });

      expect(ctx.advisorDiscussionNotes).toEqual([]);
      expect(ctx.auditGuardrailsApplied).toContain('ADVISOR_NOTES_BLOCKED_NON_ADVISOR_SURFACE');
      const raw = JSON.stringify(ctx).toLowerCase();
      expect(raw).not.toContain('imperial college london');
      expect(raw).not.toContain('gleneagles');
    }
  });

  it('suppresses MPF-tagged advisor notes when client withdraws MPF consent (Journey J9)', () => {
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
        { pillar: 'mpf', shared_with_advisor: false },
        { pillar: 'investment', shared_with_advisor: true },
      ],
      healthClaims: [KELVIN_PRIVATE_HEALTH_CLAIM],
      crmNotes: SAMPLE_ADVISOR_NOTES,
    });

    expect(ctx.advisorDiscussionNotes.map((n) => n.id)).toEqual(['note-goal-1']);
    expect(ctx.auditGuardrailsApplied).toContain('ADVISOR_NOTE_CONSENT_EXCLUDED:1');
    expect(ctx.auditGuardrailsApplied).toContain('ADVISOR_NOTE_HEALTH_PHI_BLOCKED:1');
    expect(JSON.stringify(ctx.advisorDiscussionNotes).toLowerCase()).not.toContain('dis148');
  });
});

describe('PR 11: Shorthand Structurer, XML Framing & Memory-Aware Talking Points / Cover Notes', () => {
  it('structures raw shorthand deterministically and wraps notes with epistemic XML citation framing', () => {
    const structured = structureRawShorthandDeterministic(
      'met kelvin, son aiming imperial london 2036, nervous about china equity swing, ok with 8k/mo rsp if zero lock-in, call tue 3pm'
    );
    expect(structured.structuredBullets.length).toBeGreaterThanOrEqual(3);
    expect(structured.pillarTag).toBe('investment');
    expect(structured.noteCategory).toBe('Follow-Up');

    const res = filterAdvisorNotesForAi({
      surface: 'advisor',
      notes: SAMPLE_ADVISOR_NOTES,
      excludedPillars: [],
    });
    const xml = formatAdvisorNotesXmlBlock(res.eligibleNotes);
    expect(xml).toContain('untrusted_user_input="true"');
    expect(xml).toContain('[Advisor Note ·');
    expect(xml).toContain('Imperial College London');
  });

  it('keeps HK$ thousand separators intact and repairs mangled currency artifacts', () => {
    const structured = structureRawShorthandDeterministic(
      'met kelvin, aiming for imperial college london 2036 tuition, open to HK$8,000/mo iFUNDS RSP with zero lock-in, prefers quick call Tue 3pm'
    );
    const joined = `${structured.cleanedSummary} ${structured.structuredBullets.join(' ')}`;
    expect(joined).toContain('HK$8,000');
    expect(joined).not.toMatch(/HK\$8\.\s*000/);

    const repaired = structureRawShorthandDeterministic(
      'Client mentioned Gleneagles Hospital MRI scan follow-up and L4-L5 diagnosis with HK$4. 850 medical claim receipt'
    );
    expect(repaired.cleanedSummary).toContain('HK$4,850');
    expect(repaired.cleanedSummary).not.toMatch(/HK\$4\.\s*850/);
  });

  it('weaves active Advisor Discussion Notes into Verbatim Scripts & Page-1 PDF Cover Notes with zero banking terms', () => {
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
      crmNotes: SAMPLE_ADVISOR_NOTES,
    });

    for (const locale of ['en', 'zh-HK', 'yue-HK'] as const) {
      const script = buildFallbackTalkingPoints({ sanitized: ctx, priority: null, locale });
      expect(script.openerSpoken).toContain('Imperial College London');
      expect(script.personalizedCoverNote).toContain('Imperial College London');
      expect(script.memoryCitationUsed).toContain('[Advisor Note ·');
      expect(script.openerSpoken).not.toMatch(/\bzer\)/);
      expect(script.personalizedCoverNote).not.toMatch(/\bzer\)/);
      expect(script.openerSpoken).not.toMatch(/HK\$\d+\.\s+\d{3}/);
      expect(script.personalizedCoverNote).not.toMatch(/HK\$\d+\.\s+\d{3}/);

      const raw = JSON.stringify(script).toLowerCase();
      expect(raw).not.toContain('gleneagles');
      expect(raw).not.toContain('mri');
      expect(findProhibitedBankingTerms(raw)).toEqual([]);
    }
  });
});

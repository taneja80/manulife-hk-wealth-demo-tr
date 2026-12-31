import { describe, it, expect } from 'vitest';
import {
  formatPlanStageLabel,
  formatSubmissionStatusLabel,
  formatProcessingChannelName,
  formatAiModeLabel,
  humanizeDisplayCopy,
} from '@/lib/ui/humanLanguage';
import { HK_COPY } from '@/lib/i18n/hkCopy';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';

describe('PR 14: Plain-Language Formatters & Human Display Copy', () => {
  it('converts internal Plan vN into status-led human labels while keeping audit Rev. N', () => {
    expect(formatPlanStageLabel(1, 'Review Due')).toEqual({
      label: 'Current Annual Review',
      auditTag: 'Rev. 1',
    });
    expect(formatPlanStageLabel(2, 'Sent')).toEqual({
      label: 'Updated Proposal',
      auditTag: 'Rev. 2',
    });
    expect(formatPlanStageLabel(2, 'Confirmed')).toEqual({
      label: 'Confirmed Plan',
      auditTag: 'Rev. 2',
    });
  });

  it('replaces system jargon (Warm AI Handoff, Provider Rails, A15, Alex Chan) cleanly', () => {
    const raw =
      'Warm AI Handoff to Alex Chan for Plan v2 via Provider Rails — Supervisor Sign-Off (A15) pending.';
    const clean = humanizeDisplayCopy(raw);
    expect(clean).toContain('Client Callback Request');
    expect(clean).toContain('Alex Cheung');
    expect(clean).toContain('Updated Proposal (Rev. 2)');
    expect(clean).toContain('Manulife Processing');
    expect(clean).toContain('Supervisor Suitability Sign-Off');
    expect(clean).not.toContain('Warm AI Handoff');
    expect(clean).not.toContain('Alex Chan');
    expect(clean).not.toContain('(A15)');
  });

  it('formats submission statuses and processing channels into clear HK advisory language', () => {
    expect(formatSubmissionStatusLabel('With Provider: Awaiting confirmation')).toBe(
      'Submitted · Awaiting Confirmation'
    );
    expect(formatSubmissionStatusLabel('Ops Exception')).toBe('Needs Service Follow-Up');
    expect(formatProcessingChannelName('LifeCo ILAS Policy Admin')).toBe(
      'Manulife ILP Administration'
    );
  });

  it('humanizes AI mode tokens so advisors never see deterministic_guardrail or vendor hype in chat chrome', () => {
    expect(formatAiModeLabel('deterministic_guardrail')).toBe('Privacy Boundary');
    expect(formatAiModeLabel('privacy_boundary')).toBe('Privacy Boundary');
    expect(formatAiModeLabel('live_vertex_ai')).toBe('Verified Records');
    expect(formatAiModeLabel('fail_safe_fallback')).toBe('Offline Reference');
    expect(formatAiModeLabel('auto_recovered_fallback')).toBe('Offline Reference');
    expect(formatAiModeLabel('auto_recovered')).toBe('Offline Reference');
    expect(formatAiModeLabel('deterministic_cache')).toBe('Offline Reference');
    expect(formatAiModeLabel('fallback')).toBe('Offline Reference');
    expect(humanizeDisplayCopy('HK PDPO Guardrail Engine · deterministic_guardrail')).toBe(
      'HK PDPO Privacy Rules · Privacy Boundary'
    );
  });

  it('strips journey tags, J8 escalation tags, provider rail exceptions, Provider Rail, and AI Memory', () => {
    expect(
      humanizeDisplayCopy(
        'Provider rail exception: Switch (Journey J3) escalated (J8 Escalation) via Provider Rail using AI Memory.'
      )
    ).toBe('Service follow-up needed: Switch escalated via Manulife Processing using Prep Notes.');
  });

  it('strips residual cockpit/spine/rails engineering phrasing from display copy', () => {
    expect(
      humanizeDisplayCopy(
        'Action-first cockpit: shared case spine, diagnostics, proposal rails, and external policy compare.'
      )
    ).toBe('shared case, diagnostics, proposal tracking, and external policy compare.');
    expect(humanizeDisplayCopy('Open Client-Safe Co-Browse')).toBe(
      'Open Client-Safe Presentation Mode'
    );
    expect(humanizeDisplayCopy('HK IA GL27 Guardrails Active')).toBe(
      'HK IA GL27 Suitability Rules Active'
    );
  });
});

describe('PR 14: Trilingual Dictionary Cleanliness (Zero Jargon, Zero Alex Chan, Zero Banking)', () => {
  it('eliminates engineering/spec jargon and Alex Chan across EN, zh-HK & yue-HK copy', () => {
    const serialized = JSON.stringify(HK_COPY);
    expect(serialized).not.toContain('Warm AI Handoff');
    expect(serialized).not.toContain('Closing-Velocity');
    expect(serialized.toLowerCase()).not.toContain('deterministic');
    expect(serialized.toLowerCase()).not.toContain('notional units');
    expect(serialized).not.toContain('Alex Chan');
    expect(serialized).not.toContain('JOURNEY J3');
    expect(serialized).not.toContain('C14');
    expect(serialized).not.toContain('A15');
    expect(serialized).not.toMatch(
      /Live Vertex|Advisor Copilot|Intelligence Cockpit|智能行動中心|AI 顧問助手|->|rail status/i
    );
    expect(findProhibitedBankingTerms(serialized)).toEqual([]);
  });
});

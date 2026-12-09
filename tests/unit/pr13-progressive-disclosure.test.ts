import { describe, it, expect } from 'vitest';
import { COBROWSE_CHAPTERS } from '@/components/one-manulife/CoBrowseChapterDeck';
import { buildAmbientCoachingHint } from '@/components/one-manulife/AdvisorOverviewActionHooks';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';

describe('PR 13 v2: Progressive Disclosure UX, Ambient Coaching & 4-Chapter Co-Browse Integrity', () => {
  it('defines 4 sequential client-safe Co-Browse chapters with zero internal blueprint jargon or banking terms', () => {
    expect(COBROWSE_CHAPTERS).toHaveLength(4);
    COBROWSE_CHAPTERS.forEach((ch, idx) => {
      expect(ch.step).toBe(idx + 1);
      expect(ch.label.length).toBeGreaterThan(3);
      expect(ch.subtitle.length).toBeGreaterThan(10);
      expect(/\b(J[1-9]|A1[0-5]|C1[0-5]|A8)\b/.test(ch.label)).toBe(false);
    });
    expect(findProhibitedBankingTerms(JSON.stringify(COBROWSE_CHAPTERS))).toEqual([]);
  });

  it('selects tailored 1-line ambient coaching hints for drawdown, maturity, step-up & zero-protection clients', () => {
    const drawdown = buildAmbientCoachingHint({ unrealizedPnlPct: -14.4 });
    expect(drawdown.badge).toContain('DRAWDOWN');
    expect(drawdown.headline).toContain('-14.4%');

    const zeroProt = buildAmbientCoachingHint({ zeroManulifeProtection: true });
    expect(zeroProt.badge).toContain('CROSS-SELL');
    expect(zeroProt.headline).toContain('GL27');

    const expired = buildAmbientCoachingHint({ riskProfileExpired: true });
    expect(expired.badge).toContain('ANNUAL REVIEW');

    expect(
      findProhibitedBankingTerms(JSON.stringify([drawdown, zeroProt, expired]))
    ).toEqual([]);
  });
});

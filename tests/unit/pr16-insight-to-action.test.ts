import { describe, it, expect } from 'vitest';
import {
  resolveClientPrimaryAction,
  resolveQueueRowAction,
} from '@/lib/ui/nextBestAction';
import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';

function mockPriority(overrides: Partial<ClosingPriorityAssessment>): ClosingPriorityAssessment {
  return {
    score: 90,
    tier: 'Immediate Close',
    opportunityValueHkd: 2000000,
    opportunityLabel: 'Reviewable Portfolio',
    primaryTrigger: 'Annual Review',
    secondaryReason: 'Review ready',
    readinessStatus: 'Ready to Close Today',
    isReadyToClose: true,
    recommendedFastTrackAction: 'Fast-Track',
    filterTags: ['ready_to_close'],
    scoreBreakdown: { eventUrgency: 30, opportunitySize: 20, digitalIntent: 20, closeReadiness: 20 },
    ...overrides,
  };
}

describe('PR 16: One Insight -> One Action Cascade', () => {
  it('enforces blocker cascade: Renew Suitability -> Request MPF -> Open Policy X-Ray -> Send Proposal', () => {
    expect(
      resolveClientPrimaryAction({
        riskProfileExpired: true,
        mpfUnshared: true,
        zeroManulifeProtection: true,
      }).kind
    ).toBe('renew_suitability');

    expect(
      resolveClientPrimaryAction({
        riskProfileExpired: false,
        mpfUnshared: true,
        zeroManulifeProtection: true,
      }).kind
    ).toBe('request_mpf');

    expect(
      resolveClientPrimaryAction({
        riskProfileExpired: false,
        mpfUnshared: false,
        zeroManulifeProtection: true,
      }).kind
    ).toBe('open_xray');

    expect(
      resolveClientPrimaryAction({
        riskProfileExpired: false,
        mpfUnshared: false,
        zeroManulifeProtection: false,
      }).kind
    ).toBe('send_proposal');
  });

  it('maps Priority Queue rows to a single decisive verb matching the blocker or trigger', () => {
    expect(resolveQueueRowAction(mockPriority({ filterTags: ['mpf_consent_needed'], isReadyToClose: false })).label).toBe('Request MPF');
    expect(resolveQueueRowAction(mockPriority({ filterTags: ['risk_expired'], isReadyToClose: false })).label).toBe('Renew Suitability');
    expect(resolveQueueRowAction(mockPriority({ filterTags: ['zero_protection'] })).label).toBe('Open Policy X-Ray');
    expect(resolveQueueRowAction(mockPriority({ filterTags: ['maturing_policy', 'ready_to_close'] })).label).toBe('Fast-Track Proposal');
    expect(resolveQueueRowAction(mockPriority({ filterTags: ['premium_step_up', 'ready_to_close'] })).label).toBe('Fast-Track Conversion');

    const serialized = JSON.stringify([
      resolveClientPrimaryAction({ riskProfileExpired: true }),
      resolveClientPrimaryAction({ mpfUnshared: true }),
      resolveClientPrimaryAction({ zeroManulifeProtection: true }),
      resolveClientPrimaryAction({}),
    ]);
    expect(findProhibitedBankingTerms(serialized)).toEqual([]);
  });
});

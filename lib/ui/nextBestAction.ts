import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';

export type ClientPrimaryActionKind =
  | 'renew_suitability'
  | 'request_mpf'
  | 'open_xray'
  | 'send_proposal';

export interface ResolvedClientAction {
  kind: ClientPrimaryActionKind;
  label: string;
  shortVerb: string;
  reason: string;
  targetSection: 'review' | 'builder' | 'xray';
}

/**
 * Enforces the "One Insight -> One Green Action" cascade across the Advisor Client Cockpit
 * and Ambient Coach strip so expired suitability or missing MPF consent is always surfaced
 * as the primary action before "Send Proposal".
 */
export function resolveClientPrimaryAction(params: {
  riskProfileExpired?: boolean;
  mpfUnshared?: boolean;
  zeroManulifeProtection?: boolean;
  externalPolicyScansCount?: number;
}): ResolvedClientAction {
  if (params.riskProfileExpired) {
    return {
      kind: 'renew_suitability',
      label: 'Renew Suitability (2m)',
      shortVerb: 'Renew Suitability',
      reason: 'Suitability check is overdue (>12 months) — renew first to unlock fund switches.',
      targetSection: 'review',
    };
  }
  if (params.mpfUnshared) {
    return {
      kind: 'request_mpf',
      label: 'Request MPF Access',
      shortVerb: 'Request MPF',
      reason: 'MPF account is separate under HK PDPO — send a 1-tap sharing request for full retirement check.',
      targetSection: 'review',
    };
  }
  if (params.zeroManulifeProtection || (params.externalPolicyScansCount || 0) > 0) {
    return {
      kind: 'open_xray',
      label: 'Open Policy X-Ray',
      shortVerb: 'Open Policy X-Ray',
      reason: 'Compare external coverage gaps and close via GL27-safe additive protection.',
      targetSection: 'xray',
    };
  }
  return {
    kind: 'send_proposal',
    label: 'Send Proposal',
    shortVerb: 'Send Proposal',
    reason: 'Ready to close — send a personalized Current / Proposed / No Change comparison.',
    targetSection: 'builder',
  };
}

export interface ResolvedQueueRowAction {
  label: string;
  whyLine: string;
  targetSection: 'review' | 'builder' | 'xray';
  tone: 'green' | 'navy';
}

/**
 * Maps each Priority Client Queue / Today's Closes row to ONE decisive verb + destination
 * so every insight dictates the exact next click.
 */
export function resolveQueueRowAction(priority: ClosingPriorityAssessment): ResolvedQueueRowAction {
  const tags = priority.filterTags || [];

  if (tags.includes('mpf_consent_needed')) {
    return {
      label: 'Request MPF',
      whyLine: 'Needs 1-tap HK PDPO MPF sharing before full retirement review',
      targetSection: 'review',
      tone: 'navy',
    };
  }
  if (tags.includes('risk_expired') || priority.readinessStatus.includes('Risk Renewal')) {
    return {
      label: 'Renew Suitability',
      whyLine: '2-minute risk profile renewal unlocks approved model proposals',
      targetSection: 'review',
      tone: 'navy',
    };
  }
  if (tags.includes('zero_protection')) {
    return {
      label: 'Open Policy X-Ray',
      whyLine: 'Compare external schedule & layer additive Manulife VHIS / CI cover',
      targetSection: 'xray',
      tone: 'navy',
    };
  }
  if (tags.includes('maturing_policy')) {
    return {
      label: 'Fast-Track Proposal',
      whyLine: 'Lock in steady monthly income model before maturity payout lands',
      targetSection: 'builder',
      tone: 'green',
    };
  }
  if (tags.includes('premium_step_up')) {
    return {
      label: 'Fast-Track Conversion',
      whyLine: 'Exercise GL27-exempt conversion privilege before Age-50 renewal jump',
      targetSection: 'builder',
      tone: 'green',
    };
  }
  if (priority.isReadyToClose) {
    return {
      label: 'Fast-Track Proposal',
      whyLine: priority.secondaryReason || 'Zero blockers — build & send 3-column comparison',
      targetSection: 'builder',
      tone: 'green',
    };
  }
  return {
    label: 'Unblock & Review',
    whyLine: priority.secondaryReason || 'Clear remaining check to prepare proposal',
    targetSection: 'review',
    tone: 'navy',
  };
}

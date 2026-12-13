'use client';

import React from 'react';
import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';
import { resolveClientPrimaryAction } from '@/lib/ui/nextBestAction';

export interface AmbientCoachingHint {
  badge: string;
  headline: string;
  ctaLabel: string;
}

export function buildAmbientCoachingHint(params: {
  priority?: ClosingPriorityAssessment | null;
  unrealizedPnlPct?: number;
  riskProfileExpired?: boolean;
  zeroManulifeProtection?: boolean;
}): AmbientCoachingHint {
  const trigger = params.priority?.primaryTrigger || '';
  const tags = params.priority?.filterTags || [];

  if (tags.includes('maturing_policy') || /matur/i.test(trigger)) {
    return {
      badge: 'MATURITY CLOSE COACH',
      headline: 'Policy maturity countdown active — 15-sec opener & safe-income contrast ready (EN / 粵語).',
      ctaLabel: 'Open Call Pitch',
    };
  }
  if (tags.includes('premium_step_up') || /step-up|age-50/i.test(trigger)) {
    return {
      badge: 'STEP-UP CONVERSION COACH',
      headline: 'Age-band premium jump ahead — GL27-exempt conversion opener & objection counters ready.',
      ctaLabel: 'Open Call Pitch',
    };
  }
  if (tags.includes('underwater') || (params.unrealizedPnlPct ?? 0) <= -10) {
    const pct = (params.unrealizedPnlPct ?? -12).toFixed(1);
    return {
      badge: 'DRAWDOWN COACH',
      headline: `Drawdown conversation (${pct}% below cost) — empathy opener & 3 HK objection counters ready.`,
      ctaLabel: 'Open Call Pitch',
    };
  }
  if (tags.includes('pre_retirement') || /pre-retirement/i.test(trigger)) {
    return {
      badge: 'PRE-RETIREMENT COACH',
      headline: 'Sequence-of-returns glidepath conversation — spoken de-risking script & eMPF talking points ready.',
      ctaLabel: 'Open Call Pitch',
    };
  }
  if (params.zeroManulifeProtection || tags.includes('zero_protection')) {
    return {
      badge: 'CROSS-SELL COACH',
      headline: 'Investment client with HK$0 Manulife protection — GL27-safe additive layering pitch ready.',
      ctaLabel: 'Open Call Pitch',
    };
  }
  if (params.riskProfileExpired) {
    return {
      badge: 'ANNUAL REVIEW COACH',
      headline: 'Suitability renewal + ILP diversification — 3-minute spoken walkthrough & objection counters ready.',
      ctaLabel: 'Open Call Pitch',
    };
  }
  return {
    badge: 'CALL COACH READY',
    headline: 'Tailored spoken opener, 3 HK objection counters & WhatsApp follow-up ready on demand.',
    ctaLabel: 'Open Call Pitch',
  };
}

interface AdvisorOverviewActionHooksProps {
  clientName: string;
  priority?: ClosingPriorityAssessment | null;
  unrealizedPnlPct?: number;
  riskProfileExpired?: boolean;
  mpfUnshared?: boolean;
  zeroManulifeProtection?: boolean;
  externalPolicyScansCount?: number;
  onOpenCallPitch: () => void;
  onOpenQuickNote: () => void;
  onOpenPolicyXRay: () => void;
  onRunBlockerAction?: (kind: 'renew_suitability' | 'request_mpf' | 'open_xray' | 'send_proposal') => void;
}

export function AdvisorOverviewActionHooks({
  clientName,
  priority,
  unrealizedPnlPct,
  riskProfileExpired = false,
  mpfUnshared = false,
  zeroManulifeProtection = false,
  externalPolicyScansCount = 0,
  onOpenCallPitch,
  onOpenQuickNote,
  onOpenPolicyXRay,
  onRunBlockerAction,
}: AdvisorOverviewActionHooksProps) {
  const hint = buildAmbientCoachingHint({
    priority,
    unrealizedPnlPct,
    riskProfileExpired,
    zeroManulifeProtection,
  });

  const primary = resolveClientPrimaryAction({
    riskProfileExpired,
    mpfUnshared,
    zeroManulifeProtection,
    externalPolicyScansCount,
  });

  const showXRayStrip = externalPolicyScansCount > 0 || zeroManulifeProtection;

  return (
    <div className="space-y-2">
      {/* 1-Line Ambient Call Coaching & Blocker-Aware Strip */}
      <div
        role="region"
        aria-label="Ambient Advisor Call Coaching"
        className="bg-[#F8F9FB] border border-[#E2E6EA] border-l-4 border-l-[#06C7BA] rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#282B3E] text-[#06C7BA] shrink-0">
            {hint.badge}
          </span>
          <span className="text-[#1E202B] font-medium truncate sm:whitespace-normal">
            {hint.headline}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {onRunBlockerAction && primary.kind !== 'send_proposal' ? (
            <button
              type="button"
              onClick={() => onRunBlockerAction(primary.kind)}
              className="min-h-[32px] px-3 py-1 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-[11px] font-bold cursor-pointer"
            >
              Next: {primary.shortVerb} →
            </button>
          ) : null}
          <button
            type="button"
            onClick={onOpenCallPitch}
            className="min-h-[32px] px-3 py-1 rounded border border-[#282B3E] bg-white hover:bg-[#282B3E] hover:text-white text-[#282B3E] text-[11px] font-semibold cursor-pointer"
          >
            {hint.ctaLabel}
          </button>
          <button
            type="button"
            onClick={onOpenQuickNote}
            className="min-h-[32px] px-2.5 py-1 rounded border border-[#D4DAE2] bg-white hover:border-[#00A758] text-[#282B3E] text-[11px] font-semibold cursor-pointer"
          >
            + Quick Note
          </button>
        </div>
      </div>

      {/* 1-Line External Policy X-Ray Alert */}
      {showXRayStrip ? (
        <div
          role="region"
          aria-label="External Policy X-Ray Opportunity"
          className="bg-[#FFF8EE] border border-[#F3D8B0] border-l-4 border-l-[#E89B2D] rounded-md px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#E89B2D] text-white shrink-0">
              POLICY X-RAY READY
            </span>
            <span className="text-[#7A4500] font-semibold">
              {externalPolicyScansCount > 0
                ? `${clientName} has ${externalPolicyScansCount} uploaded external policy schedule${externalPolicyScansCount > 1 ? 's' : ''} analyzed for side-by-side gaps & GL27 additive layering.`
                : `${clientName} holds investments/MPF with HK$0 Manulife protection — scan an external schedule to compare gaps.`}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenPolicyXRay}
            className="min-h-[32px] px-3 py-1 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-[11px] font-bold shrink-0 cursor-pointer"
          >
            Open Policy X-Ray →
          </button>
        </div>
      ) : null}
    </div>
  );
}

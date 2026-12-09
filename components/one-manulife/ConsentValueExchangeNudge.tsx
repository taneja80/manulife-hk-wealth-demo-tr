'use client';

import React, { useState } from 'react';
import type { ConsentRecord, PillarKey } from '@/lib/types/one-manulife';
import { PILLAR_LABELS, broadcastOneManulifeSync } from '@/lib/types/one-manulife';

interface ConsentValueExchangeNudgeProps {
  clientId: string;
  consents: ConsentRecord[];
  advisorName?: string;
  onUpdated?: () => Promise<void> | void;
  onOpenConsentCentre?: () => void;
}

export function ConsentValueExchangeNudge({
  clientId,
  consents,
  advisorName = 'Alex Cheung',
  onUpdated,
  onOpenConsentCentre,
}: ConsentValueExchangeNudgeProps) {
  const [dismissed, setDismissed] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [saving, setSaving] = useState(false);

  // Identify unshared wealth/retirement pillars (or pending advisor access requests)
  const unshared = consents.filter(
    (c) => !c.shared_with_advisor && (c.pillar === 'mpf' || c.pillar === 'investment' || c.pillar === 'ilp')
  );
  const advisorRequested = unshared.filter((c) => Boolean(c.access_requested_at));

  if (dismissed || unshared.length === 0) return null;

  const targetPillars: PillarKey[] = (advisorRequested.length > 0 ? advisorRequested : unshared).map(
    (c) => c.pillar
  );
  const labelList = targetPillars.map((p) => PILLAR_LABELS[p].short).join(' & ');

  async function handleGrantSelected() {
    setSaving(true);
    try {
      for (const pillar of targetPillars) {
        await fetch('/api/consents', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-demo-surface': 'client',
          },
          body: JSON.stringify({
            client_id: clientId,
            pillar,
            shared_with_advisor: true,
            action: 'granted',
            actor_role: 'Client',
            purpose: 'Holistic Annual Review, Fee Overlap & HK Tax Optimization',
          }),
        });
        broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar });
      }
      await onUpdated?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#06C7BA] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#E6FAF8] text-[#006E67] border border-[#B2ECE7]">
              {advisorRequested.length > 0 ? 'ADVISOR ACCESS REQUEST' : 'OPTIONAL SHARING'}
            </span>
            <span className="text-xs text-[#5B6172]">HK PDPO · Purpose-Based Consent</span>
          </div>

          <h3 className="text-sm sm:text-base font-bold text-[#282B3E]">
            {advisorRequested.length > 0
              ? `${advisorName} requested read-only access to your ${labelList} for your Annual Review`
              : `Unlock your complete Retirement & HK Tax Check by sharing ${labelList}`}
          </h3>

          <p className="text-xs sm:text-sm text-[#5B6172] mt-1 leading-relaxed">
            Share your Manulife {labelList} summary with your advisor ({advisorName}) so they can check
            fee overlap, consolidation options, and up to <strong className="text-[#282B3E]">HK$10,200/yr</strong> in
            TVC/QDAP tax relief in one conversation.{' '}
            <strong className="text-[#282B3E]">Health &amp; claims data remains strictly private.</strong>{' '}
            Withdraw anytime in 1 tap.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowWhy((v) => !v)}
          className="text-xs font-semibold text-[#282B3E] underline underline-offset-4 hover:text-[#00A758] min-h-[44px] px-2 cursor-pointer"
        >
          {showWhy ? 'Hide details' : 'Why am I seeing this?'}
        </button>
      </div>

      {showWhy ? (
        <div className="mt-3 p-3 bg-[#F5F7F8] border border-[#E2E6EA] text-xs text-[#5B6172] space-y-1">
          <div>
            <strong className="text-[#282B3E]">Rule:</strong> Partial holistic view detected (unshared pillars:{' '}
            {labelList}).
          </div>
          <div>
            <strong className="text-[#282B3E]">Standalone Guarantee:</strong> Keeping these pillars separate will
            never restrict your standalone Manulife MPF/eMPF or fund access.
          </div>
          <div>
            <strong className="text-[#282B3E]">Privacy Boundary:</strong> Medical diagnoses, receipts, and health
            claims are excluded even if all wealth pillars are shared.
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={saving}
          onClick={handleGrantSelected}
          className="min-h-[44px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
        >
          {saving ? 'Updating Consent...' : `Share ${labelList} for Annual Review`}
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] px-4 py-2 bg-white border border-[#D4DAE2] hover:border-[#282B3E] text-[#282B3E] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
        >
          Keep Separate
        </button>

        {onOpenConsentCentre ? (
          <button
            type="button"
            onClick={onOpenConsentCentre}
            className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[#5B6172] hover:text-[#282B3E] cursor-pointer"
          >
            Open Consent Centre →
          </button>
        ) : null}
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import type { ConsentRecord, PillarKey } from '@/lib/types/one-manulife';
import { PILLAR_LABELS, broadcastOneManulifeSync } from '@/lib/types/one-manulife';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface ConsentValueExchangeNudgeProps {
  clientId: string;
  consents: ConsentRecord[];
  advisorName?: string;
  onUpdated?: () => Promise<void> | void;
  onOpenConsentCentre?: () => void;
}

/**
 * High-visibility, unbundled HK PDPO (DPP3) & MPFA cross-entity opt-in card.
 * Designed to mount at the TOP of /client Home whenever MPF (or another wealth account)
 * is not yet shared — clearly explaining the value exchange while guaranteeing that
 * keeping MPF separate never restricts standalone Manulife MPF or eMPF access.
 */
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unshared = consents.filter(
    (c) => !c.shared_with_advisor && (c.pillar === 'mpf' || c.pillar === 'investment' || c.pillar === 'ilp')
  );
  const advisorRequested = unshared.filter((c) => Boolean(c.access_requested_at));

  if (dismissed || unshared.length === 0) return null;

  const targetPillars: PillarKey[] = (advisorRequested.length > 0 ? advisorRequested : unshared).map(
    (c) => c.pillar
  );
  const includesMpf = targetPillars.includes('mpf');
  const labelList = targetPillars.map((p) => PILLAR_LABELS[p].short).join(' & ');

  async function handleGrantSelected() {
    setSaving(true);
    setErrorMsg(null);
    try {
      for (const pillar of targetPillars) {
        const res = await fetch('/api/consents', {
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
            purpose:
              pillar === 'mpf'
                ? 'Cross-Entity MPF Summary Sharing (HK PDPO DPP3 / MPFA — Fee, TVC & 21 Dec 2026 Full Portability Review)'
                : 'Holistic Annual Review, Fee Overlap & HK Tax Check',
          }),
        });
        if (!res.ok) throw new Error('Consent update failed');
        broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar });
        logDemoEvent('consent_granted', { pillar, surface: 'value_exchange_nudge' }, clientId);
      }
      await onUpdated?.();
    } catch {
      setErrorMsg('Unable to update sharing preference right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label="MPF and Account Sharing Consent"
      className="bg-white border border-[#BBEAE5] border-l-4 border-l-[#06C7BA] rounded-md p-3 sm:p-5 shadow-[0_1px_3px_rgba(40,43,62,0.06)] space-y-2.5 sm:space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 sm:space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EDF9F8] text-[#006E67] border border-[#BBEAE5]">
              {advisorRequested.length > 0
                ? 'Advisor Access Request'
                : includesMpf
                ? 'MPF Cross-Entity Consent · Optional'
                : 'Optional Account Sharing'}
            </span>
            <span className="text-[11px] font-medium text-[#5B6172]">
              HK PDPO (DPP3) · Unbundled Consent
            </span>
          </div>

          <h3 className="text-sm sm:text-[15px] font-bold text-[#282B3E] leading-snug">
            {advisorRequested.length > 0
              ? `${advisorName} requested read-only access to your ${labelList} summary for your review`
              : includesMpf
              ? `Share your Manulife MPF summary with ${advisorName} to unlock your full retirement & tax check`
              : `Unlock your complete wealth & tax check by sharing ${labelList}`}
          </h3>

          <p className="text-[11px] sm:text-xs text-[#5B6172] leading-relaxed">
            {includesMpf ? (
              <>
                Under Hong Kong PDPO &amp; MPFA rules, your Manulife MPF account is kept separate until you opt in.
                Sharing a read-only summary lets {advisorName} check fund fee overlap,{' '}
                <strong className="text-[#282B3E]">21 Dec 2026 MPF Full Portability</strong> options, and up to{' '}
                <strong className="text-[#282B3E]">HK$10,200/yr</strong> in TVC tax relief in one place.{' '}
              </>
            ) : (
              <>
                Share your Manulife {labelList} summary with {advisorName} to review concentration, fees, and HK tax
                headroom together.{' '}
              </>
            )}
            <strong className="text-[#282B3E]">Medical claims always stay private.</strong> Withdraw anytime in 1 tap.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowWhy((v) => !v)}
          className="text-xs font-semibold text-[#5B6172] underline underline-offset-4 hover:text-[#007A40] min-h-[36px] px-1 cursor-pointer shrink-0"
        >
          {showWhy ? 'Hide terms' : 'Your rights & terms'}
        </button>
      </div>

      {showWhy ? (
        <div className="p-3 rounded-md bg-[#F8F9FB] border border-[#E8ECF0] text-xs text-[#5B6172] space-y-1.5">
          <div>
            <strong className="text-[#282B3E]">Cross-Entity Scope:</strong> Read-only balance &amp; fund-mix summary
            from Manulife Provident Funds Trust ({labelList}) for advisory review only — no trade or switch can execute
            without your separate eMPF / e-sign instruction.
          </div>
          <div>
            <strong className="text-[#282B3E]">No-Penalty Standalone Guarantee:</strong> Choosing &ldquo;Keep
            Separate&rdquo; never restricts your standalone Manulife MPF, eMPF, or policy access.
          </div>
          <div>
            <strong className="text-[#282B3E]">Health Privacy Lock:</strong> Medical claims, diagnoses, and receipts
            are excluded even if all wealth accounts are shared.
          </div>
        </div>
      ) : null}

      {errorMsg ? (
        <div role="alert" className="p-2.5 bg-[#FFF3F1] border border-[#F5C2BB] text-xs text-[#C63D2F] font-medium">
          {errorMsg}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          disabled={saving}
          onClick={handleGrantSelected}
          className="min-h-[42px] flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-[11px] sm:text-xs font-bold transition-colors cursor-pointer"
        >
          {saving
            ? 'Updating Consent...'
            : includesMpf
            ? 'Share MPF Summary (1 Tap)'
            : `Share ${labelList} Summary (1 Tap)`}
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[42px] flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded bg-white border border-[#D4DAE2] hover:border-[#282B3E] text-[#282B3E] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
        >
          {includesMpf ? 'Keep MPF Separate' : 'Keep Separate'}
        </button>

        {onOpenConsentCentre ? (
          <button
            type="button"
            onClick={onOpenConsentCentre}
            className="min-h-[40px] w-full sm:w-auto px-2.5 py-2 text-xs font-semibold text-[#5B6172] hover:text-[#282B3E] cursor-pointer"
          >
            Consent Ledger →
          </button>
        ) : null}
      </div>
    </section>
  );
}

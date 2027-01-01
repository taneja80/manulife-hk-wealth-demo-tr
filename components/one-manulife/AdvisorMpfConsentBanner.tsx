'use client';

import React, { useEffect, useState } from 'react';
import type { ConsentRecord } from '@/lib/types/one-manulife';
import { broadcastOneManulifeSync } from '@/lib/types/one-manulife';
import { isConsentActive } from '@/lib/quant/holisticSummary';
import { emitCaseSync } from './EpistemicPrimitives';

interface AdvisorMpfConsentBannerProps {
  clientId: string;
  clientName: string;
  consents: ConsentRecord[];
  onRequested?: () => Promise<void> | void;
}

/**
 * Appears cleanly at the top of Advisor Overview whenever a client's MPF account is not
 * yet shared across entities under HK PDPO / MPFA rules. Sends a real purpose-based
 * access request that lights up the client's phone in <1s for 1-tap approval.
 */
export function AdvisorMpfConsentBanner({
  clientId,
  clientName,
  consents,
  onRequested,
}: AdvisorMpfConsentBannerProps) {
  const [busy, setBusy] = useState(false);
  const [sentLocal, setSentLocal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mpfConsent = consents.find((c) => c.pillar === 'mpf');
  const mpfUnshared = !isConsentActive(consents || [], 'mpf', 'advisor');
  const requestedAt = mpfConsent?.access_requested_at;

  useEffect(() => {
    setSentLocal(false);
    setErrorMsg(null);
  }, [clientId, requestedAt]);

  if (!mpfUnshared) return null;

  const alreadyRequested = sentLocal || Boolean(requestedAt);

  async function requestMpfAccess() {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/consents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          client_id: clientId,
          pillar: 'mpf',
          action: 'requested_by_advisor',
          actor_role: 'Advisor',
          purpose:
            'Include Manulife MPF summary in holistic retirement, fee-overlap & HK$60,000 TVC tax review (21 Dec 2026 Full Portability)',
        }),
      });
      if (!res.ok) throw new Error('Unable to send MPF access request');
      setSentLocal(true);
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar: 'mpf' });
      emitCaseSync(clientId, 'mpf_consent_requested');
      await onRequested?.();
    } catch {
      setErrorMsg('Could not send request right now. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="region"
      aria-label="MPF Cross-Entity Consent Status"
      className="bg-[#FFF8EE] border border-[#F3D8B0] border-l-4 border-l-[#E89B2D] rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
    >
      <div className="space-y-0.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E89B2D] text-white">
            MPF Consent Required
          </span>
          <span className="font-bold text-[#7A4500] text-[13px]">
            {clientName}&apos;s MPF account is separate under HK PDPO / MPFA rules
          </span>
        </div>
        <p className="text-[#7A4500] leading-relaxed">
          MPF holdings and fund fees are excluded from both this workspace and Advisor Reference until {clientName} grants
          purpose-based sharing in their Client Portal.
        </p>
        {errorMsg ? <p className="text-[#C63D2F] font-semibold">{errorMsg}</p> : null}
      </div>

      <div className="shrink-0">
        {alreadyRequested ? (
          <span
            role="status"
            className="inline-flex items-center min-h-[38px] px-3.5 py-1.5 rounded bg-white border border-[#E89B2D] text-[#9A5B00] font-bold"
          >
            ✓ Request Sent — Awaiting Client 1-Tap Approval
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={requestMpfAccess}
            className="min-h-[38px] px-4 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] disabled:opacity-60 text-white font-bold cursor-pointer"
          >
            {busy ? 'Sending Request...' : 'Request MPF Access →'}
          </button>
        )}
      </div>
    </div>
  );
}

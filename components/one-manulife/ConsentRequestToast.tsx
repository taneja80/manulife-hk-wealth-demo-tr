'use client';

import React, { useState } from 'react';
import type { ConsentRecord, PillarKey } from '@/lib/types/one-manulife';
import { PILLAR_LABELS, broadcastOneManulifeSync } from '@/lib/types/one-manulife';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface ConsentRequestToastProps {
  clientId: string;
  consents: ConsentRecord[];
  advisorName?: string;
  onUpdated?: () => Promise<void> | void;
}

export function ConsentRequestToast({
  clientId,
  consents,
  advisorName = 'Alex Cheung',
  onUpdated,
}: ConsentRequestToastProps) {
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pendingRequests = consents.filter(
    (c) =>
      !c.shared_with_advisor &&
      Boolean(c.access_requested_at) &&
      !dismissedKeys.includes(`${c.pillar}-${c.access_requested_at}`)
  );

  if (pendingRequests.length === 0) return null;

  const pillars: PillarKey[] = pendingRequests.map((c) => c.pillar);
  const labelText = pillars.map((p) => PILLAR_LABELS[p].short).join(' & ');

  async function approveInOneTap() {
    setBusy(true);
    setErrorMsg(null);
    try {
      const responses = await Promise.all(
        pillars.map((pillar) =>
          fetch('/api/consents', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
            body: JSON.stringify({
              client_id: clientId,
              pillar,
              shared_with_advisor: true,
              action: 'granted',
              actor_role: 'Client',
              purpose: 'Approved live advisor access request for Annual Review',
            }),
          })
        )
      );
      if (responses.some((r) => !r.ok)) throw new Error('Consent update failed');
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar: pillars[0] });
      logDemoEvent('consent_granted', { via: 'live_request_toast', pillars }, clientId);
      await onUpdated?.();
    } catch {
      setErrorMsg('Could not approve sharing right now. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="alert"
      className="sticky top-2 z-30 bg-[#282B3E] text-white border border-[#06C7BA] border-l-4 border-l-[#00A758] p-3.5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="space-y-0.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 bg-[#06C7BA] text-[#11131C] text-[10px] font-bold uppercase">
            LIVE ADVISOR REQUEST
          </span>
          <span className="font-bold">
            {advisorName} requested read-only {labelText} access
          </span>
        </div>
        <p className="text-[11px] text-[#D7DCE6]">
          Used strictly for your Annual Review &amp; HK tax check. Private health claims remain excluded; withdraw anytime in 1 tap.
        </p>
        {errorMsg ? (
          <p role="alert" className="text-[11px] font-semibold text-[#FFB4AB] pt-0.5">
            {errorMsg}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy}
          onClick={approveInOneTap}
          className="min-h-[40px] px-3.5 py-1.5 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
        >
          {busy ? 'Approving...' : 'Approve in 1 Tap'}
        </button>
        <button
          type="button"
          onClick={() =>
            setDismissedKeys((prev) => [
              ...prev,
              ...pendingRequests.map((c) => `${c.pillar}-${c.access_requested_at}`),
            ])
          }
          className="min-h-[40px] px-3 py-1.5 border border-white/30 text-white hover:bg-white/10 text-xs font-semibold cursor-pointer"
        >
          Keep Separate
        </button>
      </div>
    </div>
  );
}

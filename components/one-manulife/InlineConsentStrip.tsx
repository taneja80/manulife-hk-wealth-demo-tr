'use client';

import React, { useState } from 'react';
import type { ConsentRecord, PillarKey } from '@/lib/types/one-manulife';
import { PILLAR_LABELS, broadcastOneManulifeSync } from '@/lib/types/one-manulife';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface InlineConsentStripProps {
  clientId: string;
  consents: ConsentRecord[];
  onConsentMutated?: () => Promise<void> | void;
  onOpenFullConsentCentre?: () => void;
}

const SHAREABLE_PILLARS: PillarKey[] = ['life', 'ilp', 'mpf', 'investment'];

export function InlineConsentStrip({
  clientId,
  consents,
  onConsentMutated,
  onOpenFullConsentCentre,
}: InlineConsentStripProps) {
  const [busyPillar, setBusyPillar] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isShared = (pillar: PillarKey) => {
    const row = consents.find((c) => c.pillar === pillar);
    return row ? row.shared_with_advisor : true;
  };

  const allFourShared = SHAREABLE_PILLARS.every((p) => isShared(p));

  async function toggleOne(pillar: PillarKey) {
    const nextShared = !isShared(pillar);
    setBusyPillar(pillar);
    setToast(null);
    try {
      const res = await fetch('/api/consents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
        body: JSON.stringify({
          client_id: clientId,
          pillar,
          shared_with_advisor: nextShared,
          action: nextShared ? 'granted' : 'withdrawn',
          actor_role: 'Client',
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar });
      logDemoEvent(
        nextShared ? 'consent_granted' : 'consent_withdrawn',
        { pillar, surface: 'inline_strip' },
        clientId
      );
      setToast(
        nextShared
          ? `${PILLAR_LABELS[pillar].short} shared with your advisor.`
          : `${PILLAR_LABELS[pillar].short} withdrawn from advisor & AI immediately (standalone access unaffected).`
      );
      await onConsentMutated?.();
    } catch {
      setToast('Could not update sharing toggle right now.');
    } finally {
      setBusyPillar(null);
    }
  }

  async function enableSmartBundle() {
    setBusyPillar('bundle');
    setToast(null);
    try {
      const toGrant = SHAREABLE_PILLARS.filter((p) => !isShared(p));
      await Promise.all(
        toGrant.map((pillar) =>
          fetch('/api/consents', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
            body: JSON.stringify({
              client_id: clientId,
              pillar,
              shared_with_advisor: true,
              action: 'granted',
              actor_role: 'Client',
              purpose: 'Annual Review Smart Bundle (4 Wealth & Protection Pillars)',
            }),
          })
        )
      );
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId });
      logDemoEvent('consent_granted', { bundle: 'smart_4_pillar', count: toGrant.length }, clientId);
      setToast('All 4 wealth & protection pillars shared. Health claims remain strictly private.');
      await onConsentMutated?.();
    } finally {
      setBusyPillar(null);
    }
  }

  return (
    <div
      aria-label="Quick Sharing Controls"
      className="bg-white border border-[#E2E6EA] px-3 py-1.5 space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B6172] mr-1">
            Sharing:
          </span>

          {SHAREABLE_PILLARS.map((pillar) => {
            const shared = isShared(pillar);
            const busy = busyPillar === pillar || busyPillar === 'bundle';
            return (
              <button
                key={pillar}
                type="button"
                disabled={busy}
                onClick={() => toggleOne(pillar)}
                aria-pressed={shared}
                title={
                  shared
                    ? `Click to withdraw ${PILLAR_LABELS[pillar].short} sharing`
                    : `Click to share ${PILLAR_LABELS[pillar].short}`
                }
                className={`min-h-[28px] px-2 py-0.5 text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  shared
                    ? 'bg-[#E9F7F0] text-[#007A40] border-[#00A758] hover:bg-[#D5F2E3]'
                    : 'bg-[#FFF6EB] text-[#9A5B00] border-[#E89B2D] hover:bg-[#FDEBD2]'
                }`}
              >
                {PILLAR_LABELS[pillar].short} {shared ? '✓' : '✕'}
              </button>
            );
          })}

          <span
            className="min-h-[28px] px-2 py-0.5 text-[10px] font-semibold bg-[#F5F7F8] text-[#282B3E] border border-[#D4DAE2] inline-flex items-center whitespace-nowrap"
            title="Private health claims and diagnoses are never shared with advisors or AI."
          >
            Health 🔒 Private
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!allFourShared ? (
            <button
              type="button"
              disabled={busyPillar === 'bundle'}
              onClick={enableSmartBundle}
              className="min-h-[28px] px-2.5 py-0.5 bg-[#00A758] hover:bg-[#008F4B] text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
            >
              {busyPillar === 'bundle' ? 'Sharing...' : 'Share All 4'}
            </button>
          ) : null}

          {onOpenFullConsentCentre ? (
            <button
              type="button"
              onClick={onOpenFullConsentCentre}
              className="text-[10px] font-semibold text-[#5B6172] hover:text-[#282B3E] underline underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              Ledger
            </button>
          ) : null}
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="text-[11px] font-medium text-[#007A40] bg-[#E9F7F0] border-l-2 border-l-[#00A758] px-2.5 py-1"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

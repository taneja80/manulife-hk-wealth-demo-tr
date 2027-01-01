'use client';

import React, { useEffect, useState } from 'react';
import type { ConsentRecord, PillarKey } from '@/lib/types/one-manulife';
import { PILLAR_LABELS, broadcastOneManulifeSync } from '@/lib/types/one-manulife';
import { isConsentActive } from '@/lib/quant/holisticSummary';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface InlineConsentStripProps {
  clientId: string;
  consents: ConsentRecord[];
  advisorName?: string;
  onConsentMutated?: () => Promise<void> | void;
  onOpenFullConsentCentre?: () => void;
}

const SHAREABLE_PILLARS: PillarKey[] = ['life', 'ilp', 'mpf', 'investment'];

/**
 * Compact, zero-clipping top-of-Home sharing bar built for 390px phones and desktop alike.
 * Uses clean flex-wrap so MPF, Health 🔒 Private, and Ledger are ALWAYS visible above the fold
 * without horizontal clipping, while giving MPF cross-entity consent prominent visual clarity.
 */
export function InlineConsentStrip({
  clientId,
  consents,
  advisorName = 'Alex Cheung',
  onConsentMutated,
  onOpenFullConsentCentre,
}: InlineConsentStripProps) {
  const [busyPillar, setBusyPillar] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastIsError, setToastIsError] = useState(false);
  const [optimisticShared, setOptimisticShared] = useState<Partial<Record<PillarKey, boolean>>>({});

  const isShared = (pillar: PillarKey) =>
    optimisticShared[pillar] ?? isConsentActive(consents, pillar, 'advisor');

  useEffect(() => {
    setOptimisticShared({});
  }, [clientId]);

  useEffect(() => {
    setOptimisticShared((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const pillar of Object.keys(prev) as PillarKey[]) {
        if (isConsentActive(consents, pillar, 'advisor') === prev[pillar]) {
          delete next[pillar];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [consents]);

  const sharedCount = SHAREABLE_PILLARS.filter((p) => isShared(p)).length;
  const allFourShared = sharedCount === SHAREABLE_PILLARS.length;
  const mpfUnshared = !isShared('mpf');

  async function toggleOne(pillar: PillarKey) {
    const nextShared = !isShared(pillar);
    setBusyPillar(pillar);
    setToast(null);
    setToastIsError(false);
    setOptimisticShared((prev) => ({ ...prev, [pillar]: nextShared }));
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
          purpose:
            pillar === 'mpf'
              ? 'Cross-Entity MPF Summary Sharing (HK PDPO / MPFA — Fee, TVC & eMPF Review)'
              : 'Holistic Annual Review & Advisory',
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar });
      logDemoEvent(
        nextShared ? 'consent_granted' : 'consent_withdrawn',
        { pillar, surface: 'inline_strip' },
        clientId
      );
      setToastIsError(false);
      setToast(
        nextShared
          ? `${PILLAR_LABELS[pillar].short} summary shared with ${advisorName}.`
          : `${PILLAR_LABELS[pillar].short} kept separate from ${advisorName} immediately (standalone Manulife / eMPF access unaffected).`
      );
      await onConsentMutated?.();
    } catch {
      setOptimisticShared((prev) => {
        const next = { ...prev };
        delete next[pillar];
        return next;
      });
      setToastIsError(true);
      setToast('Could not update sharing setting right now.');
    } finally {
      setBusyPillar(null);
    }
  }

  async function enableSmartBundle() {
    setBusyPillar('bundle');
    setToast(null);
    setToastIsError(false);
    const toGrant = SHAREABLE_PILLARS.filter((p) => !isShared(p));
    setOptimisticShared((prev) => ({
      ...prev,
      ...Object.fromEntries(toGrant.map((pillar) => [pillar, true])),
    }));
    try {
      const results = await Promise.all(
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
              purpose: 'Annual Review Sharing (4 Wealth & Protection Accounts)',
            }),
          })
        )
      );
      if (results.some((res) => !res.ok)) throw new Error('Update failed');
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId });
      logDemoEvent('consent_granted', { bundle: 'smart_4_pillar', count: toGrant.length }, clientId);
      setToastIsError(false);
      setToast(`All 4 accounts shared with ${advisorName}. Health claims remain strictly private.`);
      await onConsentMutated?.();
    } catch {
      setOptimisticShared((prev) => {
        const next = { ...prev };
        for (const pillar of toGrant) delete next[pillar];
        return next;
      });
      setToastIsError(true);
      setToast('Could not update sharing setting right now.');
    } finally {
      setBusyPillar(null);
    }
  }

  return (
    <div
      aria-label="Quick Sharing Controls"
      className={`bg-white border rounded-md px-3.5 py-2.5 space-y-2 ${
        mpfUnshared
          ? 'border-[#F3D8B0] border-l-4 border-l-[#E89B2D]'
          : 'border-[#E2E6EA]'
      }`}
    >
      {/* Top Row: Plain Summary + Ledger Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-[#282B3E]">
            Shared with {advisorName}: {sharedCount}/4
          </span>
          {mpfUnshared ? (
            <span className="px-2 py-0.5 rounded-full bg-[#FFF8EE] text-[#9A5B00] border border-[#F3D8B0] font-bold">
              MPF Separate (PDPO)
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-[#F2F7F4] text-[#007A40] border border-[#CFE8DA] font-semibold">
              Health 🔒 Private
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!allFourShared ? (
            <button
              type="button"
              disabled={busyPillar === 'bundle'}
              onClick={enableSmartBundle}
              className="min-h-[28px] px-2.5 py-0.5 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-bold cursor-pointer"
            >
              {busyPillar === 'bundle' ? 'Sharing...' : 'Share All 4'}
            </button>
          ) : null}

          {onOpenFullConsentCentre ? (
            <button
              type="button"
              onClick={onOpenFullConsentCentre}
              className="text-[11px] font-semibold text-[#5B6172] hover:text-[#282B3E] underline underline-offset-2 cursor-pointer"
            >
              Consent Ledger
            </button>
          ) : null}
        </div>
      </div>

      {/* Wrapped Zero-Clipping Pill Grid (Fits 390px Mobile With Zero Horizontal Scroll) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {SHAREABLE_PILLARS.map((pillar) => {
          const shared = isShared(pillar);
          const busy = busyPillar === pillar || busyPillar === 'bundle';
          const isMpf = pillar === 'mpf';

          return (
            <button
              key={pillar}
              type="button"
              disabled={busy}
              onClick={() => toggleOne(pillar)}
              aria-pressed={shared}
              title={
                shared
                  ? `Click to keep ${PILLAR_LABELS[pillar].short} separate from ${advisorName}`
                  : `Click to share ${PILLAR_LABELS[pillar].short} summary with ${advisorName}`
              }
              className={`min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                shared
                  ? 'bg-[#F2F7F4] text-[#007A40] border-[#9ADBB8] hover:bg-[#E1F3E9]'
                  : isMpf
                  ? 'bg-[#FFF8EE] text-[#9A5B00] border-[#E89B2D] ring-1 ring-[#E89B2D]/40 hover:bg-[#FDEBD2]'
                  : 'bg-[#FFF8EE] text-[#9A5B00] border-[#F3D8B0] hover:bg-[#FDEBD2]'
              }`}
            >
              {isMpf ? (shared ? 'MPF ✓' : 'MPF Separate ✕') : `${PILLAR_LABELS[pillar].short} ${shared ? '✓' : '✕'}`}
            </button>
          );
        })}

        {mpfUnshared ? (
          <span
            className="min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8F9FB] text-[#282B3E] border border-[#DCE2E8] inline-flex items-center"
            title="Private medical claims and diagnoses are never shared with advisors or AI."
          >
            Health 🔒 Private
          </span>
        ) : null}
      </div>

      {toast ? (
        <div
          role={toastIsError ? 'alert' : 'status'}
          className={`text-xs font-medium border-l-2 rounded px-2.5 py-1.5 ${
            toastIsError
              ? 'text-[#C63D2F] bg-[#FFF3F1] border-l-[#EC6453]'
              : 'text-[#007A40] bg-[#F2F7F4] border-l-[#00A758]'
          }`}
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import type {
  PillarCardSummary,
  ConsentRecord,
  DemoSurface,
  PillarKey,
} from '@/lib/types/one-manulife';
import {
  formatHkdCompact,
  formatAsOf,
  broadcastOneManulifeSync,
} from '@/lib/types/one-manulife'
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'

interface FourPillarGridProps {
  clientId: string;
  pillars: PillarCardSummary[];
  consents: ConsentRecord[];
  surface: DemoSurface;
  onSelectPillar?: (pillar: PillarCardSummary['key']) => void;
  onConsentMutated?: () => Promise<void> | void;
}

function mapCardToConsentPillar(cardKey: PillarCardSummary['key']): PillarKey {
  if (cardKey === 'protection') return 'life';
  if (cardKey === 'ilp') return 'ilp';
  if (cardKey === 'retirement') return 'mpf';
  return 'investment';
}

export function FourPillarGrid({
  clientId,
  pillars,
  consents,
  surface,
  onSelectPillar,
  onConsentMutated,
}: FourPillarGridProps) {
  const { copy } = useHkLocale();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<Record<string, { text: string; isError: boolean }>>({});
  const pillarTitle = (key: PillarCardSummary['key']) => {
    if (key === 'protection') return copy.pillars.protection;
    if (key === 'ilp') return copy.pillars.ilp;
    if (key === 'retirement') return copy.pillars.retirement;
    return copy.pillars.investment;
  };
  const localizedBadge = (badge: string) => {
    const upper = (badge || 'FACT').toUpperCase();
    if (upper === 'FACT') return copy.badges.fact;
    if (upper === 'ILLUSTRATION') return copy.badges.illustration;
    if (upper === 'RECOMMENDATION') return copy.badges.recommendation;
    if (upper === 'INSTRUCTION') return copy.badges.instruction;
    return badge;
  };
  const pillarMetricLabel = (key: PillarCardSummary['key']) => {
    if (key === 'protection') return copy.pillars.subLabels.protectionMetric;
    if (key === 'ilp') return copy.pillars.subLabels.ilpMetric;
    if (key === 'retirement') return copy.pillars.subLabels.retirementMetric;
    return copy.pillars.subLabels.investmentMetric;
  };
  const pillarLiquidityNote = (key: PillarCardSummary['key']) => {
    if (key === 'protection') return copy.pillars.subLabels.protectionLiquidity;
    if (key === 'ilp') return copy.pillars.subLabels.ilpLiquidity;
    if (key === 'retirement') return copy.pillars.subLabels.retirementLiquidity;
    return copy.pillars.subLabels.investmentLiquidity;
  };

  async function handleAdvisorRequestAccess(pillarKey: PillarKey) {
    setBusyKey(pillarKey);
    try {
      const res = await fetch('/api/consents', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          client_id: clientId,
          pillar: pillarKey,
          action: 'requested_by_advisor',
          actor_role: 'Advisor',
          purpose: 'Holistic Annual Review, HK Tax Check & Fee Overlap Analysis',
        }),
      });
      if (!res.ok) throw new Error('Request failed');
      setStatusMessage((prev) => ({
        ...prev,
        [pillarKey]: { text: 'Purpose-based access request sent to client app.', isError: false },
      }));
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar: pillarKey });
      await onConsentMutated?.();
    } catch {
      setStatusMessage((prev) => ({
        ...prev,
        [pillarKey]: { text: 'Unable to send request right now.', isError: true },
      }));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClientQuickShare(pillarKey: PillarKey) {
    setBusyKey(pillarKey);
    try {
      const res = await fetch('/api/consents', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': 'client',
        },
        body: JSON.stringify({
          client_id: clientId,
          pillar: pillarKey,
          shared_with_advisor: true,
          action: 'granted',
          actor_role: 'Client',
        }),
      });
      if (!res.ok) throw new Error('Grant failed');
      setStatusMessage((prev) => ({
        ...prev,
        [pillarKey]: { text: 'Shared with your advisor for annual review.', isError: false },
      }));
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar: pillarKey });
      await onConsentMutated?.();
    } catch {
      setStatusMessage((prev) => ({
        ...prev,
        [pillarKey]: { text: 'Could not update consent.', isError: true },
      }));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section aria-label="Four Federated Pillars" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {pillars.map((card) => {
        const consentPillar = mapCardToConsentPillar(card.key);
        const consentRow = consents.find((c) => c.pillar === consentPillar);
        const isNotShared = card.sharingState === 'Not Shared by Client';
        const isUnlinked = card.sharingState === 'Unlinked';
        const alreadyRequested = Boolean(consentRow?.access_requested_at) && isNotShared;

        const accentColor =
          card.key === 'protection'
            ? 'border-t-[#282B3E]'
            : card.key === 'ilp'
            ? 'border-t-[#00A758]'
            : card.key === 'retirement'
            ? 'border-t-[#06C7BA]'
            : 'border-t-[#3B5BDB]';

        return (
          <div
            key={card.key}
            className={`bg-white border border-[#E2E6EA] border-t-[3px] ${accentColor} p-4 flex flex-col justify-between transition-colors ${
              isNotShared ? 'bg-[#FAFBFD]' : ''
            }`}
          >
            <div>
              {/* Top Row: Pillar Title + FACT Badge */}
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-[#282B3E] leading-snug">{pillarTitle(card.key)}</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3] shrink-0">
                  {localizedBadge(card.badge)}
                </span>
              </div>

              {/* Authoritative Source & Honest Valuation Freshness */}
              <div className="mt-1 text-[11px] text-[#5B6172] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="font-medium text-[#282B3E]">{card.sourceSystem}</span>
                <span>·</span>
                <span
                  className={
                    card.freshness?.status && card.freshness.status !== 'known'
                      ? 'text-[#9A5B00] font-medium'
                      : undefined
                  }
                >
                  {card.freshness?.label ?? formatAsOf(card.asOf)}
                </span>
              </div>

              {/* Primary Value vs Explicit Not Shared / Unlinked State (Principle 4) */}
              <div className="mt-4">
                <div className="text-[11px] uppercase tracking-wider text-[#5B6172] font-semibold">
                  {pillarMetricLabel(card.key)}
                </div>

                {isNotShared ? (
                  <div className="mt-1.5 p-2.5 bg-[#FFF6EB] border border-[#F5D3A1] text-xs text-[#8A4F00]">
                    <div className="font-bold">Not shared by client</div>
                    <p className="mt-0.5 text-[11px]">
                      Excluded from advisor plan and AI context. Client retains full standalone access.
                    </p>
                  </div>
                ) : isUnlinked ? (
                  <div className="mt-1.5 p-2.5 bg-[#F5F7F8] border border-dashed border-[#C7CFD9] text-xs text-[#5B6172]">
                    <div className="font-semibold text-[#282B3E]">Unlinked</div>
                    <p className="mt-0.5 text-[11px]">{card.secondaryDetail}</p>
                  </div>
                ) : (
                  <>
                    <div className="text-xl font-bold text-[#282B3E] tabular-nums mt-0.5">
                      {formatHkdCompact(card.primaryMetricValueHkd)}
                    </div>
                    <p className="text-xs text-[#5B6172] mt-1 leading-relaxed">{card.secondaryDetail}</p>
                  </>
                )}
              </div>
            </div>

            {/* Footer: Liquidity Cue + Context Action */}
            <div className="mt-4 pt-3 border-t border-[#E2E6EA] space-y-2">
              <p className="text-[11px] text-[#5B6172] leading-snug">{pillarLiquidityNote(card.key)}</p>

              {statusMessage[consentPillar] ? (
                <div
                  role={statusMessage[consentPillar].isError ? 'alert' : 'status'}
                  className={`text-[11px] font-medium px-2 py-1 border ${
                    statusMessage[consentPillar].isError
                      ? 'text-[#9E2A20] bg-[#FFF2F0] border-[#F5C6C0]'
                      : 'text-[#007A40] bg-[#E9F7F0] border-[#BFE8D3]'
                  }`}
                >
                  {statusMessage[consentPillar].text}
                </div>
              ) : null}

              {isNotShared && surface !== 'client' ? (
                <button
                  type="button"
                  disabled={busyKey === consentPillar || alreadyRequested}
                  onClick={() => handleAdvisorRequestAccess(consentPillar)}
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold border border-[#282B3E] text-[#282B3E] bg-white hover:bg-[#282B3E] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busyKey === consentPillar
                    ? 'Sending Request...'
                    : alreadyRequested
                    ? 'Access Requested — Awaiting Client'
                    : 'Request Purpose-Based Access'}
                </button>
              ) : isNotShared && surface === 'client' ? (
                <button
                  type="button"
                  disabled={busyKey === consentPillar}
                  onClick={() => handleClientQuickShare(consentPillar)}
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-[#00A758] text-white hover:bg-[#008F4B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busyKey === consentPillar ? 'Updating...' : 'Share for Annual Review'}
                </button>
              ) : onSelectPillar ? (
                <button
                  type="button"
                  onClick={() => onSelectPillar(card.key)}
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold border border-[#E2E6EA] text-[#282B3E] bg-[#F5F7F8] hover:border-[#00A758] hover:text-[#007A40] transition-colors cursor-pointer"
                >
                  {card.key === 'protection' && surface === 'client'
                    ? 'Open Life & Private Health'
                    : pillarTitle(card.key)}
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
    </section>
  );
}

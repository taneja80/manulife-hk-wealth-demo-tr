'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { EnrichedClient } from '@/lib/types';
import { getActiveCase } from '@/lib/active-case';
import { calculateProtection360 } from '@/lib/quant/protection360';
import { inferHoldingPillar } from '@/lib/quant/holisticSummary';
import { Protection360Wheel } from './Protection360Wheel';
import { ProtectionNeedsCalculatorCard } from './ProtectionNeedsCalculatorCard';
import { EpistemicBadge } from './EpistemicPrimitives';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import type { XRayProposalSeed } from './ExternalPolicyXRayPanel';

interface ProtectionReviewWorkbenchProps {
  clients: EnrichedClient[];
  initialClientId?: string | null;
  onSelectClient?: (clientId: string) => void;
  onCustomizeProtectionProposal: (clientId: string, seed: XRayProposalSeed) => void;
  onOpenPolicyXRay?: (clientId: string) => void;
  onLaunchCoBrowse?: (clientId: string) => void;
}

export function ProtectionReviewWorkbench({
  clients,
  initialClientId,
  onSelectClient,
  onCustomizeProtectionProposal,
  onOpenPolicyXRay,
  onLaunchCoBrowse,
}: ProtectionReviewWorkbenchProps) {
  const rankedClients = useMemo(() => {
    return clients
      .map((c) => {
        const ilpVal = (c.holdings || [])
          .filter((h) => inferHoldingPillar(h) === 'ilp')
          .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
        const hasDependants = /(married|spouse|son|daughter|child|children|toddler|baby|family)/i.test(
          c.household_summary || ''
        );
        const p360 = calculateProtection360({
          annualIncomeHkd: Number(c.annual_income_hkd || 0),
          hasDependants,
          policies: c.policies || [],
          ilpAccountValueHkd: ilpVal,
        });
        const hasStepUp = (c.policies || []).some((p) =>
          /step-up|jumps|renewable term/i.test(p.plan_name)
        );
        return {
          client: c,
          activeCase: getActiveCase(c),
          ilpVal,
          hasDependants,
          p360,
          hasStepUp,
        };
      })
      .sort((a, b) => a.p360.overallScore - b.p360.overallScore);
  }, [clients]);

  const defaultId = useMemo(() => {
    if (initialClientId && clients.some((c) => c.id === initialClientId)) return initialClientId;
    return rankedClients[0]?.client.id || clients[0]?.id || '';
  }, [clients, initialClientId, rankedClients]);

  const [selectedId, setSelectedId] = useState<string>(defaultId);
  const [filterTag, setFilterTag] = useState<'all' | 'zero' | 'step_up' | 'gaps'>('all');

  useEffect(() => {
    if (initialClientId && clients.some((c) => c.id === initialClientId)) {
      setSelectedId(initialClientId);
    } else if (!selectedId && defaultId) {
      setSelectedId(defaultId);
    } else if (selectedId && clients.length > 0 && !clients.some((c) => c.id === selectedId)) {
      setSelectedId(defaultId);
    }
  }, [initialClientId, clients, defaultId, selectedId]);

  const activeEntry = useMemo(
    () => rankedClients.find((r) => r.client.id === selectedId) || rankedClients[0] || null,
    [rankedClients, selectedId]
  );

  const visibleList = useMemo(() => {
    return rankedClients.filter((r) => {
      if (filterTag === 'zero') return (r.client.policies?.length || 0) === 0;
      if (filterTag === 'step_up') return r.hasStepUp;
      if (filterTag === 'gaps') return r.p360.overallScore < 70;
      return true;
    });
  }, [rankedClients, filterTag]);

  const zeroCount = rankedClients.filter((r) => (r.client.policies?.length || 0) === 0).length;
  const under70Count = rankedClients.filter((r) => r.p360.overallScore < 70).length;
  const stepUpCount = rankedClients.filter((r) => r.hasStepUp).length;

  function pickClient(id: string) {
    setSelectedId(id);
    onSelectClient?.(id);
  }

  return (
    <div className="space-y-5">
      <div className="bg-[#282B3E] text-white p-5 border-l-4 border-l-[#00A758]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
                ADVISORY TOOL · PROTECTION 360° REVIEW &amp; NEEDS CALCULATOR
              </span>
              <EpistemicBadge kind="ILLUSTRATION" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-1">
              Book-Wide Protection Review &amp; Needs Analysis
            </h2>
            <p className="text-xs text-[#D7DCE6] mt-1 max-w-3xl">
              Identify protection shortfalls, zero-coverage investment clients, and age-band premium step-ups across
              all {clients.length} clients. Coverage is strictly separated from AUM, and private health claims/diagnoses are never
              displayed in this view.
            </p>
          </div>

          {activeEntry && onLaunchCoBrowse ? (
            <button
              type="button"
              onClick={() => onLaunchCoBrowse(activeEntry.client.id)}
              className="min-h-[40px] px-3.5 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Present in Presentation Mode ↗
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/15 text-xs">
          <div className="bg-white/5 p-3 border border-white/10">
            <div className="text-[10px] uppercase text-[#A8B0C2] font-semibold">
              Protection 360° Score &lt; 70
            </div>
            <div className="text-xl font-bold text-white tabular-nums mt-0.5">
              {under70Count} Clients
            </div>
            <div className="text-[11px] text-[#FFB4AB]">Immediate CI / Life / Disability gaps</div>
          </div>
          <div className="bg-white/5 p-3 border border-white/10">
            <div className="text-[10px] uppercase text-[#A8B0C2] font-semibold">
              Zero Manulife Insurance
            </div>
            <div className="text-xl font-bold text-white tabular-nums mt-0.5">
              {zeroCount} Clients
            </div>
            <div className="text-[11px] text-[#9BF2C7]">High-AUM iFUNDS/MPF cross-sell ready</div>
          </div>
          <div className="bg-white/5 p-3 border border-white/10">
            <div className="text-[10px] uppercase text-[#A8B0C2] font-semibold">
              Age-Band Step-Up Alerts
            </div>
            <div className="text-xl font-bold text-[#06C7BA] tabular-nums mt-0.5">
              {stepUpCount} Imminent
            </div>
            <div className="text-[11px] text-[#D7DCE6]">
              Contractual conversion window (GL27 exempt)
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <aside className="xl:col-span-4 bg-white border border-[#E2E6EA] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
              Clients Ranked by Protection Gap
            </h3>
            <div className="flex flex-wrap gap-1 text-[10px] font-bold">
              {(
                [
                  { id: 'all', label: `All (${rankedClients.length})` },
                  { id: 'zero', label: `Zero (${zeroCount})` },
                  { id: 'step_up', label: `Step-Up (${stepUpCount})` },
                  { id: 'gaps', label: `<70 (${under70Count})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterTag(t.id)}
                  className={`px-2 py-1 border cursor-pointer ${
                    filterTag === t.id
                      ? 'bg-[#282B3E] text-white border-[#282B3E]'
                      : 'bg-[#F5F7F8] text-[#282B3E] border-[#E2E6EA]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[620px] overflow-y-auto pr-1">
            {visibleList.map(({ client, p360, hasStepUp }) => {
              const selected = client.id === activeEntry?.client.id;
              const scoreBadge =
                p360.overallScore >= 75
                  ? 'bg-[#E9F7F0] text-[#007A40] border-[#BFE8D3]'
                  : p360.overallScore >= 40
                  ? 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                  : 'bg-[#FFF2F0] text-[#C63D2F] border-[#EC6453]';

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => pickClient(client.id)}
                  className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E9F7F0]/60 border-[#00A758] border-l-4 border-l-[#00A758]'
                      : 'bg-[#FAFBFD] border-[#E2E6EA] hover:border-[#282B3E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#282B3E]">
                      {client.full_name} ({client.age})
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 border tabular-nums ${scoreBadge}`}
                    >
                      {p360.overallScore}/100
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5B6172] mt-1">
                    {hasStepUp
                      ? 'Age-50 Term Life 2.35x step-up in 24d (GL27 conversion)'
                      : client.policies.length === 0
                      ? 'Zero Manulife Life / CI / VHIS cover'
                      : p360.headlineNudge}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="xl:col-span-8 space-y-5">
          {activeEntry ? (
            <>
              <div className="bg-white border border-[#E2E6EA] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#282B3E]">
                    {activeEntry.client.full_name} ({activeEntry.client.age}) ·{' '}
                    <span className="text-[#007A40] font-mono text-xs">
                      {activeEntry.activeCase?.case_number || 'Shared Case Active'}
                    </span>
                  </div>
                  <div className="text-xs text-[#5B6172] mt-0.5">
                    Annual Income:{' '}
                    <strong className="text-[#282B3E] tabular-nums">
                      {formatHkdCompact(activeEntry.client.annual_income_hkd)}
                    </strong>{' '}
                    · Linked Manulife Policies: <strong>{activeEntry.client.policies.length}</strong>
                    {activeEntry.client.hasOpenHealthRequest
                      ? ' · Health service request open (details private to client)'
                      : ''}
                  </div>
                </div>
                {onOpenPolicyXRay ? (
                  <button
                    type="button"
                    onClick={() => onOpenPolicyXRay(activeEntry.client.id)}
                    className="min-h-[38px] px-3 py-1.5 border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white text-xs font-semibold cursor-pointer"
                  >
                    Compare External Policy (X-Ray) →
                  </button>
                ) : null}
              </div>

              <Protection360Wheel report={activeEntry.p360} />

              <ProtectionNeedsCalculatorCard
                key={activeEntry.client.id}
                clientName={activeEntry.client.full_name}
                annualIncomeHkd={Number(activeEntry.client.annual_income_hkd || 0)}
                policies={activeEntry.client.policies || []}
                ilpAccountValueHkd={activeEntry.ilpVal}
                onBuildProposal={(seed) => onCustomizeProtectionProposal(activeEntry.client.id, seed)}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

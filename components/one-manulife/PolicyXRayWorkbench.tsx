'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { EnrichedClient } from '@/lib/types';
import { getActiveCase } from '@/lib/active-case';
import {
  ExternalPolicyXRayPanel,
  type XRayProposalSeed,
} from './ExternalPolicyXRayPanel';
import { EpistemicBadge } from './EpistemicPrimitives';
import { formatHkdCompact } from '@/lib/types/one-manulife';

interface PolicyXRayWorkbenchProps {
  clients: EnrichedClient[];
  initialClientId?: string | null;
  onSelectClient?: (clientId: string) => void;
  onFastTrackProposal: (clientId: string, seed: XRayProposalSeed) => void;
  onLaunchCoBrowse?: (clientId: string) => void;
}

const HK_BATTLECARD_REFERENCE = [
  {
    category: 'Medical / VHIS vs. Legacy Ward Hospital',
    marketGap:
      'Legacy hospital plans impose itemised surgical sub-limits and exclude modern non-surgical cancer immunotherapy.',
    manulifeEdge:
      'Manulife VHIS Flexi (HK$6M/yr limit, cashless HK hospital network, up to HK$8,000/insured HK tax deduction).',
    gl27Stance: 'Additive Layer (GL27 Safe) — retain old base plan if needed; layer VHIS Flexi on top.',
  },
  {
    category: 'Multi-Stage CI vs. Single-Claim CI',
    marketGap:
      'Older single-claim policies terminate after the first major claim, leaving cancer relapse & heart/stroke recurrence unprotected.',
    manulifeEdge:
      'Multi-Stage Critical Illness Shield covering early-stage, recurrence, and continuous cancer support.',
    gl27Stance: 'Additive Top-Up (GL27 Safe) — preserves existing policy incontestability and entry age.',
  },
  {
    category: 'Transparent iFUNDS / Apollo PLP vs. Legacy High-Fee ILAS',
    marketGap:
      'Legacy Asia-heavy ILAS plans carry 2.2%–2.5% stacked fee drag and concentrated single-region exposure.',
    manulifeEdge:
      'Approved Balanced Core Model (MNL-BB-05, ~1.38% TER) or Apollo PLP (150% death benefit before age 65).',
    gl27Stance:
      'Redirect new monthly contributions first to avoid external surrender charges; complete IFS-PR if replacing.',
  },
];

export function PolicyXRayWorkbench({
  clients,
  initialClientId,
  onSelectClient,
  onFastTrackProposal,
  onLaunchCoBrowse,
}: PolicyXRayWorkbenchProps) {
  const zeroProtClients = useMemo(
    () => clients.filter((c) => (c.policies?.length || 0) === 0),
    [clients]
  );

  const defaultId = useMemo(() => {
    if (initialClientId && clients.some((c) => c.id === initialClientId)) return initialClientId;
    const vivian = clients.find((c) => c.full_name.toLowerCase().includes('vivian'));
    return vivian?.id || zeroProtClients[0]?.id || clients[0]?.id || '';
  }, [clients, initialClientId, zeroProtClients]);

  const [activeClientId, setActiveClientId] = useState<string>(defaultId);
  const [filterMode, setFilterMode] = useState<'priority' | 'all'>('priority');

  useEffect(() => {
    if (initialClientId && clients.some((c) => c.id === initialClientId)) {
      setActiveClientId(initialClientId);
    } else if (!activeClientId && defaultId) {
      setActiveClientId(defaultId);
    } else if (activeClientId && clients.length > 0 && !clients.some((c) => c.id === activeClientId)) {
      setActiveClientId(defaultId);
    }
  }, [initialClientId, clients, defaultId, activeClientId]);

  const activeClient = useMemo(
    () => clients.find((c) => c.id === activeClientId) || clients[0] || null,
    [clients, activeClientId]
  );

  const priorityTargets = useMemo(() => {
    return [...clients]
      .filter((c) => {
        if (filterMode === 'all') return true;
        const tags = c.computed?.closingPriority?.filterTags || c.priority?.filterTags || [];
        return (
          (c.policies?.length || 0) === 0 ||
          tags.includes('zero_protection') ||
          tags.includes('premium_step_up') ||
          (c.external_policy_scans?.length || 0) > 0
        );
      })
      .sort(
        (a, b) =>
          (b.computed?.closingPriority?.score ?? b.priority?.score ?? 0) -
          (a.computed?.closingPriority?.score ?? a.priority?.score ?? 0)
      );
  }, [clients, filterMode]);

  const totalZeroProtAum = useMemo(
    () =>
      zeroProtClients.reduce(
        (sum, c) => sum + (c.holdings || []).reduce((s, h) => s + Number(h.market_value_hkd || 0), 0),
        0
      ),
    [zeroProtClients]
  );

  function chooseClient(id: string) {
    setActiveClientId(id);
    onSelectClient?.(id);
  }

  const activeCase = getActiveCase(activeClient);

  return (
    <div className="space-y-5">
      <div className="bg-[#282B3E] text-white p-5 border-l-4 border-l-[#00A758]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
                ADVISORY TOOL · EXTERNAL POLICY X-RAY &amp; COMPETITIVE COMPARE
              </span>
              <EpistemicBadge kind="FACT" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-1">
              Policy X-Ray Workbench (HK IA GL27 Suitability Rules Active)
            </h2>
            <p className="text-xs text-[#D7DCE6] mt-1 max-w-3xl">
              Upload or simulate external competitor schedules across your {`${clients.length}-client book`}, surface sub-limit &amp;
              multi-stage coverage gaps, and close cleanly via GL27-safe additive layering. Competitor names and
              battlecards are automatically masked on Presentation Mode &amp; Client Portal.
            </p>
          </div>

          {activeClient && onLaunchCoBrowse ? (
            <button
              type="button"
              onClick={() => onLaunchCoBrowse(activeClient.id)}
              className="min-h-[40px] px-3.5 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Open Client-Safe Presentation Mode ↗
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/15 text-xs">
          <div className="bg-white/5 p-3 border border-white/10">
            <div className="text-[10px] uppercase text-[#A8B0C2] font-semibold">
              Investment Clients w/ HK$0 Manulife Protection
            </div>
            <div className="text-xl font-bold text-white tabular-nums mt-0.5">
              {zeroProtClients.length} Clients
            </div>
            <div className="text-[11px] text-[#9BF2C7] tabular-nums">
              {formatHkdCompact(totalZeroProtAum)} existing Manulife AUM
            </div>
          </div>

          <div className="bg-white/5 p-3 border border-white/10">
            <div className="text-[10px] uppercase text-[#A8B0C2] font-semibold">
              Priority X-Ray / Step-Up Targets
            </div>
            <div className="text-xl font-bold text-white tabular-nums mt-0.5">
              {priorityTargets.length} Active Opportunities
            </div>
            <div className="text-[11px] text-[#D7DCE6]">
              Includes Vivian Kwok, Marcus Ho &amp; Dr. Priya Nair
            </div>
          </div>

          <div className="bg-white/5 p-3 border border-white/10">
            <div className="text-[10px] uppercase text-[#A8B0C2] font-semibold">
              HK IA GL27 (IFS-PR) Compliance Mode
            </div>
            <div className="text-xl font-bold text-[#06C7BA] mt-0.5">Additive-First</div>
            <div className="text-[11px] text-[#D7DCE6]">
              Auto-flags replacement vs. conversion &amp; 21-day cooling-off
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <aside className="xl:col-span-4 bg-white border border-[#E2E6EA] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
              Select Client for Policy X-Ray
            </h3>
            <div className="inline-flex border border-[#D4DAE2] text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setFilterMode('priority')}
                className={`px-2 py-1 cursor-pointer ${
                  filterMode === 'priority' ? 'bg-[#282B3E] text-white' : 'bg-white text-[#5B6172]'
                }`}
              >
                Priority
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2 py-1 cursor-pointer ${
                  filterMode === 'all' ? 'bg-[#282B3E] text-white' : 'bg-white text-[#5B6172]'
                }`}
              >
                All ({clients.length})
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {priorityTargets.map((c) => {
              const selected = c.id === activeClient?.id;
              const zeroProt = (c.policies?.length || 0) === 0;
              const wealthHkd = (c.holdings || []).reduce(
                (s, h) => s + Number(h.market_value_hkd || 0),
                0
              );

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => chooseClient(c.id)}
                  className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E9F7F0]/60 border-[#00A758] border-l-4 border-l-[#00A758]'
                      : 'bg-[#FAFBFD] border-[#E2E6EA] hover:border-[#282B3E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#282B3E]">
                      {c.full_name} ({c.age})
                    </span>
                    {zeroProt ? (
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#FFF2F0] text-[#C63D2F] border border-[#EC6453]">
                        HK$0 Cover
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F5F7F8] text-[#282B3E] border border-[#D4DAE2] tabular-nums">
                        {c.policies.length} Policies
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#5B6172] mt-1 truncate">
                    {c.computed?.closingPriority?.primaryTrigger || c.occupation || 'Holistic Review'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#007A40] tabular-nums mt-0.5">
                    Manulife AUM: {formatHkdCompact(wealthHkd)}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="xl:col-span-8 space-y-5">
          {activeClient ? (
            <ExternalPolicyXRayPanel
              key={activeClient.id}
              clientId={activeClient.id}
              clientName={activeClient.full_name}
              caseId={activeCase?.id}
              surface="advisor"
              zeroManulifeProtection={(activeClient.policies?.length || 0) === 0}
              onFastTrackProposal={(seed) => onFastTrackProposal(activeClient.id, seed)}
            />
          ) : null}

          <div className="bg-white border border-[#E2E6EA] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
                HK Competitive Battlecard Reference (Internal Advisor Only)
              </h3>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#282B3E] text-[#06C7BA]">
                NEVER SHOWN IN CO-BROWSE OR CLIENT APP
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {HK_BATTLECARD_REFERENCE.map((card) => (
                <div
                  key={card.category}
                  className="bg-[#FAFBFD] border border-[#E2E6EA] border-t-2 border-t-[#00A758] p-3.5 space-y-2"
                >
                  <div className="font-bold text-[#282B3E]">{card.category}</div>
                  <p className="text-[11px] text-[#6E1E15]">
                    <strong>Typical Gap:</strong> {card.marketGap}
                  </p>
                  <p className="text-[11px] text-[#007A40]">
                    <strong>Manulife Advantage:</strong> {card.manulifeEdge}
                  </p>
                  <p className="text-[10px] text-[#5B6172] pt-1 border-t border-[#E2E6EA]">
                    <strong>GL27 Guidance:</strong> {card.gl27Stance}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

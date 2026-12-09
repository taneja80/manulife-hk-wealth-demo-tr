'use client';

import React, { useMemo, useState } from 'react';
import type { EnrichedClient } from '@/lib/types';
import { getActiveCase } from '@/lib/active-case';
import { calculateProtection360 } from '@/lib/quant/protection360';
import { inferHoldingPillar } from '@/lib/quant/holisticSummary';
import { Protection360Wheel } from './Protection360Wheel';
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

  // Module A8 Interactive Needs Calculator controls
  const [lifeMultiple, setLifeMultiple] = useState<number>(5);
  const [ciMultiple, setCiMultiple] = useState<number>(3);
  const [mortgageBufferHkd, setMortgageBufferHkd] = useState<number>(0);
  const [vhisFamilyMembers, setVhisFamilyMembers] = useState<number>(2);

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

  const calcMetrics = useMemo(() => {
    if (!activeEntry) return null;
    const income = Math.max(300000, Number(activeEntry.client.annual_income_hkd || 0));
    const currentLife =
      (activeEntry.client.policies || [])
        .filter((p) => p.policy_type === 'Whole Life' || p.policy_type === 'Term Life')
        .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0) +
      Math.round(activeEntry.ilpVal * 1.05);
    const currentCi = (activeEntry.client.policies || [])
      .filter((p) => p.policy_type === 'Critical Illness')
      .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0);

    const targetLife = Math.round(income * lifeMultiple + mortgageBufferHkd);
    const targetCi = Math.round(income * ciMultiple);
    const lifeGap = Math.max(0, targetLife - currentLife);
    const ciGap = Math.max(0, targetCi - currentCi);

    const vhisDeductionCap = vhisFamilyMembers * 8000;
    const estVhisTaxSaving = Math.round(vhisDeductionCap * 0.17);

    return {
      currentLife,
      currentCi,
      targetLife,
      targetCi,
      lifeGap,
      ciGap,
      vhisDeductionCap,
      estVhisTaxSaving,
    };
  }, [activeEntry, lifeMultiple, ciMultiple, mortgageBufferHkd, vhisFamilyMembers]);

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
                ADVISORY TOOL · MODULE A8 PROTECTION 360° REVIEW &amp; NEEDS CALCULATOR
              </span>
              <EpistemicBadge kind="ILLUSTRATION" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-1">
              Book-Wide Protection Review &amp; Needs Analysis
            </h2>
            <p className="text-xs text-[#D7DCE6] mt-1 max-w-3xl">
              Identify protection shortfalls, zero-coverage investment clients, and age-band premium step-ups across
              all 20 clients. Coverage is strictly separated from AUM, and private health claims/diagnoses are never
              displayed in this view.
            </p>
          </div>

          {activeEntry && onLaunchCoBrowse ? (
            <button
              type="button"
              onClick={() => onLaunchCoBrowse(activeEntry.client.id)}
              className="min-h-[40px] px-3.5 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Present in F2F Co-Browse ↗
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
          {activeEntry && calcMetrics ? (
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

              <div className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] p-5 space-y-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#282B3E]">
                      Interactive Protection Needs &amp; HK VHIS Tax Calculator (A8)
                    </h3>
                    <EpistemicBadge kind="ILLUSTRATION" />
                  </div>
                  <p className="text-xs text-[#5B6172] mt-0.5">
                    Adjust income replacement multiples &amp; mortgage obligations live with explicit assumptions.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <label className="block">
                    <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                      <span>Life Income Multiple</span>
                      <span className="text-[#007A40] tabular-nums">{lifeMultiple}x</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={10}
                      step={1}
                      value={lifeMultiple}
                      onChange={(e) => setLifeMultiple(Number(e.target.value))}
                      className="w-full accent-[#00A758]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                      <span>CI Recovery Multiple</span>
                      <span className="text-[#007A40] tabular-nums">{ciMultiple}x</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={ciMultiple}
                      onChange={(e) => setCiMultiple(Number(e.target.value))}
                      className="w-full accent-[#00A758]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                      <span>HK Mortgage Buffer</span>
                      <span className="text-[#007A40] tabular-nums">
                        {formatHkdCompact(mortgageBufferHkd)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10000000}
                      step={500000}
                      value={mortgageBufferHkd}
                      onChange={(e) => setMortgageBufferHkd(Number(e.target.value))}
                      className="w-full accent-[#00A758]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                      <span>VHIS Insured Relatives</span>
                      <span className="text-[#007A40] tabular-nums">{vhisFamilyMembers}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={vhisFamilyMembers}
                      onChange={(e) => setVhisFamilyMembers(Number(e.target.value))}
                      className="w-full accent-[#00A758]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                  <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
                    <div className="text-[10px] uppercase font-bold text-[#5B6172]">
                      Illustrated Life Cover Gap
                    </div>
                    <div className="text-lg font-bold text-[#C63D2F] mt-0.5">
                      {calcMetrics.lifeGap > 0
                        ? formatHkdCompact(calcMetrics.lifeGap)
                        : 'Fully Covered'}
                    </div>
                    <div className="text-[11px] text-[#5B6172]">
                      Target {formatHkdCompact(calcMetrics.targetLife)} vs.{' '}
                      {formatHkdCompact(calcMetrics.currentLife)}
                    </div>
                  </div>

                  <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
                    <div className="text-[10px] uppercase font-bold text-[#5B6172]">
                      Illustrated Critical Illness Gap
                    </div>
                    <div className="text-lg font-bold text-[#E89B2D] mt-0.5">
                      {calcMetrics.ciGap > 0
                        ? formatHkdCompact(calcMetrics.ciGap)
                        : 'Fully Covered'}
                    </div>
                    <div className="text-[11px] text-[#5B6172]">
                      Target {formatHkdCompact(calcMetrics.targetCi)} vs.{' '}
                      {formatHkdCompact(calcMetrics.currentCi)}
                    </div>
                  </div>

                  <div className="bg-[#E9F7F0] border border-[#BFE8D3] p-3">
                    <div className="text-[10px] uppercase font-bold text-[#007A40]">
                      HK VHIS Tax Deduction Headroom
                    </div>
                    <div className="text-lg font-bold text-[#007A40] mt-0.5">
                      Up to {formatHkdCompact(calcMetrics.estVhisTaxSaving)}/yr
                    </div>
                    <div className="text-[11px] text-[#1E202B]">
                      {vhisFamilyMembers} × HK$8,000 cap (
                      {formatHkdCompact(calcMetrics.vhisDeductionCap)} deductible)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E6EA]">
                  <span className="text-[11px] text-[#5B6172]">
                    All protection options compare cleanly against &ldquo;No Change&rdquo; and respect HK IA GL27 rules.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const actions: XRayProposalSeed['actions'] = [];
                      if (activeEntry.hasStepUp) {
                        actions.push({
                          actionType: 'Conversion',
                          description:
                            'Exercise contractual Term-to-Permanent Conversion Privilege prior to Age-50 renewal jump (no medical re-underwriting; GL27 exempt)',
                          amountHkd: 2000000,
                        });
                      }
                      if (calcMetrics.ciGap > 0) {
                        const ciAmt = Math.min(3000000, Math.max(1000000, calcMetrics.ciGap));
                        actions.push({
                          actionType: 'Top-Up',
                          description: `Add ${formatHkdCompact(ciAmt)} Multi-Stage Critical Illness Shield (${ciMultiple}x income guideline)`,
                          amountHkd: ciAmt,
                        });
                      }
                      if (calcMetrics.lifeGap > 0 && !activeEntry.hasStepUp) {
                        const lifeAmt = Math.min(5000000, calcMetrics.lifeGap);
                        actions.push({
                          actionType: 'New Policy',
                          description: `Layer ${formatHkdCompact(lifeAmt)} Level Term Life Shield (${lifeMultiple}x income + mortgage buffer)`,
                          amountHkd: lifeAmt,
                        });
                      }
                      if (actions.length === 0) {
                        actions.push({
                          actionType: 'New Policy',
                          description: `Add Manulife VHIS Flexi Plan for ${vhisFamilyMembers} family member(s) (up to ${formatHkdCompact(calcMetrics.vhisDeductionCap)} HK tax deduction)`,
                          amountHkd: 6000000,
                        });
                      }

                      onCustomizeProtectionProposal(activeEntry.client.id, {
                        title: activeEntry.hasStepUp
                          ? 'Pre-Age-50 Term Conversion & Multi-Stage CI Shield'
                          : `Protection 360° Gap Closure Plan (${activeEntry.client.full_name})`,
                        coverNote: `Hi ${activeEntry.client.full_name.split(' ')[0]}, based on our Protection 360° review (${lifeMultiple}x income life guideline and ${ciMultiple}x CI recovery buffer), I have prepared an additive Manulife protection option compared openly against "No Change".`,
                        gl27Mode: activeEntry.hasStepUp ? 'contractual_conversion' : 'additive_layer',
                        actions,
                      });
                    }}
                    className="min-h-[42px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
                  >
                    Customize &amp; Send Protection Proposal →
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

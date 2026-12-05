'use client';

import React, { useMemo, useState } from 'react';
import {
  getEligibleModelsForClient,
  type ApprovedModelPortfolio,
} from '@/data/model-portfolios';
import type { HoldingRow } from '@/lib/quant/holisticSummary';
import { inferHoldingPillar } from '@/lib/quant/holisticSummary';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  EpistemicBadge,
  SharedCaseRecord,
  emitCaseSync,
  isRiskProfileExpired,
} from './EpistemicPrimitives';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

export interface PortfolioCustomizeSeed {
  title: string;
  coverNote: string;
  actions: Array<{ actionType: string; description: string; amountHkd: number }>;
  noChangeBaseline: Record<string, number | string>;
}

interface PortfolioBuilderAndComparatorProps {
  clientId: string;
  clientName: string;
  riskProfile: string;
  holdings: HoldingRow[];
  caseRecord?: SharedCaseRecord | null;
  surface: 'client' | 'advisor' | 'co_browse';
  onProposalPublished?: () => Promise<void> | void;
  onCustomizeAndSend?: (seed: PortfolioCustomizeSeed) => void;
}

type BuilderFlow = 'ilp_holdings' | 'ilp_future_premium' | 'ifunds_rsp';

export function PortfolioBuilderAndComparator({
  clientId,
  clientName,
  riskProfile,
  holdings,
  caseRecord,
  surface,
  onProposalPublished,
  onCustomizeAndSend,
}: PortfolioBuilderAndComparatorProps) {
  const [flow, setFlow] = useState<BuilderFlow>('ilp_holdings');
  const [rspMonthlyHkd, setRspMonthlyHkd] = useState(8000);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const rail: 'ilp' | 'ifunds' = flow === 'ifunds_rsp' ? 'ifunds' : 'ilp';
  const eligibleModels = useMemo(
    () => getEligibleModelsForClient(riskProfile, rail),
    [riskProfile, rail]
  );

  const [selectedModelId, setSelectedModelId] = useState<string>(
    eligibleModels[eligibleModels.length - 1]?.id || 'mdl-bal-bal'
  );

  const selectedModel: ApprovedModelPortfolio =
    eligibleModels.find((m) => m.id === selectedModelId) ||
    eligibleModels[eligibleModels.length - 1] ||
    eligibleModels[0];

  const ilpHoldings = useMemo(
    () => holdings.filter((h) => inferHoldingPillar(h) === 'ilp'),
    [holdings]
  );
  const ilpTotal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);

  const currentAsiaPct = useMemo(() => {
    if (flow === 'ilp_future_premium') {
      const futureAsia = ilpHoldings
        .filter((h) => h.asset_class === 'HK/China Equity')
        .reduce((s, h) => s + Number(h.future_premium_allocation_pct || 0), 0);
      return futureAsia || 100;
    }
    if (ilpTotal <= 0) return 0;
    const asiaVal = ilpHoldings
      .filter((h) => h.asset_class === 'HK/China Equity')
      .reduce((s, h) => s + Number(h.market_value_hkd), 0);
    return Math.round((asiaVal / ilpTotal) * 100);
  }, [flow, ilpHoldings, ilpTotal]);

  const currentWeightedTer = useMemo(() => {
    if (ilpTotal <= 0) return 1.85;
    const weighted = ilpHoldings.reduce(
      (s, h) => s + (Number(h.market_value_hkd) / ilpTotal) * Number(h.annual_fee_pct || 1.8),
      0
    );
    return Number(weighted.toFixed(2));
  }, [ilpHoldings, ilpTotal]);

  const feeDeltaPct = Number((selectedModel.indicativeTerPct - currentWeightedTer).toFixed(2));
  const fiveYrFeeSavingHkd = Math.round(
    Math.max(0, currentWeightedTer - selectedModel.indicativeTerPct) * 0.01 * Math.max(ilpTotal, 500000) * 5
  );

  async function handlePublishVersionedProposal() {
    if (expired) return;
    setPublishing(true);
    setFeedback(null);
    try {
      const nextVersion = (caseRecord?.plan_version || 1) + 1;
      const flowTitle =
        flow === 'ilp_holdings'
          ? `ILP Existing Holdings Switch -> ${selectedModel.name} (${selectedModel.code})`
          : flow === 'ilp_future_premium'
          ? `ILP Future Premium Allocation Redirect -> ${selectedModel.name} (${selectedModel.code})`
          : `iFUNDS Monthly RSP (${formatHkdCompact(rspMonthlyHkd)}/mo) -> ${selectedModel.name}`;

      const res = await fetch('/api/proposals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseRecord?.id,
          plan_version: nextVersion,
          pillar: rail === 'ilp' ? 'ilp' : 'investment',
          title: `Plan v${nextVersion}: ${flowTitle}`,
          initiated_by: 'Advisor',
          status: 'Sent',
          rail_status: 'Sent',
          external_rail_name: rail === 'ilp' ? 'LifeCo ILAS Policy Admin' : 'GWAM iFUNDS',
          recommended_actions: [
            {
              actionType: flow === 'ifunds_rsp' ? 'New Policy' : 'Switch',
              description: flowTitle,
              amountHkd: flow === 'ifunds_rsp' ? rspMonthlyHkd * 12 : ilpTotal || 500000,
            },
          ],
          no_change_baseline: {
            currentAsiaConcentrationPct: currentAsiaPct,
            currentWeightedTerPct: currentWeightedTer,
            proposedAsiaConcentrationPct: selectedModel.allocation.hkChinaAsiaEquityPct,
            proposedTerPct: selectedModel.indicativeTerPct,
            selectedModelCode: selectedModel.code,
          },
          projected_impact: {
            annualFeeDeltaPct: feeDeltaPct,
            estimatedTaxSavingHkd: 0,
            monthlyIncomeBoostHkd: 0,
            protectionGapClosedHkd: 0,
          },
          advisor_suitability_rationale: `Approved shelf model ${selectedModel.code} aligned to ${clientName}'s current ${riskProfile} profile. Compared explicitly against "No Change" baseline. Separate instruction for ${flow.replace(/_/g, ' ')}.`,
        }),
      });

      if (!res.ok) throw new Error('Publish failed');

      // Bump case plan version and write shared timeline entry
      await fetch('/api/cases', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': surface },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseRecord?.id,
          action: 'bump_plan_version',
          plan_version: nextVersion,
          actor_role: 'Advisor',
          summary: `Published Plan v${nextVersion}: ${flowTitle} (sent to Client Approvals Inbox)`,
        }),
      });

      setFeedback(
        `Published Plan v${nextVersion} to ${clientName}'s Approvals Inbox. Prior unsigned versions superseded.`
      );
      emitCaseSync(clientId, 'proposal_published');
      void logDemoEvent('proposal_published', { surface, planVersion: nextVersion, flow }, clientId);
      await onProposalPublished?.();
    } catch {
      setFeedback('Could not publish proposal right now.');
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="bg-white border border-[#E2E6EA] p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-[#282B3E]">
              Portfolio Builder &amp; &ldquo;No Change&rdquo; Comparator
            </h3>
            <EpistemicBadge kind="RECOMMENDATION" />
          </div>
          <p className="text-xs text-[#5B6172] mt-1">
            Approved shelf models mapped strictly to Risk Profile ({riskProfile}) × Objective. ILP existing holdings
            switches and future premium allocations are handled as separate regulated instructions.
          </p>
        </div>

        {/* 3 Separate Flow Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ilp_holdings', label: '1. ILP Existing Holdings' },
              { id: 'ilp_future_premium', label: '2. ILP Future Premiums' },
              { id: 'ifunds_rsp', label: '3. iFUNDS Monthly RSP' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFlow(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                flow === tab.id
                  ? 'bg-[#282B3E] text-white border-[#282B3E]'
                  : 'bg-[#F5F7F8] text-[#282B3E] border-[#D4DAE2] hover:border-[#00A758]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ILP Future Premium Mismatch Callout */}
      {flow === 'ilp_future_premium' ? (
        <div className="p-3.5 bg-[#FFF6EB] border border-[#F5D3A1] border-l-4 border-l-[#E89B2D] text-xs text-[#7A4500]">
          <strong>Future Premium Mismatch Detected:</strong> Even if existing ILP units are switched,{' '}
          <strong>{currentAsiaPct}%</strong> of upcoming monthly ILP premiums still route into legacy regional equity
          funds unless redirected via this separate instruction.
        </div>
      ) : null}

      {/* Approved Model Shelf Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <label htmlFor="approved-model-select" className="block text-xs font-bold text-[#282B3E] mb-1.5">
            Select Approved Manulife Model Portfolio (Eligible for {riskProfile} · {rail.toUpperCase()})
          </label>
          <select
            id="approved-model-select"
            value={selectedModel.id}
            onChange={(e) => setSelectedModelId(e.target.value)}
            className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs font-semibold text-[#282B3E] bg-white focus:outline-none focus:border-[#00A758]"
          >
            {eligibleModels.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.code}] {m.name} — {m.riskTier} / {m.objective} (TER {m.indicativeTerPct}%)
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[#5B6172] mt-1">{selectedModel.governanceNote}</p>
        </div>

        {flow === 'ifunds_rsp' ? (
          <div>
            <label htmlFor="rsp-monthly" className="block text-xs font-bold text-[#282B3E] mb-1.5">
              Monthly RSP Contribution (HKD)
            </label>
            <input
              id="rsp-monthly"
              type="number"
              min={1000}
              step={1000}
              value={rspMonthlyHkd}
              onChange={(e) => setRspMonthlyHkd(Math.max(1000, Number(e.target.value)))}
              className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs font-bold tabular-nums"
            />
            <p className="text-[11px] text-[#007A40] mt-1">
              10-yr illustrative @ 5.5%: {formatHkdCompact(Math.round(rspMonthlyHkd * 12 * 13.2))}
            </p>
          </div>
        ) : (
          <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3 text-xs">
            <div className="text-[10px] uppercase font-semibold text-[#5B6172]">Model Asset Mix</div>
            <div className="mt-1 space-y-0.5 tabular-nums text-[11px]">
              <div>Global Equity: <strong>{selectedModel.allocation.globalEquityPct}%</strong></div>
              <div>HK/China/Asia Equity: <strong>{selectedModel.allocation.hkChinaAsiaEquityPct}%</strong></div>
              <div>Fixed Income / Multi-Asset: <strong>{selectedModel.allocation.globalFixedIncomePct + selectedModel.allocation.multiAssetIncomePct}%</strong></div>
            </div>
          </div>
        )}
      </div>

      {/* Mandatory 3-Column Comparator: Current | Proposed | No Change (Principle 6) */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse border border-[#E2E6EA]">
          <thead>
            <tr className="bg-[#F5F7F8] text-left">
              <th className="p-3 border border-[#E2E6EA] font-bold text-[#282B3E]">Comparison Dimension</th>
              <th className="p-3 border border-[#E2E6EA] font-bold text-[#282B3E]">
                <div className="flex items-center gap-1.5">
                  <span>Current</span>
                  <EpistemicBadge kind="FACT" />
                </div>
              </th>
              <th className="p-3 border border-[#E2E6EA] font-bold text-[#007A40] bg-[#E9F7F0]/60">
                <div className="flex items-center gap-1.5">
                  <span>Proposed ({selectedModel.code})</span>
                  <EpistemicBadge kind="RECOMMENDATION" />
                </div>
              </th>
              <th className="p-3 border border-[#E2E6EA] font-bold text-[#5B6172]">
                <div className="flex items-center gap-1.5">
                  <span>No Change</span>
                  <EpistemicBadge kind="ILLUSTRATION" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr>
              <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">
                HK / China Regional Concentration
              </td>
              <td className="p-3 border border-[#E2E6EA] text-[#C63D2F] font-bold">{currentAsiaPct}%</td>
              <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/40 text-[#007A40] font-bold">
                {selectedModel.allocation.hkChinaAsiaEquityPct}% (Diversified)
              </td>
              <td className="p-3 border border-[#E2E6EA] text-[#5B6172]">
                Remains {currentAsiaPct}% single-region concentrated
              </td>
            </tr>
            <tr>
              <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">
                Weighted Annual Fee (Indicative TER)
              </td>
              <td className="p-3 border border-[#E2E6EA]">{currentWeightedTer.toFixed(2)}% p.a.</td>
              <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/40 font-bold text-[#007A40]">
                {selectedModel.indicativeTerPct.toFixed(2)}% p.a. ({feeDeltaPct > 0 ? `+${feeDeltaPct}` : feeDeltaPct}%)
              </td>
              <td className="p-3 border border-[#E2E6EA] text-[#5B6172]">
                {currentWeightedTer.toFixed(2)}% p.a. (Est. {formatHkdCompact(fiveYrFeeSavingHkd)} higher 5-yr fee drag)
              </td>
            </tr>
            <tr>
              <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">
                Illustrative Annual Return / Volatility
              </td>
              <td className="p-3 border border-[#E2E6EA]">High regional dispersion (~18.4% vol)</td>
              <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/40">
                {selectedModel.illustrativeAnnualReturnRangePct[0]}%–{selectedModel.illustrativeAnnualReturnRangePct[1]}% · {selectedModel.illustrativeVolatilityPct}% vol
              </td>
              <td className="p-3 border border-[#E2E6EA] text-[#5B6172]">
                Unrebalanced drawdown &amp; style drift continues
              </td>
            </tr>
            <tr>
              <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">
                Execution Rail &amp; Switching Fee
              </td>
              <td className="p-3 border border-[#E2E6EA]">No transaction</td>
              <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/40">
                {rail === 'ilp' ? 'LifeCo ILAS (0% online switch fee)' : 'GWAM iFUNDS (RSP setup)'}
              </td>
              <td className="p-3 border border-[#E2E6EA] text-[#5B6172]">
                Zero action · Policy &amp; premiums unchanged
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {feedback ? (
        <div className="p-3 bg-[#E9F7F0] border border-[#BFE8D3] text-xs text-[#007A40] font-medium">
          {feedback}
        </div>
      ) : null}

      {surface !== 'client' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E6EA]">
          <div className="text-xs text-[#5B6172]">
            {expired ? (
              <span className="text-[#C63D2F] font-bold">
                Blocked: Renew expired Risk Profile before publishing a recommendation.
              </span>
            ) : (
              <span>
                Publishing increments the shared plan to <strong>v{(caseRecord?.plan_version || 1) + 1}</strong> and
                sends it directly to {clientName}&apos;s Approvals Inbox.
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onCustomizeAndSend ? (
              <button
                type="button"
                disabled={expired}
                onClick={() => {
                  const flowTitle =
                    flow === 'ilp_holdings'
                      ? `ILP Existing Holdings Switch -> ${selectedModel.name} (${selectedModel.code})`
                      : flow === 'ilp_future_premium'
                      ? `ILP Future Premium Allocation Redirect -> ${selectedModel.name} (${selectedModel.code})`
                      : `iFUNDS Monthly RSP (${formatHkdCompact(rspMonthlyHkd)}/mo) -> ${selectedModel.name}`;
                  onCustomizeAndSend({
                    title: flowTitle,
                    coverNote: `I've prepared a personalized portfolio comparison for you against a clear "No Change" baseline, using approved shelf model ${selectedModel.code} aligned to your ${riskProfile} profile.`,
                    actions: [
                      {
                        actionType: flow === 'ifunds_rsp' ? 'New Policy' : 'Switch',
                        description: flowTitle,
                        amountHkd: flow === 'ifunds_rsp' ? rspMonthlyHkd * 12 : ilpTotal || 500000,
                      },
                    ],
                    noChangeBaseline: {
                      currentAsiaConcentrationPct: currentAsiaPct,
                      currentWeightedTerPct: currentWeightedTer,
                      proposedAsiaConcentrationPct: selectedModel.allocation.hkChinaAsiaEquityPct,
                      proposedTerPct: selectedModel.indicativeTerPct,
                      selectedModelCode: selectedModel.code,
                    },
                  });
                }}
                className="min-h-[44px] px-4 py-2.5 bg-white border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                Customize &amp; Send
              </button>
            ) : null}
            <button
              type="button"
              disabled={expired || publishing}
              onClick={handlePublishVersionedProposal}
              className="min-h-[44px] px-5 py-2.5 bg-[#00A758] hover:bg-[#008F4B] disabled:bg-[#9CA3AF] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {publishing
                ? 'Publishing Versioned Plan...'
                : expired
                ? 'Blocked — Risk Profile Expired'
                : `Publish Plan v${(caseRecord?.plan_version || 1) + 1} to Client App`}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

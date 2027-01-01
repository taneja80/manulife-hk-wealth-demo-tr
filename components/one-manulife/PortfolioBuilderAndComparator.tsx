'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  getEligibleModelsForClient,
  type ApprovedModelPortfolio,
} from '@/data/model-portfolios';
import type { HoldingRow } from '@/lib/quant/holisticSummary';
import { inferHoldingPillar } from '@/lib/quant/holisticSummary';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { extractFirstName } from '@/lib/format';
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
  const [rspMonthlyInput, setRspMonthlyInput] = useState('8000');
  const [publishing, setPublishing] = useState(false);
  const [proposalSent, setProposalSent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const rspMonthlyHkd = useMemo(() => {
    const parsed = Number(rspMonthlyInput);
    if (!Number.isFinite(parsed) || parsed < 1000) return 1000;
    return Math.round(parsed);
  }, [rspMonthlyInput]);

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const rail: 'ilp' | 'ifunds' = flow === 'ifunds_rsp' ? 'ifunds' : 'ilp';
  const eligibleModels = useMemo(
    () => getEligibleModelsForClient(riskProfile, rail),
    [riskProfile, rail]
  );

  const [selectedModelId, setSelectedModelId] = useState<string>(
    eligibleModels[eligibleModels.length - 1]?.id || 'mdl-bal-bal'
  );

  useEffect(() => {
    setProposalSent(false);
    setFeedback(null);
    setFeedbackIsError(false);
  }, [clientId, flow, selectedModelId]);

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

  const nextVersion = (caseRecord?.plan_version || 1) + 1;

  async function handlePublishVersionedProposal() {
    if (expired || proposalSent) return;
    setPublishing(true);
    setFeedback(null);
    setFeedbackIsError(false);
    let proposalCreated = false;
    try {
      const flowTitle =
        flow === 'ilp_holdings'
          ? `ILP Existing Holdings Switch -> ${selectedModel.name} (${selectedModel.code})`
          : flow === 'ilp_future_premium'
          ? `ILP Future Premium Redirect -> ${selectedModel.name} (${selectedModel.code})`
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
          title: `Updated Proposal (Rev. ${nextVersion}): ${flowTitle}`,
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
          advisor_suitability_rationale: `Approved model ${selectedModel.code} matched to ${clientName}'s current ${riskProfile} profile, compared against a "No Change" baseline.`,
        }),
      });

      if (!res.ok) throw new Error('Send failed');
      proposalCreated = true;
      setProposalSent(true);

      const caseRes = await fetch('/api/cases', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': surface },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseRecord?.id,
          action: 'bump_plan_version',
          plan_version: nextVersion,
          actor_role: 'Advisor',
          summary: `Sent Updated Proposal (Rev. ${nextVersion}): ${flowTitle} to Client Portal`,
        }),
      });
      if (!caseRes.ok) {
        throw new Error('Proposal sent, but case version update failed — please refresh before resending.');
      }

      setFeedbackIsError(false);
      setFeedback(
        `Proposal sent to ${clientName}'s Client Portal (Rev. ${nextVersion}). Any earlier unsigned draft has been superseded.`
      );
      emitCaseSync(clientId, 'proposal_published');
      void logDemoEvent('proposal_published', { surface, planVersion: nextVersion, flow }, clientId);
      await onProposalPublished?.();
    } catch {
      setFeedbackIsError(true);
      setFeedback(
        proposalCreated
          ? 'Proposal sent, but case version update failed — please refresh before resending.'
          : 'Could not send proposal right now.'
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="bg-white border border-[#E2E6EA] rounded-md p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-[#282B3E]">
              Portfolio Proposal &amp; &ldquo;No Change&rdquo; Comparison
            </h3>
            <EpistemicBadge kind="RECOMMENDATION" />
          </div>
          <p className="text-xs text-[#5B6172] mt-1">
            Approved Manulife models matched to {riskProfile} risk profile. Switching existing ILP holdings and
            redirecting future monthly premiums are handled as separate instructions.
          </p>
        </div>

        {/* 3 Clean Flow Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ilp_holdings', label: '1. Existing ILP Holdings' },
              { id: 'ilp_future_premium', label: '2. Future ILP Premiums' },
              { id: 'ifunds_rsp', label: '3. Monthly iFUNDS Plan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFlow(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                flow === tab.id
                  ? 'bg-[#282B3E] text-white border-[#282B3E]'
                  : 'bg-[#F8F9FB] text-[#282B3E] border-[#DCE2E8] hover:border-[#00A758]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {flow === 'ilp_future_premium' ? (
        <div className="p-3.5 bg-[#FFF8EE] border border-[#F3D8B0] border-l-4 border-l-[#E89B2D] rounded-md text-xs text-[#7A4500]">
          <strong>Future Premium Check:</strong> Even after switching existing ILP holdings,{' '}
          <strong>{currentAsiaPct}%</strong> of upcoming monthly premiums still invest into legacy regional equity
          funds unless redirected separately here.
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <label htmlFor="approved-model-select" className="block text-xs font-bold text-[#282B3E] mb-1.5">
            Select Approved Manulife Model (Eligible for {riskProfile})
          </label>
          <select
            id="approved-model-select"
            value={selectedModel.id}
            onChange={(e) => setSelectedModelId(e.target.value)}
            className="w-full min-h-[42px] rounded border border-[#D4DAE2] px-3 py-2 text-xs font-semibold text-[#282B3E] bg-white focus:outline-none focus:border-[#00A758]"
          >
            {eligibleModels.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.code}] {m.name} — {m.riskTier} / {m.objective} (Est. Fee {m.indicativeTerPct}%)
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[#5B6172] mt-1">{selectedModel.governanceNote}</p>
        </div>

        {flow === 'ifunds_rsp' ? (
          <div>
            <label htmlFor="rsp-monthly" className="block text-xs font-bold text-[#282B3E] mb-1.5">
              Monthly Contribution (HKD)
            </label>
            <input
              id="rsp-monthly"
              type="number"
              min={1000}
              step={1000}
              value={rspMonthlyInput}
              onChange={(e) => setRspMonthlyInput(e.target.value)}
              onBlur={() => setRspMonthlyInput(String(rspMonthlyHkd))}
              className="w-full min-h-[42px] rounded border border-[#D4DAE2] px-3 py-2 text-xs font-bold tabular-nums"
            />
            <p className="text-[11px] text-[#007A40] mt-1">
              10-yr estimate @ 5.5%: {formatHkdCompact(Math.round(rspMonthlyHkd * 12 * 13.2))}
            </p>
          </div>
        ) : (
          <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-3 text-xs">
            <div className="text-[11px] font-semibold text-[#5B6172]">Model Asset Mix</div>
            <div className="mt-1 space-y-0.5 tabular-nums text-xs">
              <div>
                Global Equity: <strong>{selectedModel.allocation.globalEquityPct}%</strong>
              </div>
              <div>
                HK/China/Asia Equity: <strong>{selectedModel.allocation.hkChinaAsiaEquityPct}%</strong>
              </div>
              <div>
                Fixed Income &amp; Multi-Asset:{' '}
                <strong>
                  {selectedModel.allocation.globalFixedIncomePct +
                    selectedModel.allocation.multiAssetIncomePct}
                  %
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mandatory 3-Column Comparison: Current | Proposed | No Change */}
      <div className="overflow-x-auto rounded-md border border-[#E2E6EA]">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[#F8F9FB] text-left border-b border-[#E2E6EA]">
              <th className="p-3 font-bold text-[#282B3E]">Comparison</th>
              <th className="p-3 font-bold text-[#282B3E]">
                <div className="flex items-center gap-1.5">
                  <span>Current</span>
                  <EpistemicBadge kind="FACT" />
                </div>
              </th>
              <th className="p-3 font-bold text-[#007A40] bg-[#F2F7F4]">
                <div className="flex items-center gap-1.5">
                  <span>Proposed ({selectedModel.code})</span>
                  <EpistemicBadge kind="RECOMMENDATION" />
                </div>
              </th>
              <th className="p-3 font-bold text-[#5B6172]">
                <div className="flex items-center gap-1.5">
                  <span>No Change</span>
                  <EpistemicBadge kind="ILLUSTRATION" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums divide-y divide-[#EEF1F5]">
            <tr>
              <td className="p-3 font-semibold text-[#282B3E]">HK / China Regional Concentration</td>
              <td className="p-3 text-[#C63D2F] font-bold">{currentAsiaPct}%</td>
              <td className="p-3 bg-[#F2F7F4]/60 text-[#007A40] font-bold">
                {selectedModel.allocation.hkChinaAsiaEquityPct}% (Diversified)
              </td>
              <td className="p-3 text-[#5B6172]">Remains {currentAsiaPct}% single-region concentrated</td>
            </tr>
            <tr>
              <td className="p-3 font-semibold text-[#282B3E]">Estimated Annual Fund Fee</td>
              <td className="p-3">{currentWeightedTer.toFixed(2)}% p.a.</td>
              <td className="p-3 bg-[#F2F7F4]/60 font-bold text-[#007A40]">
                {selectedModel.indicativeTerPct.toFixed(2)}% p.a. ({feeDeltaPct > 0 ? `+${feeDeltaPct}` : feeDeltaPct}%)
              </td>
              <td className="p-3 text-[#5B6172]">
                {currentWeightedTer.toFixed(2)}% p.a. (Est. {formatHkdCompact(fiveYrFeeSavingHkd)} higher 5-yr fee)
              </td>
            </tr>
            <tr>
              <td className="p-3 font-semibold text-[#282B3E]">Illustrative Return / Volatility</td>
              <td className="p-3">
                {currentAsiaPct >= 50
                  ? 'High regional dispersion (~18%–22% vol)'
                  : 'Moderate diversified dispersion (~10%–14% vol)'}
              </td>
              <td className="p-3 bg-[#F2F7F4]/60">
                {selectedModel.illustrativeAnnualReturnRangePct[0]}%–
                {selectedModel.illustrativeAnnualReturnRangePct[1]}% · {selectedModel.illustrativeVolatilityPct}% vol
              </td>
              <td className="p-3 text-[#5B6172]">Unrebalanced drawdown &amp; drift continues</td>
            </tr>
            <tr>
              <td className="p-3 font-semibold text-[#282B3E]">Processing Channel &amp; Switching Fee</td>
              <td className="p-3">No transaction</td>
              <td className="p-3 bg-[#F2F7F4]/60">
                {rail === 'ilp'
                  ? 'Manulife ILP Admin (0% online switch fee)'
                  : 'Manulife iFUNDS (Monthly RSP setup)'}
              </td>
              <td className="p-3 text-[#5B6172]">Zero action · Policy &amp; premiums unchanged</td>
            </tr>
          </tbody>
        </table>
      </div>

      {feedback ? (
        <div
          role={feedbackIsError ? 'alert' : 'status'}
          className={`p-3 border border-l-4 rounded-md text-xs font-medium ${
            feedbackIsError
              ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
              : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
          }`}
        >
          {feedback}
        </div>
      ) : null}

      {surface !== 'client' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8ECF0]">
          <div className="text-xs text-[#5B6172]">
            {expired ? (
              <span className="text-[#9A5B00] font-semibold">
                Renew {clientName}&apos;s overdue risk profile first to send a new proposal.
              </span>
            ) : (
              <span>
                Sends directly to {clientName}&apos;s Client Portal for review &amp; 1-tap e-signature (Rev.{' '}
                {nextVersion}).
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
                      ? `ILP Future Premium Redirect -> ${selectedModel.name} (${selectedModel.code})`
                      : `iFUNDS Monthly RSP (${formatHkdCompact(rspMonthlyHkd)}/mo) -> ${selectedModel.name}`;
                  onCustomizeAndSend({
                    title: flowTitle,
                    coverNote: `Hi ${extractFirstName(clientName)}, I've prepared a tailored portfolio comparison against a clear "No Change" baseline, using approved model ${selectedModel.code} aligned to your ${riskProfile} profile.`,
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
                className="min-h-[42px] px-4 py-2 rounded bg-white border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                Add Personal Note &amp; Send
              </button>
            ) : null}
            <button
              type="button"
              disabled={expired || publishing || proposalSent}
              onClick={handlePublishVersionedProposal}
              className="min-h-[42px] px-5 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] disabled:bg-[#9CA3AF] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {publishing
                ? 'Sending Proposal...'
                : proposalSent
                ? '✓ Proposal Sent'
                : expired
                ? 'Renew Risk Profile to Send'
                : 'Send Proposal to Client'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

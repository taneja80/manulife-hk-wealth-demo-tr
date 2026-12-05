'use client';

import React, { useState } from 'react';
import type { ContextualNudge } from '@/lib/quant/retirementReadiness';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  EpistemicBadge,
  SharedCaseRecord,
  WhyAmISeeingThisDrawer,
  emitCaseSync,
  isRiskProfileExpired,
} from './EpistemicPrimitives';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface AnnualReviewAndFactFindProps {
  clientId: string;
  clientName: string;
  riskProfile: string;
  annualIncomeHkd: number;
  householdSummary?: string;
  caseRecord?: SharedCaseRecord | null;
  nudges: ContextualNudge[];
  surface: 'client' | 'advisor' | 'co_browse';
  onMutated?: () => Promise<void> | void;
  onJumpToPillar?: (pillar: ContextualNudge['pillar']) => void;
}

export function AnnualReviewAndFactFind({
  clientId,
  clientName,
  riskProfile,
  annualIncomeHkd,
  householdSummary,
  caseRecord,
  nudges,
  surface,
  onMutated,
  onJumpToPillar,
}: AnnualReviewAndFactFindProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [riskModalOpen, setRiskModalOpen] = useState(false);
  const [selectedRisk, setSelectedRisk] = useState(riskProfile || 'Balanced');
  const [horizonAnswer, setHorizonAnswer] = useState('10+ years (Retirement & Education)');
  const [drawdownAnswer, setDrawdownAnswer] = useState('Hold through temporary -15% fluctuations');
  const [banner, setBanner] = useState<string | null>(null);

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const factSnapshot = caseRecord?.fact_find_snapshot || {
    annualIncomeHkd: { value: annualIncomeHkd, label: 'Annual Income (verified)', verified: Boolean(caseRecord?.fact_find_confirmed_at) },
    dependants: { value: householdSummary || 'Household profile on file', label: 'Household & Dependants', verified: Boolean(caseRecord?.fact_find_confirmed_at) },
    primaryNewGoal: { value: 'Long-term wealth & protection review', label: 'Primary Planning Goal', verified: Boolean(caseRecord?.fact_find_confirmed_at) },
  };
  const allFactsConfirmed = Boolean(caseRecord?.fact_find_confirmed_at);

  async function patchCase(payload: Record<string, unknown>, key: string, successText: string) {
    setBusyAction(key);
    setBanner(null);
    try {
      const res = await fetch('/api/cases', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseRecord?.id,
          actor_role: surface === 'client' ? 'Client' : 'Advisor',
          ...payload,
        }),
      });
      if (!res.ok) throw new Error('Case update failed');
      setBanner(successText);
      emitCaseSync(clientId, key);
      if (key === 'confirm_facts') void logDemoEvent('facts_confirmed', { surface }, clientId);
      if (key === 'renew_risk') void logDemoEvent('risk_profile_renewed', { surface, riskProfile: selectedRisk }, clientId);
      await onMutated?.();
    } catch {
      setBanner('Unable to update case state right now.');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-5">
      {banner ? (
        <div className="bg-[#E9F7F0] border border-[#BFE8D3] border-l-4 border-l-[#00A758] px-4 py-3 text-xs text-[#007A40] font-medium">
          {banner}
        </div>
      ) : null}

      {/* Hard Governance Block Banner for Expired Risk Profile */}
      {expired ? (
        <div className="bg-[#FFF2F0] border border-[#EC6453] border-l-4 border-l-[#C63D2F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#C63D2F] text-white">
                SUITABILITY GATE ACTIVE
              </span>
              <span className="text-xs font-bold text-[#9E281B]">
                Risk Profile Expired (&gt; 12 Months)
              </span>
            </div>
            <p className="text-xs text-[#6E1E15] mt-1">
              Under SFC / IA suitability rules, ILP fund switches and new investment recommendations are blocked
              until {clientName}&apos;s risk profile is renewed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRiskModalOpen(true)}
            className="min-h-[44px] px-4 py-2 bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Renew Risk Profile (2 mins)
          </button>
        </div>
      ) : null}

      {/* Principle 11: Don't Ask Twice — Pre-Filled Fact-Find Confirm Chips */}
      <div className="bg-white border border-[#E2E6EA] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#282B3E]">
                Annual Review Fact-Find (Pre-Filled — No Re-Keying)
              </h3>
              <EpistemicBadge kind="FACT" />
            </div>
            <p className="text-xs text-[#5B6172] mt-0.5">
              Verified records are reused automatically. Confirm or update only what changed since last year.
            </p>
          </div>

          <button
            type="button"
            disabled={busyAction === 'confirm_facts' || allFactsConfirmed}
            onClick={() =>
              patchCase(
                { action: 'confirm_fact_find' },
                'confirm_facts',
                'All 3 pre-filled facts confirmed and synced to the shared Annual Review case.'
              )
            }
            className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white cursor-pointer"
          >
            {allFactsConfirmed
              ? '✓ 3 Facts Confirmed'
              : busyAction === 'confirm_facts'
              ? 'Confirming...'
              : 'Confirm All 3 Pre-Filled Facts'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Object.entries(factSnapshot).map(([key, item]) => (
            <div
              key={key}
              className={`p-3 border text-xs ${
                allFactsConfirmed || item.verified
                  ? 'bg-[#E9F7F0]/60 border-[#BFE8D3]'
                  : 'bg-[#F5F7F8] border-[#E2E6EA]'
              }`}
            >
              <div className="text-[10px] uppercase font-semibold text-[#5B6172]">{item.label}</div>
              <div className="font-bold text-[#282B3E] mt-1 tabular-nums">
                {typeof item.value === 'number' ? formatHkdCompact(item.value) : item.value}
              </div>
              <div className="mt-1.5 text-[11px] font-semibold text-[#007A40]">
                {allFactsConfirmed || item.verified ? '✓ Verified on shared case' : 'Awaiting 1-tap confirm'}
              </div>
            </div>
          ))}
        </div>

        {/* Plan Acknowledgement — Explicitly Separated from Product Approval */}
        <div className="mt-4 pt-4 border-t border-[#E2E6EA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#5B6172]">
            <strong className="text-[#282B3E]">Annual Review Acknowledgement (Plan v{caseRecord?.plan_version || 1}):</strong>{' '}
            Confirming your review summary records that we discussed your holistic goals.{' '}
            <strong className="text-[#282B3E]">Acknowledgement is NOT a product approval or fund order.</strong>
          </div>
          <button
            type="button"
            disabled={busyAction === 'ack_review' || Boolean(caseRecord?.annual_review_acknowledged)}
            onClick={() =>
              patchCase(
                { action: 'acknowledge_review' },
                'ack_review',
                `Plan v${caseRecord?.plan_version || 1} Annual Review acknowledged (separate from product e-sign).`
              )
            }
            className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#282B3E] text-[#282B3E] bg-white hover:bg-[#282B3E] hover:text-white disabled:opacity-60 shrink-0 cursor-pointer"
          >
            {caseRecord?.annual_review_acknowledged
              ? `✓ Plan v${caseRecord.plan_version} Acknowledged`
              : busyAction === 'ack_review'
              ? 'Saving...'
              : 'Acknowledge Annual Review'}
          </button>
        </div>
      </div>

      {/* Contextual Financial Health Nudges (Explainable, Deterministic — Principle 13) */}
      {nudges.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
              Explainable Next Best Actions &amp; Contextual Nudges ({nudges.length})
            </h3>
            <span className="text-[11px] text-[#5B6172]">Flags are diagnostic only — not personal advice</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {nudges.map((nudge) => {
              const barColor =
                nudge.severity === 'High'
                  ? 'border-l-[#EC6453]'
                  : nudge.severity === 'Medium'
                  ? 'border-l-[#E89B2D]'
                  : 'border-l-[#06C7BA]';

              return (
                <div
                  key={nudge.id}
                  className={`bg-white border border-[#E2E6EA] border-l-4 ${barColor} p-4 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B6172]">
                        {nudge.pillar.toUpperCase()} · {nudge.severity} Priority
                      </span>
                      <EpistemicBadge kind="ILLUSTRATION" />
                    </div>
                    <h4 className="text-sm font-bold text-[#282B3E]">{nudge.title}</h4>
                    <p className="text-xs text-[#5B6172] mt-1 leading-relaxed">{nudge.detail}</p>
                  </div>

                  <div>
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (nudge.id === 'nudge-risk-expired') {
                            setRiskModalOpen(true);
                          } else {
                            onJumpToPillar?.(nudge.pillar);
                          }
                        }}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-[#F5F7F8] border border-[#D4DAE2] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
                      >
                        {nudge.suggestedActionLabel} →
                      </button>
                    </div>
                    <WhyAmISeeingThisDrawer rule={nudge.whyAmISeeingThis} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 2-Minute Risk Profile Renewal Modal */}
      {riskModalOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Renew Suitability Risk Profile"
        >
          <div className="bg-white max-w-md w-full border border-[#E2E6EA] border-t-4 border-t-[#00A758] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <EpistemicBadge kind="FACT" />
                <h4 className="text-base font-bold text-[#282B3E] mt-1.5">
                  Renew Suitability Risk Profile
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setRiskModalOpen(false)}
                className="text-xs font-bold text-[#5B6172] px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#282B3E] mb-1">
                  1. Primary Investment Horizon
                </label>
                <select
                  value={horizonAnswer}
                  onChange={(e) => setHorizonAnswer(e.target.value)}
                  className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 bg-white"
                >
                  <option>3-5 years (Capital Stability)</option>
                  <option>5-10 years (Balanced Growth)</option>
                  <option>10+ years (Retirement &amp; Education)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#282B3E] mb-1">
                  2. Market Drawdown Tolerance
                </label>
                <select
                  value={drawdownAnswer}
                  onChange={(e) => setDrawdownAnswer(e.target.value)}
                  className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 bg-white"
                >
                  <option>Prioritize capital protection (max -5%)</option>
                  <option>Hold through temporary -15% fluctuations</option>
                  <option>Accept -25%+ volatility for higher growth</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#282B3E] mb-1">
                  3. Confirmed Risk Profile Classification
                </label>
                <select
                  value={selectedRisk}
                  onChange={(e) => setSelectedRisk(e.target.value)}
                  className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 bg-white font-semibold"
                >
                  <option value="Conservative">Conservative</option>
                  <option value="Balanced">Balanced</option>
                  <option value="Growth">Growth</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRiskModalOpen(false)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#D4DAE2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction === 'renew_risk'}
                onClick={async () => {
                  await patchCase(
                    {
                      action: 'renew_risk_profile',
                      risk_profile: selectedRisk,
                      horizon: horizonAnswer,
                    },
                    'renew_risk',
                    `Risk profile renewed as "${selectedRisk}" (valid 12 months). Approved model recommendations unlocked.`
                  );
                  setRiskModalOpen(false);
                }}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer"
              >
                {busyAction === 'renew_risk' ? 'Saving...' : 'Confirm & Unlock Models'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

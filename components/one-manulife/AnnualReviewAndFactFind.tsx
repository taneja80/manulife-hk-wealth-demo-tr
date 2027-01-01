'use client';

import React, { useEffect, useState } from 'react';
import type { ContextualNudge } from '@/lib/quant/retirementReadiness';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  EpistemicBadge,
  SharedCaseRecord,
  WhyAmISeeingThisDrawer,
  emitCaseSync,
  isRiskProfileExpired,
} from './EpistemicPrimitives';
import { formatPlanStageLabel, formatPillarHumanName } from '@/lib/ui/humanLanguage';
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
  const [bannerIsError, setBannerIsError] = useState(false);

  useEffect(() => {
    setSelectedRisk(riskProfile || 'Balanced');
  }, [riskProfile, clientId]);

  useEffect(() => {
    if (!riskModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRiskModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [riskModalOpen]);

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const stage = formatPlanStageLabel(caseRecord?.plan_version, caseRecord?.status);
  const factSnapshot = caseRecord?.fact_find_snapshot || {
    annualIncomeHkd: {
      value: annualIncomeHkd,
      label: 'Annual Income (verified)',
      verified: Boolean(caseRecord?.fact_find_confirmed_at),
    },
    dependants: {
      value: householdSummary || 'Household profile on file',
      label: 'Household & Dependants',
      verified: Boolean(caseRecord?.fact_find_confirmed_at),
    },
    primaryNewGoal: {
      value: 'Long-term wealth & protection review',
      label: 'Primary Planning Goal',
      verified: Boolean(caseRecord?.fact_find_confirmed_at),
    },
  };
  const allFactsConfirmed = Boolean(caseRecord?.fact_find_confirmed_at);

  async function patchCase(
    payload: Record<string, unknown>,
    key: string,
    successText: string
  ): Promise<boolean> {
    setBusyAction(key);
    setBanner(null);
    setBannerIsError(false);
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
      setBannerIsError(false);
      setBanner(successText);
      emitCaseSync(clientId, key);
      if (key === 'confirm_facts') void logDemoEvent('facts_confirmed', { surface }, clientId);
      if (key === 'renew_risk')
        void logDemoEvent('risk_profile_renewed', { surface, riskProfile: selectedRisk }, clientId);
      await onMutated?.();
      return true;
    } catch {
      setBannerIsError(true);
      setBanner('Unable to save changes right now.');
      return false;
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-4">
      {banner ? (
        <div
          role={bannerIsError ? 'alert' : 'status'}
          className={`border border-l-4 rounded-md px-4 py-3 text-xs font-medium ${
            bannerIsError
              ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
              : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
          }`}
        >
          {banner}
        </div>
      ) : null}

      {/* Suitability Gate Banner — Clear & Constructive */}
      {expired ? (
        <div className="bg-[#FFF8EE] border border-[#F3D8B0] border-l-4 border-l-[#E89B2D] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E89B2D] text-white">
                Action Required
              </span>
              <span className="text-[13px] font-bold text-[#7A4500]">
                Suitability Check Overdue (More Than 12 Months)
              </span>
            </div>
            <p className="text-xs text-[#7A4500] leading-relaxed">
              Under Hong Kong SFC / IA suitability rules, {clientName}&apos;s risk profile must be renewed before any
              fund switch or new investment proposal can be sent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRiskModalOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Renew Risk Profile (2 mins)
          </button>
        </div>
      ) : null}

      {/* Pre-Filled Details Confirmation */}
      <div className="bg-white border border-[#E2E6EA] rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#282B3E]">
                Confirm Your Details (Pre-Filled)
              </h3>
              <EpistemicBadge kind="FACT" />
            </div>
            <p className="text-xs text-[#5B6172] mt-0.5">
              Your verified details are already filled in — confirm or update only what changed since last year.
            </p>
          </div>

          {(() => {
            const factCount = Object.entries(factSnapshot).length;
            const factNoun = factCount === 1 ? 'Fact' : 'Facts';
            return (
              <button
                type="button"
                disabled={busyAction === 'confirm_facts' || allFactsConfirmed}
                onClick={() =>
                  patchCase(
                    { action: 'confirm_fact_find' },
                    'confirm_facts',
                    `All ${factCount} pre-filled details confirmed and synced across advisor and client views.`
                  )
                }
                className="min-h-[42px] px-4 py-2 rounded text-xs font-bold bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white cursor-pointer"
              >
                {allFactsConfirmed
                  ? `✓ ${factCount} ${factNoun} Confirmed`
                  : busyAction === 'confirm_facts'
                  ? 'Confirming...'
                  : `Confirm All ${factCount} Pre-Filled ${factNoun}`}
              </button>
            );
          })()}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Object.entries(factSnapshot).map(([key, item]) => (
            <div
              key={key}
              className={`p-3.5 rounded-md border text-xs ${
                allFactsConfirmed || item.verified
                  ? 'bg-[#F2F7F4] border-[#CFE8DA]'
                  : 'bg-[#F8F9FB] border-[#E8ECF0]'
              }`}
            >
              <div className="text-[11px] font-semibold text-[#5B6172]">{item.label}</div>
              <div className="text-sm font-bold text-[#282B3E] mt-1 tabular-nums">
                {typeof item.value === 'number' ? formatHkdCompact(item.value) : item.value}
              </div>
              <div className="mt-1.5 text-[11px] font-semibold text-[#007A40]">
                {allFactsConfirmed || item.verified ? '✓ Confirmed on file' : 'Ready for 1-tap confirm'}
              </div>
            </div>
          ))}
        </div>

        {/* Review Summary Acknowledgement — Explicitly Separate from Product Approval */}
        <div className="mt-4 pt-4 border-t border-[#E8ECF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#5B6172] leading-relaxed">
            <strong className="text-[#282B3E]">
              Annual Review Summary ({stage.label} · {stage.auditTag}):
            </strong>{' '}
            Confirming records that we reviewed your goals together.{' '}
            <strong className="text-[#282B3E]">This is not a product order or fund switch approval.</strong>
          </div>
          <button
            type="button"
            disabled={busyAction === 'ack_review' || Boolean(caseRecord?.annual_review_acknowledged)}
            onClick={() =>
              patchCase(
                { action: 'acknowledge_review' },
                'ack_review',
                `Annual Review confirmed (${stage.auditTag}) — separate from any product e-signature.`
              )
            }
            className="min-h-[40px] px-4 py-2 rounded text-xs font-semibold border border-[#282B3E] text-[#282B3E] bg-white hover:bg-[#282B3E] hover:text-white disabled:opacity-60 shrink-0 cursor-pointer"
          >
            {caseRecord?.annual_review_acknowledged
              ? '✓ Annual Review Confirmed'
              : busyAction === 'ack_review'
              ? 'Saving...'
              : 'Confirm Annual Review'}
          </button>
        </div>
      </div>

      {/* Key Review Highlights */}
      {nudges.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
              Key Review Highlights ({nudges.length})
            </h3>
            <span className="text-xs text-[#5B6172]">Calculated from your holdings — for review only</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                  className={`bg-white border border-[#E2E6EA] border-l-4 ${barColor} rounded-md p-4 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-semibold text-[#5B6172]">
                        {formatPillarHumanName(nudge.pillar)} · {nudge.severity} Priority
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
                        className="min-h-[38px] px-3 py-1.5 rounded text-xs font-semibold bg-[#F8F9FB] border border-[#D4DAE2] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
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
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="Renew Suitability Risk Profile"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRiskModalOpen(false);
          }}
        >
          <div className="bg-white max-w-md w-full rounded-md border border-[#E2E6EA] border-t-4 border-t-[#00A758] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <EpistemicBadge kind="FACT" />
                <h4 className="text-base font-bold text-[#282B3E] mt-1.5">
                  Renew Suitability Risk Profile
                </h4>
              </div>
              <button
                type="button"
                aria-label="Close"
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
                  className="w-full min-h-[42px] rounded border border-[#D4DAE2] px-3 py-2 bg-white"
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
                  className="w-full min-h-[42px] rounded border border-[#D4DAE2] px-3 py-2 bg-white"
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
                  className="w-full min-h-[42px] rounded border border-[#D4DAE2] px-3 py-2 bg-white font-semibold"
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
                className="min-h-[42px] px-4 py-2 rounded text-xs font-semibold border border-[#D4DAE2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction === 'renew_risk'}
                onClick={async () => {
                  const ok = await patchCase(
                    {
                      action: 'renew_risk_profile',
                      risk_profile: selectedRisk,
                      horizon: horizonAnswer,
                    },
                    'renew_risk',
                    `Risk profile renewed as "${selectedRisk}" (valid 12 months). Approved proposals are now unlocked.`
                  );
                  if (ok) setRiskModalOpen(false);
                }}
                className="min-h-[42px] px-4 py-2 rounded text-xs font-bold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer"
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

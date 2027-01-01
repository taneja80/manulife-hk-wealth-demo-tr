'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { EpistemicBadge, emitCaseSync } from './EpistemicPrimitives';
import { LoadingSkeletonCard, ProposalProgressStepper } from './UiPolishPrimitives';
import {
  formatPlanStageLabel,
  formatProcessingChannelName,
  formatPillarHumanName,
  humanizeDisplayCopy,
} from '@/lib/ui/humanLanguage';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';
import {
  canClientEsignProposal,
  proposalRailState,
  proposalsForSurface,
} from '@/lib/ui/proposalRail';

export interface ProposalSummaryItem {
  id: string;
  title: string;
  status: string;
  plan_version?: number | null;
  pillar?: string | null;
  rail_status?: string | null;
  external_rail_name?: string | null;
  external_rail_ref?: string | null;
  advisor_suitability_rationale?: string | null;
  no_change_baseline?: Record<string, number | string> | null;
  recommended_actions?: Array<{ actionType: string; description: string; amountHkd: number }>;
  custom_cover_note?: string | null;
  delivery_channels?: string[] | null;
  gl27_mode?: string | null;
  created_at?: string;
}

import type { ConfirmedOutcomeSummary } from '@/lib/quant/confirmOutcome';

export interface TimelineEventItem {
  id: string;
  pillar: string;
  actor_role: string;
  event_type: string;
  title: string;
  status_badge: string;
  source_system: string;
  next_actor?: string | null;
  payload?: Record<string, unknown> | null;
  created_at: string;
}

interface ApprovalsAndRailsTimelineProps {
  clientId: string;
  caseId?: string | null;
  proposals: ProposalSummaryItem[];
  surface: 'client' | 'advisor' | 'co_browse';
  hasChequePaymentMode?: boolean;
  onMutated?: () => Promise<void> | void;
}

export function ApprovalsAndRailsTimeline({
  clientId,
  caseId,
  proposals,
  surface,
  hasChequePaymentMode = false,
  onMutated,
}: ApprovalsAndRailsTimelineProps) {
  const [timeline, setTimeline] = useState<TimelineEventItem[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const visibleProposals = proposalsForSurface(proposals, surface);

  const loadTimeline = useCallback(async () => {
    setLoadingTimeline(true);
    try {
      const res = await fetch(`/api/timeline?clientId=${encodeURIComponent(clientId)}`, {
        headers: { 'x-demo-surface': surface },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed timeline');
      const data = await res.json();
      setTimeline(Array.isArray(data.events) ? data.events : []);
    } catch {
      setTimeline([]);
    } finally {
      setLoadingTimeline(false);
    }
  }, [clientId, surface]);

  useEffect(() => {
    loadTimeline();
  }, [loadTimeline, proposals]);

  async function callRailSubmit(payload: Record<string, unknown>, key: string, msg: string) {
    setBusyId(key);
    setBanner(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/rails/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': surface },
        body: JSON.stringify({ client_id: clientId, case_id: caseId, ...payload }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Submission failed');
      }
      setBanner(msg);
      emitCaseSync(clientId, key);
      if (String(payload.action || key).includes('esign') || key.includes('esign')) {
        void logDemoEvent('proposal_esigned', { surface, proposalId: payload.proposal_id }, clientId);
      }
      await loadTimeline();
      await onMutated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message !== 'Submission failed'
          ? err.message
          : 'Action could not be completed right now.'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function callRailCallback(
    proposalId: string,
    outcome: 'confirmed' | 'exception',
    rawChannelName: string
  ) {
    const channelLabel = formatProcessingChannelName(rawChannelName);
    setBusyId(`${proposalId}-${outcome}`);
    setBanner(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/rails/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': surface },
        body: JSON.stringify({
          proposal_id: proposalId,
          client_id: clientId,
          case_id: caseId,
          outcome,
          external_rail_name: rawChannelName,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Callback failed');
      }
      setBanner(
        outcome === 'confirmed'
          ? `Confirmation received from ${channelLabel}: status updated to Confirmed on both advisor and client views.`
          : `Service review flag received from ${channelLabel}: routed to Service & Ops team (no duplicate submission sent).`
      );
      emitCaseSync(clientId, `callback_${outcome}`);
      if (outcome === 'confirmed') {
        void logDemoEvent('rail_confirmed', { surface, proposalId, railName: rawChannelName }, clientId);
      }
      await loadTimeline();
      await onMutated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message !== 'Callback failed'
          ? err.message
          : 'Unable to record processing update right now. Please try again.'
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {banner ? (
        <div
          role="status"
          className="bg-[#E9F7F0] border border-[#BFE8D3] border-l-4 border-l-[#00A758] rounded-md px-4 py-3 text-xs text-[#007A40] font-medium"
        >
          {banner}
        </div>
      ) : null}
      {errorMsg ? (
        <div
          role="alert"
          className="bg-[#FFF3F1] border border-[#F5C2BB] border-l-4 border-l-[#EC6453] rounded-md px-4 py-3 text-xs text-[#C63D2F] font-medium"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Eligible Policy Service Card: Cheque -> Autopay */}
      {hasChequePaymentMode ? (
        <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#06C7BA] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#282B3E] text-[13px]">
                Policy Service Available: Switch Annual Cheque to Autopay
              </span>
              <EpistemicBadge kind="INSTRUCTION" />
            </div>
            <p className="text-[#5B6172]">
              Life &amp; VHIS premiums are currently paid by Annual Cheque. Switch to direct debit autopay through{' '}
              <strong>Manulife Policy Administration</strong> (tracked until bank setup is confirmed).
            </p>
          </div>
          {surface !== 'co_browse' ? (
            <button
              type="button"
              disabled={busyId === 'service_autopay'}
              onClick={() =>
                callRailSubmit(
                  { action: 'service_autopay' },
                  'service_autopay',
                  'Autopay request submitted to Manulife Policy Administration (Awaiting confirmation).'
                )
              }
              className="min-h-[42px] px-4 py-2 rounded text-xs font-semibold bg-[#282B3E] hover:bg-[#1B1D2A] text-white shrink-0 cursor-pointer"
            >
              {busyId === 'service_autopay' ? 'Submitting...' : 'Request Autopay Switch'}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Proposals & Submission Tracking */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#282B3E]">
            {surface === 'client'
              ? 'Proposals & Approvals (Review & E-Sign)'
              : 'Proposal Approvals & Submission Tracking'}
          </h3>
          <span className="text-xs text-[#5B6172]">
            Status updates only after official processing confirmation
          </span>
        </div>

        {visibleProposals.length === 0 ? (
          <div className="bg-white border border-[#E2E6EA] rounded-md p-5 text-xs text-[#5B6172]">
            No proposals sent yet. Build a comparison against &ldquo;No Change&rdquo; to send an updated proposal for
            client review.
          </div>
        ) : (
          visibleProposals.map((prop) => {
            const railState = proposalRailState(prop);
            const rawChannel = prop.external_rail_name || 'LifeCo ILAS Policy Admin';
            const channelLabel = formatProcessingChannelName(rawChannel);
            const isException = railState === 'Ops Exception';
            const stage = formatPlanStageLabel(prop.plan_version, railState);
            const confirmedEvent = timeline.find(
              (ev) =>
                ev.event_type === 'rail_confirmed' &&
                ev.payload?.proposal_id === prop.id &&
                ev.payload?.confirmedOutcome,
            );
            const confirmedOutcome = confirmedEvent?.payload
              ?.confirmedOutcome as ConfirmedOutcomeSummary | undefined;

            return (
              <div
                key={prop.id}
                data-proposal-id={prop.id}
                data-rail-status={railState}
                className="bg-white border border-[#E2E6EA] rounded-md p-5 space-y-4 shadow-[0_1px_2px_rgba(40,43,62,0.04)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#282B3E] text-white">
                        {stage.label} · {stage.auditTag}
                      </span>
                      <EpistemicBadge
                        kind={
                          isException
                            ? 'OPS EXCEPTION'
                            : railState === 'Confirmed'
                            ? 'CONFIRMED'
                            : railState.includes('Awaiting')
                            ? 'AWAITING CONFIRMATION'
                            : 'RECOMMENDATION'
                        }
                      />
                      {prop.external_rail_ref ? (
                        <span className="text-[11px] font-mono text-[#5B6172]">
                          Ref: {prop.external_rail_ref}
                        </span>
                      ) : null}
                    </div>
                    <h4 className="text-[15px] font-bold text-[#282B3E] mt-2">
                      {humanizeDisplayCopy(prop.title)}
                    </h4>
                    {prop.advisor_suitability_rationale ? (
                      <p className="text-xs text-[#5B6172] mt-1 leading-relaxed">
                        {humanizeDisplayCopy(prop.advisor_suitability_rationale)}
                      </p>
                    ) : null}
                  </div>

                  <a
                    href={`/api/proposals/${prop.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[38px] px-3.5 py-2 rounded text-xs font-semibold border border-[#D4DAE2] text-[#282B3E] hover:border-[#282B3E] hover:bg-[#F5F7F8] inline-flex items-center shrink-0"
                  >
                    Download PDF Summary ↗
                  </a>
                </div>

                {/* Clean Horizontal Visual Stepper */}
                <ProposalProgressStepper railState={railState} processingChannel={channelLabel} />

                {railState === 'Confirmed' && confirmedOutcome ? (
                  <div className="bg-[#E9F7F0] border border-[#BFE8D3] border-l-4 border-l-[#00A758] rounded-md p-3.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#007A40]">
                        ✓ Confirmed Outcome Applied (Holdings &amp; Goals Refreshed)
                      </span>
                      {confirmedOutcome.modelCode ? (
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-white border border-[#BFE8D3] text-[#007A40]">
                          {confirmedOutcome.modelCode}
                        </span>
                      ) : null}
                    </div>
                    <div className="font-semibold text-[#1E202B]">
                      {confirmedOutcome.headlineDelta}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
                      <div className="bg-white border border-[#CFE8DA] rounded p-2">
                        <div className="text-[10px] text-[#5B6172]">HK/China Exposure</div>
                        <div className="font-bold text-[#282B3E]">
                          {confirmedOutcome.before.asiaConcentrationPct}% →{' '}
                          <span className="text-[#007A40]">
                            {confirmedOutcome.after.asiaConcentrationPct}%
                          </span>
                        </div>
                      </div>
                      <div className="bg-white border border-[#CFE8DA] rounded p-2">
                        <div className="text-[10px] text-[#5B6172]">Weighted Fee</div>
                        <div className="font-bold text-[#282B3E]">
                          {confirmedOutcome.before.weightedFeePct.toFixed(2)}% →{' '}
                          <span className="text-[#007A40]">
                            {confirmedOutcome.after.weightedFeePct.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                      <div className="bg-white border border-[#CFE8DA] rounded p-2">
                        <div className="text-[10px] text-[#5B6172]">Goals On Track</div>
                        <div className="font-bold text-[#282B3E]">
                          {confirmedOutcome.before.fundedGoalsCount}/
                          {confirmedOutcome.before.totalGoalsCount} →{' '}
                          <span className="text-[#007A40]">
                            {confirmedOutcome.after.fundedGoalsCount}/
                            {confirmedOutcome.after.totalGoalsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {prop.custom_cover_note && String(prop.custom_cover_note).trim() ? (
                  <div className="bg-[#F2F7F4] border border-[#CFE8DA] border-l-4 border-l-[#00A758] rounded-md p-3.5 space-y-1">
                    <div className="text-[11px] font-bold text-[#007A40]">
                      Personal Note from Your Advisor (Alex Cheung)
                    </div>
                    <p className="text-[13px] text-[#1E202B] leading-relaxed whitespace-pre-wrap">
                      {humanizeDisplayCopy(prop.custom_cover_note)}
                    </p>
                  </div>
                ) : null}

                {/* Itemized Actions */}
                {Array.isArray(prop.recommended_actions) && prop.recommended_actions.length > 0 ? (
                  <ul className="space-y-2 text-[13px] bg-[#F8F9FB] p-3.5 rounded-md border border-[#E8ECF0]">
                    {prop.recommended_actions.map((act, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2">
                        <span className="text-[#1E202B]">
                          <strong className="text-[#282B3E]">{act.actionType}:</strong>{' '}
                          {humanizeDisplayCopy(act.description)}
                        </span>
                        <span className="font-bold tabular-nums text-[#282B3E] shrink-0">
                          {formatHkdCompact(act.amountHkd)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {/* Role-Aware Action Controls */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8ECF0]">
                  {/* Client E-Sign */}
                  {surface === 'client' && canClientEsignProposal(prop) ? (
                    <button
                      type="button"
                      disabled={busyId === `${prop.id}-esign`}
                      onClick={() =>
                        callRailSubmit(
                          { action: 'client_esign', proposal_id: prop.id, external_rail_name: rawChannel },
                          `${prop.id}-esign`,
                          `E-signature recorded (${stage.auditTag}). Next step: Supervisor suitability sign-off.`
                        )
                      }
                      className="min-h-[42px] px-4 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
                    >
                      {busyId === `${prop.id}-esign` ? 'Signing...' : 'E-Sign & Approve Proposal'}
                    </button>
                  ) : null}

                  {/* Supervisor Suitability Sign-Off */}
                  {surface === 'advisor' && railState === 'Client Approved' ? (
                    <button
                      type="button"
                      disabled={busyId === `${prop.id}-sup`}
                      onClick={() =>
                        callRailSubmit(
                          { action: 'supervisor_approve', proposal_id: prop.id, external_rail_name: rawChannel },
                          `${prop.id}-sup`,
                          'Supervisor suitability sign-off completed.'
                        )
                      }
                      className="min-h-[42px] px-4 py-2 rounded bg-[#282B3E] hover:bg-[#191B28] text-white text-xs font-semibold cursor-pointer"
                    >
                      {busyId === `${prop.id}-sup` ? 'Approving...' : 'Supervisor Suitability Sign-Off'}
                    </button>
                  ) : null}

                  {/* Submit to Manulife Administration */}
                  {surface === 'advisor' &&
                  (railState === 'Supervisor Approved' || railState === 'Client Approved') ? (
                    <button
                      type="button"
                      disabled={busyId === `${prop.id}-rail`}
                      onClick={() =>
                        callRailSubmit(
                          { action: 'submit_to_rail', proposal_id: prop.id, external_rail_name: rawChannel },
                          `${prop.id}-rail`,
                          `Submitted to ${channelLabel}. Tracking until official confirmation is returned.`
                        )
                      }
                      className="min-h-[42px] px-4 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
                    >
                      {busyId === `${prop.id}-rail` ? 'Submitting...' : `Submit to ${channelLabel}`}
                    </button>
                  ) : null}

                  {/* Advisor-only Processing Callback Controls when Submitted */}
                  {surface === 'advisor' && railState === 'With Provider: Awaiting confirmation' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === `${prop.id}-confirmed`}
                        onClick={() => callRailCallback(prop.id, 'confirmed', rawChannel)}
                        className="min-h-[40px] px-3.5 py-2 rounded bg-[#E9F7F0] border border-[#00A758] text-[#007A40] text-xs font-semibold hover:bg-[#D5F2E3] cursor-pointer"
                      >
                        Record Processing Confirmation
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `${prop.id}-exception`}
                        onClick={() => callRailCallback(prop.id, 'exception', rawChannel)}
                        className="min-h-[40px] px-3.5 py-2 rounded bg-[#FFF3F1] border border-[#EC6453] text-[#C63D2F] text-xs font-semibold hover:bg-[#FFE3DF] cursor-pointer"
                      >
                        Flag Service Follow-Up
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Unified Activity History */}
      <div className="bg-white border border-[#E2E6EA] rounded-md p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#282B3E]">Shared Activity History</h3>
          <button
            type="button"
            onClick={loadTimeline}
            className="text-xs font-semibold text-[#007A40] hover:underline cursor-pointer"
          >
            Refresh
          </button>
        </div>

        {loadingTimeline ? (
          <LoadingSkeletonCard lines={3} label="Loading activity history" />
        ) : timeline.length === 0 ? (
          <p className="text-xs text-[#5B6172]">No activity recorded yet.</p>
        ) : (
          <ol className="space-y-3 border-l-2 border-[#E8ECF0] pl-4">
            {timeline.slice(0, 14).map((ev) => (
              <li key={ev.id} className="relative text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00A758] absolute -left-[21px] top-1" />
                <div className="flex flex-wrap items-center gap-2">
                  <EpistemicBadge kind={ev.status_badge} />
                  <span className="text-[11px] font-semibold text-[#5B6172]">
                    {formatPillarHumanName(ev.pillar)}
                  </span>
                  <span className="text-[11px] text-[#5B6172]">· {humanizeDisplayCopy(formatProcessingChannelName(ev.source_system))}</span>
                  <span className="text-[11px] text-[#5B6172] ml-auto tabular-nums">
                    {new Date(ev.created_at).toLocaleString('en-HK')}
                  </span>
                </div>
                <div className="font-semibold text-[#282B3E] mt-1 text-[13px]">
                  {humanizeDisplayCopy(ev.title)}
                </div>
                {ev.next_actor ? (
                  <div className="text-xs text-[#007A40] font-medium mt-0.5">
                    Next step: {humanizeDisplayCopy(ev.next_actor)}
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

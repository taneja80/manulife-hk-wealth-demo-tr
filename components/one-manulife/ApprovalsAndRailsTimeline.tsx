'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { EpistemicBadge, emitCaseSync } from './EpistemicPrimitives';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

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

export interface TimelineEventItem {
  id: string;
  pillar: string;
  actor_role: string;
  event_type: string;
  title: string;
  status_badge: string;
  source_system: string;
  next_actor?: string | null;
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

const RAIL_STEPS = [
  'Draft',
  'Sent',
  'Client Approved',
  'Supervisor Approved',
  'With Provider: Awaiting confirmation',
  'Confirmed',
];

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
    try {
      const res = await fetch('/api/rails/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': surface },
        body: JSON.stringify({ client_id: clientId, case_id: caseId, ...payload }),
      });
      if (!res.ok) throw new Error('Rail action failed');
      setBanner(msg);
      emitCaseSync(clientId, key);
      if (String(payload.action || key).includes('esign') || key.includes('esign')) {
        void logDemoEvent('proposal_esigned', { surface, proposalId: payload.proposal_id }, clientId);
      }
      await loadTimeline();
      await onMutated?.();
    } catch {
      setBanner('Action could not be completed right now.');
    } finally {
      setBusyId(null);
    }
  }

  async function callRailCallback(
    proposalId: string,
    outcome: 'confirmed' | 'exception',
    railName: string
  ) {
    setBusyId(`${proposalId}-${outcome}`);
    setBanner(null);
    try {
      const res = await fetch('/api/rails/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': surface },
        body: JSON.stringify({
          proposal_id: proposalId,
          client_id: clientId,
          case_id: caseId,
          outcome,
          external_rail_name: railName,
        }),
      });
      if (!res.ok) throw new Error('Callback failed');
      setBanner(
        outcome === 'confirmed'
          ? `Provider callback received from ${railName}: status updated to Confirmed on both apps.`
          : `Provider exception received from ${railName}: routed to Service & Ops exception queue (no blind retry).`
      );
      emitCaseSync(clientId, `callback_${outcome}`);
      if (outcome === 'confirmed') {
        void logDemoEvent('rail_confirmed', { surface, proposalId, railName }, clientId);
      }
      await loadTimeline();
      await onMutated?.();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {banner ? (
        <div className="bg-[#E9F7F0] border border-[#BFE8D3] border-l-4 border-l-[#00A758] px-4 py-3 text-xs text-[#007A40] font-medium">
          {banner}
        </div>
      ) : null}

      {/* Eligible Policy Service Card (Journey J7: Cheque -> Autopay) */}
      {hasChequePaymentMode ? (
        <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#06C7BA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#282B3E]">Eligible Policy Service: Switch Cheque → Autopay</span>
              <EpistemicBadge kind="INSTRUCTION" />
            </div>
            <p className="text-[#5B6172] mt-1">
              Life &amp; VHIS premiums are currently paid by Annual Cheque. Switch to direct debit autopay via{' '}
              <strong>LifeCo Policy Admin</strong> (tracks honestly until bank confirmation).
            </p>
          </div>
          <button
            type="button"
            disabled={busyId === 'service_autopay'}
            onClick={() =>
              callRailSubmit(
                { action: 'service_autopay' },
                'service_autopay',
                'Autopay change instruction dispatched to LifeCo Policy Admin ("Awaiting confirmation").'
              )
            }
            className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#282B3E] hover:bg-[#1B1D2A] text-white shrink-0 cursor-pointer"
          >
            {busyId === 'service_autopay' ? 'Submitting...' : 'Request Switch to Autopay'}
          </button>
        </div>
      ) : null}

      {/* Proposals & Approval Orchestration */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#282B3E]">
            {surface === 'client'
              ? 'Proposals & Approvals Inbox (E-Sign Current Version)'
              : 'Proposal Orchestration, Supervisor Review & Provider Rails'}
          </h3>
          <span className="text-[11px] text-[#5B6172]">
            Honest status — never &ldquo;Done&rdquo; without provider callback
          </span>
        </div>

        {proposals.length === 0 ? (
          <div className="bg-white border border-[#E2E6EA] p-5 text-xs text-[#5B6172]">
            No versioned proposals published yet. Use the Portfolio Builder to compare against &ldquo;No Change&rdquo;
            and publish Plan v2.
          </div>
        ) : (
          proposals.map((prop) => {
            const railState = prop.rail_status || prop.status || 'Draft';
            const railName = prop.external_rail_name || 'LifeCo ILAS Policy Admin';
            const stepIndex = RAIL_STEPS.indexOf(railState);
            const isException = railState === 'Ops Exception';

            return (
              <div key={prop.id} className="bg-white border border-[#E2E6EA] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-[#282B3E] text-white">
                        Plan v{prop.plan_version || 1}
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
                    <h4 className="text-sm font-bold text-[#282B3E] mt-1.5">{prop.title}</h4>
                    {prop.advisor_suitability_rationale ? (
                      <p className="text-xs text-[#5B6172] mt-1">{prop.advisor_suitability_rationale}</p>
                    ) : null}
                  </div>

                  <a
                    href={`/api/proposals/${prop.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white inline-flex items-center"
                  >
                    Download Branded PDF ↗
                  </a>
                </div>

                {/* State Pipeline Progress Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 text-[10px]">
                  {RAIL_STEPS.map((st, idx) => {
                    const reached = !isException && stepIndex >= idx;
                    return (
                      <div
                        key={st}
                        className={`px-2 py-1.5 border font-semibold text-center ${
                          reached
                            ? 'bg-[#E9F7F0] border-[#00A758] text-[#007A40]'
                            : 'bg-[#F5F7F8] border-[#E2E6EA] text-[#5B6172]'
                        }`}
                      >
                        {st === 'With Provider: Awaiting confirmation' ? 'With Provider' : st}
                      </div>
                    );
                  })}
                </div>

                {prop.custom_cover_note && String(prop.custom_cover_note).trim() ? (
                  <div className="bg-[#E9F7F0] border border-[#00A758] border-l-4 border-l-[#00A758] p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#007A40]">
                      Personal Note from Your Advisor (Alex Cheung)
                    </div>
                    <p className="text-xs text-[#1E202B] leading-relaxed whitespace-pre-wrap">
                      {prop.custom_cover_note}
                    </p>
                  </div>
                ) : null}

                {/* Action List */}
                {Array.isArray(prop.recommended_actions) && prop.recommended_actions.length > 0 ? (
                  <ul className="space-y-1.5 text-xs bg-[#F5F7F8] p-3 border border-[#E2E6EA]">
                    {prop.recommended_actions.map((act, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2">
                        <span className="text-[#1E202B]">
                          <strong>[{act.actionType}]</strong> {act.description}
                        </span>
                        <span className="font-bold tabular-nums text-[#282B3E]">
                          {formatHkdCompact(act.amountHkd)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {/* Role-Aware Action Controls */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E6EA]">
                  {/* Client E-Sign */}
                  {surface === 'client' && (railState === 'Draft' || railState === 'Sent') ? (
                    <button
                      type="button"
                      disabled={busyId === `${prop.id}-esign`}
                      onClick={() =>
                        callRailSubmit(
                          { action: 'client_esign', proposal_id: prop.id, external_rail_name: railName },
                          `${prop.id}-esign`,
                          `E-signature captured for Plan v${prop.plan_version || 1}. Next actor: Supervisor suitability sign-off.`
                        )
                      }
                      className="min-h-[44px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {busyId === `${prop.id}-esign` ? 'Signing...' : 'E-Sign & Approve This Version'}
                    </button>
                  ) : null}

                  {/* Advisor / Supervisor Review (A15) */}
                  {surface !== 'client' && railState === 'Client Approved' ? (
                    <button
                      type="button"
                      disabled={busyId === `${prop.id}-sup`}
                      onClick={() =>
                        callRailSubmit(
                          { action: 'supervisor_approve', proposal_id: prop.id, external_rail_name: railName },
                          `${prop.id}-sup`,
                          'Supervisor suitability evidence verified and approved (A15).'
                        )
                      }
                      className="min-h-[44px] px-4 py-2 bg-[#282B3E] hover:bg-[#191B28] text-white text-xs font-semibold cursor-pointer"
                    >
                      {busyId === `${prop.id}-sup` ? 'Approving...' : 'Supervisor Sign-Off (A15)'}
                    </button>
                  ) : null}

                  {/* Submit to External Provider Rail */}
                  {surface !== 'client' &&
                  (railState === 'Supervisor Approved' || railState === 'Client Approved') ? (
                    <button
                      type="button"
                      disabled={busyId === `${prop.id}-rail`}
                      onClick={() =>
                        callRailSubmit(
                          { action: 'submit_to_rail', proposal_id: prop.id, external_rail_name: railName },
                          `${prop.id}-rail`,
                          `Instruction dispatched to ${railName}. Honest status set to "With Provider: Awaiting confirmation".`
                        )
                      }
                      className="min-h-[44px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {busyId === `${prop.id}-rail` ? 'Dispatching...' : `Submit to ${railName}`}
                    </button>
                  ) : null}

                  {/* Presenter Demo Controls for Async Provider Callback (Scene 9 & J7 Ops Exception) */}
                  {railState === 'With Provider: Awaiting confirmation' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === `${prop.id}-confirmed`}
                        onClick={() => callRailCallback(prop.id, 'confirmed', railName)}
                        className="min-h-[44px] px-3.5 py-2 bg-[#E9F7F0] border border-[#00A758] text-[#007A40] text-xs font-semibold hover:bg-[#D5F2E3] cursor-pointer"
                      >
                        Simulate Provider Callback: Confirmed
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `${prop.id}-exception`}
                        onClick={() => callRailCallback(prop.id, 'exception', railName)}
                        className="min-h-[44px] px-3.5 py-2 bg-[#FFF2F0] border border-[#EC6453] text-[#C63D2F] text-xs font-semibold hover:bg-[#FFE3DF] cursor-pointer"
                      >
                        Simulate Ops Exception
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Unified Cross-Pillar Case Timeline (C11 / Advisor Right Rail) */}
      <div className="bg-white border border-[#E2E6EA] p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#282B3E]">Unified Case Activity Timeline</h3>
          <button
            type="button"
            onClick={loadTimeline}
            className="text-xs font-semibold text-[#007A40] hover:underline cursor-pointer"
          >
            Refresh
          </button>
        </div>

        {loadingTimeline ? (
          <p className="text-xs text-[#5B6172]">Loading shared timeline...</p>
        ) : timeline.length === 0 ? (
          <p className="text-xs text-[#5B6172]">No timeline events recorded yet.</p>
        ) : (
          <ol className="space-y-3 border-l-2 border-[#E2E6EA] pl-4">
            {timeline.slice(0, 14).map((ev) => (
              <li key={ev.id} className="relative text-xs">
                <span className="w-2.5 h-2.5 bg-[#00A758] absolute -left-[21px] top-1" />
                <div className="flex flex-wrap items-center gap-2">
                  <EpistemicBadge kind={ev.status_badge} />
                  <span className="text-[11px] font-semibold text-[#5B6172] uppercase">{ev.pillar}</span>
                  <span className="text-[11px] text-[#5B6172]">· {ev.source_system}</span>
                  <span className="text-[11px] text-[#5B6172] ml-auto tabular-nums">
                    {new Date(ev.created_at).toLocaleString('en-HK')}
                  </span>
                </div>
                <div className="font-bold text-[#282B3E] mt-1">{ev.title}</div>
                {ev.next_actor ? (
                  <div className="text-[11px] text-[#007A40] font-medium mt-0.5">
                    Next actor: {ev.next_actor}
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

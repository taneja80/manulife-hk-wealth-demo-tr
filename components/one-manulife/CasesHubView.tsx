'use client';

import React, { useMemo, useState } from 'react';
import type { EnrichedClient } from '@/lib/types';
import { getActiveCase } from '@/lib/active-case';
import { EpistemicBadge, emitCaseSync } from './EpistemicPrimitives';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { formatPlanStageLabel, formatProcessingChannelName, humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

interface CasesHubViewProps {
  clients: EnrichedClient[];
  onOpenClientCase: (clientId: string, section: 'rails' | 'review') => void;
  onMutated?: () => Promise<void> | void;
}

export function CasesHubView({ clients, onOpenClientCase, onMutated }: CasesHubViewProps) {
  const [tab, setTab] = useState<'supervisor' | 'ops' | 'all_cases'>('supervisor');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeIsError, setNoticeIsError] = useState(false);

  const flatProposals = useMemo(() => {
    return clients.flatMap((c) => {
      const activeCase = getActiveCase(c);
      return (c.proposals || []).map((p) => ({
        client: c,
        activeCase,
        proposal: p,
        railState: p.rail_status || p.status || 'Draft',
        totalAmountHkd: (p.recommended_actions || []).reduce(
          (s, a) => s + Number(a.amountHkd || 0),
          0
        ),
      }));
    });
  }, [clients]);

  const supervisorQueue = flatProposals.filter(
    (x) =>
      x.railState === 'Client Approved' ||
      x.railState === 'Supervisor Approved' ||
      x.railState === 'Sent' ||
      x.railState === 'Draft'
  );
  const opsQueue = flatProposals.filter(
    (x) =>
      x.railState === 'With Provider: Awaiting confirmation' ||
      x.railState === 'Ops Exception'
  );

  async function runQuickRailAction(
    clientId: string,
    caseId: string | undefined,
    proposalId: string,
    action: 'supervisor_approve' | 'submit_to_rail' | 'callback_confirmed',
    railName: string
  ) {
    setBusyId(`${proposalId}-${action}`);
    setNotice(null);
    setNoticeIsError(false);
    try {
      if (action === 'callback_confirmed') {
      const res = await fetch('/api/rails/callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
          body: JSON.stringify({
            proposal_id: proposalId,
            client_id: clientId,
            case_id: caseId,
            outcome: 'confirmed',
            external_rail_name: railName,
          }),
        });
        if (!res.ok) throw new Error('Failed to confirm callback');
        setNotice(
          `Confirmed callback from ${formatProcessingChannelName(railName)} across both Advisor & Client timelines.`
        );
      } else {
        const res = await fetch('/api/rails/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
          body: JSON.stringify({
            action,
            client_id: clientId,
            case_id: caseId,
            proposal_id: proposalId,
            external_rail_name: railName,
          }),
        });
        if (!res.ok) throw new Error('Failed to submit instruction');
        setNotice(
          action === 'supervisor_approve'
            ? 'Supervisor suitability sign-off recorded.'
            : `Dispatched to ${formatProcessingChannelName(railName)} (Submitted · Awaiting Confirmation).`
        );
      }
      emitCaseSync(clientId, action);
      await onMutated?.();
    } catch {
      setNoticeIsError(true);
      setNotice('Unable to update case status right now. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-[#282B3E] text-white p-5 border-l-4 border-l-[#00A758]">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
          SHARED CASE WORKFLOW · SUPERVISOR &amp; SERVICE FOLLOW-UP
        </div>
        <h2 className="text-lg sm:text-xl font-bold mt-1">
          Cases, Supervisor Suitability Queue &amp; Service Follow-Up Desk
        </h2>
        <p className="text-xs text-[#D7DCE6] mt-1 max-w-3xl">
          One shared case ID across Client, Advisor, Supervisor, and Service &amp; Ops. Honest processing statuses —
          zero faked completions without authoritative confirmations and zero blind retries on service exceptions.
        </p>

        <div className="flex flex-wrap gap-2 mt-4">
          {(
            [
              { id: 'supervisor', label: `Supervisor Suitability Queue (${supervisorQueue.length})` },
              { id: 'ops', label: `Submissions & Service Follow-Up (${opsQueue.length})` },
              { id: 'all_cases', label: `All Shared Cases (${clients.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                tab === t.id
                  ? 'bg-[#00A758] border-[#00A758] text-white'
                  : 'bg-white/10 border-white/20 text-[#D7DCE6] hover:bg-white/20'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {notice ? (
        <div
          role={noticeIsError ? 'alert' : 'status'}
          className={`p-3 border border-l-4 text-xs font-semibold ${
            noticeIsError
              ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
              : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
          }`}
        >
          {notice}
        </div>
      ) : null}

      {tab === 'supervisor' ? (
        <div className="bg-white border border-[#E2E6EA] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
            Supervisor Suitability Review &amp; Pending Proposals
          </h3>
          {supervisorQueue.length === 0 ? (
            <p className="text-xs text-[#5B6172]">No proposals awaiting supervisory review.</p>
          ) : (
            <div className="divide-y divide-[#E2E6EA]">
              {supervisorQueue.map(({ client, activeCase, proposal, railState, totalAmountHkd }) => {
                const railName = proposal.external_rail_name || 'LifeCo ILAS Policy Admin';
                const channelLabel = formatProcessingChannelName(railName);
                const stage = formatPlanStageLabel(proposal.plan_version || 1, railState);
                return (
                  <div
                    key={proposal.id}
                    className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#282B3E]">{client.full_name}</span>
                        <span className="font-mono text-[11px] text-[#5B6172]">
                          {activeCase?.case_number || 'CASE-HK'} · {stage.label} · {stage.auditTag}
                        </span>
                        <EpistemicBadge
                          kind={
                            railState === 'Client Approved' || railState === 'Supervisor Approved'
                              ? 'INSTRUCTION'
                              : 'RECOMMENDATION'
                          }
                        />
                      </div>
                      <div className="font-semibold text-[#1E202B]">{humanizeDisplayCopy(proposal.title)}</div>
                      <div className="text-[11px] text-[#5B6172] tabular-nums">
                        Status: <strong>{railState}</strong> · Value: {formatHkdCompact(totalAmountHkd)} · Channel:{' '}
                        {channelLabel}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {railState === 'Client Approved' ? (
                        <button
                          type="button"
                          disabled={busyId === `${proposal.id}-supervisor_approve`}
                          onClick={() =>
                            runQuickRailAction(
                              client.id,
                              activeCase?.id,
                              proposal.id,
                              'supervisor_approve',
                              railName
                            )
                          }
                          className="min-h-[38px] px-3 py-1.5 bg-[#00A758] hover:bg-[#008F4B] text-white font-semibold cursor-pointer"
                        >
                          Approve Suitability
                        </button>
                      ) : null}
                      {railState === 'Supervisor Approved' ? (
                        <button
                          type="button"
                          disabled={busyId === `${proposal.id}-submit_to_rail`}
                          onClick={() =>
                            runQuickRailAction(
                              client.id,
                              activeCase?.id,
                              proposal.id,
                              'submit_to_rail',
                              railName
                            )
                          }
                          className="min-h-[38px] px-3 py-1.5 bg-[#00A758] hover:bg-[#008F4B] text-white font-semibold cursor-pointer"
                        >
                          Submit to Processing
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onOpenClientCase(client.id, 'rails')}
                        className="min-h-[38px] px-3 py-1.5 border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white font-semibold cursor-pointer"
                      >
                        Open Case →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'ops' ? (
        <div className="bg-white border border-[#E2E6EA] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E]">
            Submissions &amp; Service Follow-Up Queue
          </h3>
          {opsQueue.length === 0 ? (
            <p className="text-xs text-[#5B6172]">
              No instructions currently awaiting processing confirmations or service recovery. Submit an approved proposal from any
              client workspace to see honest submission handoffs here.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E6EA]">
              {opsQueue.map(({ client, activeCase, proposal, railState }) => {
                const railName = proposal.external_rail_name || 'LifeCo ILAS Policy Admin';
                const channelLabel = formatProcessingChannelName(railName);
                const isExc = railState === 'Ops Exception';
                return (
                  <div
                    key={proposal.id}
                    className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#282B3E]">{client.full_name}</span>
                        <EpistemicBadge kind={isExc ? 'OPS EXCEPTION' : 'AWAITING CONFIRMATION'} />
                        {proposal.external_rail_ref ? (
                          <span className="font-mono text-[11px] text-[#5B6172]">
                            Ref: {proposal.external_rail_ref}
                          </span>
                        ) : null}
                      </div>
                      <div className="font-semibold text-[#1E202B]">{humanizeDisplayCopy(proposal.title)}</div>
                      <div className="text-[11px] text-[#5B6172]">
                        {isExc
                          ? 'Service & Ops team reviewing — duplicate submission prevented.'
                          : `Awaiting confirmation from ${channelLabel}.`}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === `${proposal.id}-callback_confirmed`}
                        onClick={() =>
                          runQuickRailAction(
                            client.id,
                            activeCase?.id,
                            proposal.id,
                            'callback_confirmed',
                            railName
                          )
                        }
                        className="min-h-[38px] px-3 py-1.5 bg-[#E9F7F0] border border-[#00A758] text-[#007A40] font-semibold hover:bg-[#D5F2E3] cursor-pointer"
                      >
                        Resolve / Confirm Callback
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenClientCase(client.id, 'rails')}
                        className="min-h-[38px] px-3 py-1.5 border border-[#D4DAE2] text-[#282B3E] font-semibold cursor-pointer"
                      >
                        Inspect Timeline →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'all_cases' ? (
        <div className="bg-white border border-[#E2E6EA] p-4 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EA] text-left text-[10px] uppercase text-[#5B6172]">
                <th className="py-2 pr-3 font-bold">Case ID</th>
                <th className="py-2 px-3 font-bold">Client</th>
                <th className="py-2 px-3 font-bold">Proposal Stage</th>
                <th className="py-2 px-3 font-bold">Status</th>
                <th className="py-2 pl-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F5]">
              {clients.map((c) => {
                const activeCase = getActiveCase(c);
                return (
                  <tr key={c.id} className="hover:bg-[#F5F7F8]">
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#007A40]">
                      {activeCase?.case_number || 'PENDING'}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-[#282B3E]">
                      {c.full_name} ({c.age})
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {(() => {
                        const stage = formatPlanStageLabel(activeCase?.plan_version || 1);
                        return `${stage.label} · ${stage.auditTag}`;
                      })()}
                    </td>
                    <td className="py-2.5 px-3">{activeCase?.status || 'Review Due'}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenClientCase(c.id, 'review')}
                        className="min-h-[34px] px-3 py-1 border border-[#D4DAE2] bg-white hover:border-[#00A758] font-semibold text-[#282B3E] cursor-pointer"
                      >
                        Open Case →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

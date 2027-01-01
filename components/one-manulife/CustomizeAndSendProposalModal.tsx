'use client';

import React, { useEffect, useRef, useState } from 'react';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { extractFirstName } from '@/lib/format';
import { evaluateGl27Guidance, type Gl27Mode } from '@/data/sample-external-policies';
import { EpistemicBadge, emitCaseSync, isRiskProfileExpired, type SharedCaseRecord } from './EpistemicPrimitives';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';
import { formatPlanStageLabel } from '@/lib/ui/humanLanguage';

export interface CustomizableActionItem {
  actionType: string;
  description: string;
  amountHkd: number;
}

interface CustomizeAndSendProposalModalProps {
  open: boolean;
  onClose: () => void;
  clientId: string;
  clientName: string;
  riskProfile: string;
  caseRecord?: SharedCaseRecord | null;
  initialTitle: string;
  initialCoverNote: string;
  initialActions: CustomizableActionItem[];
  initialGl27Mode?: Gl27Mode;
  initialWhatsappDraft?: string;
  initialEmailBody?: string;
  noChangeBaseline?: Record<string, number | string>;
  onPublished?: () => Promise<void> | void;
}

export function CustomizeAndSendProposalModal({
  open,
  onClose,
  clientId,
  clientName,
  riskProfile,
  caseRecord,
  initialTitle,
  initialCoverNote,
  initialActions,
  initialGl27Mode = 'none',
  initialWhatsappDraft,
  initialEmailBody,
  noChangeBaseline,
  onPublished,
}: CustomizeAndSendProposalModalProps) {
  const [title, setTitle] = useState(initialTitle);
  const [coverNote, setCoverNote] = useState(initialCoverNote);
  const [gl27Mode, setGl27Mode] = useState<Gl27Mode>(initialGl27Mode);
  const [selectedIndexes, setSelectedIndexes] = useState<number[]>(
    initialActions.map((_, i) => i)
  );
  const [channels, setChannels] = useState<{ clientApp: boolean; whatsapp: boolean; email: boolean }>({
    clientApp: true,
    whatsapp: true,
    email: false,
  });
  const [sending, setSending] = useState(false);
  const [publishedProposalId, setPublishedProposalId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const wasOpenRef = useRef(false);
  const lastClientIdRef = useRef(clientId);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current || lastClientIdRef.current !== clientId) {
      wasOpenRef.current = true;
      lastClientIdRef.current = clientId;
      setTitle(initialTitle);
      setCoverNote(initialCoverNote);
      setGl27Mode(initialGl27Mode);
      setSelectedIndexes(initialActions.map((_, i) => i));
      setChannels({ clientApp: true, whatsapp: true, email: false });
      setPublishedProposalId(null);
      setStatusMsg(null);
      setStatusIsError(false);
    }
    // Reset only on closed->open transitions or client switch so parent re-renders
    // passing a fresh initialActions array reference never wipe in-progress state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clientId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const nextVersion = (caseRecord?.plan_version || 1) + 1;
  const planStage = formatPlanStageLabel(nextVersion);
  const planStageHeader = `${planStage.label} · ${planStage.auditTag}`;
  const activeActions = initialActions.filter((_, i) => selectedIndexes.includes(i));
  const gl27 = evaluateGl27Guidance(gl27Mode);

  const firstName = extractFirstName(clientName);
  const whatsappText =
    initialWhatsappDraft ||
    `Hi ${firstName}, I've just sent your customized Manulife proposal (${planStageHeader}: ${title}) to your One Manulife app with a clear Current / Proposed / No Change comparison. You can review and e-sign in 1 tap whenever ready!`;
  const emailText =
    initialEmailBody ||
    `Subject: Customized Manulife Proposal (${planStageHeader}) — ${title}\n\nHi ${firstName},\n\n${coverNote}\n\nYou can view the branded PDF comparison and e-sign directly inside your One Manulife app.\n\nWarm regards,\nAlex Cheung`;

  function toggleIndex(idx: number) {
    setSelectedIndexes((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  }

  async function handleSendCustomizedProposal() {
    if (expired || activeActions.length === 0 || Boolean(publishedProposalId)) return;
    setSending(true);
    setStatusMsg(null);
    setStatusIsError(false);
    let proposalCreated = false;
    try {
      const deliveryChannels = [
        channels.clientApp ? 'client_app' : null,
        channels.whatsapp ? 'whatsapp' : null,
        channels.email ? 'email' : null,
      ].filter(Boolean);

      const baselineCurrTer = Number(noChangeBaseline?.currentWeightedTerPct);
      const baselinePropTer = Number(noChangeBaseline?.proposedTerPct);
      const computedFeeDelta =
        Number.isFinite(baselineCurrTer) && Number.isFinite(baselinePropTer)
          ? Number((baselinePropTer - baselineCurrTer).toFixed(2))
          : 0;

      const res = await fetch('/api/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseRecord?.id,
          plan_version: nextVersion,
          pillar: gl27Mode !== 'none' ? 'life' : 'ilp',
          title: `${planStageHeader}: ${title}`,
          initiated_by: 'Advisor',
          status: 'Sent',
          rail_status: 'Sent',
          external_rail_name: gl27Mode !== 'none' ? 'LifeCo Policy Admin' : 'LifeCo ILAS / GWAM iFUNDS',
          custom_cover_note: coverNote.trim(),
          delivery_channels: deliveryChannels,
          gl27_mode: gl27Mode,
          recommended_actions: activeActions,
          no_change_baseline: noChangeBaseline || {},
          projected_impact: {
            annualFeeDeltaPct: computedFeeDelta,
            estimatedTaxSavingHkd: 0,
            monthlyIncomeBoostHkd: 0,
            protectionGapClosedHkd: 0,
          },
          advisor_suitability_rationale: `Customized proposal (${planStageHeader}) tailored for ${clientName} (${riskProfile} profile). ${gl27.summary}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish customized proposal');

      const createdId = data?.proposal?.id || data?.id || null;
      proposalCreated = true;
      setPublishedProposalId(createdId);

      const caseRes = await fetch('/api/cases', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseRecord?.id,
          action: 'bump_plan_version',
          plan_version: nextVersion,
          actor_role: 'Advisor',
          summary: `Customized ${planStageHeader} sent to ${clientName} via ${deliveryChannels.join(', ')}`,
        }),
      });
      if (!caseRes.ok) {
        throw new Error('Proposal sent, but case version update failed — please refresh before resending.');
      }

      logDemoEvent(
        'proposal_published',
        { customized: true, actionCount: activeActions.length, gl27Mode, planVersion: nextVersion },
        clientId
      );
      emitCaseSync(clientId, 'customized_proposal_sent');
      setStatusIsError(false);
      setStatusMsg(
        `Customized ${planStageHeader} delivered to ${clientName}'s Client App Approvals Inbox (1-tap E-Sign ready).`
      );
      await onPublished?.();
    } catch (err) {
      setStatusIsError(true);
      setStatusMsg(
        proposalCreated
          ? 'Proposal sent, but case version update failed — please refresh before resending.'
          : err instanceof Error && err.message
          ? err.message
          : 'Unable to send customized proposal right now.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Customize and Send Client Proposal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white max-w-2xl w-full border border-[#E2E6EA] border-t-4 border-t-[#00A758] shadow-2xl my-6 overflow-hidden">
        <div className="bg-[#282B3E] text-white p-5 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
                CUSTOMIZE &amp; SEND · {formatPlanStageLabel(nextVersion, 'Sent').label}
              </span>
              <EpistemicBadge kind="RECOMMENDATION" />
            </div>
            <h2 className="text-base sm:text-lg font-bold mt-1">
              Personalize Proposal for {clientName}
            </h2>
            <p className="text-xs text-[#D7DCE6] mt-0.5">
              Cover note renders on Page 1 of the Branded A4 PDF directly above the mandatory &ldquo;No Change&rdquo; table.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Customize Modal"
            className="min-h-[38px] min-w-[38px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[76vh] overflow-y-auto text-xs">
          {expired ? (
            <div className="p-3 bg-[#FFF2F0] border border-[#EC6453] text-[#C63D2F] font-semibold">
              Suitability Block: {clientName}&apos;s risk profile is expired. Renew risk profile first to enable publishing.
            </div>
          ) : null}

          <div>
            <label htmlFor="custom-prop-title" className="block font-bold text-[#282B3E] mb-1">
              Proposal Headline
            </label>
            <input
              id="custom-prop-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] border border-[#E2E6EA] px-3 py-2 text-xs font-semibold text-[#282B3E] focus:outline-none focus:border-[#00A758]"
            />
          </div>

          <div>
            <label htmlFor="custom-cover-note" className="block font-bold text-[#282B3E] mb-1">
              Personalized Advisor Cover Note (Rendered on Page 1 of Client PDF &amp; Inbox)
            </label>
            <textarea
              id="custom-cover-note"
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Write a concise, personal message referencing the client's milestone..."
              className="w-full border border-[#E2E6EA] p-3 text-xs text-[#1E202B] leading-relaxed focus:outline-none focus:border-[#00A758]"
            />
          </div>

          {/* Focused Action Selection (Reduce Decision Fatigue) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#282B3E]">
                Select Focused Actions to Include ({activeActions.length}/{initialActions.length})
              </span>
              <span className="text-[11px] text-[#5B6172]">Tip: 1 focused move closes fastest</span>
            </div>
            <div className="space-y-1.5">
              {initialActions.map((act, idx) => {
                const checked = selectedIndexes.includes(idx);
                return (
                  <label
                    key={idx}
                    className={`flex items-start gap-2.5 p-3 border cursor-pointer ${
                      checked ? 'bg-[#E9F7F0]/50 border-[#00A758]' : 'bg-[#F5F7F8] border-[#E2E6EA]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleIndex(idx)}
                      className="mt-0.5 w-4 h-4 accent-[#00A758]"
                    />
                    <div className="flex-1">
                      <div className="font-bold text-[#282B3E]">
                        [{act.actionType}] {formatHkdCompact(act.amountHkd)}
                      </div>
                      <div className="text-[#5B6172] mt-0.5">{act.description}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* HK IA GL27 Disclosure Selector */}
          {gl27Mode !== 'none' ? (
            <div className="p-3 bg-[#F5F7F8] border border-[#E2E6EA] space-y-1.5">
              <div className="font-bold text-[#282B3E]">HK IA GL27 Compliance Framing: {gl27.badgeLabel}</div>
              <p className="text-[11px] text-[#5B6172]">{gl27.summary}</p>
            </div>
          ) : null}

          {/* Multi-Channel Delivery Toggles */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5 font-semibold text-[#282B3E]">
              <input
                type="checkbox"
                checked={channels.clientApp}
                onChange={(e) => setChannels((c) => ({ ...c, clientApp: e.target.checked }))}
                className="accent-[#00A758]"
              />
              One Manulife Client App (1-Tap E-Sign)
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-[#282B3E]">
              <input
                type="checkbox"
                checked={channels.whatsapp}
                onChange={(e) => setChannels((c) => ({ ...c, whatsapp: e.target.checked }))}
                className="accent-[#00A758]"
              />
              WhatsApp Summary
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-[#282B3E]">
              <input
                type="checkbox"
                checked={channels.email}
                onChange={(e) => setChannels((c) => ({ ...c, email: e.target.checked }))}
                className="accent-[#00A758]"
              />
              Email Pack
            </label>
          </div>

          {statusMsg ? (
            <div
              role={statusIsError ? 'alert' : 'status'}
              className={`p-3 border border-l-4 font-semibold ${
                statusIsError
                  ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
                  : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
              }`}
            >
              {statusMsg}
            </div>
          ) : null}

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2E6EA]">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
                    await navigator.clipboard.writeText(whatsappText);
                    setStatusIsError(false);
                    setStatusMsg('Copied WhatsApp share draft to clipboard.');
                  } catch {
                    setStatusIsError(true);
                    setStatusMsg('Clipboard copy is blocked in this browser. Please select and copy manually.');
                  }
                }}
                className="min-h-[40px] px-3 py-1.5 border border-[#D4DAE2] text-[#282B3E] font-semibold hover:border-[#282B3E] cursor-pointer"
              >
                Copy WhatsApp Draft
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
                    await navigator.clipboard.writeText(emailText);
                    setStatusIsError(false);
                    setStatusMsg('Copied Email share draft to clipboard.');
                  } catch {
                    setStatusIsError(true);
                    setStatusMsg('Clipboard copy is blocked in this browser. Please select and copy manually.');
                  }
                }}
                className="min-h-[40px] px-3 py-1.5 border border-[#D4DAE2] text-[#282B3E] font-semibold hover:border-[#282B3E] cursor-pointer"
              >
                Copy Email Draft
              </button>
              {publishedProposalId ? (
                <a
                  href={`/api/proposals/${publishedProposalId}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[40px] px-3 py-1.5 border border-[#282B3E] text-[#282B3E] font-semibold inline-flex items-center hover:bg-[#282B3E] hover:text-white"
                >
                  Open Custom PDF ↗
                </a>
              ) : null}
            </div>

            <div className="flex flex-col items-stretch sm:items-end gap-1.5">
              <button
                type="button"
                disabled={expired || sending || activeActions.length === 0 || Boolean(publishedProposalId)}
                onClick={handleSendCustomizedProposal}
                title={
                  expired
                    ? 'Renew the client risk profile before publishing a customized proposal.'
                    : undefined
                }
                className="min-h-[44px] px-5 py-2 bg-[#00A758] hover:bg-[#008F4B] disabled:bg-[#9CA3AF] disabled:cursor-not-allowed text-white font-semibold cursor-pointer"
              >
                {sending
                  ? 'Sending Proposal...'
                  : publishedProposalId
                  ? `✓ Sent ${planStageHeader}`
                  : expired
                  ? 'Send Locked — Renew Risk Profile'
                  : `Send ${planStageHeader} to Client App`}
              </button>
              {expired ? (
                <p className="text-[11px] text-[#C63D2F] font-medium max-w-[280px] text-right">
                  Cover note is editable now. Publishing unlocks after risk-profile renewal.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

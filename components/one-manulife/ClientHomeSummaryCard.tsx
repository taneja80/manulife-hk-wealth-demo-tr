'use client';

import React, { useState } from 'react';
import type { HolisticFinancialSummary } from '@/lib/types/one-manulife';
import {
  formatCurrencyCompact,
  ILLUSTRATIVE_FX_RATES,
  type DisplayCurrency,
} from '@/lib/format';
import {
  isRiskProfileExpired,
  emitCaseSync,
  type SharedCaseRecord,
} from '@/components/one-manulife/EpistemicPrimitives';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';
import { formatPlanStageLabel } from '@/lib/ui/humanLanguage';

interface ClientHomeSummaryCardProps {
  clientId: string;
  clientName: string;
  summary: HolisticFinancialSummary;
  currency?: DisplayCurrency;
  caseRecord?: SharedCaseRecord | null;
  pendingProposalsCount?: number;
  hasOpenHealthRequest?: boolean;
  advisorName?: string;
  onActionRenewOrReview: () => void;
  onActionViewApprovals: () => void;
  onExplorePillar: (pillar: 'protection' | 'ilp' | 'retirement' | 'investment') => void;
  onOpenPrivateHealthVault?: () => void;
  onOpenLifeMilestone: () => void;
  onOpenPolicyUpload: () => void;
  onAdvisorReachLogged?: () => Promise<void> | void;
}

export function ClientHomeSummaryCard({
  clientId,
  clientName,
  summary,
  currency = 'HKD',
  caseRecord,
  pendingProposalsCount = 0,
  hasOpenHealthRequest = false,
  advisorName = 'Alex Cheung',
  onActionRenewOrReview,
  onActionViewApprovals,
  onExplorePillar,
  onOpenPrivateHealthVault,
  onOpenLifeMilestone,
  onOpenPolicyUpload,
  onAdvisorReachLogged,
}: ClientHomeSummaryCardProps) {
  const { copy } = useHkLocale();
  const [openSection, setOpenSection] = useState<'none' | 'wealth' | 'protection'>('wealth');
  const [reachOpen, setReachOpen] = useState(false);
  const [reachSlot, setReachSlot] = useState('Call me today · 3:00 PM HKT');
  const [reachSending, setReachSending] = useState(false);
  const [reachConfirmed, setReachConfirmed] = useState<string | null>(null);
  const [reachIsError, setReachIsError] = useState(false);

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const stage = formatPlanStageLabel(caseRecord?.plan_version, caseRecord?.status);
  const { managedWealthAum: aum, protectionCoverage: prot } = summary;
  const totalProt = prot.lifeSumAssuredHkd + prot.criticalIllnessSumAssuredHkd;
  const fmt = (val: number | null | undefined) => formatCurrencyCompact(val, currency);

  async function requestDirectCallback() {
    setReachSending(true);
    setReachConfirmed(null);
    setReachIsError(false);
    try {
      const res = await fetch('/api/timeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
        body: JSON.stringify({
          case_id: caseRecord?.id || null,
          client_id: clientId,
          pillar: 'all',
          actor_role: 'Client',
          event_type: 'ai_warm_handoff_to_advisor',
          title: `Client Callback Request from ${clientName}: ${reachSlot}`,
          status_badge: 'Awaiting confirmation',
          source_system: 'Client Portal · Direct Advisor Reach',
          next_actor: `Advisor (${advisorName}): Confirm callback time`,
          payload: { channel: 'direct_human_reach', preferredSlot: reachSlot },
        }),
      });
      if (!res.ok) throw new Error('Callback request failed');
      setReachIsError(false);
      setReachConfirmed(`Callback request sent to ${advisorName} (${reachSlot}).`);
      setReachOpen(false);
      emitCaseSync(clientId, 'client_direct_callback_requested');
      await onAdvisorReachLogged?.();
    } catch {
      setReachIsError(true);
      setReachConfirmed('Could not send request right now. Please try again.');
    } finally {
      setReachSending(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Block 1: Priority Next Step (Single Green Primary CTA) */}
      <div
        className={`rounded-md border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          expired
            ? 'bg-[#FFF8EE] border-[#F3D8B0] border-l-4 border-l-[#E89B2D]'
            : 'bg-[#F2F7F4] border-[#CFE8DA] border-l-4 border-l-[#00A758]'
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono font-semibold text-[#282B3E] bg-white px-2 py-0.5 rounded-full border border-[#E2E6EA]">
              {caseRecord?.case_number || 'CASE-ACTIVE'} · {stage.label}
            </span>
            <span className="font-semibold text-[#5B6172]">
              {expired ? 'Action Needed' : pendingProposalsCount > 0 ? 'Ready for Review' : 'Up to Date'}
            </span>
          </div>
          <div className="text-[15px] font-bold text-[#282B3E]">
            {expired
              ? 'Suitability check overdue (2 min) — Update to switch funds'
              : pendingProposalsCount > 0
              ? `${pendingProposalsCount} updated proposal ready for your review & e-sign`
              : `Your accounts & cover are synced with ${advisorName}`}
          </div>
        </div>

        <button
          type="button"
          onClick={
            expired
              ? onActionRenewOrReview
              : pendingProposalsCount > 0
              ? onActionViewApprovals
              : onActionRenewOrReview
          }
          className="min-h-[42px] px-4 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold shrink-0 cursor-pointer"
        >
          {expired
            ? 'Update Now →'
            : pendingProposalsCount > 0
            ? 'Review & E-Sign →'
            : 'Open Annual Review →'}
        </button>
      </div>

      {/* Block 2: Unified Wealth vs. Protection Summary (Strictly Separate — Never Summed) */}
      <div className="bg-white border border-[#E2E6EA] rounded-md divide-y divide-[#E8ECF0] shadow-[0_1px_2px_rgba(40,43,62,0.04)]">
        <div>
          <button
            type="button"
            onClick={() => setOpenSection((s) => (s === 'wealth' ? 'none' : 'wealth'))}
            aria-expanded={openSection === 'wealth'}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFBFD] transition-colors cursor-pointer"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#5B6172]">
                  {copy.pillars.subLabels.totalWealthAum}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F2F7F4] text-[#007A40] border border-[#CFE8DA]">
                  {copy.badges.fact}
                </span>
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                    aum.freshness.status === 'known'
                      ? 'bg-[#F5F7F8] text-[#5B6172] border-[#E2E6EA]'
                      : 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                  }`}
                >
                  {aum.freshness.label}
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-[#282B3E] tracking-tight tabular-nums mt-1">
                {fmt(aum.totalConsentedAumHkd)}
              </div>
              <div className="text-xs text-[#5B6172] mt-0.5">
                Manulife-linked assets grouped by access &amp; liquidity · External assets &amp; insurance cover excluded
                {currency !== 'HKD' ? ` · ${ILLUSTRATIVE_FX_RATES[currency].basisLabel}` : ''}
              </div>
            </div>
            <span className="text-xs font-semibold text-[#007A40] shrink-0">
              {openSection === 'wealth' ? 'Hide ▲' : 'Breakdown ▼'}
            </span>
          </button>

          {openSection === 'wealth' ? (
            <div
              className={`px-4 sm:px-5 pb-4 grid grid-cols-1 gap-2.5 text-xs ${
                aum.endowmentSavingsHkd > 0 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
              }`}
            >
              <button
                type="button"
                onClick={() => onExplorePillar('investment')}
                className="p-3.5 rounded-md bg-[#F8F9FB] border border-[#E8ECF0] hover:border-[#00A758] text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[#007A40]">{copy.pillars.investment}</div>
                <div className="text-base font-bold text-[#282B3E] tabular-nums mt-1">
                  {fmt(aum.liquidInvestmentsHkd)}
                </div>
                <div className="text-[11px] text-[#5B6172] mt-1">Liquid funds · Explore →</div>
              </button>

              <button
                type="button"
                onClick={() => onExplorePillar('ilp')}
                className="p-3.5 rounded-md bg-[#F8F9FB] border border-[#E8ECF0] hover:border-[#00A758] text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[#282B3E]">{copy.pillars.ilp}</div>
                <div className="text-base font-bold text-[#282B3E] tabular-nums mt-1">
                  {fmt(aum.policyWrappedIlpHkd)}
                </div>
                <div className="text-[11px] text-[#5B6172] mt-1">Policy-linked · Explore →</div>
              </button>

              <button
                type="button"
                onClick={() => onExplorePillar('retirement')}
                className="p-3.5 rounded-md bg-[#F8F9FB] border border-[#E8ECF0] hover:border-[#00A758] text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[#006E67]">{copy.pillars.retirement}</div>
                <div className="text-base font-bold text-[#282B3E] tabular-nums mt-1">
                  {fmt(aum.preservedRetirementMpfHkd)}
                </div>
                <div className="text-[11px] text-[#5B6172] mt-1">Preserved · eMPF Ready →</div>
              </button>

              {aum.endowmentSavingsHkd > 0 ? (
                <button
                  type="button"
                  onClick={() => onExplorePillar('protection')}
                  className="p-3.5 rounded-md bg-[#F8F9FB] border border-[#E8ECF0] hover:border-[#00A758] text-left transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#5B6172]">Endowment / Savings</div>
                  <div className="text-base font-bold text-[#282B3E] tabular-nums mt-1">
                    {fmt(aum.endowmentSavingsHkd)}
                  </div>
                  <div className="text-[11px] text-[#5B6172] mt-1">Policy savings · View →</div>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setOpenSection((s) => (s === 'protection' ? 'none' : 'protection'))}
            aria-expanded={openSection === 'protection'}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFBFD] transition-colors cursor-pointer"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#5B6172]">
                  {copy.pillars.subLabels.totalProtectionCover}
                </span>
                <span className="text-[11px] text-[#5B6172]">
                  ({copy.pillars.subLabels.shownSeparately})
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-[#282B3E] tracking-tight tabular-nums mt-1">
                {fmt(totalProt)}
                {prot.medicalAnnualLimitHkd > 0 ? (
                  <span className="text-xs font-semibold text-[#007A40] ml-2">
                    + {fmt(prot.medicalAnnualLimitHkd)}/yr VHIS
                  </span>
                ) : null}
              </div>
              <div className="text-xs text-[#5B6172] mt-0.5">
                {hasOpenHealthRequest
                  ? '1 private health claim in progress · Medical records stay private'
                  : 'Life, Critical Illness & VHIS protection'}
              </div>
            </div>
            <span className="text-xs font-semibold text-[#282B3E] shrink-0">
              {openSection === 'protection' ? 'Hide ▲' : 'Details ▼'}
            </span>
          </button>

          {openSection === 'protection' ? (
            <div className="px-4 sm:px-5 pb-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
                <div className="p-3 rounded-md bg-[#F8F9FB] border border-[#E8ECF0]">
                  <div className="text-[11px] font-semibold text-[#5B6172]">Life Cover</div>
                  <div className="text-sm font-bold text-[#282B3E] mt-0.5">
                    {fmt(prot.lifeSumAssuredHkd)}
                  </div>
                </div>
                <div className="p-3 rounded-md bg-[#F8F9FB] border border-[#E8ECF0]">
                  <div className="text-[11px] font-semibold text-[#5B6172]">Critical Illness</div>
                  <div className="text-sm font-bold text-[#282B3E] mt-0.5">
                    {fmt(prot.criticalIllnessSumAssuredHkd)}
                  </div>
                </div>
                <div className="p-3 rounded-md bg-[#F8F9FB] border border-[#E8ECF0]">
                  <div className="text-[11px] font-semibold text-[#5B6172]">Medical / VHIS</div>
                  <div className="text-sm font-bold text-[#282B3E] mt-0.5">
                    {prot.medicalAnnualLimitHkd > 0
                      ? `${fmt(prot.medicalAnnualLimitHkd)}/yr`
                      : 'Not linked'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onExplorePillar('protection')}
                  className="w-full min-h-[40px] px-3 py-2 rounded border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white font-semibold cursor-pointer"
                >
                  Open Life &amp; Protection →
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPrivateHealthVault?.()}
                  className="w-full min-h-[40px] px-3 py-2 rounded border border-[#00A758] text-[#007A40] bg-[#E9F7F0]/50 hover:bg-[#E9F7F0] font-semibold cursor-pointer"
                >
                  Private Health Vault 🔒 →
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Block 3: Two Compact Action Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenLifeMilestone}
          className="p-3.5 rounded-md bg-white border border-[#E2E6EA] hover:border-[#00A758] text-left transition-colors cursor-pointer"
        >
          <div className="text-[13px] font-bold text-[#282B3E]">Report a Life Milestone →</div>
          <div className="text-xs text-[#5B6172] mt-0.5">
            New baby, promotion, home purchase or retirement check
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenPolicyUpload}
          className="p-3.5 rounded-md bg-white border border-[#E2E6EA] hover:border-[#00A758] text-left transition-colors cursor-pointer"
        >
          <div className="text-[13px] font-bold text-[#282B3E]">Compare an External Policy →</div>
          <div className="text-xs text-[#5B6172] mt-0.5">
            Upload a schedule for a clean side-by-side gap check
          </div>
        </button>
      </div>

      {/* Block 4: 1-Line Direct Human Advisor Reach Bar (Zero AI Detour) */}
      <div
        role="region"
        aria-label="Contact Your Advisor Directly"
        className="bg-white border border-[#E2E6EA] rounded-md px-4 py-3 space-y-2.5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[#282B3E] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              AC
            </span>
            <div>
              <div className="font-bold text-[#282B3E] text-[13px]">Your Advisor: {advisorName}</div>
              <div className="text-xs text-[#5B6172]">
                Senior Wealth Advisor · Direct phone or in-person support
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setReachOpen((v) => !v);
              setReachConfirmed(null);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded border border-[#D4DAE2] text-[#282B3E] bg-[#F8F9FB] hover:border-[#00A758] font-semibold cursor-pointer"
          >
            {reachOpen ? 'Close' : 'Message / Book Call'}
          </button>
        </div>

        {reachOpen ? (
          <div className="pt-2.5 border-t border-[#E8ECF0] flex flex-col sm:flex-row gap-2">
            <select
              value={reachSlot}
              onChange={(e) => setReachSlot(e.target.value)}
              aria-label="Choose preferred callback time"
              className="flex-1 min-h-[38px] rounded border border-[#D4DAE2] px-2.5 py-1 text-xs bg-white text-[#282B3E]"
            >
              <option>Call me today · 3:00 PM HKT</option>
              <option>Tomorrow morning · 10:30 AM HKT (Phone / Video)</option>
              <option>In-person review · Causeway Bay / Kwun Tong</option>
            </select>
            <button
              type="button"
              disabled={reachSending}
              onClick={requestDirectCallback}
              className="min-h-[38px] px-4 py-1.5 rounded bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white font-bold cursor-pointer shrink-0"
            >
              {reachSending ? 'Sending...' : 'Send Direct Request'}
            </button>
          </div>
        ) : null}

        {reachConfirmed ? (
          <div
            role={reachIsError ? 'alert' : 'status'}
            className={`p-2.5 rounded border-l-2 text-xs font-semibold ${
              reachIsError
                ? 'bg-[#FFF3F1] border-l-[#EC6453] text-[#C63D2F]'
                : 'bg-[#F2F7F4] border-l-[#00A758] text-[#007A40]'
            }`}
          >
            {reachConfirmed}
          </div>
        ) : null}
      </div>
    </div>
  );
}

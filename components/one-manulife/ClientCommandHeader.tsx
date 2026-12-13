'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { HolisticFinancialSummary } from '@/lib/types/one-manulife';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  isRiskProfileExpired,
  type SharedCaseRecord,
} from '@/components/one-manulife/EpistemicPrimitives';
import { formatPlanStageLabel } from '@/lib/ui/humanLanguage';
import { resolveClientPrimaryAction } from '@/lib/ui/nextBestAction';

interface ClientCommandHeaderProps {
  clientId: string;
  clientName: string;
  ageLabel: string;
  cohortLabel: string;
  riskProfile: string;
  lapseRiskFlag?: boolean;
  caseRecord?: SharedCaseRecord | null;
  summary: HolisticFinancialSummary;
  hasOpenHealthRequest?: boolean;
  zeroManulifeProtection?: boolean;
  externalPolicyScansCount?: number;
  activeNotesCount?: number;
  embedStage?: boolean;
  onOpenCoachDock: (tab: 'pitch' | 'notes') => void;
  onOpenCustomizeProposal: () => void;
  onJumpToSuitability?: () => void;
  onJumpToMpfConsent?: () => void;
  onJumpToPolicyXRay?: () => void;
}

export function ClientCommandHeader({
  clientId,
  clientName,
  ageLabel,
  cohortLabel,
  riskProfile,
  lapseRiskFlag = false,
  caseRecord,
  summary,
  hasOpenHealthRequest = false,
  zeroManulifeProtection = false,
  externalPolicyScansCount = 0,
  activeNotesCount = 0,
  embedStage = false,
  onOpenCoachDock,
  onOpenCustomizeProposal,
  onJumpToSuitability,
  onJumpToMpfConsent,
  onJumpToPolicyXRay,
}: ClientCommandHeaderProps) {
  const [expandedDetail, setExpandedDetail] = useState<'none' | 'aum' | 'protection'>('none');

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const stage = formatPlanStageLabel(caseRecord?.plan_version, caseRecord?.status);
  const { managedWealthAum: aum, protectionCoverage: prot } = summary;
  const totalProtectionHeadline = prot.lifeSumAssuredHkd + prot.criticalIllnessSumAssuredHkd;
  const mpfUnshared = aum.excludedPillars.includes('mpf');

  // D3: Dynamic blocker-first green primary CTA (Renew Suitability -> Request MPF -> Open Policy X-Ray -> Send Proposal)
  const primaryAction = resolveClientPrimaryAction({
    riskProfileExpired: expired,
    mpfUnshared,
    zeroManulifeProtection,
    externalPolicyScansCount,
  });

  function handlePrimaryAction() {
    if (primaryAction.kind === 'renew_suitability') {
      onJumpToSuitability?.();
      return;
    }
    if (primaryAction.kind === 'request_mpf') {
      (onJumpToMpfConsent || onJumpToSuitability)?.();
      return;
    }
    if (primaryAction.kind === 'open_xray') {
      if (onJumpToPolicyXRay) {
        onJumpToPolicyXRay();
      } else {
        onOpenCustomizeProposal();
      }
      return;
    }
    onOpenCustomizeProposal();
  }

  return (
    <div className="sticky top-0 z-20 bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] rounded-md shadow-sm">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Client Identity, Case Reference, Suitability & MPF Consent Status */}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-[#282B3E] leading-tight truncate">
              {clientName}
            </h1>
            <span className="text-xs text-[#5B6172]">
              Age {ageLabel} · {cohortLabel}
            </span>
            {lapseRiskFlag ? (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF8EE] text-[#9A5B00] border border-[#F3D8B0]">
                Grace Period
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-mono font-semibold text-[#007A40] text-[11px]">
              {caseRecord?.case_number || 'CASE-ACTIVE'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#EEF0F5] text-[#282B3E] text-[11px] font-semibold">
              {stage.label} · {stage.auditTag}
            </span>
            <span className="text-[#5B6172]">
              Risk: <strong className="text-[#282B3E]">{riskProfile}</strong>
            </span>
            {expired ? (
              <button
                type="button"
                onClick={onJumpToSuitability}
                className="px-2.5 py-0.5 rounded-full bg-[#FFF8EE] border border-[#F3D8B0] text-[#9A5B00] text-[11px] font-bold hover:bg-[#FDEBD2] cursor-pointer"
              >
                Suitability Overdue — Renew
              </button>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F2F7F4] border border-[#CFE8DA] text-[#007A40] text-[11px] font-semibold">
                Suitability Current
              </span>
            )}

            {mpfUnshared ? (
              <button
                type="button"
                onClick={onJumpToMpfConsent || onJumpToSuitability}
                className="px-2.5 py-0.5 rounded-full bg-[#FFF8EE] border border-[#E89B2D] text-[#9A5B00] text-[11px] font-bold hover:bg-[#FDEBD2] cursor-pointer"
              >
                MPF Separate · Request Access
              </button>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-[#EDF9F8] border border-[#BBEAE5] text-[#006E67] text-[11px] font-semibold">
                MPF Shared ✓
              </span>
            )}
          </div>
        </div>

        {/* Center: Strictly Separate Wealth vs. Protection Headlines */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpandedDetail((v) => (v === 'aum' ? 'none' : 'aum'))}
            aria-expanded={expandedDetail === 'aum'}
            className={`px-3.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
              expandedDetail === 'aum'
                ? 'bg-[#F2F7F4] border-[#00A758]'
                : 'bg-[#F8F9FB] border-[#E8ECF0] hover:border-[#00A758]'
            }`}
          >
            <div className="text-[11px] font-semibold text-[#5B6172] flex items-center gap-1">
              <span>Managed Wealth (AUM)</span>
              <span className="text-[#007A40] text-[10px]">{expandedDetail === 'aum' ? '▲' : '▼'}</span>
            </div>
            <div className="text-base font-bold text-[#282B3E] tabular-nums">
              {formatHkdCompact(aum.totalConsentedAumHkd)}
              {mpfUnshared ? (
                <span className="text-[10px] font-semibold text-[#9A5B00] ml-1.5">(Excl. MPF)</span>
              ) : null}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setExpandedDetail((v) => (v === 'protection' ? 'none' : 'protection'))}
            aria-expanded={expandedDetail === 'protection'}
            className={`px-3.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
              expandedDetail === 'protection'
                ? 'bg-[#F3F5FA] border-[#282B3E]'
                : 'bg-[#F8F9FB] border-[#E8ECF0] hover:border-[#282B3E]'
            }`}
          >
            <div className="text-[11px] font-semibold text-[#5B6172] flex items-center gap-1">
              <span>Protection Cover (Separate)</span>
              <span className="text-[#282B3E] text-[10px]">
                {expandedDetail === 'protection' ? '▲' : '▼'}
              </span>
            </div>
            <div className="text-base font-bold text-[#282B3E] tabular-nums">
              {formatHkdCompact(totalProtectionHeadline)}
              {prot.medicalAnnualLimitHkd > 0 ? (
                <span className="text-[11px] font-semibold text-[#5B6172] ml-1">+ VHIS</span>
              ) : null}
            </div>
          </button>
        </div>

        {/* Right: Dynamic Blocker-First Green Primary CTA + Quiet Secondary Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenCoachDock('pitch')}
            className="min-h-[38px] px-3 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
          >
            <span>Call Pitch &amp; Notes</span>
            {activeNotesCount > 0 ? (
              <span className="px-1.5 py-0.5 bg-[#00A758] text-white text-[10px] font-bold rounded-full tabular-nums">
                {activeNotesCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={handlePrimaryAction}
            title={primaryAction.reason}
            className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
          >
            {primaryAction.label}
          </button>

          {!embedStage ? (
            <Link
              href={`/advisor/clients/${clientId}/co-browse`}
              className="min-h-[38px] px-3 py-1.5 rounded border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-xs font-semibold inline-flex items-center"
            >
              Presentation Mode ↗
            </Link>
          ) : null}
        </div>
      </div>

      {/* Expandable Progressive-Disclosure Breakdown */}
      {expandedDetail === 'aum' ? (
        <div className="px-4 py-3 bg-[#F8F9FB] border-t border-[#E8ECF0] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-white border border-[#E8ECF0] rounded-md p-3">
            <div className="text-[11px] font-semibold text-[#007A40]">Liquid Investments (iFUNDS)</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(aum.liquidInvestmentsHkd)}
            </div>
            <div className="text-[11px] text-[#5B6172]">T+2 to T+4 mutual fund settlement</div>
          </div>
          <div className="bg-white border border-[#E8ECF0] rounded-md p-3">
            <div className="text-[11px] font-semibold text-[#282B3E]">Investment-Linked (ILP)</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(aum.policyWrappedIlpHkd)}
            </div>
            <div className="text-[11px] text-[#5B6172]">Policy-linked · 105% death benefit</div>
          </div>
          <div className="bg-white border border-[#E8ECF0] rounded-md p-3">
            <div className="text-[11px] font-semibold text-[#006E67]">Retirement (MPF &amp; TVC)</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {mpfUnshared ? (
                <span className="text-[#9A5B00]">Not shared (PDPO)</span>
              ) : (
                formatHkdCompact(aum.preservedRetirementMpfHkd)
              )}
            </div>
            <div className="text-[11px] text-[#5B6172]">
              {mpfUnshared
                ? 'Request 1-tap client sharing from Overview'
                : 'Preserved to age 65 · executes via eMPF'}
            </div>
          </div>
        </div>
      ) : null}

      {expandedDetail === 'protection' ? (
        <div className="px-4 py-3 bg-[#F8F9FB] border-t border-[#E8ECF0] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-white border border-[#E8ECF0] rounded-md p-3">
            <div className="text-[11px] font-semibold text-[#282B3E]">Life Cover</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(prot.lifeSumAssuredHkd)}
            </div>
            <div className="text-[11px] text-[#5B6172]">
              Includes {formatHkdCompact(prot.ilpDeathBenefitIncludedHkd)} ILP (105%)
            </div>
          </div>
          <div className="bg-white border border-[#E8ECF0] rounded-md p-3">
            <div className="text-[11px] font-semibold text-[#282B3E]">Critical Illness Cover</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(prot.criticalIllnessSumAssuredHkd)}
            </div>
            <div className="text-[11px] text-[#5B6172]">Lump-sum CI benefit · kept separate from AUM</div>
          </div>
          <div className="bg-white border border-[#E8ECF0] rounded-md p-3">
            <div className="text-[11px] font-semibold text-[#007A40]">Medical / VHIS Limit</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {prot.medicalAnnualLimitHkd > 0
                ? `${formatHkdCompact(prot.medicalAnnualLimitHkd)}/yr`
                : 'No Manulife VHIS'}
            </div>
            <div className="text-[11px] text-[#5B6172]">
              {hasOpenHealthRequest
                ? 'Health service request open (details private to client)'
                : 'Medical claims remain strictly private to client'}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

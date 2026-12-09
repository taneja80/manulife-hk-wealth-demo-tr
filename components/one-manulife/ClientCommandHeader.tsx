'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { HolisticFinancialSummary } from '@/lib/types/one-manulife';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  isRiskProfileExpired,
  type SharedCaseRecord,
} from '@/components/one-manulife/EpistemicPrimitives';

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
  activeNotesCount?: number;
  embedStage?: boolean;
  onOpenCoachDock: (tab: 'pitch' | 'notes') => void;
  onOpenCustomizeProposal: () => void;
  onJumpToSuitability?: () => void;
}

/**
 * Consolidates Client Identity, Shared Case ID, Suitability Risk Status,
 * Two-Headline Wealth vs. Protection KPIs (strictly separate), and primary
 * closing actions into one compact ~100px sticky cockpit header.
 */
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
  activeNotesCount = 0,
  embedStage = false,
  onOpenCoachDock,
  onOpenCustomizeProposal,
  onJumpToSuitability,
}: ClientCommandHeaderProps) {
  const [expandedDetail, setExpandedDetail] = useState<'none' | 'aum' | 'protection'>('none');

  const expired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at);
  const { managedWealthAum: aum, protectionCoverage: prot } = summary;
  const totalProtectionHeadline = prot.lifeSumAssuredHkd + prot.criticalIllnessSumAssuredHkd;

  return (
    <div className="sticky top-0 z-20 bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] shadow-sm">
      {/* Main Single-Row Cockpit Ribbon */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Client Identity, Case Spine & Suitability Status */}
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-[#282B3E] leading-tight truncate">
              {clientName}
            </h1>
            <span className="text-xs text-[#5B6172]">
              Age {ageLabel} · {cohortLabel}
            </span>
            {lapseRiskFlag ? (
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
                Grace Period
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono font-bold text-[#007A40]">
              {caseRecord?.case_number || 'CASE-PENDING'}
            </span>
            <span className="px-1.5 py-0.5 bg-[#282B3E] text-white text-[10px] font-bold">
              Plan v{caseRecord?.plan_version || 1}
            </span>
            <span className="text-[#5B6172]">
              Risk: <strong className="text-[#282B3E]">{riskProfile}</strong>
            </span>
            {expired ? (
              <button
                type="button"
                onClick={onJumpToSuitability}
                className="px-2 py-0.5 bg-[#FFF2F0] border border-[#EC6453] text-[#C63D2F] text-[10px] font-bold hover:bg-[#FEE2E2] cursor-pointer"
              >
                Suitability Overdue — Renew First
              </button>
            ) : (
              <span className="px-2 py-0.5 bg-[#E9F7F0] border border-[#BFE8D3] text-[#007A40] text-[10px] font-bold">
                Suitability Current
              </span>
            )}
          </div>
        </div>

        {/* Center: Two-Headline Wealth vs. Protection KPIs (Strictly Separate — Never Summed) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpandedDetail((v) => (v === 'aum' ? 'none' : 'aum'))}
            aria-expanded={expandedDetail === 'aum'}
            className={`px-3 py-1.5 border text-left transition-colors cursor-pointer ${
              expandedDetail === 'aum'
                ? 'bg-[#E9F7F0] border-[#00A758]'
                : 'bg-[#F5F7F8] border-[#E2E6EA] hover:border-[#00A758]'
            }`}
          >
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#5B6172] flex items-center gap-1">
              <span>Managed Wealth (AUM)</span>
              <span className="text-[#007A40]">{expandedDetail === 'aum' ? '▲' : '▼'}</span>
            </div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums">
              {formatHkdCompact(aum.totalConsentedAumHkd)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setExpandedDetail((v) => (v === 'protection' ? 'none' : 'protection'))}
            aria-expanded={expandedDetail === 'protection'}
            className={`px-3 py-1.5 border text-left transition-colors cursor-pointer ${
              expandedDetail === 'protection'
                ? 'bg-[#EEF2FF] border-[#282B3E]'
                : 'bg-[#F5F7F8] border-[#E2E6EA] hover:border-[#282B3E]'
            }`}
          >
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#5B6172] flex items-center gap-1">
              <span>Protection Cover (Separate)</span>
              <span className="text-[#282B3E]">{expandedDetail === 'protection' ? '▲' : '▼'}</span>
            </div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums">
              {formatHkdCompact(totalProtectionHeadline)}
              {prot.medicalAnnualLimitHkd > 0 ? (
                <span className="text-[10px] font-semibold text-[#5B6172] ml-1">
                  + VHIS
                </span>
              ) : null}
            </div>
          </button>
        </div>

        {/* Right: On-Demand Coach/Notes Dock + Quickest Path to Action */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenCoachDock('pitch')}
            className="min-h-[36px] px-3 py-1.5 bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
          >
            <span>Call Pitch &amp; Notes</span>
            {activeNotesCount > 0 ? (
              <span className="px-1.5 py-0.2 bg-[#00A758] text-white text-[10px] font-bold rounded-sm tabular-nums">
                {activeNotesCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={onOpenCustomizeProposal}
            className="min-h-[36px] px-3 py-1.5 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
          >
            Customize &amp; Send
          </button>

          {!embedStage ? (
            <Link
              href={`/advisor/clients/${clientId}/co-browse`}
              className="min-h-[36px] px-3 py-1.5 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-xs font-semibold inline-flex items-center"
            >
              Co-Browse ↗
            </Link>
          ) : null}
        </div>
      </div>

      {/* Expandable Progressive-Disclosure Breakdown (Zero Permanent Clutter) */}
      {expandedDetail === 'aum' ? (
        <div className="px-4 py-3 bg-[#FAFBFD] border-t border-[#E2E6EA] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-white border border-[#E2E6EA] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#007A40]">Liquid Investments (iFUNDS)</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(aum.liquidInvestmentsHkd)}
            </div>
            <div className="text-[10px] text-[#5B6172]">T+2 to T+4 mutual fund settlement</div>
          </div>
          <div className="bg-white border border-[#E2E6EA] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#282B3E]">Policy-Wrapped ILP</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(aum.policyWrappedIlpHkd)}
            </div>
            <div className="text-[10px] text-[#5B6172]">Notional units · 105% death benefit</div>
          </div>
          <div className="bg-white border border-[#E2E6EA] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#006E67]">Preserved Retirement (MPF/TVC)</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {aum.excludedPillars.includes('mpf')
                ? 'Not shared by client'
                : formatHkdCompact(aum.preservedRetirementMpfHkd)}
            </div>
            <div className="text-[10px] text-[#5B6172]">Preserved to age 65 · executes via eMPF</div>
          </div>
        </div>
      ) : null}

      {expandedDetail === 'protection' ? (
        <div className="px-4 py-3 bg-[#FAFBFD] border-t border-[#E2E6EA] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-white border border-[#E2E6EA] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#282B3E]">Life Sum Assured</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(prot.lifeSumAssuredHkd)}
            </div>
            <div className="text-[10px] text-[#5B6172]">
              Includes {formatHkdCompact(prot.ilpDeathBenefitIncludedHkd)} ILP (105%)
            </div>
          </div>
          <div className="bg-white border border-[#E2E6EA] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#282B3E]">Critical Illness Cover</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {formatHkdCompact(prot.criticalIllnessSumAssuredHkd)}
            </div>
            <div className="text-[10px] text-[#5B6172]">Lump-sum CI benefit · never summed into AUM</div>
          </div>
          <div className="bg-white border border-[#E2E6EA] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#007A40]">Medical / VHIS Limit</div>
            <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
              {prot.medicalAnnualLimitHkd > 0
                ? `${formatHkdCompact(prot.medicalAnnualLimitHkd)}/yr`
                : 'No Manulife VHIS'}
            </div>
            <div className="text-[10px] text-[#5B6172]">
              {hasOpenHealthRequest
                ? 'Health service request open (details private to client)'
                : 'Private health claims remain strictly client-only'}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

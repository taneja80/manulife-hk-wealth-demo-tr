'use client';

import React from 'react';
import type { HolisticFinancialSummary, DemoSurface } from '@/lib/types/one-manulife';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';

interface HolisticSummaryStripProps {
  summary: HolisticFinancialSummary;
  surface: DemoSurface;
  hasOpenHealthRequest?: boolean;
  onOpenConsentCentre?: () => void;
}

export function HolisticSummaryStrip({
  summary,
  surface,
  hasOpenHealthRequest = false,
  onOpenConsentCentre,
}: HolisticSummaryStripProps) {
  const { copy } = useHkLocale();
  const { managedWealthAum: aum, protectionCoverage: prot } = summary;
  const total = Math.max(1, aum.totalConsentedAumHkd);

  const liquidPct = aum.totalConsentedAumHkd > 0 ? Math.round((aum.liquidInvestmentsHkd / total) * 100) : 0;
  const ilpPct = aum.totalConsentedAumHkd > 0 ? Math.round((aum.policyWrappedIlpHkd / total) * 100) : 0;
  const endowmentPct =
    aum.totalConsentedAumHkd > 0 && aum.endowmentSavingsHkd > 0
      ? Math.round((aum.endowmentSavingsHkd / total) * 100)
      : 0;
  const mpfPct =
    aum.totalConsentedAumHkd > 0
      ? Math.max(0, 100 - liquidPct - ilpPct - endowmentPct)
      : 0;
  const showEndowment = aum.endowmentSavingsHkd > 0;
  const protFreshness = summary.pillars.find((p) => p.key === 'protection')?.freshness;

  return (
    <section
      aria-label="Holistic Wealth and Protection Summary"
      className="grid grid-cols-1 lg:grid-cols-2 gap-4"
    >
      {/* Left Headline: Total Managed Wealth & Retirement (AUM) */}
      <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] p-5 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5B6172]">
                {copy.pillars.subLabels.totalWealthAum}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]">
                {copy.badges.fact}
              </span>
              <span
                className={`text-[10px] font-medium px-2 py-0.5 border ${
                  aum.freshness.status === 'known'
                    ? 'bg-[#F5F7F8] text-[#5B6172] border-[#E2E6EA]'
                    : 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                }`}
              >
                {aum.freshness.label}
              </span>
            </div>
            {aum.excludedPillars.length > 0 ? (
              onOpenConsentCentre ? (
                <button
                  type="button"
                  onClick={onOpenConsentCentre}
                  className="text-[11px] font-semibold px-2.5 py-1 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1] hover:bg-[#FDEBD2] transition-colors cursor-pointer"
                >
                  Excludes unshared: {aum.excludedPillars.map((p) => p.toUpperCase()).join(', ')}
                </button>
              ) : (
                <span className="text-[11px] font-semibold px-2.5 py-1 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
                  Excludes unshared: {aum.excludedPillars.map((p) => p.toUpperCase()).join(', ')}
                </span>
              )
            ) : (
              <span className="text-[11px] text-[#5B6172]">All wealth pillars consented</span>
            )}
          </div>

          <div className="text-2xl sm:text-3xl font-bold text-[#282B3E] tabular-nums tracking-tight">
            {formatHkdCompact(aum.totalConsentedAumHkd)}
          </div>
          <p className="text-xs text-[#5B6172] mt-1">{aum.disclaimer}</p>
        </div>

        {/* Segmented Liquidity Bar */}
        <div className="mt-4">
          <div
            className="w-full h-2.5 bg-[#EBEEF2] flex overflow-hidden"
            role="img"
            aria-label={`Liquidity breakdown: ${liquidPct}% liquid investments, ${ilpPct}% policy-wrapped ILP, ${mpfPct}% preserved MPF${showEndowment ? `, ${endowmentPct}% endowment savings` : ''}`}
          >
            {liquidPct > 0 ? (
              <div style={{ width: `${liquidPct}%` }} className="bg-[#00A758] h-full" />
            ) : null}
            {ilpPct > 0 ? (
              <div style={{ width: `${ilpPct}%` }} className="bg-[#282B3E] h-full" />
            ) : null}
            {mpfPct > 0 ? (
              <div style={{ width: `${mpfPct}%` }} className="bg-[#06C7BA] h-full" />
            ) : null}
            {endowmentPct > 0 ? (
              <div style={{ width: `${endowmentPct}%` }} className="bg-[#7A8499] h-full" />
            ) : null}
          </div>

          <div
            className={`grid grid-cols-1 gap-2 mt-3 text-xs ${
              showEndowment ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
            }`}
          >
            <div className="bg-[#F5F7F8] px-2.5 py-2 border border-[#E2E6EA]">
              <div className="flex items-center gap-1.5 text-[#5B6172]">
                <span className="w-2 h-2 bg-[#00A758] inline-block shrink-0" />
                <span>{copy.pillars.investment}</span>
              </div>
              <div className="font-semibold text-[#1E202B] tabular-nums mt-0.5">
                {aum.excludedPillars.includes('investment')
                  ? 'Not Shared'
                  : formatHkdCompact(aum.liquidInvestmentsHkd)}
              </div>
              <div className="text-[10px] text-[#5B6172]">{copy.pillars.subLabels.investmentLiquidity}</div>
            </div>

            <div className="bg-[#F5F7F8] px-2.5 py-2 border border-[#E2E6EA]">
              <div className="flex items-center gap-1.5 text-[#5B6172]">
                <span className="w-2 h-2 bg-[#282B3E] inline-block shrink-0" />
                <span>{copy.pillars.ilp}</span>
              </div>
              <div className="font-semibold text-[#1E202B] tabular-nums mt-0.5">
                {aum.excludedPillars.includes('ilp')
                  ? 'Not Shared'
                  : formatHkdCompact(aum.policyWrappedIlpHkd)}
              </div>
              <div className="text-[10px] text-[#5B6172]">{copy.pillars.subLabels.ilpLiquidity}</div>
            </div>

            <div className="bg-[#F5F7F8] px-2.5 py-2 border border-[#E2E6EA]">
              <div className="flex items-center gap-1.5 text-[#5B6172]">
                <span className="w-2 h-2 bg-[#06C7BA] inline-block shrink-0" />
                <span>{copy.pillars.retirement}</span>
              </div>
              <div className="font-semibold text-[#1E202B] tabular-nums mt-0.5">
                {aum.excludedPillars.includes('mpf')
                  ? 'Not Shared'
                  : formatHkdCompact(aum.preservedRetirementMpfHkd)}
              </div>
              <div className="text-[10px] text-[#5B6172]">{copy.pillars.subLabels.retirementLiquidity}</div>
            </div>

            {showEndowment ? (
              <div className="bg-[#F5F7F8] px-2.5 py-2 border border-[#E2E6EA]">
                <div className="flex items-center gap-1.5 text-[#5B6172]">
                  <span className="w-2 h-2 bg-[#7A8499] inline-block shrink-0" />
                  <span>Endowment / Savings</span>
                </div>
                <div className="font-semibold text-[#1E202B] tabular-nums mt-0.5">
                  {formatHkdCompact(aum.endowmentSavingsHkd)}
                </div>
                <div className="text-[10px] text-[#5B6172]">Guaranteed / maturity policy</div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Right Headline: Total Protection Coverage (NEVER summed with AUM) */}
      <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#282B3E] p-5 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5B6172]">
                {copy.pillars.subLabels.totalProtectionCover}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]">
                {copy.badges.fact}
              </span>
              {protFreshness ? (
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 border ${
                    protFreshness.status === 'known'
                      ? 'bg-[#F5F7F8] text-[#5B6172] border-[#E2E6EA]'
                      : 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                  }`}
                >
                  {protFreshness.label}
                </span>
              ) : null}
            </div>
            <span className="text-[11px] font-medium text-[#5B6172]">
              {copy.pillars.subLabels.shownSeparately}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
            {/* Life Sum Assured */}
            <div className="bg-[#F5F7F8] p-3 border border-[#E2E6EA] border-t-2 border-t-[#282B3E]">
              <div className="text-[11px] uppercase tracking-wide text-[#5B6172] font-semibold">
                Life Sum Assured
              </div>
              <div className="text-lg font-bold text-[#282B3E] tabular-nums mt-1">
                {prot.excludedPillars.includes('life')
                  ? 'Not Shared'
                  : formatHkdCompact(prot.lifeSumAssuredHkd)}
              </div>
              <div className="text-[10px] text-[#5B6172] mt-1">
                {prot.ilpDeathBenefitIncludedHkd > 0 && !prot.excludedPillars.includes('life')
                  ? `Incl. ${formatHkdCompact(prot.ilpDeathBenefitIncludedHkd)} ILP (105%)`
                  : 'LifeCo Policy Admin'}
              </div>
            </div>

            {/* Critical Illness */}
            <div className="bg-[#F5F7F8] p-3 border border-[#E2E6EA] border-t-2 border-t-[#00A758]">
              <div className="text-[11px] uppercase tracking-wide text-[#5B6172] font-semibold">
                Critical Illness
              </div>
              <div className="text-lg font-bold text-[#282B3E] tabular-nums mt-1">
                {prot.excludedPillars.includes('life')
                  ? 'Not Shared'
                  : formatHkdCompact(prot.criticalIllnessSumAssuredHkd)}
              </div>
              <div className="text-[10px] text-[#5B6172] mt-1">Lump-sum CI cover</div>
            </div>

            {/* Medical / VHIS */}
            <div className="bg-[#F5F7F8] p-3 border border-[#E2E6EA] border-t-2 border-t-[#06C7BA]">
              <div className="text-[11px] uppercase tracking-wide text-[#5B6172] font-semibold">
                Medical / VHIS
              </div>
              <div className="text-base xl:text-lg leading-tight break-words font-bold text-[#282B3E] tabular-nums mt-1">
                {prot.excludedPillars.includes('health')
                  ? 'Not Shared'
                  : prot.medicalAnnualLimitHkd > 0
                  ? `${formatHkdCompact(prot.medicalAnnualLimitHkd)}/yr`
                  : 'Unlinked'}
              </div>
              <div className="text-[10px] text-[#5B6172] mt-1 truncate" title={prot.medicalTierLabel}>
                {prot.excludedPillars.includes('health') ? 'Private to client' : prot.medicalTierLabel}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E2E6EA] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#5B6172]">
            Authoritative Sources: <strong className="text-[#282B3E]">LifeCo Policy Admin · LifeCo ILAS · Health</strong>
          </span>
          {hasOpenHealthRequest ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F5F7F8] border border-[#D4DAE2] text-[#282B3E] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#06C7BA]" />
              {surface === 'client'
                ? '1 private health claim in progress'
                : 'Health service request open (details private)'}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { HoldingRow } from '@/lib/quant/holisticSummary';
import { calculateRetirementReadiness } from '@/lib/quant/retirementReadiness';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  EpistemicBadge,
  IllustrationWatermarkFrame,
  WhyAmISeeingThisDrawer,
  emitCaseSync,
} from './EpistemicPrimitives';
import { MpfFullPortabilityBanner } from './MpfFullPortabilityBanner';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface RetirementReadinessCardProps {
  clientId: string;
  caseId?: string | null;
  age: number;
  annualIncomeHkd: number;
  holdings: HoldingRow[];
  mpfShared: boolean;
  surface: 'client' | 'advisor' | 'co_browse';
  readOnly?: boolean;
  onOpenConsentCentre?: () => void;
  onTimelineMutated?: () => Promise<void> | void;
}

export function RetirementReadinessCard({
  clientId,
  caseId,
  age,
  annualIncomeHkd,
  holdings,
  mpfShared,
  surface,
  readOnly = false,
  onOpenConsentCentre,
  onTimelineMutated,
}: RetirementReadinessCardProps) {
  const [targetAge, setTargetAge] = useState(() => Math.max(65, age + 2));
  const [monthlyContrib, setMonthlyContrib] = useState(18000);
  const [tvcAnnual, setTvcAnnual] = useState(0); // 0 to 60,000 HKD cap
  const [targetMonthlyIncome, setTargetMonthlyIncome] = useState(45000);
  const [empfModalOpen, setEmpfModalOpen] = useState(false);
  const [loggingEmpf, setLoggingEmpf] = useState(false);
  const [empfLoggedMsg, setEmpfLoggedMsg] = useState<string | null>(null);
  const [empfIsError, setEmpfIsError] = useState(false);

  useEffect(() => {
    setTargetAge(Math.max(65, age + 2));
    setEmpfLoggedMsg(null);
    setEmpfIsError(false);
  }, [clientId, age]);

  useEffect(() => {
    if (!empfModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEmpfModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [empfModalOpen]);

  function openEmpfModal() {
    setEmpfLoggedMsg(null);
    setEmpfIsError(false);
    setEmpfModalOpen(true);
  }

  const report = useMemo(() => {
    return calculateRetirementReadiness({
      age,
      annualIncomeHkd,
      holdings,
      mpfShared,
      monthlyRetirementContributionHkd: monthlyContrib + Math.round(tvcAnnual / 12),
      targetRetirementAge: targetAge,
      targetMonthlyIncomeHkd: targetMonthlyIncome,
    });
  }, [age, annualIncomeHkd, holdings, mpfShared, monthlyContrib, tvcAnnual, targetAge, targetMonthlyIncome]);

  // HK marginal tax estimate on TVC (up to HK$60,000 cap at 17% max bracket)
  const estTvcTaxSaving = Math.round(Math.min(60000, tvcAnnual) * 0.17);

  // Semicircle gauge stroke math
  const radius = 64;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, report.score)) / 100);
  const scoreColor =
    report.score >= 80 ? '#00A758' : report.score >= 55 ? '#E89B2D' : '#EC6453';

  async function handleLogEmpfHandoff(actionLabel: string) {
    if (readOnly) return;
    setLoggingEmpf(true);
    setEmpfLoggedMsg(null);
    setEmpfIsError(false);
    try {
      const res = await fetch('/api/rails/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          action: 'empf_handoff',
          client_id: clientId,
          case_id: caseId,
          title: `eMPF Handoff initiated: ${actionLabel} (Continue with provider — no assumed callback)`,
        }),
      });
      if (!res.ok) throw new Error('eMPF handoff log failed');
      setEmpfIsError(false);
      setEmpfLoggedMsg(
        'Logged on shared case timeline as "Continue with provider (eMPF)". No synthetic completion status assumed.'
      );
      emitCaseSync(clientId, 'empf_handoff');
      void logDemoEvent('empf_handoff_logged', { surface, actionLabel }, clientId);
      await onTimelineMutated?.();
    } catch {
      setEmpfIsError(true);
      setEmpfLoggedMsg('Unable to record the eMPF handoff right now. Please try again.');
    } finally {
      setLoggingEmpf(false);
    }
  }

  return (
    <IllustrationWatermarkFrame label="RETIREMENT READINESS INDEX · SCENARIO ILLUSTRATION">
      <div className="p-5 space-y-4">
        <MpfFullPortabilityBanner onLaunchEmpfHandoff={openEmpfModal} />
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6">
          {/* Semicircular 0-100 Readiness Gauge */}
          <div className="shrink-0 flex flex-col items-center">
            <svg viewBox="0 0 160 100" className="w-44 h-28" role="img" aria-label={`Retirement Readiness Index ${report.score} out of 100`}>
              <path
                d="M 16 86 A 64 64 0 0 1 144 86"
                fill="none"
                stroke="#E2E6EA"
                strokeWidth="14"
                strokeLinecap="butt"
              />
              <path
                d="M 16 86 A 64 64 0 0 1 144 86"
                fill="none"
                stroke={scoreColor}
                strokeWidth="14"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
              <text
                x="80"
                y="74"
                textAnchor="middle"
                className="fill-[#282B3E] text-[28px] font-bold"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {report.score}
              </text>
              <text x="80" y="92" textAnchor="middle" className="fill-[#5B6172] text-[9px] font-semibold">
                READINESS / 100
              </text>
            </svg>
            {report.isPartial ? (
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
                Partial View · MPF Excluded
              </span>
            ) : (
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]">
                Full Consented View
              </span>
            )}
          </div>

          {/* Key Projected Figures */}
          <div className="flex-1 w-full">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#282B3E]">
                Hong Kong Retirement Readiness &amp; Income Gap
              </h3>
              <button
                type="button"
                onClick={openEmpfModal}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-[#E6FAF8] text-[#006E67] border border-[#06C7BA] hover:bg-[#D2F5F1] transition-colors cursor-pointer"
              >
                MPF Consolidation &amp; TVC (eMPF Handoff) →
              </button>
            </div>
            <p className="text-xs text-[#5B6172] mt-1">{report.assumptions.hkBenchmarkNote}</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
              <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
                <div className="text-[10px] uppercase font-semibold text-[#5B6172]">Projected Monthly Income</div>
                <div className="text-lg font-bold text-[#282B3E] tabular-nums mt-0.5">
                  {formatHkdCompact(report.projectedMonthlyIncomeHkd)}/mo
                </div>
                <div className="text-[11px] text-[#5B6172]">vs. {formatHkdCompact(report.targetMonthlyIncomeHkd)}/mo target</div>
              </div>

              <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
                <div className="text-[10px] uppercase font-semibold text-[#5B6172]">Illustrated Monthly Gap</div>
                <div
                  className={`text-lg font-bold tabular-nums mt-0.5 ${
                    report.monthlyIncomeGapHkd > 0 ? 'text-[#C63D2F]' : 'text-[#007A40]'
                  }`}
                >
                  {report.monthlyIncomeGapHkd > 0
                    ? `-${formatHkdCompact(report.monthlyIncomeGapHkd)}/mo`
                    : 'On Track'}
                </div>
                <div className="text-[11px] text-[#5B6172]">
                  {report.yearsToRetirement} yrs to age {targetAge}
                </div>
              </div>

              <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
                <div className="text-[10px] uppercase font-semibold text-[#5B6172]">Projected Pool (4% Real)</div>
                <div className="text-lg font-bold text-[#282B3E] tabular-nums mt-0.5">
                  {formatHkdCompact(report.projectedNestEggHkd)}
                </div>
                <div className="text-[11px] text-[#007A40] font-medium">
                  {tvcAnnual > 0
                    ? `Est. HK tax saved: ${formatHkdCompact(estTvcTaxSaving)}/yr`
                    : 'Add TVC below to model tax relief'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Value-Exchange Prompt when MPF is unshared */}
        {report.consentValueExchangePrompt ? (
          <div className="p-3.5 bg-[#FFF6EB] border border-[#F5D3A1] border-l-4 border-l-[#E89B2D] flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-[#7A4500] max-w-2xl">{report.consentValueExchangePrompt}</p>
            {onOpenConsentCentre ? (
              <button
                type="button"
                onClick={onOpenConsentCentre}
                className="min-h-[40px] px-3 py-1.5 bg-[#282B3E] text-white font-semibold cursor-pointer"
              >
                Open Consent Centre
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Interactive What-If Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#E2E6EA]">
          <label className="block text-xs">
            <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
              <span>Target Retirement Age</span>
              <span className="tabular-nums text-[#007A40]">{targetAge}</span>
            </div>
            <input
              type="range"
              min={Math.max(age + 1, 55)}
              max={Math.max(70, age + 10)}
              step={1}
              value={targetAge}
              onChange={(e) => setTargetAge(Number(e.target.value))}
              className="w-full accent-[#00A758]"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
              <span>Target Monthly Income</span>
              <span className="tabular-nums text-[#007A40]">{formatHkdCompact(targetMonthlyIncome)}</span>
            </div>
            <input
              type="range"
              min={25000}
              max={80000}
              step={2500}
              value={targetMonthlyIncome}
              onChange={(e) => setTargetMonthlyIncome(Number(e.target.value))}
              className="w-full accent-[#00A758]"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
              <span>Monthly Savings / MPF</span>
              <span className="tabular-nums text-[#007A40]">{formatHkdCompact(monthlyContrib)}</span>
            </div>
            <input
              type="range"
              min={3000}
              max={45000}
              step={1000}
              value={monthlyContrib}
              onChange={(e) => setMonthlyContrib(Number(e.target.value))}
              className="w-full accent-[#00A758]"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
              <span>Annual TVC (HK$60k Cap)</span>
              <span className="tabular-nums text-[#007A40]">{formatHkdCompact(tvcAnnual)}/yr</span>
            </div>
            <input
              type="range"
              min={0}
              max={60000}
              step={6000}
              value={tvcAnnual}
              onChange={(e) => setTvcAnnual(Number(e.target.value))}
              className="w-full accent-[#00A758]"
            />
          </label>
        </div>

        <WhyAmISeeingThisDrawer rule={report.whyAmISeeingThis} />
      </div>

      {/* Honest eMPF Platform Handoff Modal (Journey J5 & Principle 7) */}
      {empfModalOpen ? (
        <div
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="eMPF Platform Handoff"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEmpfModalOpen(false);
          }}
        >
          <div className="bg-white max-w-lg w-full border border-[#E2E6EA] border-t-4 border-t-[#06C7BA] p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <EpistemicBadge kind="CONTINUE WITH PROVIDER" />
                <h4 className="text-base font-bold text-[#282B3E] mt-2">
                  Continue on Hong Kong&apos;s eMPF Platform
                </h4>
              </div>
              <button
                type="button"
                aria-label="Close eMPF handoff dialog"
                onClick={() => setEmpfModalOpen(false)}
                className="text-xs font-bold text-[#5B6172] hover:text-[#282B3E] px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#5B6172] leading-relaxed">
              Manulife RetireChoice and Manulife Global Select (MPF) Scheme operate on Hong Kong&apos;s centralized{' '}
              <strong className="text-[#282B3E]">eMPF Platform</strong>. To respect trustee boundaries and MPF
              intermediary conduct rules, One Manulife prepares your consolidation and TVC checklist here and hands
              execution cleanly to eMPF —{' '}
              <strong className="text-[#282B3E]">Status updates to Submitted only after Manulife Processing confirms receipt.</strong>
            </p>

            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3 text-xs space-y-1">
              <div className="font-bold text-[#282B3E]">Prepared Handoff Summary:</div>
              <div>• Consolidate previous employer MPF personal account into Manulife Global Select</div>
              <div>
                • Optional TVC contribution modeled:{' '}
                <strong className="tabular-nums">{formatHkdCompact(tvcAnnual || 60000)}/yr</strong> (up to{' '}
                {formatHkdCompact(Math.round(Math.min(60000, tvcAnnual || 60000) * 0.17))} HK salaries tax relief)
              </div>
            </div>

            {empfLoggedMsg ? (
              <div
                role={empfIsError ? 'alert' : 'status'}
                className={`p-3 border text-xs ${
                  empfIsError
                    ? 'bg-[#FFF3F1] border-[#F5C2BB] text-[#C63D2F]'
                    : 'bg-[#E9F7F0] border-[#BFE8D3] text-[#007A40]'
                }`}
              >
                {empfLoggedMsg}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {readOnly ? (
                <span className="text-[11px] text-[#5B6172] mr-auto">
                  Read-only presentation mode — log actions from Advisor Workbench.
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setEmpfModalOpen(false)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#D4DAE2] text-[#282B3E] cursor-pointer"
              >
                Close
              </button>
              {!readOnly ? (
                <button
                  type="button"
                  disabled={loggingEmpf}
                  onClick={() =>
                    handleLogEmpfHandoff(
                      `MPF Consolidation + ${formatHkdCompact(tvcAnnual || 60000)} TVC Setup`
                    )
                  }
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer"
                >
                  {loggingEmpf ? 'Logging Handoff...' : 'Log & Continue with Provider (eMPF)'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </IllustrationWatermarkFrame>
  );
}

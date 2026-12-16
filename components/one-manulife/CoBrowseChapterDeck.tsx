'use client';

import React, { useState } from 'react';
import type { EnrichedClient } from '@/lib/types';
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case';
import { hkdMillions } from '@/lib/format';
import { HolisticSummaryStrip } from './HolisticSummaryStrip';
import { HoldingsDrilldownPanel } from './HoldingsDrilldownPanel';
import { GoalsWorkspace } from './GoalsWorkspace';
import { FourPillarGrid } from './FourPillarGrid';
import { SharedCaseBanner } from './EpistemicPrimitives';
import { Protection360Wheel } from './Protection360Wheel';
import { RetirementReadinessCard } from './RetirementReadinessCard';
import { ExternalPolicyXRayPanel } from './ExternalPolicyXRayPanel';
import { FinancialChart } from '@/components/financial-chart';

export type CoBrowseChapterId = 'snapshot' | 'protection' | 'retirement' | 'scenarios';

export const COBROWSE_CHAPTERS: Array<{
  id: CoBrowseChapterId;
  step: number;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'snapshot',
    step: 1,
    label: 'Financial Snapshot',
    subtitle: 'Verified wealth & protection separated cleanly',
  },
  {
    id: 'protection',
    step: 2,
    label: 'Protection 360°',
    subtitle: 'Coverage benchmarks & income shield (medical claims private)',
  },
  {
    id: 'retirement',
    step: 3,
    label: 'Retirement & MPF',
    subtitle: 'Interactive retirement runway, TVC tax relief & eMPF portability',
  },
  {
    id: 'scenarios',
    step: 4,
    label: 'Paths & Policy Compare',
    subtitle: 'Illustrative forward scenarios & client-safe external policy check',
  },
];

interface CoBrowseChapterDeckProps {
  person: EnrichedClient;
  onRefresh: () => void;
}

export function CoBrowseChapterDeck({ person, onRefresh }: CoBrowseChapterDeckProps) {
  const [chapterIdx, setChapterIdx] = useState(0);
  const currentChapter = COBROWSE_CHAPTERS[chapterIdx];

  const holistic = person.computed?.holisticSummary;
  const consents = person.consents || [];
  const hasOpenHealthRequest = Boolean(person.hasOpenHealthRequest);
  const caseRecord = getActiveCase(person);
  const protection360 = person.computed?.protection360;
  const mpfShared = mpfSharedFromConsents(consents, 'co_browse');

  const end = person.drawdown.projections[person.drawdown.projections.length - 1];
  const series = person.drawdown.projections.map((point) => ({
    year: String(point.year),
    stay: point.pathA_HoldRebalance / 1_000_000,
    rebalance: point.pathB_PivotIncomeTotalWealth / 1_000_000,
    protect: point.pathC_PhasedDcaExit / 1_000_000,
  }));

  return (
    <div className="space-y-4">
      {/* Compact Shared Case Bar */}
      <SharedCaseBanner
        caseRecord={caseRecord}
        clientName={person.full_name}
        riskProfile={person.risk_profile}
        surface="co_browse"
      />

      {/* 4-Chapter Guided Presentation Stepper */}
      <nav
        aria-label="Presentation Mode Chapters"
        className="bg-white border border-[#E2E6EA] p-2 grid grid-cols-2 lg:grid-cols-4 gap-2"
      >
        {COBROWSE_CHAPTERS.map((ch, idx) => {
          const active = idx === chapterIdx;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => setChapterIdx(idx)}
              aria-current={active ? 'step' : undefined}
              className={`min-h-[48px] px-3 py-2 border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#282B3E] text-white border-[#282B3E] border-l-4 border-l-[#00A758]'
                  : 'bg-[#F5F7F8] text-[#282B3E] border-[#E2E6EA] hover:border-[#00A758]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                Chapter {ch.step} of 4
              </div>
              <div className="text-xs font-bold mt-0.5">{ch.label}</div>
            </button>
          );
        })}
      </nav>

      {/* Active Single-Viewport Chapter Canvas */}
      <div className="space-y-4">
        {currentChapter.id === 'snapshot' && holistic ? (
          <>
            <HolisticSummaryStrip
              summary={holistic}
              surface="co_browse"
              hasOpenHealthRequest={hasOpenHealthRequest}
            />
            <HoldingsDrilldownPanel
              holdings={person.holdings}
              riskProfile={person.risk_profile}
              surface="co_browse"
              excludedPillars={holistic.managedWealthAum.excludedPillars}
            />
            <FourPillarGrid
              clientId={person.id}
              pillars={holistic.pillars}
              consents={consents}
              surface="co_browse"
              onConsentMutated={onRefresh}
            />
          </>
        ) : null}

        {currentChapter.id === 'protection' ? (
          protection360 ? (
            <Protection360Wheel report={protection360} />
          ) : (
            <div className="bg-white border border-[#E2E6EA] p-6 text-xs text-[#5B6172]">
              Protection 360° illustration is being calculated for {person.full_name}.
            </div>
          )
        ) : null}

        {currentChapter.id === 'retirement' ? (
          <div className="space-y-4">
            <GoalsWorkspace
              clientId={person.id}
              caseId={caseRecord?.id}
              goals={person.goals}
              holdings={person.holdings}
              mpfShared={mpfShared}
              surface="co_browse"
              onMutated={onRefresh}
            />
            <RetirementReadinessCard
              clientId={person.id}
              caseId={caseRecord?.id}
              age={person.age}
              annualIncomeHkd={person.annual_income_hkd}
              holdings={person.holdings}
              mpfShared={mpfShared}
              surface="co_browse"
              onTimelineMutated={onRefresh}
            />
          </div>
        ) : null}

        {currentChapter.id === 'scenarios' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="bg-white border border-[#E2E6EA] p-4 space-y-2">
                <h2 className="text-sm font-bold text-[#282B3E]">Goal Monte Carlo Scenarios</h2>
                <p className="text-xs text-[#5B6172]">
                  1,000 illustrative simulations · 5% annual return, 12% volatility. Not a forecast.
                </p>
                <FinancialChart monte startAmount={person.health.totalAumHkd / 1_000_000} />
              </section>

              <section className="bg-white border border-[#E2E6EA] p-4 space-y-2">
                <h2 className="text-sm font-bold text-[#282B3E]">Three Forward Paths</h2>
                <p className="text-xs text-[#5B6172]">
                  Illustrative values in HKD millions. Not a recommendation.
                </p>
                <FinancialChart series={series} />
                <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                  {(
                    [
                      ['A', 'Hold & Rebalance', end?.pathA_HoldRebalance || 0],
                      ['B', 'Pivot 40% Income', end?.pathB_PivotIncomeTotalWealth || 0],
                      ['C', 'Phased Exit', end?.pathC_PhasedDcaExit || 0],
                    ] as const
                  ).map(([code, title, val]) => (
                    <div key={code} className="bg-[#F5F7F8] border border-[#E2E6EA] p-2">
                      <div className="text-[9px] font-bold text-[#5B6172]">PATH {code}</div>
                      <div className="font-bold text-[#282B3E] text-[11px]">{title}</div>
                      <div className="font-bold text-[#007A40] tabular-nums mt-0.5">
                        {hkdMillions(Number(val))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <ExternalPolicyXRayPanel
              clientId={person.id}
              clientName={person.full_name}
              caseId={caseRecord?.id}
              surface="co_browse"
              zeroManulifeProtection={person.policies.length === 0}
            />
          </div>
        ) : null}
      </div>

      {/* Guided Chapter Footer Controls */}
      <div className="bg-white border border-[#E2E6EA] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-[#5B6172]">
          <strong className="text-[#282B3E]">
            Chapter {currentChapter.step}: {currentChapter.label}
          </strong>{' '}
          — {currentChapter.subtitle}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={chapterIdx === 0}
            onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
            className="min-h-[40px] px-3.5 py-1.5 border border-[#D4DAE2] bg-white hover:border-[#282B3E] disabled:opacity-40 text-xs font-semibold text-[#282B3E] cursor-pointer"
          >
            ← Previous
          </button>
          <button
            type="button"
            disabled={chapterIdx === COBROWSE_CHAPTERS.length - 1}
            onClick={() => setChapterIdx((i) => Math.min(COBROWSE_CHAPTERS.length - 1, i + 1))}
            className="min-h-[40px] px-4 py-1.5 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            Next Chapter →
          </button>
        </div>
      </div>
    </div>
  );
}

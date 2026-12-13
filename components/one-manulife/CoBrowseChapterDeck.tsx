'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EnrichedClient } from '@/lib/types';
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case';
import { hkdMillions } from '@/lib/format';
import { queueClientSectionOpen } from '@/lib/open-client-section';
import { HolisticSummaryStrip } from './HolisticSummaryStrip';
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
  onPrepareAndSendProposal?: (selectedPathLabel: string) => void;
}

export function CoBrowseChapterDeck({
  person,
  onRefresh,
  onPrepareAndSendProposal,
}: CoBrowseChapterDeckProps) {
  const router = useRouter();
  const [chapterIdx, setChapterIdx] = useState(0);
  const [selectedPath, setSelectedPath] = useState<'A' | 'B' | 'C'>('B');
  const [showXRayInChapter4, setShowXRayInChapter4] = useState(
    person.policies.length === 0 || (person.external_policy_scans?.length || 0) > 0
  );

  const currentChapter = COBROWSE_CHAPTERS[chapterIdx];
  const isFinalChapter = chapterIdx === COBROWSE_CHAPTERS.length - 1;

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

  const pathCards = [
    {
      code: 'A' as const,
      title: 'Hold & Rebalance',
      note: 'Stay invested and rebalance periodically',
      value: end?.pathA_HoldRebalance || 0,
    },
    {
      code: 'B' as const,
      title: 'Pivot 40% to Income',
      note: 'Recommended discussion path — diversifies single-region volatility',
      value: end?.pathB_PivotIncomeTotalWealth || 0,
      recommended: true,
    },
    {
      code: 'C' as const,
      title: 'Phased Exit',
      note: 'Gradual shift to conservative fixed income',
      value: end?.pathC_PhasedDcaExit || 0,
    },
  ];

  const activePathObj = pathCards.find((p) => p.code === selectedPath) || pathCards[1];

  function handleCloseMeetingBridge() {
    if (onPrepareAndSendProposal) {
      onPrepareAndSendProposal(`Path ${activePathObj.code}: ${activePathObj.title}`);
      return;
    }
    // Exits Presentation Mode safely back to Advisor Proposal Builder (never exposes advisor notes in co-browse)
    queueClientSectionOpen(person.id, 'builder');
    router.push(`/advisor/clients/${person.id}?from=presentation&path=${activePathObj.code}`);
  }

  return (
    <div className="space-y-4">
      <SharedCaseBanner
        caseRecord={caseRecord}
        clientName={person.full_name}
        riskProfile={person.risk_profile}
        surface="co_browse"
      />

      {/* 4-Chapter Guided Presentation Stepper */}
      <nav
        aria-label="Co-Browse Presentation Chapters"
        className="bg-white border border-[#E2E6EA] rounded-md p-2 grid grid-cols-2 lg:grid-cols-4 gap-2"
      >
        {COBROWSE_CHAPTERS.map((ch, idx) => {
          const active = idx === chapterIdx;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => setChapterIdx(idx)}
              aria-current={active ? 'step' : undefined}
              className={`min-h-[48px] px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#282B3E] text-white border-[#282B3E] border-l-4 border-l-[#00A758]'
                  : 'bg-[#F8F9FB] text-[#282B3E] border-[#E8ECF0] hover:border-[#00A758]'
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
            <div className="bg-white border border-[#E2E6EA] rounded-md p-6 text-xs text-[#5B6172]">
              Protection 360° illustration is being calculated for {person.full_name}.
            </div>
          )
        ) : null}

        {currentChapter.id === 'retirement' ? (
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
        ) : null}

        {currentChapter.id === 'scenarios' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="bg-white border border-[#E2E6EA] rounded-md p-4 space-y-2">
                <h2 className="text-sm font-bold text-[#282B3E]">Goal Monte Carlo Scenarios</h2>
                <p className="text-xs text-[#5B6172]">
                  1,000 illustrative simulations · 5% annual return, 12% volatility. Not a forecast.
                </p>
                <FinancialChart monte startAmount={person.health.totalAumHkd / 1_000_000} />
              </section>

              <section className="bg-white border border-[#E2E6EA] rounded-md p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#282B3E]">Three Forward Paths</h2>
                    <p className="text-xs text-[#5B6172]">
                      Tap a path to highlight what we will include in your written comparison.
                    </p>
                  </div>
                </div>
                <FinancialChart series={series} />
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  {pathCards.map((p) => {
                    const active = selectedPath === p.code;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => setSelectedPath(p.code)}
                        aria-pressed={active}
                        className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F2F7F4] border-[#00A758] ring-1 ring-[#00A758]'
                            : 'bg-[#F8F9FB] border-[#E8ECF0] hover:border-[#282B3E]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-[#5B6172]">PATH {p.code}</span>
                          {p.recommended ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00A758] text-white">
                              Focus
                            </span>
                          ) : null}
                        </div>
                        <div className="font-bold text-[#282B3E] text-[11px] mt-0.5">{p.title}</div>
                        <div className="font-bold text-[#007A40] tabular-nums mt-0.5">
                          {hkdMillions(Number(p.value))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Optional Collapsible Client-Safe External Policy X-Ray */}
            <div className="bg-white border border-[#E2E6EA] rounded-md overflow-hidden">
              <button
                type="button"
                onClick={() => setShowXRayInChapter4((v) => !v)}
                aria-expanded={showXRayInChapter4}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-[#282B3E] bg-[#F8F9FB] hover:bg-[#F2F7F4] cursor-pointer"
              >
                <span>Compare Existing External Policy (Optional · Client-Safe Masked)</span>
                <span className="text-[#007A40]">{showXRayInChapter4 ? 'Hide ▲' : 'Expand ▼'}</span>
              </button>
              {showXRayInChapter4 ? (
                <div className="p-4 border-t border-[#E8ECF0]">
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
          </div>
        ) : null}
      </div>

      {/* Guided Chapter Footer — Chapter 4 Bridges Directly Into Proposal Close (D4) */}
      <div className="bg-white border border-[#E2E6EA] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-[#5B6172]">
          <strong className="text-[#282B3E]">
            Chapter {currentChapter.step}: {currentChapter.label}
          </strong>{' '}
          — {isFinalChapter ? `Selected discussion path: Path ${activePathObj.code} (${activePathObj.title})` : currentChapter.subtitle}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={chapterIdx === 0}
            onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
            className="min-h-[40px] px-3.5 py-1.5 rounded border border-[#D4DAE2] bg-white hover:border-[#282B3E] disabled:opacity-40 text-xs font-semibold text-[#282B3E] cursor-pointer"
          >
            ← Previous
          </button>

          {isFinalChapter ? (
            <button
              type="button"
              onClick={handleCloseMeetingBridge}
              className="min-h-[40px] px-4 py-1.5 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
            >
              Prepare &amp; Send What We Showed →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setChapterIdx((i) => Math.min(COBROWSE_CHAPTERS.length - 1, i + 1))}
              className="min-h-[40px] px-4 py-1.5 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
            >
              Next Chapter →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

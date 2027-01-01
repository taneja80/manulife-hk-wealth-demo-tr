'use client';

import React, { useMemo, useState } from 'react';
import type { PolicyRow } from '@/lib/quant/holisticSummary';
import {
  LIFE_EVENT_DEFINITIONS,
  simulateLifeEventImpact,
  type LifeEventKey,
} from '@/lib/quant/lifeEvents';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import {
  EpistemicBadge,
  WhyAmISeeingThisDrawer,
  emitCaseSync,
} from './EpistemicPrimitives';
import { useHkLocale } from './LanguageAndA11yProvider';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface LifeEventSimulatorCardProps {
  clientId: string;
  caseId?: string | null;
  annualIncomeHkd: number;
  householdSummary?: string | null;
  policies: PolicyRow[];
  ilpAccountValueHkd?: number;
  onMilestoneApplied?: () => Promise<void> | void;
}

const ORDERED_EVENTS: LifeEventKey[] = [
  'new_baby',
  'promotion_20',
  'home_purchase',
  'planning_retirement',
];

export function LifeEventSimulatorCard({
  clientId,
  caseId,
  annualIncomeHkd,
  householdSummary,
  policies,
  ilpAccountValueHkd = 0,
  onMilestoneApplied,
}: LifeEventSimulatorCardProps) {
  const { copy } = useHkLocale();
  const [selectedEvent, setSelectedEvent] = useState<LifeEventKey | null>(null);
  const [applying, setApplying] = useState(false);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [bannerIsError, setBannerIsError] = useState(false);

  const preview = useMemo(() => {
    if (!selectedEvent) return null;
    return simulateLifeEventImpact({
      eventKey: selectedEvent,
      currentAnnualIncomeHkd: annualIncomeHkd,
      currentHouseholdSummary: householdSummary,
      policies,
      ilpAccountValueHkd,
    });
  }, [selectedEvent, annualIncomeHkd, householdSummary, policies, ilpAccountValueHkd]);

  async function handleApplyMilestone() {
    if (!selectedEvent) return;
    setApplying(true);
    setAppliedBanner(null);
    setBannerIsError(false);
    try {
      const res = await fetch('/api/life-events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': 'client',
        },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseId,
          event_key: selectedEvent,
        }),
      });
      if (!res.ok) throw new Error('Update failed');

      logDemoEvent(
        'life_event_reported',
        {
          eventKey: selectedEvent,
          scoreDelta: preview?.scoreDelta ?? 0,
          lifeShortfallDeltaHkd: preview?.lifeShortfallDeltaHkd ?? 0,
        },
        clientId
      );
      emitCaseSync(clientId, `life_event_${selectedEvent}`);
      setBannerIsError(false);
      setAppliedBanner(copy.lifeEvents.appliedBanner);
      await onMilestoneApplied?.();
    } catch {
      setBannerIsError(true);
      setAppliedBanner('Could not sync milestone right now. Please retry.');
    } finally {
      setApplying(false);
    }
  }

  return (
    <section
      aria-label={copy.lifeEvents.title}
      className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#06C7BA] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#E6FAF8] text-[#006E67] border border-[#B2ECE7]">
              {copy.lifeEvents.tag}
            </span>
            <EpistemicBadge kind="ILLUSTRATION" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[#282B3E] mt-1.5">
            {copy.lifeEvents.title}
          </h3>
          <p className="text-xs text-[#5B6172] mt-0.5">{copy.lifeEvents.subtitle}</p>
        </div>
      </div>

      {/* 4 Interactive Milestone Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5" role="group" aria-label="Select a life milestone">
        {ORDERED_EVENTS.map((key) => {
          const def = LIFE_EVENT_DEFINITIONS[key];
          const active = selectedEvent === key;
          const localized = copy.lifeEvents.milestones[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSelectedEvent(key);
                setAppliedBanner(null);
              }}
              aria-pressed={active}
              className={`min-h-[76px] p-3 border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                active
                  ? 'bg-[#282B3E] text-white border-[#282B3E] ring-2 ring-[#00A758]/40'
                  : 'bg-[#F5F7F8] text-[#282B3E] border-[#E2E6EA] hover:border-[#00A758] hover:bg-white'
              }`}
            >
              <span className="text-lg leading-none" aria-hidden="true">
                {def.icon}
              </span>
              <div className="mt-2">
                <div className="text-xs font-bold leading-snug">{localized.label}</div>
                <div
                  className={`text-[10px] mt-0.5 leading-tight ${
                    active ? 'text-[#D7DCE6]' : 'text-[#5B6172]'
                  }`}
                >
                  {localized.hint}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Instant Recalculated Protection 360 Impact Preview */}
      {preview ? (
        <div className="bg-[#FAFBFD] border border-[#E2E6EA] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#282B3E]">
              {copy.lifeEvents.impactPreviewTitle}
            </span>
            <span className="text-[10px] font-semibold text-[#5B6172]">
              {copy.lifeEvents.neverSummedNote}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
            <div className="bg-white border border-[#E2E6EA] p-3">
              <div className="text-[10px] uppercase font-semibold text-[#5B6172]">
                {copy.lifeEvents.scoreLabel}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-sm font-semibold text-[#5B6172] line-through">
                  {preview.beforeProtection360.overallScore}
                </span>
                <span className="text-lg font-bold text-[#282B3E]">
                  → {preview.afterProtection360.overallScore} / 100
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E2E6EA] p-3">
              <div className="text-[10px] uppercase font-semibold text-[#5B6172]">
                {copy.lifeEvents.lifeGapLabel}
              </div>
              <div className="mt-1 text-lg font-bold text-[#C63D2F]">
                {preview.lifeShortfallDeltaHkd > 0
                  ? `+${formatHkdCompact(preview.lifeShortfallDeltaHkd)}`
                  : copy.lifeEvents.noAdditionalGap}
              </div>
            </div>

            <div className="bg-white border border-[#E2E6EA] p-3">
              <div className="text-[10px] uppercase font-semibold text-[#5B6172]">
                {copy.lifeEvents.ciGapLabel}
              </div>
              <div className="mt-1 text-lg font-bold text-[#E89B2D]">
                {preview.ciShortfallDeltaHkd > 0
                  ? `+${formatHkdCompact(preview.ciShortfallDeltaHkd)}`
                  : preview.afterIncomeHkd !== preview.beforeIncomeHkd
                  ? formatHkdCompact(preview.afterIncomeHkd)
                  : copy.lifeEvents.reviewRunwayLabel}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#5B6172] max-w-xl">
              {copy.lifeEvents.syncDescription}
            </p>
            <button
              type="button"
              disabled={applying}
              onClick={handleApplyMilestone}
              className="min-h-[44px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {applying ? copy.lifeEvents.applyingCta : copy.lifeEvents.applyCta}
            </button>
          </div>

          <WhyAmISeeingThisDrawer rule={preview.afterProtection360.whyAmISeeingThis} />
        </div>
      ) : null}

      {appliedBanner ? (
        <div
          role={bannerIsError ? 'alert' : 'status'}
          className={`p-3 border border-l-4 text-xs font-semibold ${
            bannerIsError
              ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
              : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
          }`}
        >
          {appliedBanner}
        </div>
      ) : null}
    </section>
  );
}

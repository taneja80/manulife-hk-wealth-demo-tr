'use client';

import React, { useState } from 'react';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';
import type { HkDictionary } from '@/lib/i18n/hkCopy';
import { formatProcessingChannelName, humanizeDisplayCopy } from '@/lib/ui/humanLanguage';
import type {
  InsightRecord,
  TodayCockpitData,
} from '@/lib/quant/todayIntelligence';

interface TodayIntelligenceCockpitProps {
  cockpit: TodayCockpitData;
  onOpenClient: (
    clientId: string,
    section?: 'review' | 'builder' | 'xray' | 'protection' | 'rails',
  ) => void;
}

function severityBadge(severity: InsightRecord['severity']) {
  if (severity === 'High') {
    return 'bg-[#FFF3F1] text-[#C63D2F] border-[#F5C2BB]';
  }
  if (severity === 'Medium') {
    return 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]';
  }
  return 'bg-[#F5F7F8] text-[#5B6172] border-[#E2E6EA]';
}

function severityText(
  severity: InsightRecord['severity'],
  prefixes: HkDictionary['wave1Copy']['cockpit']['severityPrefixes'],
) {
  if (severity === 'High') return prefixes.high;
  if (severity === 'Medium') return prefixes.medium;
  return prefixes.info;
}

export function TodayIntelligenceCockpit({
  cockpit,
  onOpenClient,
}: TodayIntelligenceCockpitProps) {
  const { copy } = useHkLocale();
  const cCopy = copy.wave1Copy.cockpit;
  const [expandedBriefingId, setExpandedBriefingId] = useState<string | null>(
    cockpit.marketBriefings[0]?.briefing.id ?? null,
  );

  return (
    <div
      aria-label="Today Four-Lane Intelligence Cockpit"
      className="grid grid-cols-1 xl:grid-cols-2 gap-4"
    >
      {/* Lane 1: Client Impact */}
      <section className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E8ECF0]">
          <div>
            <h3 className="text-sm font-bold text-[#282B3E]">
              {cCopy.lane1Title}
            </h3>
            <p className="text-[11px] text-[#5B6172]">
              Clients ranked by goal shortfall, maturity cutoff, or protection gap (consented data only)
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3] text-[11px] font-bold tabular-nums shrink-0">
            {cockpit.clientImpact.length}
          </span>
        </div>

        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {cockpit.clientImpact.slice(0, 6).map((item) => (
            <div
              key={item.signalId}
              className="border border-[#E8ECF0] rounded p-3 space-y-1.5 hover:border-[#00A758] transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-[#282B3E]">
                    {item.clientName}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadge(item.severity)}`}
                  >
                    {severityText(item.severity, cCopy.severityPrefixes)}
                  </span>
                  <span className="text-[10px] text-[#5B6172]">
                    {item.goalEffect}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#5B6172] tabular-nums">
                  Scope {formatHkdCompact(item.reviewScopeHkd)}
                </span>
              </div>

              <div className="text-xs font-semibold text-[#1E202B]">
                {humanizeDisplayCopy(item.headline)}
              </div>
              <p className="text-[11px] text-[#5B6172] leading-snug">
                {humanizeDisplayCopy(item.evidenceSummary)}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-[#5B6172]">
                <span>
                  {humanizeDisplayCopy(formatProcessingChannelName(item.evidenceSource))} · {item.consentState}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenClient(item.clientId, item.targetSection)}
                  className="px-2.5 py-1 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-bold cursor-pointer"
                >
                  {item.permittedCtaLabel} →
                </button>
              </div>
            </div>
          ))}
          {cockpit.clientImpact.length > 6 ? (
            <div className="text-[11px] text-[#5B6172] text-right pt-1 tabular-nums">
              Showing 6 of {cockpit.clientImpact.length}
            </div>
          ) : null}
        </div>
      </section>

      {/* Lane 2: Market Briefing */}
      <section className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#282B3E] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E8ECF0]">
          <div>
            <h3 className="text-sm font-bold text-[#282B3E]">
              {cCopy.lane2Title}
            </h3>
            <p className="text-[11px] text-[#5B6172]">
              Approved Manulife HK house views matched strictly against consented holdings
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#EEF0F5] text-[#282B3E] text-[11px] font-bold tabular-nums shrink-0">
            {cockpit.marketBriefings.length} views
          </span>
        </div>

        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {cockpit.marketBriefings.map(({ briefing, affectedCount, totalConsentedExposureHkd, affectedClients }) => {
            const expanded = expandedBriefingId === briefing.id;
            return (
              <div
                key={briefing.id}
                className="border border-[#E8ECF0] rounded p-3 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-semibold text-[#5B6172]">
                      {briefing.source} · {briefing.publishedAt.slice(0, 10)}
                    </div>
                    <div className="text-xs font-bold text-[#282B3E]">
                      {briefing.headline}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedBriefingId(expanded ? null : briefing.id)
                    }
                    className="px-2.5 py-1 rounded bg-[#F5F7F8] border border-[#D4DAE2] text-[11px] font-bold text-[#282B3E] hover:border-[#00A758] cursor-pointer shrink-0 tabular-nums"
                  >
                    {affectedCount} client{affectedCount === 1 ? '' : 's'} ({formatHkdCompact(totalConsentedExposureHkd)}) {expanded ? '▲' : '▼'}
                  </button>
                </div>

                <p className="text-[11px] text-[#5B6172] leading-snug">
                  {briefing.houseViewSummary}
                </p>

                {expanded ? (
                  <div
                    aria-live="polite"
                    className="pt-2 border-t border-[#E8ECF0] space-y-2"
                  >
                    <div className="bg-[#F8F9FB] p-2 rounded text-[11px] text-[#282B3E] space-y-1">
                      <div className="font-bold">Permitted Talking Points:</div>
                      {briefing.permittedTalkingPoints.map((tp) => (
                        <div key={tp}>• {tp}</div>
                      ))}
                      <div className="text-[10px] text-[#5B6172] pt-0.5">
                        {briefing.complianceCaveat}
                      </div>
                    </div>

                    {affectedClients.length === 0 ? (
                      <div className="text-[11px] text-[#5B6172]">
                        No consented client holdings currently breach this threshold.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {affectedClients.slice(0, 4).map((c) => (
                          <div
                            key={c.clientId}
                            className="flex items-center justify-between gap-2 text-[11px] bg-white border border-[#E2E6EA] px-2.5 py-1.5 rounded"
                          >
                            <div className="min-w-0">
                              <strong className="text-[#282B3E]">{c.clientName}</strong>{' '}
                              <span className="text-[#5B6172]">— {c.reason}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenClient(c.clientId, c.targetSection)}
                              className="text-[#007A40] font-bold hover:underline shrink-0 cursor-pointer"
                            >
                              Inspect →
                            </button>
                          </div>
                        ))}
                        {affectedClients.length > 4 ? (
                          <div className="text-[11px] text-[#5B6172] pt-0.5 tabular-nums">
                            Showing 4 of {affectedClients.length}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Lane 3: Service Exceptions */}
      <section className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#E89B2D] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E8ECF0]">
          <div>
            <h3 className="text-sm font-bold text-[#282B3E]">
              {cCopy.lane3Title}
            </h3>
            <p className="text-[11px] text-[#5B6172]">
              Expired risk profiles, pending provider callbacks, Ops exceptions, and client callback requests
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1] text-[11px] font-bold tabular-nums shrink-0">
            {cockpit.serviceExceptions.length}
          </span>
        </div>

        {cockpit.serviceExceptions.length === 0 ? (
          <div className="p-4 bg-[#F8F9FB] text-xs text-[#5B6172]">
            {cCopy.noItemsInLane}
          </div>
        ) : (
          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {cockpit.serviceExceptions.slice(0, 6).map((item) => (
              <div
                key={item.signalId}
                className="border border-[#E8ECF0] rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[#282B3E]">{item.clientName}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadge(item.severity)}`}
                    >
                      {item.severity === 'High' ? '! ' : item.severity === 'Medium' ? '▲ ' : 'i '}
                      {item.dueLabel}
                    </span>
                  </div>
                  <div className="font-semibold text-[#1E202B]">{humanizeDisplayCopy(item.headline)}</div>
                  <div className="text-[11px] text-[#5B6172]">{humanizeDisplayCopy(formatProcessingChannelName(item.evidenceSummary))}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenClient(item.clientId, item.targetSection)}
                  className="px-3 py-1.5 rounded border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  {humanizeDisplayCopy(item.permittedCtaLabel)} →
                </button>
              </div>
            ))}
            {cockpit.serviceExceptions.length > 6 ? (
              <div className="text-[11px] text-[#5B6172] pt-0.5 tabular-nums">
                Showing 6 of {cockpit.serviceExceptions.length}
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Lane 4: Meetings & Obligations */}
      <section className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#06C7BA] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E8ECF0]">
          <div>
            <h3 className="text-sm font-bold text-[#282B3E]">
              {cCopy.lane4Title}
            </h3>
            <p className="text-[11px] text-[#5B6172]">
              Annual reviews due, unconfirmed fact-finds, and client-approved proposals ready to dispatch
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#EDF9F8] text-[#006E67] border border-[#BBEAE5] text-[11px] font-bold tabular-nums shrink-0">
            {cockpit.meetingsAndObligations.length}
          </span>
        </div>

        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {cockpit.meetingsAndObligations.slice(0, 6).map((item) => (
            <div
              key={item.signalId}
              className="border border-[#E8ECF0] rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-[#282B3E]">{item.clientName}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadge(item.severity)}`}
                  >
                    {item.severity === 'High' ? '! ' : item.severity === 'Medium' ? '▲ ' : 'i '}
                    {item.dueLabel}
                  </span>
                  <span className="text-[10px] text-[#5B6172]">{item.owner}</span>
                </div>
                <div className="font-semibold text-[#1E202B]">{humanizeDisplayCopy(item.headline)}</div>
                <div className="text-[11px] text-[#5B6172]">{humanizeDisplayCopy(formatProcessingChannelName(item.evidenceSummary))}</div>
              </div>
              <button
                type="button"
                onClick={() => onOpenClient(item.clientId, item.targetSection)}
                className="px-3 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                {humanizeDisplayCopy(item.permittedCtaLabel)} →
              </button>
            </div>
          ))}
          {cockpit.meetingsAndObligations.length > 6 ? (
            <div className="text-[11px] text-[#5B6172] pt-0.5 tabular-nums">
              Showing 6 of {cockpit.meetingsAndObligations.length}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

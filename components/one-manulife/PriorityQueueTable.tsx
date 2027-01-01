'use client';

import React, { useMemo, useState } from 'react';
import type { ClosingPriorityAssessment, PriorityFilterTag } from '@/lib/quant/priorityScore';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';
import { humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

export interface PriorityTableClient {
  id: string;
  full_name: string;
  age: number;
  cohort: string;
  occupation?: string;
  digital_intent_score?: number;
  days_since_last_contact?: number;
  caseNumber?: string | null;
  priority: ClosingPriorityAssessment;
}

interface PriorityQueueTableProps {
  clients: PriorityTableClient[];
  selectedClientId?: string | null;
  onOpenClient: (clientId: string, section?: 'review' | 'builder' | 'xray') => void;
  activeFilter?: 'all' | PriorityFilterTag;
  onActiveFilterChange?: (filter: 'all' | PriorityFilterTag) => void;
  dense?: boolean;
  defaultFocusLimit?: number;
}

const PRIMARY_FILTER_PILLS: Array<'all' | PriorityFilterTag> = [
  'all',
  'ready_to_close',
  'mpf_consent_needed',
  'maturing_policy',
  'premium_step_up',
  'pre_retirement',
  'zero_protection',
];

const SECONDARY_FILTER_PILLS: Array<PriorityFilterTag> = [
  'underwater',
  'ilp_concentration',
  'risk_expired',
  'warm_handoff',
];

const ALL_FILTER_PILLS: Array<'all' | PriorityFilterTag> = [
  ...PRIMARY_FILTER_PILLS,
  ...SECONDARY_FILTER_PILLS,
];

function compactReadinessLabel(priority: ClosingPriorityAssessment): string {
  if (priority.filterTags.includes('mpf_consent_needed')) return 'MPF Consent';
  if (priority.readinessStatus === 'Ready to Close Today') return 'Ready';
  if (priority.readinessStatus.includes('Risk Renewal')) return 'Risk Expired';
  return 'Consent';
}

export function PriorityQueueTable({
  clients,
  selectedClientId,
  onOpenClient,
  activeFilter: controlledFilter,
  onActiveFilterChange,
  dense = false,
  defaultFocusLimit = 8,
}: PriorityQueueTableProps) {
  const { copy } = useHkLocale();
  const [internalFilter, setInternalFilter] = useState<'all' | PriorityFilterTag>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'score' | 'opportunity' | 'intent'>('score');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);

  const activeFilter = controlledFilter ?? internalFilter;
  function setActiveFilter(next: 'all' | PriorityFilterTag) {
    setInternalFilter(next);
    onActiveFilterChange?.(next);
  }

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: clients.length };
    for (const id of ALL_FILTER_PILLS) {
      if (id === 'all') continue;
      map[id] = clients.filter((c) => c.priority.filterTags.includes(id as PriorityFilterTag)).length;
    }
    return map;
  }, [clients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (activeFilter !== 'all' && !c.priority.filterTags.includes(activeFilter)) return false;
        if (!q) return true;
        return `${c.full_name} ${c.occupation || ''} ${c.priority.primaryTrigger} ${c.caseNumber || ''}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'opportunity') return b.priority.opportunityValueHkd - a.priority.opportunityValueHkd;
        if (sortBy === 'intent') return (b.digital_intent_score || 0) - (a.digital_intent_score || 0);
        return b.priority.score - a.priority.score;
      });
  }, [clients, activeFilter, search, sortBy]);

  const shouldCap =
    !showAllRows &&
    activeFilter === 'all' &&
    search.trim().length === 0 &&
    filtered.length > defaultFocusLimit;
  const visibleRows = shouldCap ? filtered.slice(0, defaultFocusLimit) : filtered;
  const secondaryActive = SECONDARY_FILTER_PILLS.includes(activeFilter as PriorityFilterTag);
  const visiblePills =
    showMoreFilters || secondaryActive ? ALL_FILTER_PILLS : PRIMARY_FILTER_PILLS;

  return (
    <div
      className={`bg-white ${
        dense ? 'border-0 p-0 space-y-2.5' : 'border border-[#E2E6EA] rounded-md p-4 sm:p-5 space-y-4'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className={`font-bold text-[#282B3E] ${dense ? 'text-sm leading-tight' : 'text-base'}`}>
            {copy.advisorOverview.priorityQueueTitle}
          </h2>
          <p className="text-[11px] text-[#5B6172] truncate">
            {copy.advisorOverview.priorityQueueSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.advisorOverview.searchPlaceholder}
            aria-label="Search prioritized clients"
            className="min-h-[34px] w-48 sm:w-56 rounded border border-[#E2E6EA] px-2.5 py-1 text-xs focus:outline-none focus:border-[#00A758]"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'score' | 'opportunity' | 'intent')}
            aria-label="Sort client queue"
            className="min-h-[34px] rounded border border-[#E2E6EA] px-2.5 py-1 text-xs font-semibold text-[#282B3E] bg-white"
          >
            <option value="score">{copy.advisorOverview.sortScore}</option>
            <option value="opportunity">{copy.advisorOverview.sortOpportunity}</option>
            <option value="intent">{copy.advisorOverview.sortIntent}</option>
          </select>
        </div>
      </div>

      {/* Primary High-Signal Lenses (Includes Prominent MPF Consent Needed Pill) */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter clients by opportunity trigger">
        {visiblePills.map((pillId) => {
          const count = counts[pillId] ?? 0;
          const active = activeFilter === pillId;
          const isMpfPill = pillId === 'mpf_consent_needed';
          return (
            <button
              key={pillId}
              type="button"
              onClick={() => setActiveFilter(pillId)}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#282B3E] text-white border-[#282B3E]'
                  : isMpfPill && count > 0
                  ? 'bg-[#FFF8EE] text-[#9A5B00] border-[#F3D8B0] hover:border-[#E89B2D]'
                  : 'bg-[#F5F7F8] text-[#282B3E] border-[#E2E6EA] hover:border-[#00A758]'
              }`}
            >
              {copy.advisorOverview.filterPills[pillId]}{' '}
              <span
                className={`ml-0.5 tabular-nums ${
                  active ? 'text-[#06C7BA]' : isMpfPill && count > 0 ? 'text-[#9A5B00]' : 'text-[#5B6172]'
                }`}
              >
                ({count})
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowMoreFilters((v) => !v)}
          className="min-h-[30px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-[#5B6172] hover:text-[#282B3E] border border-dashed border-[#D4DAE2] bg-white cursor-pointer"
        >
          {showMoreFilters || secondaryActive ? 'Fewer filters ▲' : 'More filters (+4) ▼'}
        </button>
      </div>

      {/* Full-Width Prioritization Table */}
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-0 text-xs border-collapse table-auto">
          <thead>
            <tr className="border-b border-[#E2E6EA] text-left text-[10px] uppercase tracking-wider text-[#5B6172]">
              <th className="py-2 pr-3 font-bold">{copy.advisorOverview.colClient}</th>
              <th className="py-2 px-3 font-bold whitespace-nowrap">{copy.advisorOverview.colScore}</th>
              <th className="py-2 px-3 font-bold">{copy.advisorOverview.colTrigger}</th>
              <th className="py-2 px-3 font-bold whitespace-nowrap">{copy.advisorOverview.colReadiness}</th>
              <th className="py-2 pl-3 font-bold text-right whitespace-nowrap">{copy.advisorOverview.colAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F5]">
            {visibleRows.map((c) => {
              const isSelected = c.id === selectedClientId;
              const needsMpfConsent = c.priority.filterTags.includes('mpf_consent_needed');
              const scoreColor =
                c.priority.score >= 82
                  ? 'bg-[#00A758] text-white'
                  : c.priority.score >= 65
                  ? 'bg-[#282B3E] text-white'
                  : 'bg-[#F5F7F8] text-[#282B3E] border border-[#D4DAE2]';

              return (
                <tr
                  key={c.id}
                  className={`hover:bg-[#F5F7F8]/80 transition-colors ${
                    isSelected ? 'bg-[#E9F7F0]/40' : ''
                  }`}
                >
                  <td className="py-2 pr-3 align-middle">
                    <button
                      type="button"
                      onClick={() => onOpenClient(c.id, 'review')}
                      className="text-left font-bold text-[#282B3E] hover:text-[#007A40] leading-tight cursor-pointer"
                    >
                      {c.full_name} <span className="font-normal text-[#5B6172]">({c.age})</span>
                    </button>
                    <div className="text-[10px] text-[#5B6172] truncate max-w-[200px]">
                      {c.occupation || c.cohort}
                    </div>
                  </td>

                  <td className="py-2 px-3 align-middle whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded font-bold tabular-nums text-xs ${scoreColor}`}>
                        {c.priority.score}
                      </span>
                      <span className="text-[10px] font-semibold text-[#5B6172]">{c.priority.tier}</span>
                    </div>
                  </td>

                  <td className="py-2 px-3 align-middle">
                    <div className="font-bold text-[#282B3E] leading-tight">{humanizeDisplayCopy(c.priority.primaryTrigger)}</div>
                    <div className="text-[11px] font-semibold text-[#007A40] tabular-nums mt-0.5">
                      {c.priority.opportunityLabel}: {formatHkdCompact(c.priority.opportunityValueHkd)}
                    </div>
                  </td>

                  <td className="py-2 px-3 align-middle whitespace-nowrap">
                    <span
                      title={c.priority.readinessStatus}
                      className={`inline-block rounded-full text-[10px] font-bold uppercase px-2.5 py-0.5 border ${
                        c.priority.isReadyToClose
                          ? 'bg-[#F2F7F4] text-[#007A40] border-[#CFE8DA]'
                          : 'bg-[#FFF8EE] text-[#9A5B00] border-[#F3D8B0]'
                      }`}
                    >
                      {compactReadinessLabel(c.priority)}
                    </span>
                  </td>

                  <td className="py-2 pl-3 pr-1 align-middle text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5 shrink-0">
                      {needsMpfConsent ? (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, 'review')}
                          className="min-h-[30px] px-2.5 py-1 rounded bg-[#282B3E] hover:bg-[#191B28] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Request MPF
                        </button>
                      ) : c.priority.filterTags.includes('zero_protection') ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenClient(c.id, 'xray')}
                            className="min-h-[30px] px-2.5 py-1 rounded bg-[#282B3E] hover:bg-[#191B28] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Policy X-Ray
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenClient(c.id, 'review')}
                            className="min-h-[30px] px-2.5 py-1 rounded border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Open
                          </button>
                        </>
                      ) : c.priority.isReadyToClose ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenClient(c.id, 'builder')}
                            className="min-h-[30px] px-2.5 py-1 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Model Plan
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenClient(c.id, 'review')}
                            className="min-h-[30px] px-2.5 py-1 rounded border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Open
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, 'review')}
                          className="min-h-[30px] px-2.5 py-1 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Review
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Top-8 Focus Toggle Footer */}
      {filtered.length > defaultFocusLimit && activeFilter === 'all' && search.trim().length === 0 ? (
        <div className="flex items-center justify-between pt-2 border-t border-[#F0F2F5] text-xs">
          <span className="text-[#5B6172] tabular-nums">
            Showing {visibleRows.length} of {filtered.length} clients (sorted by priority)
          </span>
          <button
            type="button"
            onClick={() => setShowAllRows((v) => !v)}
            className="min-h-[32px] px-3 py-1 rounded font-semibold border border-[#D4DAE2] bg-[#F5F7F8] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
          >
            {showAllRows
              ? `Show Top ${defaultFocusLimit} Focus`
              : `Show all ${filtered.length} clients`}
          </button>
        </div>
      ) : null}
    </div>
  );
}

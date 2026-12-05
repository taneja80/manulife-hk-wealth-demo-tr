'use client';

import React, { useMemo, useState } from 'react';
import type { ClosingPriorityAssessment, PriorityFilterTag } from '@/lib/quant/priorityScore';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';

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
  /** Controlled filter from Today's insights / external CTAs */
  activeFilter?: 'all' | PriorityFilterTag;
  onActiveFilterChange?: (filter: 'all' | PriorityFilterTag) => void;
  /** Boardroom density — keeps top 5 clients above the fold at 1440×900 */
  dense?: boolean;
}

const FILTER_PILL_IDS: Array<'all' | PriorityFilterTag> = [
  'all',
  'ready_to_close',
  'maturing_policy',
  'premium_step_up',
  'pre_retirement',
  'zero_protection',
  'underwater',
  'ilp_concentration',
  'risk_expired',
  'warm_handoff',
];

export function PriorityQueueTable({
  clients,
  selectedClientId,
  onOpenClient,
  activeFilter: controlledFilter,
  onActiveFilterChange,
  dense = false,
}: PriorityQueueTableProps) {
  const { copy } = useHkLocale();
  const [internalFilter, setInternalFilter] = useState<'all' | PriorityFilterTag>('all');
  const activeFilter = controlledFilter ?? internalFilter;
  const setActiveFilter = (next: 'all' | PriorityFilterTag) => {
    setInternalFilter(next);
    onActiveFilterChange?.(next);
  };
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'score' | 'opportunity' | 'intent'>('score');

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: clients.length };
    for (const id of FILTER_PILL_IDS) {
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

  return (
    <div
      className={`bg-white ${dense ? 'border-0 p-0 space-y-2' : 'border border-[#E2E6EA] p-4 sm:p-5 space-y-4'}`}
    >
      <div
        className={`flex flex-col xl:flex-row xl:items-center justify-between ${
          dense ? 'gap-1.5' : 'gap-3'
        }`}
      >
        <div className="min-w-0">
          <h2 className={`font-bold text-[#282B3E] ${dense ? 'text-sm leading-tight' : 'text-base'}`}>
            {copy.advisorOverview.priorityQueueTitle}
          </h2>
          {!dense ? (
            <p className="text-xs text-[#5B6172]">{copy.advisorOverview.priorityQueueSub}</p>
          ) : (
            <p className="text-[10px] text-[#5B6172] truncate">{copy.advisorOverview.priorityQueueSub}</p>
          )}
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.advisorOverview.searchPlaceholder}
            aria-label="Search prioritized clients"
            className={`${
              dense ? 'min-h-[30px] w-44' : 'min-h-[40px] w-full sm:w-56'
            } border border-[#E2E6EA] px-2.5 py-1 text-xs focus:outline-none focus:border-[#00A758]`}
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'score' | 'opportunity' | 'intent')}
            aria-label="Sort client queue"
            className={`${
              dense ? 'min-h-[30px]' : 'min-h-[40px]'
            } border border-[#E2E6EA] px-2 py-1 text-xs font-semibold text-[#282B3E] bg-white`}
          >
            <option value="score">{copy.advisorOverview.sortScore}</option>
            <option value="opportunity">{copy.advisorOverview.sortOpportunity}</option>
            <option value="intent">{copy.advisorOverview.sortIntent}</option>
          </select>
        </div>
      </div>

      {/* 1-Click Actionable Filter Pills — single scroll row in dense mode */}
      <div
        className={`${
          dense ? 'flex flex-nowrap gap-1 overflow-x-auto pb-0.5' : 'flex flex-wrap gap-1.5'
        }`}
        role="group"
        aria-label="Filter clients by opportunity trigger"
      >
        {FILTER_PILL_IDS.map((pillId) => {
          const count = counts[pillId] ?? 0;
          const active = activeFilter === pillId;
          return (
            <button
              key={pillId}
              type="button"
              onClick={() => setActiveFilter(pillId)}
              className={`shrink-0 ${
                dense ? 'min-h-[28px] px-2 py-0.5 text-[10px]' : 'min-h-[34px] px-2.5 py-1 text-[11px]'
              } font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#282B3E] text-white border-[#282B3E]'
                  : 'bg-[#F5F7F8] text-[#282B3E] border-[#E2E6EA] hover:border-[#00A758]'
              }`}
            >
              {copy.advisorOverview.filterPills[pillId]}{' '}
              <span className={`ml-0.5 tabular-nums ${active ? 'text-[#06C7BA]' : 'text-[#5B6172]'}`}>
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Prioritization Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E2E6EA] text-left text-[10px] uppercase tracking-wider text-[#5B6172]">
              <th className={`${dense ? 'py-1.5' : 'py-2.5'} pr-3 font-bold`}>
                {copy.advisorOverview.colClient}
              </th>
              <th className={`${dense ? 'py-1.5' : 'py-2.5'} px-3 font-bold`}>
                {copy.advisorOverview.colScore}
              </th>
              <th className={`${dense ? 'py-1.5' : 'py-2.5'} px-3 font-bold`}>
                {copy.advisorOverview.colTrigger}
              </th>
              <th className={`${dense ? 'py-1.5' : 'py-2.5'} px-3 font-bold`}>
                {copy.advisorOverview.colReadiness}
              </th>
              <th className={`${dense ? 'py-1.5' : 'py-2.5'} pl-3 font-bold text-right`}>
                {copy.advisorOverview.colAction}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F5]">
            {filtered.map((c) => {
              const isSelected = c.id === selectedClientId;
              const scoreColor =
                c.priority.score >= 82
                  ? 'bg-[#00A758] text-white'
                  : c.priority.score >= 65
                  ? 'bg-[#282B3E] text-white'
                  : 'bg-[#F5F7F8] text-[#282B3E] border border-[#D4DAE2]';
              const cellPy = dense ? 'py-1.5' : 'py-3';

              return (
                <tr
                  key={c.id}
                  className={`hover:bg-[#F5F7F8]/80 transition-colors ${
                    isSelected ? 'bg-[#E9F7F0]/40' : ''
                  }`}
                >
                  <td className={`${cellPy} pr-3 align-middle`}>
                    <div className="font-bold text-[#282B3E] leading-tight">
                      {c.full_name} <span className="font-normal text-[#5B6172]">({c.age})</span>
                    </div>
                    {!dense ? (
                      <div className="text-[11px] text-[#5B6172] truncate max-w-[200px]">
                        {c.occupation || c.cohort}
                      </div>
                    ) : null}
                  </td>

                  <td className={`${cellPy} px-3 align-middle`}>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 font-bold tabular-nums text-xs ${scoreColor}`}>
                        {c.priority.score}
                      </span>
                      <span className="text-[10px] font-semibold text-[#5B6172]">{c.priority.tier}</span>
                    </div>
                    {!dense ? (
                      <div className="w-20 h-1.5 bg-[#EBEEF2] mt-1.5 overflow-hidden">
                        <div
                          className="h-full bg-[#00A758]"
                          style={{ width: `${c.priority.score}%` }}
                        />
                      </div>
                    ) : null}
                  </td>

                  <td className={`${cellPy} px-3 align-middle`}>
                    <div className="font-bold text-[#282B3E] leading-tight">{c.priority.primaryTrigger}</div>
                    {!dense ? (
                      <div className="text-[11px] text-[#5B6172] mt-0.5">{c.priority.secondaryReason}</div>
                    ) : null}
                    <div
                      className={`font-semibold text-[#007A40] tabular-nums ${
                        dense ? 'text-[10px]' : 'text-[11px] mt-0.5'
                      }`}
                    >
                      {c.priority.opportunityLabel}: {formatHkdCompact(c.priority.opportunityValueHkd)}
                    </div>
                  </td>

                  <td className={`${cellPy} px-3 align-middle`}>
                    <span
                      className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 border ${
                        c.priority.isReadyToClose
                          ? 'bg-[#E9F7F0] text-[#007A40] border-[#BFE8D3]'
                          : 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                      }`}
                    >
                      {c.priority.readinessStatus}
                    </span>
                  </td>

                  <td className={`${cellPy} pl-3 align-middle text-right`}>
                    <div className="inline-flex flex-nowrap justify-end gap-1">
                      {c.priority.filterTags.includes('zero_protection') ? (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, 'xray')}
                          className={`${
                            dense ? 'min-h-[28px] px-2 py-0.5' : 'min-h-[34px] px-2.5 py-1'
                          } bg-[#282B3E] hover:bg-[#191B28] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap`}
                        >
                          Policy X-Ray
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, c.priority.isReadyToClose ? 'builder' : 'review')}
                          className={`${
                            dense ? 'min-h-[28px] px-2 py-0.5' : 'min-h-[34px] px-2.5 py-1'
                          } bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap`}
                        >
                          {c.priority.isReadyToClose ? 'Fast-Track' : 'Unblock'}
                        </button>
                      )}
                      {!dense ? (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, 'review')}
                          className="min-h-[34px] px-2.5 py-1 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-[11px] font-semibold cursor-pointer"
                        >
                          Open →
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

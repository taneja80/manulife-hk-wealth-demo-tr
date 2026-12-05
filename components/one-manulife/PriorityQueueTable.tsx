'use client';

import React, { useMemo, useState } from 'react';
import type { ClosingPriorityAssessment, PriorityFilterTag } from '@/lib/quant/priorityScore';
import { formatHkdCompact } from '@/lib/types/one-manulife';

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
}

const FILTER_PILLS: Array<{ id: 'all' | PriorityFilterTag; label: string }> = [
  { id: 'all', label: 'All Clients' },
  { id: 'ready_to_close', label: 'Ready to Close' },
  { id: 'maturing_policy', label: 'Maturing Policy (<60d)' },
  { id: 'premium_step_up', label: 'Premium Step-Up' },
  { id: 'pre_retirement', label: 'Pre-Retirement' },
  { id: 'zero_protection', label: 'Zero Protection' },
  { id: 'underwater', label: 'Underwater (>10%)' },
  { id: 'ilp_concentration', label: 'ILP Concentrated' },
  { id: 'risk_expired', label: 'Risk Expired' },
];

export function PriorityQueueTable({
  clients,
  selectedClientId,
  onOpenClient,
  activeFilter: controlledFilter,
  onActiveFilterChange,
}: PriorityQueueTableProps) {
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
    for (const pill of FILTER_PILLS) {
      if (pill.id === 'all') continue;
      map[pill.id] = clients.filter((c) => c.priority.filterTags.includes(pill.id as PriorityFilterTag)).length;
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
    <div className="bg-white border border-[#E2E6EA] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#282B3E]">
            Closing-Velocity Client Prioritisation Queue
          </h2>
          <p className="text-xs text-[#5B6172]">
            Ranked deterministically by event urgency, opportunity size, digital intent &amp; close readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, trigger, case ID..."
            aria-label="Search prioritized clients"
            className="min-h-[40px] w-full sm:w-56 border border-[#E2E6EA] px-3 py-1.5 text-xs focus:outline-none focus:border-[#00A758]"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'score' | 'opportunity' | 'intent')}
            aria-label="Sort client queue"
            className="min-h-[40px] border border-[#E2E6EA] px-2.5 py-1.5 text-xs font-semibold text-[#282B3E] bg-white"
          >
            <option value="score">Sort: Closing Score</option>
            <option value="opportunity">Sort: Opportunity HK$</option>
            <option value="intent">Sort: Digital Intent</option>
          </select>
        </div>
      </div>

      {/* 1-Click Actionable Filter Pills */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter clients by opportunity trigger">
        {FILTER_PILLS.map((pill) => {
          const count = counts[pill.id] ?? 0;
          const active = activeFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveFilter(pill.id)}
              className={`min-h-[34px] px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#282B3E] text-white border-[#282B3E]'
                  : 'bg-[#F5F7F8] text-[#282B3E] border-[#E2E6EA] hover:border-[#00A758]'
              }`}
            >
              {pill.label}{' '}
              <span className={`ml-1 tabular-nums ${active ? 'text-[#06C7BA]' : 'text-[#5B6172]'}`}>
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
              <th className="py-2.5 pr-3 font-bold">Client</th>
              <th className="py-2.5 px-3 font-bold">Closing Score</th>
              <th className="py-2.5 px-3 font-bold">Key Trigger &amp; Opportunity</th>
              <th className="py-2.5 px-3 font-bold">Readiness</th>
              <th className="py-2.5 pl-3 font-bold text-right">Fast Action</th>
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

              return (
                <tr
                  key={c.id}
                  className={`hover:bg-[#F5F7F8]/80 transition-colors ${
                    isSelected ? 'bg-[#E9F7F0]/40' : ''
                  }`}
                >
                  <td className="py-3 pr-3 align-top">
                    <div className="font-bold text-[#282B3E]">
                      {c.full_name} <span className="font-normal text-[#5B6172]">({c.age})</span>
                    </div>
                    <div className="text-[11px] text-[#5B6172] truncate max-w-[200px]">
                      {c.occupation || c.cohort}
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 font-bold tabular-nums text-xs ${scoreColor}`}>
                        {c.priority.score}
                      </span>
                      <span className="text-[10px] font-semibold text-[#5B6172]">{c.priority.tier}</span>
                    </div>
                    <div className="w-20 h-1.5 bg-[#EBEEF2] mt-1.5 overflow-hidden">
                      <div
                        className="h-full bg-[#00A758]"
                        style={{ width: `${c.priority.score}%` }}
                      />
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top">
                    <div className="font-bold text-[#282B3E]">{c.priority.primaryTrigger}</div>
                    <div className="text-[11px] text-[#5B6172] mt-0.5">{c.priority.secondaryReason}</div>
                    <div className="text-[11px] font-semibold text-[#007A40] tabular-nums mt-0.5">
                      {c.priority.opportunityLabel}: {formatHkdCompact(c.priority.opportunityValueHkd)}
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top">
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

                  <td className="py-3 pl-3 align-top text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {c.priority.filterTags.includes('zero_protection') ? (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, 'xray')}
                          className="min-h-[34px] px-2.5 py-1 bg-[#282B3E] hover:bg-[#191B28] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Policy X-Ray
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenClient(c.id, c.priority.isReadyToClose ? 'builder' : 'review')}
                          className="min-h-[34px] px-2.5 py-1 bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {c.priority.isReadyToClose ? 'Fast-Track' : 'Unblock'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenClient(c.id, 'review')}
                        className="min-h-[34px] px-2.5 py-1 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-[11px] font-semibold cursor-pointer"
                      >
                        Open →
                      </button>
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

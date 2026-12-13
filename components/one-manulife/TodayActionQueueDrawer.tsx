'use client';

import React from 'react';
import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { resolveQueueRowAction } from '@/lib/ui/nextBestAction';

export interface TodayQueueClientRow {
  id: string;
  full_name: string;
  age: number;
  caseNumber?: string | null;
  priority: ClosingPriorityAssessment;
}

interface TodayActionQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  clients: TodayQueueClientRow[];
  onOpenClientAndAct: (clientId: string, actionKind: 'builder' | 'xray' | 'review') => void;
}

export function TodayActionQueueDrawer({
  open,
  onClose,
  clients,
  onOpenClientAndAct,
}: TodayActionQueueDrawerProps) {
  if (!open) return null;

  const sorted = [...clients].sort((a, b) => b.priority.score - a.priority.score);
  const immediate = sorted.filter((c) => c.priority.isReadyToClose && c.priority.score >= 75);
  const blockers = sorted.filter((c) => !c.priority.isReadyToClose);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Today's Closing Action Queue"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#E2E6EA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#282B3E] text-white p-4 border-b-4 border-b-[#00A758] flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              Today&apos;s Closes · Insight to Action
            </div>
            <h2 className="text-base font-bold mt-0.5">
              Fastest-to-Close Opportunities ({immediate.length} Ready Today)
            </h2>
            <p className="text-[11px] text-[#D7DCE6] mt-0.5">
              One clear next click per client — ranked by urgency, opportunity value &amp; readiness.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Today Queue"
            className="min-h-[38px] min-w-[38px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 bg-[#FAFBFD]">
          {/* Section 1: Ready to Close Today */}
          <div className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#007A40]">
              1. Ready Today — Zero Blockers ({immediate.length})
            </h3>
            {immediate.map((c) => {
              const rowAction = resolveQueueRowAction(c.priority);
              return (
                <div
                  key={c.id}
                  className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] rounded-md p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#282B3E]">
                        {c.full_name} ({c.age})
                        {c.caseNumber ? (
                          <span className="ml-2 text-[10px] font-mono text-[#5B6172]">{c.caseNumber}</span>
                        ) : null}
                      </div>
                      <div className="text-xs font-semibold text-[#007A40] mt-0.5">
                        {c.priority.primaryTrigger}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#F2F7F4] text-[#007A40] border border-[#CFE8DA] text-[11px] font-bold tabular-nums">
                      Score {c.priority.score}
                    </span>
                  </div>
                  <p className="text-xs text-[#5B6172]">{rowAction.whyLine}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-bold text-[#282B3E] tabular-nums">
                      {c.priority.opportunityLabel}: {formatHkdCompact(c.priority.opportunityValueHkd)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenClientAndAct(c.id, rowAction.targetSection);
                      }}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                        rowAction.tone === 'green'
                          ? 'bg-[#00A758] hover:bg-[#008F4B] text-white'
                          : 'bg-[#282B3E] hover:bg-[#191B28] text-white'
                      }`}
                    >
                      {rowAction.label} →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Section 2: 1-Step Unblock (Risk Renewal / MPF Consent) */}
          {blockers.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#9A5B00]">
                2. 1-Click Unblock Before Proposal ({blockers.length})
              </h3>
              {blockers.slice(0, 6).map((c) => {
                const rowAction = resolveQueueRowAction(c.priority);
                return (
                  <div
                    key={c.id}
                    className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#E89B2D] rounded-md p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#282B3E]">
                        {c.full_name} ({c.age})
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF8EE] text-[#9A5B00] border border-[#F3D8B0]">
                        {c.priority.readinessStatus}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#282B3E]">{c.priority.primaryTrigger}</div>
                    <div className="text-[11px] text-[#5B6172]">{rowAction.whyLine}</div>
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenClientAndAct(c.id, rowAction.targetSection);
                        }}
                        className="min-h-[36px] px-3.5 py-1 rounded bg-[#282B3E] hover:bg-[#191B28] text-white text-xs font-semibold cursor-pointer"
                      >
                        {rowAction.label} →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

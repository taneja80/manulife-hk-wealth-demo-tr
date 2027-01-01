'use client';

import React, { useEffect } from 'react';
import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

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
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sorted = [...clients].sort((a, b) => b.priority.score - a.priority.score);
  const immediate = sorted.filter((c) => c.priority.isReadyToClose && c.priority.score >= 75);
  const blockers = sorted.filter((c) => !c.priority.isReadyToClose);

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/40 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Today's Priority Action Queue"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#E2E6EA] shadow-2xl">
        <div className="bg-[#282B3E] text-white p-4 border-b-4 border-b-[#00A758] flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              Today&apos;s Priority Queue · Actionable Reviews
            </div>
            <h2 className="text-base font-bold mt-0.5">
              Actionable Reviews ({immediate.length} Ready Today)
            </h2>
            <p className="text-[11px] text-[#D7DCE6] mt-0.5">
              Ranked by maturity/step-up urgency, opportunity size, and zero compliance blockers.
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
              1. Ready to Close Today — Zero Suitability Blockers ({immediate.length})
            </h3>
            {immediate.map((c) => {
              const target: 'builder' | 'xray' | 'review' = c.priority.filterTags.includes('zero_protection')
                ? 'xray'
                : 'builder';
              return (
                <div
                  key={c.id}
                  className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] p-3.5 space-y-2"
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
                        {humanizeDisplayCopy(c.priority.primaryTrigger)}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3] text-xs font-bold tabular-nums">
                      Score {c.priority.score}
                    </span>
                  </div>
                  <p className="text-xs text-[#5B6172]">{humanizeDisplayCopy(c.priority.secondaryReason)}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-bold text-[#282B3E] tabular-nums">
                      {c.priority.opportunityLabel}: {formatHkdCompact(c.priority.opportunityValueHkd)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenClientAndAct(c.id, target);
                      }}
                      className="min-h-[38px] px-3 py-1.5 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Open &amp; Act →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Section 2: 1-Step Unblock (Risk Renewal / Consent Needed) */}
          {blockers.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#9A5B00]">
                2. Quick Unblock Needed Before Proposal ({blockers.length})
              </h3>
              {blockers.slice(0, 6).map((c) => (
                <div
                  key={c.id}
                  className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#E89B2D] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#282B3E]">
                      {c.full_name} ({c.age})
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
                      {c.priority.readinessStatus}
                    </span>
                  </div>
                  <div className="text-xs text-[#5B6172]">{humanizeDisplayCopy(c.priority.primaryTrigger)}</div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenClientAndAct(c.id, 'review');
                      }}
                      className="min-h-[36px] px-3 py-1 border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white text-xs font-semibold cursor-pointer"
                    >
                      Unblock &amp; Review →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

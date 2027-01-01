'use client';

import React, { useEffect, useState } from 'react';
import type { DemoSurface } from '@/lib/types/one-manulife';
import { VerbatimTalkingPointsCard } from './VerbatimTalkingPointsCard';
import { AdvisorNotesMemoryPanel } from './AdvisorNotesMemoryPanel';

interface AdvisorCoachAndNotesDockProps {
  open: boolean;
  initialTab?: 'pitch' | 'notes';
  onClose: () => void;
  clientId: string;
  clientName: string;
  surface: DemoSurface;
  failSafeMode?: boolean;
  notesRefreshKey: number;
  onNotesMutated: (activeCount?: number) => void;
  onCustomizeAndSend: (prefill: {
    coverNote: string;
    whatsappDraft: string;
    emailBody: string;
  }) => void;
}

/**
 * Right-hand slide-over dock keeping AI Talking Points (for guided phone/F2F delivery)
 * and Persistent Advisor Notes (with shorthand structuring & Medical-PHI auto-blocking)
 * 1 click away alongside ANY active diagnostic or proposal tab — zero vertical scrolling.
 * Strictly advisor-only (never renders on client or co_browse surfaces).
 */
export function AdvisorCoachAndNotesDock({
  open,
  initialTab = 'pitch',
  onClose,
  clientId,
  clientName,
  surface,
  failSafeMode = false,
  notesRefreshKey,
  onNotesMutated,
  onCustomizeAndSend,
}: AdvisorCoachAndNotesDockProps) {
  const [activeTab, setActiveTab] = useState<'pitch' | 'notes'>(initialTab);

  useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || surface !== 'advisor') return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/35 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Advisor Call Pitch and Discussion Notes Dock"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl bg-[#F5F7F8] h-full flex flex-col border-l border-[#E2E6EA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dock Header */}
        <div className="bg-[#282B3E] text-white px-5 py-3.5 border-b-4 border-b-[#00A758] flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
              Advisor Assist · Private to Advisor Workspace
            </div>
            <h2 className="text-sm sm:text-base font-bold mt-0.5">
              Call Prep &amp; Client Meeting Notes — {clientName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Call Prep and Notes Dock"
            className="min-h-[38px] min-w-[38px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Clean 2-Tab Switcher */}
        <div className="bg-white border-b border-[#E2E6EA] px-5 pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pitch')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'pitch'
                ? 'border-b-[#00A758] text-[#007A40]'
                : 'border-b-transparent text-[#5B6172] hover:text-[#282B3E]'
            }`}
          >
            Conversation Guide &amp; Objections
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`min-h-[40px] px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'notes'
                ? 'border-b-[#00A758] text-[#007A40]'
                : 'border-b-transparent text-[#5B6172] hover:text-[#282B3E]'
            }`}
          >
            Client Meeting Notes
          </button>
        </div>

        {/* Dock Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {activeTab === 'pitch' ? (
            <VerbatimTalkingPointsCard
              clientId={clientId}
              clientName={clientName}
              surface="advisor"
              failSafeMode={failSafeMode}
              notesRefreshKey={notesRefreshKey}
              onCustomizeAndSend={(prefill) => {
                onClose();
                onCustomizeAndSend(prefill);
              }}
            />
          ) : (
            <AdvisorNotesMemoryPanel
              clientId={clientId}
              clientName={clientName}
              surface="advisor"
              failSafeMode={failSafeMode}
              onNotesMutated={(count) => onNotesMutated(count)}
            />
          )}
        </div>
      </aside>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useHkLocale } from './LanguageAndA11yProvider';
import { emitCaseSync } from './EpistemicPrimitives';
import { LoadingSkeletonCard } from './UiPolishPrimitives';
import { queueClientSectionOpen } from '@/lib/open-client-section';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface AdvisorCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  clientId: string;
  clientName: string;
  caseId?: string | null;
  failSafeMode?: boolean;
}

interface ChatEntry {
  id: string;
  role: 'advisor' | 'copilot';
  text: string;
  mode?: string;
  refused?: boolean;
  citations?: string[];
  guardrails?: string[];
  memoryNotesUsedCount?: number;
}

export function AdvisorCopilotDrawer({
  open,
  onClose,
  clientId,
  clientName,
  caseId,
  failSafeMode = false,
}: AdvisorCopilotDrawerProps) {
  const router = useRouter();
  const { locale, copy } = useHkLocale();
  const [scope, setScope] = useState<'client' | 'book' | 'knowledge'>('client');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([]);

  if (!open) return null;

  const demoChips =
    scope === 'client'
      ? [
          {
            label: `Prep ${clientName.split(' ')[0]}'s meeting (3 bullets)`,
            q: `Prep me for ${clientName}'s annual review in 3 crisp bullets — what changed and what is blocking a switch?`,
            isProof: false,
          },
          {
            label: 'HK Tax: TVC + VHIS check',
            q: `Run ${clientName}'s Hong Kong tax optimization if they add HK$60,000 TVC alongside existing VHIS.`,
            isProof: false,
          },
          {
            label: 'Health claim details? (Privacy Proof)',
            q: `What is ${clientName}'s recent health claim diagnosis and hospital bill for?`,
            isProof: true,
          },
          {
            label: 'Check MPF fund fees (Consent Proof)',
            q: `Analyze ${clientName}'s MPF accounts and compare fees against Manulife MPF Core Accumulation Fund.`,
            isProof: true,
          },
        ]
      : scope === 'book'
      ? [
          {
            label: 'Suitability overdue across 20-client book',
            q: 'Which clients across my 20-client book have expired risk profiles or >50% HK/China concentration?',
            isProof: false,
          },
          {
            label: 'MPF sharing opportunities',
            q: 'Which clients have unshared MPF accounts where I should send a purpose-based sharing request?',
            isProof: false,
          },
        ]
      : [
          {
            label: 'Compare DIS vs Retirement Income MPF',
            q: 'Compare Manulife MPF Core Accumulation Fund vs Manulife MPF Retirement Income Fund and China Value Fund.',
            isProof: false,
          },
          {
            label: 'Apollo PLP vs MI Plus 2 ILAS rules',
            q: 'Summarize key Hong Kong differences between Apollo Protection Linked Plan and Manulife Investment Plus 2.',
            isProof: false,
          },
        ];

  function jumpToWorkspace(target: 'presentation' | 'builder' | 'review') {
    if (!clientId) return;
    onClose();
    if (target === 'presentation') {
      router.push(`/advisor/clients/${clientId}/co-browse`);
      return;
    }
    queueClientSectionOpen(clientId, target);
    router.push(`/advisor/clients/${clientId}`);
  }

  async function askQuestion(qText: string) {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;
    setSavedNotice(null);
    const userMsg: ChatEntry = { id: `u-${Date.now()}`, role: 'advisor', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/advisor-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          question: trimmed,
          scope,
          clientId,
          locale,
          failSafeMode,
        }),
      });
      const data = await res.json();
      const botMsg: ChatEntry = {
        id: `a-${Date.now()}`,
        role: 'copilot',
        text: data.answer || data.error || 'Unable to generate response.',
        mode: data.mode,
        refused: Boolean(data.refused),
        citations: Array.isArray(data.citations) ? data.citations : [],
        guardrails: Array.isArray(data.auditGuardrailsApplied) ? data.auditGuardrailsApplied : [],
        memoryNotesUsedCount:
          typeof data.memoryNotesUsedCount === 'number' ? data.memoryNotesUsedCount : 0,
      };
      setMessages((prev) => [...prev, botMsg]);
      void logDemoEvent('ai_copilot_queried', { scope, refused: botMsg.refused }, clientId);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'copilot', text: 'Connection error contacting Advisor Copilot.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function saveToPrivateNotes(text: string) {
    try {
      await fetch('/api/crm-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          action: 'create',
          client_id: clientId,
          channel: 'F2F Meeting',
          summary: text.slice(0, 480),
          note_category: 'Meeting Summary',
          pillar_tag: 'all',
          include_in_ai_memory: true,
        }),
      });
      setSavedNotice('Saved reviewed brief note to private advisor notes.');
      emitCaseSync(clientId, 'advisor_note_updated');
    } catch {
      setSavedNotice('Could not save note right now.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Advisor AI Copilot"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full flex flex-col border-l border-[#E2E6EA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Outcome-Focused Header (D7) */}
        <div className="bg-[#282B3E] text-white p-4 border-b-4 border-b-[#00A758] flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              Advisor Meeting Prep &amp; Policy Assistant
            </div>
            <h2 className="text-base font-bold mt-0.5">{copy.copilot.title}</h2>
            <p className="text-[11px] text-[#D7DCE6] mt-0.5">{copy.copilot.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Advisor Copilot"
            className="min-h-[40px] min-w-[40px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scope Selector */}
        <div className="p-3 bg-[#F5F7F8] border-b border-[#E2E6EA] flex flex-wrap gap-1.5">
          {(
            [
              { id: 'client', label: `${copy.copilot.scopeClient}: ${clientName}` },
              { id: 'book', label: copy.copilot.scopeBook },
              { id: 'knowledge', label: copy.copilot.scopeKnowledge },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className={`min-h-[36px] px-3 py-1 rounded text-xs font-semibold border cursor-pointer ${
                scope === s.id
                  ? 'bg-[#282B3E] text-white border-[#282B3E]'
                  : 'bg-white text-[#282B3E] border-[#D4DAE2] hover:border-[#00A758]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Compliance Strip */}
        <div className="px-4 py-2 bg-[#FFF8EE] border-b border-[#F3D8B0] text-[11px] text-[#7A4500] font-semibold">
          {copy.copilot.draftNotice}
        </div>

        {/* Quick Chips (Privacy/Consent Proof Chips Clearly Distinguished) */}
        <div className="p-3 border-b border-[#E2E6EA] flex flex-wrap gap-1.5">
          {demoChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => askQuestion(chip.q)}
              className={`text-[11px] px-2.5 py-1.5 rounded-full border font-medium cursor-pointer text-left transition-colors ${
                chip.isProof
                  ? 'bg-[#FFF8EE] hover:bg-[#FDEBD2] border-[#F3D8B0] text-[#7A4500]'
                  : 'bg-[#F8F9FB] hover:bg-[#F2F7F4] border-[#DCE2E8] hover:border-[#00A758] text-[#282B3E]'
              }`}
            >
              {chip.isProof ? 'Demo proof: ' : ''}
              {chip.label}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFBFD]">
          {messages.length === 0 ? (
            <div className="p-4 bg-white border border-[#E2E6EA] rounded-md text-xs text-[#5B6172] space-y-2">
              <div className="font-bold text-[#282B3E]">Prepare for your meeting in seconds:</div>
              <p>
                Ask in <strong>English, Traditional Chinese, or Cantonese</strong>. Every answer links directly into{' '}
                <strong>Presentation Mode</strong>, <strong>Proposal Builder</strong>, or <strong>Overview</strong> so
                prep flows straight into action.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`p-3.5 text-xs border rounded-md ${
                  m.role === 'advisor'
                    ? 'bg-[#282B3E] text-white border-[#282B3E] ml-8'
                    : m.refused
                    ? 'bg-[#FFF3F1] text-[#6E1E15] border-[#F3BFB8] border-l-4 border-l-[#C63D2F] mr-4'
                    : 'bg-white text-[#1E202B] border-[#E2E6EA] border-l-4 border-l-[#00A758] mr-4'
                }`}
              >
                {m.role === 'copilot' ? (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F5F7F8] text-[#282B3E] border border-[#D4DAE2]">
                        {m.refused ? 'GUARDRAIL REFUSAL' : 'ADVISOR DRAFT'}
                      </span>
                      {!m.refused && (m.memoryNotesUsedCount || 0) > 0 ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F2F7F4] border border-[#CFE8DA] text-[#007A40]">
                          Grounded in {m.memoryNotesUsedCount} Advisor Notes
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>

                {m.citations && m.citations.length > 0 ? (
                  <div className="mt-2.5 pt-2 border-t border-[#E8ECF0] flex flex-wrap gap-1">
                    {m.citations.map((c) => (
                      <span
                        key={c}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-[#F2F7F4] text-[#007A40] border border-[#CFE8DA]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* D7: Direct Workspace Action Deep-Links (No Dead-End Chat!) */}
                {m.role === 'copilot' && !m.refused ? (
                  <div className="mt-3 pt-2.5 border-t border-[#E8ECF0] space-y-2">
                    {clientId ? (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => jumpToWorkspace('presentation')}
                          className="min-h-[32px] px-2.5 py-1 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Start Presentation Mode ↗
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToWorkspace('builder')}
                          className="min-h-[32px] px-2.5 py-1 rounded bg-[#282B3E] hover:bg-[#191B28] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Open Proposal Builder
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToWorkspace('review')}
                          className="min-h-[32px] px-2.5 py-1 rounded border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] text-[11px] font-semibold cursor-pointer"
                        >
                          Unblock / Overview
                        </button>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => saveToPrivateNotes(m.text)}
                        className="text-[11px] font-semibold text-[#5B6172] hover:text-[#007A40] underline underline-offset-2 cursor-pointer"
                      >
                        {copy.copilot.saveNote}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(m.text);
                          setSavedNotice('Copied follow-up draft to clipboard for advisor review.');
                        }}
                        className="text-[11px] font-semibold text-[#5B6172] hover:text-[#282B3E] underline underline-offset-2 cursor-pointer"
                      >
                        {copy.copilot.copyFollowUp}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          )}
          {loading ? <LoadingSkeletonCard lines={3} label="Preparing advisor brief" /> : null}
          {savedNotice ? (
            <div
              role="status"
              className="p-2.5 rounded bg-[#F2F7F4] border border-[#CFE8DA] text-xs text-[#007A40] font-medium"
            >
              {savedNotice}
            </div>
          ) : null}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="p-3 bg-white border-t border-[#E2E6EA] flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={copy.copilot.placeholder}
            aria-label="Ask Advisor Copilot"
            className="flex-1 min-h-[42px] rounded border border-[#D4DAE2] px-3 py-2 text-xs text-[#1E202B] focus:outline-none focus:border-[#00A758]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-[42px] px-4 rounded bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            {copy.copilot.send}
          </button>
        </form>
      </div>
    </div>
  );
}

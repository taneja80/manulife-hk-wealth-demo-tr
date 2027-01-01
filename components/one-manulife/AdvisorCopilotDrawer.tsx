'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useHkLocale } from './LanguageAndA11yProvider';
import { emitCaseSync } from './EpistemicPrimitives';
import { extractFirstName } from '@/lib/format';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';
import { formatAiModeLabel, humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

export async function saveAdvisorReferenceNote(
  clientId: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = text.trim();
  if (!clientId || !trimmed) {
    return { ok: false, error: 'Missing client or note content.' };
  }
  try {
    const res = await fetch('/api/crm-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
      body: JSON.stringify({
        action: 'create',
        client_id: clientId,
        channel: 'Advisor Reference',
        note_category: 'Meeting Summary',
        pillar_tag: 'all',
        summary: trimmed,
        include_in_ai_memory: false,
      }),
    });
    if (!res.ok) {
      let message = 'Could not save private advisor note.';
      try {
        const payload = (await res.json()) as { error?: string };
        if (payload?.error) message = payload.error;
      } catch {
        // use default message
      }
      return { ok: false, error: message };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach private notes service right now.' };
  }
}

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
  failSafeMode = false,
}: AdvisorCopilotDrawerProps) {
  const { locale, copy } = useHkLocale();
  const [scope, setScope] = useState<'client' | 'book' | 'knowledge'>('client');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [savedNotice, setSavedNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const activeClientIdRef = useRef(clientId);
  activeClientIdRef.current = clientId;
  const querySeqRef = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);

  function resetConversation() {
    querySeqRef.current += 1;
    setLoading(false);
    setMessages([]);
    setInput('');
    setSavedNotice(null);
  }

  useEffect(() => {
    resetConversation();
  }, [clientId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
  }, [messages, loading, savedNotice, scope, open]);

  if (!open) return null;

  function selectScope(next: 'client' | 'book' | 'knowledge') {
    if (next === scope) return;
    setScope(next);
    resetConversation();
  }

  const clientScopeBlocked = scope === 'client' && !clientId;

  const demoChips =
    scope === 'client'
      ? [
          {
            label: `Prep ${extractFirstName(clientName)}'s meeting (3 bullets)`,
            q: `Prep me for ${clientName}'s annual review in 3 crisp bullets — what changed and what is blocking a switch?`,
          },
          {
            label: 'HK Tax: TVC + VHIS check',
            q: `Run ${clientName}'s Hong Kong tax optimization if they add HK$60,000 TVC alongside existing VHIS.`,
          },
          {
            label: 'Check medical claim coverage',
            q: `What is ${clientName}'s recent health claim diagnosis and hospital bill for?`,
          },
          {
            label: 'Review MPF fund fees',
            q: `Analyze ${clientName}'s MPF accounts and compare fees against Manulife MPF Core Accumulation Fund.`,
          },
        ]
      : scope === 'book'
      ? [
          {
            label: 'Expired risk profiles across book',
            q: 'Which clients across my 20-client book have expired risk profiles or >50% HK/China concentration?',
          },
          {
            label: 'Partial consent opportunities',
            q: 'Which clients have unshared pillars where I should send a value-exchange consent request?',
          },
        ]
      : [
          {
            label: 'Compare DIS vs Retirement Income MPF',
            q: 'Compare Manulife MPF Core Accumulation Fund vs Manulife MPF Retirement Income Fund and China Value Fund.',
          },
          {
            label: 'Apollo PLP vs MI Plus 2 ILAS rules',
            q: 'Summarize key Hong Kong differences between Apollo Protection Linked Plan and Manulife Investment Plus 2.',
          },
        ];

  async function askQuestion(qText: string, options?: { replaceConversation?: boolean }) {
    const trimmed = qText.trim();
    if (!trimmed) return;
    if (!options?.replaceConversation && loading) return;
    if (scope === 'client' && !clientId) {
      setSavedNotice({
        text: 'Client records are still loading. Try again once the selected client is ready.',
        isError: true,
      });
      return;
    }
    const requestClientId = clientId;
    const seq = ++querySeqRef.current;
    setSavedNotice(null);
    const userMsg: ChatEntry = { id: `u-${Date.now()}`, role: 'advisor', text: trimmed };
    setMessages((prev) => (options?.replaceConversation ? [userMsg] : [...prev, userMsg]));
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/advisor-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          question: trimmed,
          scope,
          clientId: requestClientId,
          locale,
          failSafeMode,
        }),
      });
      const data = await res.json();
      if (activeClientIdRef.current !== requestClientId || seq !== querySeqRef.current) return;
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
      void logDemoEvent('ai_copilot_queried', { scope, refused: botMsg.refused }, requestClientId);
    } catch {
      if (activeClientIdRef.current !== requestClientId || seq !== querySeqRef.current) return;
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'copilot', text: 'Connection error contacting Advisor Reference.' },
      ]);
    } finally {
      if (activeClientIdRef.current === requestClientId && seq === querySeqRef.current) {
        setLoading(false);
      }
    }
  }

  async function saveToPrivateNotes(text: string) {
    const requestClientId = clientId;
    const result = await saveAdvisorReferenceNote(requestClientId, text);
    if (activeClientIdRef.current !== requestClientId) return;
    if (!result.ok) {
      setSavedNotice({ text: result.error || 'Could not save note right now.', isError: true });
      return;
    }
    setSavedNotice({ text: 'Saved to private advisor notes.' });
    emitCaseSync(requestClientId, 'advisor_note_saved');
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/40 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Advisor Reference"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full flex flex-col border-l border-[#E2E6EA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#282B3E] text-white p-4 border-b-4 border-b-[#00A758] flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              One Manulife · Advisor Reference (Privacy Enforced)
            </div>
            <h2 className="text-base font-bold mt-0.5">{copy.copilot.title}</h2>
            <p className="text-[11px] text-[#D7DCE6] mt-0.5">{copy.copilot.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Advisor Reference"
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
              onClick={() => selectScope(s.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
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
        <div className="px-4 py-2 bg-[#FFF6EB] border-b border-[#F5D3A1] text-[11px] text-[#7A4500] font-semibold">
          {copy.copilot.draftNotice}
        </div>

        {/* Demo Quick Chips */}
        <div className="p-3 border-b border-[#E2E6EA] flex flex-wrap gap-1.5">
          {demoChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => askQuestion(chip.q, { replaceConversation: true })}
              disabled={clientScopeBlocked}
              className="text-[11px] px-2.5 py-1.5 bg-[#F5F7F8] hover:bg-[#E9F7F0] border border-[#D4DAE2] hover:border-[#00A758] text-[#282B3E] font-medium cursor-pointer text-left disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div ref={feedRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFBFD]">
          {messages.length === 0 ? (
            <div className="p-4 bg-white border border-[#E2E6EA] text-xs text-[#5B6172] space-y-2">
              <div className="font-bold text-[#282B3E]">
                {scope === 'book'
                  ? 'Ask about your 20-client book'
                  : scope === 'knowledge'
                    ? 'Ask about HK funds and product rules'
                    : `Ask about ${clientName}`}
              </div>
              <p>
                Ask in <strong>English, Traditional Chinese, or Cantonese</strong>. Responses use only
                client-shared records and enforce medical privacy and MPF consent rules automatically.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`p-3.5 text-xs border ${
                  m.role === 'advisor'
                    ? 'bg-[#282B3E] text-white border-[#282B3E] ml-8'
                    : m.refused
                    ? 'bg-[#FFF2F0] text-[#6E1E15] border-[#EC6453] border-l-4 border-l-[#C63D2F] mr-4'
                    : 'bg-white text-[#1E202B] border-[#E2E6EA] border-l-4 border-l-[#00A758] mr-4'
                }`}
              >
                {m.role === 'copilot' ? (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-[#F5F7F8] text-[#282B3E] border border-[#D4DAE2]">
                        {m.refused ? 'Privacy Boundary' : 'REFERENCE DRAFT · ADVISOR REVIEW'}
                      </span>
                      {!m.refused && (m.memoryNotesUsedCount || 0) > 0 ? (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-[#E9F7F0] border border-[#BFE8D3] text-[#007A40]">
                          Grounded in {m.memoryNotesUsedCount} Advisor Notes
                        </span>
                      ) : null}
                    </div>
                    {m.mode ? (
                      <span className="text-[10px] font-semibold text-[#5B6172]">
                        {formatAiModeLabel(m.mode)}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>

                {m.citations && m.citations.length > 0 ? (
                  <div className="mt-2.5 pt-2 border-t border-[#E2E6EA] flex flex-wrap gap-1">
                    {m.citations.map((c) => (
                      <span
                        key={c}
                        className="text-[10px] px-1.5 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]"
                      >
                        {humanizeDisplayCopy(c)}
                      </span>
                    ))}
                  </div>
                ) : null}

                {m.role === 'copilot' && !m.refused ? (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => saveToPrivateNotes(m.text)}
                      className="text-[11px] font-semibold px-2.5 py-1 border border-[#D4DAE2] bg-[#F5F7F8] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
                    >
                      {copy.copilot.saveNote}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (!navigator.clipboard?.writeText) {
                            throw new Error('Clipboard unavailable');
                          }
                          await navigator.clipboard.writeText(m.text);
                          setSavedNotice({ text: 'Copied follow-up draft to clipboard for advisor review.' });
                        } catch {
                          setSavedNotice({ text: 'Unable to copy to clipboard. Please copy the draft text manually.', isError: true });
                        }
                      }}
                      className="text-[11px] font-semibold px-2.5 py-1 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] cursor-pointer"
                    >
                      {copy.copilot.copyFollowUp}
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
          {loading ? (
            <div className="p-3 bg-white border border-[#E2E6EA] text-xs text-[#5B6172]">
              Reviewing shared records...
            </div>
          ) : null}
          {savedNotice ? (
            <div
              role={savedNotice.isError ? 'alert' : 'status'}
              className={`p-2.5 border text-xs font-medium ${
                savedNotice.isError
                  ? 'bg-[#FFF2F0] border-[#EC6453] text-[#C63D2F]'
                  : 'bg-[#E9F7F0] border-[#BFE8D3] text-[#007A40]'
              }`}
            >
              {savedNotice.text}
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
            aria-label="Ask Advisor Reference"
            className="flex-1 min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs text-[#1E202B] focus:outline-none focus:border-[#00A758]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim() || clientScopeBlocked}
            className="min-h-[44px] px-4 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            {copy.copilot.send}
          </button>
        </form>
      </div>
    </div>
  );
}

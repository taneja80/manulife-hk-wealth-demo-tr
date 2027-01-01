'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useHkLocale } from './LanguageAndA11yProvider';
import { emitCaseSync } from './EpistemicPrimitives';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';
import { humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

interface AskManulifePanelProps {
  clientId: string;
  clientName: string;
  caseId?: string | null;
  failSafeMode?: boolean;
  initialPrompt?: string | null;
  onInitialPromptConsumed?: () => void;
  onHandoffLogged?: () => Promise<void> | void;
}

interface ClientChatMessage {
  id: string;
  role: 'client' | 'assistant';
  text: string;
  citations?: string[];
  suggestHumanHandoff?: boolean;
  mode?: string;
}

export function AskManulifePanel({
  clientId,
  clientName,
  caseId,
  failSafeMode = false,
  initialPrompt,
  onInitialPromptConsumed,
  onHandoffLogged,
}: AskManulifePanelProps) {
  const { locale, copy } = useHkLocale();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ClientChatMessage[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('Tomorrow 11:00 AM HKT (Video / In-Person)');
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [handoffDone, setHandoffDone] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const lastConsumedPromptRef = useRef<string | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
  }, [messages, loading, handoffDone, handoffError]);

  const sendPrompt = useCallback(
    async (promptText: string) => {
      const trimmed = promptText.trim();
      if (!trimmed || loading) return;
      setMessages((prev) => [...prev, { id: `c-${Date.now()}`, role: 'client', text: trimmed }]);
      setInput('');
      setLoading(true);
      setHandoffDone(false);
      setHandoffError(null);

      try {
        const res = await fetch('/api/ai/ask-manulife', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
          body: JSON.stringify({
            question: trimmed,
            clientId,
            locale,
            failSafeMode,
          }),
        });
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            role: 'assistant',
            text: data.answer || data.error || 'Unable to respond right now.',
            citations: Array.isArray(data.citations) ? data.citations : [],
            suggestHumanHandoff: Boolean(data.suggestHumanHandoff),
            mode: data.mode,
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: 'Unable to reach Ask Manulife right now.',
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [clientId, failSafeMode, loading, locale]
  );

  useEffect(() => {
    if (initialPrompt && initialPrompt !== lastConsumedPromptRef.current) {
      lastConsumedPromptRef.current = initialPrompt;
      void sendPrompt(initialPrompt);
      onInitialPromptConsumed?.();
    }
  }, [initialPrompt, onInitialPromptConsumed, sendPrompt]);

  async function triggerWarmAdvisorHandoff() {
    setHandoffBusy(true);
    setHandoffError(null);
    try {
      const lastUserQ =
        [...messages].reverse().find((m) => m.role === 'client')?.text ||
        'Fund switching & annual review question';
      const res = await fetch('/api/timeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
        body: JSON.stringify({
          case_id: caseId || null,
          client_id: clientId,
          pillar: 'ilp',
          actor_role: 'Client',
          event_type: 'ai_warm_handoff_to_advisor',
          title: `Client Callback Request from ${clientName}: Requested licensed advice ("${lastUserQ.slice(0, 70)}") · Slot: ${selectedSlot}`,
          status_badge: 'Awaiting confirmation',
          source_system: 'Ask Manulife',
          next_actor: 'Advisor (Alex Cheung): Review context & confirm meeting slot',
          payload: { lastUserQuestion: lastUserQ, preferredSlot: selectedSlot, locale },
        }),
      });
      if (!res.ok) throw new Error('Handoff failed');
      setHandoffDone(true);
      logDemoEvent('ask_manulife_handoff', { locale, preferredSlot: selectedSlot }, clientId);
      emitCaseSync(clientId, 'client_warm_handoff');
      await onHandoffLogged?.();
    } catch {
      setHandoffError('Could not send your callback request right now. Please try again.');
    } finally {
      setHandoffBusy(false);
    }
  }

  return (
    <div className="bg-white border border-[#E2E6EA] overflow-hidden">
      <div className="bg-[#282B3E] text-white p-5 border-l-4 border-l-[#00A758]">
        <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
          EN / 繁體中文 / 粵語
        </div>
        <h2 className="text-base sm:text-lg font-bold mt-1">{copy.askManulife.title}</h2>
        <p className="text-xs text-[#D7DCE6] mt-1">{copy.askManulife.subtitle}</p>
      </div>

      <div className="px-4 py-2.5 bg-[#E9F7F0] border-b border-[#BFE8D3] text-[11px] font-medium text-[#007A40]">
        {copy.askManulife.guardrailNote}
      </div>

      <div className="p-4 bg-[#F5F7F8] border-b border-[#E2E6EA] flex flex-wrap gap-2">
        {copy.askManulife.quickPrompts.map((qp) => (
          <button
            key={qp.label}
            type="button"
            onClick={() => void sendPrompt(qp.prompt)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-white border border-[#D4DAE2] hover:border-[#00A758] text-[#282B3E] cursor-pointer text-left"
          >
            {qp.label}
          </button>
        ))}
      </div>

      <div ref={feedRef} className="p-4 space-y-3 min-h-[240px] max-h-[420px] overflow-y-auto bg-[#FAFBFD]">
        {messages.length === 0 ? (
          <p className="text-xs text-[#5B6172]">
            Select a question above or type in English, Traditional Chinese, or Cantonese.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`p-3.5 text-xs border ${
                m.role === 'client'
                  ? 'bg-[#282B3E] text-white border-[#282B3E] ml-8'
                  : m.suggestHumanHandoff
                  ? 'bg-[#FFF6EB] text-[#1E202B] border-[#E89B2D] border-l-4 border-l-[#E89B2D] mr-4'
                  : 'bg-white text-[#1E202B] border-[#E2E6EA] border-l-4 border-l-[#00A758] mr-4'
              }`}
            >
              <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>

              {m.citations && m.citations.length > 0 ? (
                <div className="mt-2 pt-2 border-t border-[#E2E6EA] flex flex-wrap gap-1.5">
                  {m.citations.map((c) => (
                    <span
                      key={c}
                      className="text-[10px] px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]"
                    >
                      {humanizeDisplayCopy(c)}
                    </span>
                  ))}
                </div>
              ) : null}

              {m.suggestHumanHandoff ? (
                <div className="mt-3 p-3 bg-white border border-[#E2E6EA] space-y-2.5">
                  <div className="font-bold text-[#282B3E]">
                    Connect with Your Licensed Advisor
                  </div>
                  <select
                    value={selectedSlot}
                    onChange={(e) => setSelectedSlot(e.target.value)}
                    aria-label="Choose advisor meeting slot"
                    className="w-full min-h-[40px] border border-[#D4DAE2] px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option>Tomorrow 11:00 AM HKT (Video / In-Person)</option>
                    <option>Tomorrow 4:30 PM HKT (Kwun Tong / Video)</option>
                    <option>This Friday 2:00 PM HKT (F2F Annual Review)</option>
                  </select>
                  <button
                    type="button"
                    disabled={handoffBusy || handoffDone}
                    onClick={triggerWarmAdvisorHandoff}
                    className="w-full min-h-[44px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {handoffBusy
                      ? 'Sharing Context With Advisor...'
                      : handoffDone
                      ? '✓ Sent to Advisor Queue'
                      : copy.askManulife.talkToAdvisor}
                  </button>
                </div>
              ) : null}
            </div>
          ))
        )}

        {loading ? (
          <div className="p-3 bg-white border border-[#E2E6EA] text-xs text-[#5B6172]">
            Preparing grounded explanation...
          </div>
        ) : null}

        {handoffError ? (
          <div role="alert" className="p-3 bg-[#FFF3F1] border border-[#F5C2BB] border-l-4 border-l-[#EC6453] text-xs text-[#C63D2F] font-medium">
            {handoffError}
          </div>
        ) : null}

        {handoffDone ? (
          <div className="p-3 bg-[#E9F7F0] border border-[#BFE8D3] border-l-4 border-l-[#00A758] text-xs text-[#007A40] font-medium">
            {copy.askManulife.handoffSuccess}
          </div>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="p-3 bg-white border-t border-[#E2E6EA] flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={copy.askManulife.placeholder}
          aria-label="Ask Manulife"
          className="flex-1 min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs text-[#1E202B] focus:outline-none focus:border-[#00A758]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="min-h-[44px] px-4 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
        >
          {copy.askManulife.send}
        </button>
      </form>
    </div>
  );
}

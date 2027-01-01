'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { DemoSurface } from '@/lib/types/one-manulife';
import type { VerbatimTalkingPointsPayload } from '@/lib/ai/talkingPointsBuilder';
import { useHkLocale } from './LanguageAndA11yProvider';
import { LoadingSkeletonCard } from './UiPolishPrimitives';

interface VerbatimTalkingPointsCardProps {
  clientId: string;
  clientName: string;
  surface: DemoSurface;
  failSafeMode?: boolean;
  notesRefreshKey?: number;
  onCustomizeAndSend?: (prefill: {
    coverNote: string;
    whatsappDraft: string;
    emailBody: string;
  }) => void;
}

export function VerbatimTalkingPointsCard({
  clientId,
  clientName,
  surface,
  failSafeMode = false,
  notesRefreshKey = 0,
  onCustomizeAndSend,
}: VerbatimTalkingPointsCardProps) {
  const { locale } = useHkLocale();
  const [script, setScript] = useState<VerbatimTalkingPointsPayload | null>(null);
  const [memoryNotesUsedCount, setMemoryNotesUsedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeObjectionIdx, setActiveObjectionIdx] = useState(0);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [copiedIsError, setCopiedIsError] = useState(false);
  const loadSeqRef = useRef(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadScript = useCallback(async () => {
    if (surface !== 'advisor') return;
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const res = await fetch('/api/ai/talking-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({ clientId, locale, failSafeMode }),
      });
      if (!res.ok) throw new Error('Failed to load talking points');
      const data = await res.json();
      if (seq !== loadSeqRef.current) return;
      setScript(data.script || null);
      setMemoryNotesUsedCount(Number(data.memoryNotesUsedCount || 0));
      setActiveObjectionIdx(0);
    } catch {
      if (seq !== loadSeqRef.current) return;
      setScript(null);
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [clientId, locale, failSafeMode, surface, notesRefreshKey]);

  useEffect(() => {
    loadScript();
    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadScript]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Strict Advisor-Only Boundary
  if (surface !== 'advisor') return null;

  async function copyText(text: string, label: string) {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setCopiedIsError(false);
      setCopiedBanner(`${label} copied to clipboard.`);
    } catch {
      setCopiedIsError(true);
      setCopiedBanner('Clipboard copy is blocked in this browser. Please select and copy manually.');
    }
    copyTimerRef.current = setTimeout(() => setCopiedBanner(null), 3000);
  }

  return (
    <section
      aria-label="Advisor Conversation Guide and Objection Responses"
      className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] rounded-md p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EEF0F5] text-[#282B3E]">
              Conversation Guide · Advisor Only
            </span>
            {memoryNotesUsedCount > 0 ? (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F2F7F4] text-[#007A40] border border-[#CFE8DA]">
                Personalized with {memoryNotesUsedCount} advisor note{memoryNotesUsedCount > 1 ? 's' : ''}
              </span>
            ) : null}
          </div>
          <h3 className="text-base font-bold text-[#282B3E] mt-1.5">
            Guided Conversation Pitch — {clientName}
          </h3>
          <p className="text-xs text-[#5B6172]">
            Ready-to-use phone or meeting guide ({locale.toUpperCase()}). Medical claims and unshared accounts are
            automatically excluded.
          </p>
        </div>

        <button
          type="button"
          onClick={loadScript}
          disabled={loading}
          className="min-h-[36px] px-3 py-1.5 rounded text-xs font-semibold border border-[#D4DAE2] bg-[#F8F9FB] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
        >
          {loading ? 'Refreshing...' : 'Refresh Pitch'}
        </button>
      </div>

      {loading && !script ? (
        <LoadingSkeletonCard lines={4} label="Drafting personalized call pitch" />
      ) : script ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-4 space-y-1.5">
              <div className="text-[11px] font-bold text-[#007A40]">1. Opening Hook (15 Seconds)</div>
              <p className="text-[13px] text-[#1E202B] leading-relaxed font-medium">
                {script.openerSpoken}
              </p>
            </div>

            <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-4 space-y-1.5">
              <div className="text-[11px] font-bold text-[#282B3E]">
                2. Plain-Language &ldquo;No Change&rdquo; Contrast
              </div>
              <p className="text-[13px] text-[#1E202B] leading-relaxed">
                {script.valueContrastSpoken}
              </p>
            </div>
          </div>

          {/* 1-Click HK Objection Handlers */}
          <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-4 space-y-3">
            <div className="text-[11px] font-bold text-[#282B3E]">
              3. Common Client Questions &amp; Responses
            </div>
            <div className="flex flex-wrap gap-1.5">
              {script.objections.map((obj, idx) => (
                <button
                  key={obj.id || idx}
                  type="button"
                  onClick={() => setActiveObjectionIdx(idx)}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    activeObjectionIdx === idx
                      ? 'bg-[#282B3E] text-white border-[#282B3E]'
                      : 'bg-white text-[#282B3E] border-[#D4DAE2] hover:border-[#00A758]'
                  }`}
                >
                  {obj.stallLabel}
                </button>
              ))}
            </div>
            {script.objections[activeObjectionIdx] ? (
              <div className="bg-white border border-[#E8ECF0] border-l-4 border-l-[#06C7BA] rounded-md p-3 text-[13px] text-[#1E202B] leading-relaxed">
                {script.objections[activeObjectionIdx].counterSpoken}
              </div>
            ) : null}
          </div>

          {/* Next Step & Message Copy Strip */}
          <div className="bg-[#F2F7F4] border border-[#CFE8DA] rounded-md p-4 space-y-3">
            <div className="text-[11px] font-bold text-[#007A40]">4. Suggested Close</div>
            <p className="text-[13px] font-medium text-[#1E202B] leading-relaxed">
              {script.softCloseSpoken}
            </p>

            {copiedBanner ? (
              <div
                role={copiedIsError ? 'alert' : 'status'}
                className={`text-xs font-semibold ${
                  copiedIsError ? 'text-[#C63D2F]' : 'text-[#007A40]'
                }`}
              >
                {copiedBanner}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onCustomizeAndSend ? (
                <button
                  type="button"
                  onClick={() =>
                    onCustomizeAndSend({
                      coverNote:
                        script.personalizedCoverNote ||
                        `${script.openerSpoken.replace(/^["「]|["」]$/g, '')} ${script.valueContrastSpoken}`,
                      whatsappDraft: script.whatsappDraft,
                      emailBody: script.emailBody,
                    })
                  }
                  className="min-h-[40px] px-4 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
                >
                  Use in Proposal Cover Note →
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => copyText(script.whatsappDraft, 'WhatsApp message')}
                className="min-h-[40px] px-3.5 py-2 rounded bg-white border border-[#D4DAE2] text-[#282B3E] hover:border-[#282B3E] text-xs font-semibold cursor-pointer"
              >
                Copy WhatsApp
              </button>

              <button
                type="button"
                onClick={() =>
                  copyText(`Subject: ${script.emailSubject}\n\n${script.emailBody}`, 'Email draft')
                }
                className="min-h-[40px] px-3.5 py-2 rounded bg-white border border-[#D4DAE2] text-[#282B3E] hover:border-[#282B3E] text-xs font-semibold cursor-pointer"
              >
                Copy Email
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#5B6172]">Unable to load call pitch right now.</p>
      )}
    </section>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { DemoSurface } from '@/lib/types/one-manulife';
import type { VerbatimTalkingPointsPayload } from '@/lib/ai/talkingPointsBuilder';
import { useHkLocale } from './LanguageAndA11yProvider';

interface VerbatimTalkingPointsCardProps {
  clientId: string;
  clientName: string;
  surface: DemoSurface;
  failSafeMode?: boolean;
  notesRefreshKey?: number;
  onCustomizeAndSend?: (prefill: { coverNote: string; whatsappDraft: string; emailBody: string }) => void;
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
  const [mode, setMode] = useState<string>('');
  const [memoryNotesUsedCount, setMemoryNotesUsedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeObjectionIdx, setActiveObjectionIdx] = useState(0);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  const loadScript = useCallback(async () => {
    if (surface !== 'advisor') return;
    setLoading(true);
    try {
      const res = await fetch('/api/ai/talking-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({ clientId, locale, failSafeMode }),
      });
      if (!res.ok) throw new Error('Failed to load talking points');
      const data = await res.json();
      setScript(data.script || null);
      setMode(data.mode || '');
      setMemoryNotesUsedCount(
        typeof data.memoryNotesUsedCount === 'number' ? data.memoryNotesUsedCount : 0,
      );
      setActiveObjectionIdx(0);
    } catch {
      setScript(null);
      setMemoryNotesUsedCount(0);
    } finally {
      setLoading(false);
    }
  }, [clientId, locale, failSafeMode, surface]);

  useEffect(() => {
    loadScript();
  }, [loadScript, notesRefreshKey]);

  // STRICT Defense-in-Depth: Read-aloud sales scripts NEVER appear on Client or Co-Browse screens
  if (surface !== 'advisor') return null;

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    setCopiedBanner(`${label} copied to clipboard.`);
    setTimeout(() => setCopiedBanner(null), 3000);
  }

  function formatScriptModeLabel(rawMode: string): string {
    const normalized = rawMode.toLowerCase();
    if (
      normalized.includes('fallback') ||
      normalized.includes('fail_safe') ||
      normalized.includes('deterministic')
    ) {
      return 'Deterministic Script';
    }
    if (normalized.includes('vertex') || normalized.includes('live')) {
      return 'Vertex AI';
    }
    return rawMode;
  }

  return (
    <section
      aria-label="Verbatim Read-Aloud Advisor Call Script"
      className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#282B3E] text-[#06C7BA]">
              VERBATIM READ-ALOUD CALL SCRIPT · ADVISOR ONLY
            </span>
            {mode ? (
              <span className="text-[10px] font-mono px-2 py-0.5 bg-[#F5F7F8] border border-[#E2E6EA] text-[#5B6172]">
                {formatScriptModeLabel(mode)} · {locale.toUpperCase()}
              </span>
            ) : null}
            {memoryNotesUsedCount > 0 ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#E9F7F0] border border-[#BFE8D3] text-[#007A40]">
                AI Memory Active ({memoryNotesUsedCount} notes)
              </span>
            ) : null}
          </div>
          <h3 className="text-base font-bold text-[#282B3E] mt-1">
            Natural Spoken Conversation Guide — {clientName}
          </h3>
          <p className="text-xs text-[#5B6172]">
            Designed to be read aloud verbatim on a 3-minute phone or F2F close. Health claims &amp; unconsented pillars
            are automatically excluded.
          </p>
        </div>

        <button
          type="button"
          onClick={loadScript}
          disabled={loading}
          className="min-h-[38px] px-3 py-1.5 text-xs font-semibold border border-[#D4DAE2] bg-[#F5F7F8] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
        >
          {loading ? 'Refreshing...' : 'Regenerate Script'}
        </button>
      </div>

      {loading && !script ? (
        <div className="p-4 bg-[#F5F7F8] border border-[#E2E6EA] text-xs text-[#5B6172]">
          Drafting natural spoken talking points in {locale.toUpperCase()}...
        </div>
      ) : script ? (
        <div className="space-y-4">
          {/* 1. 15-Second Opener & 2. Value Contrast */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-[#FAFBFD] border border-[#E2E6EA] p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#007A40]">
                1. 15-Second Personal Opener (Read Aloud)
              </div>
              <p className="text-xs sm:text-sm text-[#1E202B] leading-relaxed font-medium">
                {script.openerSpoken}
              </p>
            </div>

            <div className="bg-[#FAFBFD] border border-[#E2E6EA] p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#282B3E]">
                2. Plain-Language &ldquo;No Change&rdquo; Contrast
              </div>
              <p className="text-xs sm:text-sm text-[#1E202B] leading-relaxed">
                {script.valueContrastSpoken}
              </p>
            </div>
          </div>

          {/* 3. Interactive 1-Click HK Objection Handlers */}
          <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-4 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#282B3E]">
              3. 1-Click Hong Kong Objection Counters
            </div>
            <div className="flex flex-wrap gap-1.5">
              {script.objections.map((obj, idx) => (
                <button
                  key={obj.id || idx}
                  type="button"
                  onClick={() => setActiveObjectionIdx(idx)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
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
              <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#06C7BA] p-3 text-xs text-[#1E202B] leading-relaxed">
                {script.objections[activeObjectionIdx].counterSpoken}
              </div>
            ) : null}
          </div>

          {/* 4. Compliant Soft Close + Multi-Channel Action Strip */}
          <div className="bg-[#E9F7F0]/60 border border-[#BFE8D3] p-4 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#007A40]">
              4. Compliant Soft Close (Shortest Path to Mobile E-Sign)
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#1E202B] leading-relaxed">
              {script.softCloseSpoken}
            </p>

            {copiedBanner ? (
              <div className="text-xs font-semibold text-[#007A40]">{copiedBanner}</div>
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
                  className="min-h-[42px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-semibold cursor-pointer"
                >
                  Customize &amp; Send Tailored Proposal →
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => copyText(script.whatsappDraft, 'WhatsApp message')}
                className="min-h-[42px] px-3.5 py-2 bg-white border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white text-xs font-semibold cursor-pointer"
              >
                Copy WhatsApp Message
              </button>

              <button
                type="button"
                onClick={() =>
                  copyText(`Subject: ${script.emailSubject}\n\n${script.emailBody}`, 'Email draft')
                }
                className="min-h-[42px] px-3.5 py-2 bg-white border border-[#D4DAE2] text-[#282B3E] hover:border-[#282B3E] text-xs font-semibold cursor-pointer"
              >
                Copy Email Draft
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#5B6172]">Unable to load call script right now.</p>
      )}
    </section>
  );
}

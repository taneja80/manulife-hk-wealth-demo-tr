'use client';

import React, { useState } from 'react';
import type { ExplainableRule } from '@/lib/quant/protection360';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';

export type EpistemicBadgeKind =
  | 'FACT'
  | 'ILLUSTRATION'
  | 'RECOMMENDATION'
  | 'INSTRUCTION'
  | 'AWAITING CONFIRMATION'
  | 'CONFIRMED'
  | 'CONTINUE WITH PROVIDER'
  | 'OPS EXCEPTION';

const BADGE_STYLES: Record<EpistemicBadgeKind, string> = {
  FACT: 'bg-[#E9F7F0] text-[#007A40] border-[#BFE8D3]',
  ILLUSTRATION: 'bg-[#EEF2FF] text-[#2B43A8] border-[#C7D2FE]',
  RECOMMENDATION: 'bg-[#282B3E] text-white border-[#282B3E]',
  INSTRUCTION: 'bg-[#00A758] text-white border-[#00A758]',
  'AWAITING CONFIRMATION': 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]',
  CONFIRMED: 'bg-[#E9F7F0] text-[#007A40] border-[#00A758]',
  'CONTINUE WITH PROVIDER': 'bg-[#E6FAF8] text-[#006E67] border-[#B2ECE7]',
  'OPS EXCEPTION': 'bg-[#FFF2F0] text-[#C63D2F] border-[#EC6453]',
};

export function EpistemicBadge({ kind, className = '' }: { kind: string; className?: string }) {
  const { copy } = useHkLocale();
  const normalized = (kind || 'FACT').toUpperCase() as EpistemicBadgeKind;
  const style = BADGE_STYLES[normalized] || 'bg-[#F5F7F8] text-[#282B3E] border-[#D4DAE2]';
  const label =
    normalized === 'FACT'
      ? copy.badges.fact
      : normalized === 'ILLUSTRATION'
        ? copy.badges.illustration
        : normalized === 'RECOMMENDATION'
          ? copy.badges.recommendation
          : normalized === 'INSTRUCTION'
            ? copy.badges.instruction
            : normalized;
  return (
    <span
      className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border ${style} ${className}`}
    >
      {label}
    </span>
  );
}

export function IllustrationWatermarkFrame({
  children,
  label = 'ILLUSTRATION — HYPOTHETICAL · NOT GUARANTEED',
  className = '',
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-white border border-[#E2E6EA] ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.045] -rotate-12"
      >
        <span className="text-2xl sm:text-3xl font-black tracking-[0.25em] text-[#282B3E] whitespace-nowrap">
          ILLUSTRATION · NOT GUARANTEED
        </span>
      </div>
      <div className="relative z-10">
        <div className="bg-[#F5F7F8] border-b border-[#E2E6EA] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold tracking-wider uppercase text-[#2B43A8]">{label}</span>
          <EpistemicBadge kind="ILLUSTRATION" />
        </div>
        {children}
      </div>
    </div>
  );
}

export function WhyAmISeeingThisDrawer({ rule }: { rule: ExplainableRule }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 pt-2.5 border-t border-[#E2E6EA]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-xs font-semibold text-[#282B3E] hover:text-[#00A758] underline underline-offset-4 cursor-pointer min-h-[36px] inline-flex items-center"
      >
        {open ? 'Hide "Why am I seeing this?"' : 'Why am I seeing this?'}
      </button>
      {open ? (
        <div className="mt-2 p-3 bg-[#F5F7F8] border border-[#E2E6EA] text-xs text-[#5B6172] space-y-1.5">
          <div>
            <strong className="text-[#282B3E]">Rule Triggered:</strong> {rule.ruleName}
          </div>
          <div>
            <strong className="text-[#282B3E]">Consented Data Used:</strong>{' '}
            {rule.dataUsed.join(' · ')}
          </div>
          <div className="text-[#007A40] font-medium">{rule.excludedNotice}</div>
          <div className="text-[11px] italic">{rule.disclaimer}</div>
        </div>
      ) : null}
    </div>
  );
}

export interface SharedCaseRecord {
  id: string;
  case_number: string;
  client_id: string;
  plan_version: number;
  status: string;
  annual_review_acknowledged: boolean;
  annual_review_acknowledged_at?: string | null;
  fact_find_confirmed_at?: string | null;
  fact_find_snapshot?: Record<string, { value: string | number; label: string; verified: boolean }>;
  risk_profile_expires_at?: string | null;
}

export function isRiskProfileExpired(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const ts = new Date(expiresAt).getTime();
  return !Number.isNaN(ts) && ts < Date.now();
}

export function SharedCaseBanner({
  caseRecord,
  clientName,
  riskProfile,
  surface,
}: {
  caseRecord?: SharedCaseRecord | null;
  clientName: string;
  riskProfile: string;
  surface: 'client' | 'advisor' | 'co_browse';
}) {
  if (!caseRecord) return null;
  const expired = isRiskProfileExpired(caseRecord.risk_profile_expires_at);

  return (
    <div className="bg-[#282B3E] text-white px-4 py-3 border-l-4 border-l-[#00A758] flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-mono font-bold text-[#06C7BA]">{caseRecord.case_number}</span>
        <span className="px-2 py-0.5 bg-white/10 font-bold text-white">
          Plan v{caseRecord.plan_version}
        </span>
        <span className="text-[#D7DCE6]">
          {clientName} · <strong className="text-white">{caseRecord.status}</strong>
        </span>
        {caseRecord.annual_review_acknowledged ? (
          <span className="px-2 py-0.5 bg-[#00A758]/25 border border-[#00A758] text-[#9BF2C7] font-semibold">
            Review Acknowledged
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2 py-0.5 bg-white/10 text-[#D7DCE6]">
          Risk Profile: <strong className="text-white">{riskProfile}</strong>
        </span>
        {expired ? (
          <span className="px-2.5 py-0.5 bg-[#EC6453] text-white font-bold">
            Risk Profile Expired — Recommendations Blocked
          </span>
        ) : (
          <span className="px-2 py-0.5 bg-[#00A758]/20 text-[#9BF2C7] font-semibold">
            Suitability Current
          </span>
        )}
        <span className="hidden sm:inline text-[11px] text-[#A8B0C2]">
          {surface === 'client' ? 'Shared live with Advisor' : 'Synced with Client App'}
        </span>
      </div>
    </div>
  );
}

export function emitCaseSync(clientId: string, reason: string) {
  if (typeof window === 'undefined') return;
  const payload = { type: 'CLIENT_REFRESH' as const, clientId, reason, timestamp: Date.now() };
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel('one-manulife-sync');
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore in restricted environments
  }
  // Also notify parent / sibling frames (demo-stage split screen) via postMessage.
  try {
    const envelope = { channel: 'one-manulife-sync', payload };
    window.postMessage(envelope, window.location.origin);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(envelope, window.location.origin);
    }
  } catch {
    // Ignore cross-origin parent access
  }
}

'use client';

import React, { useState } from 'react';
import type { ExplainableRule } from '@/lib/quant/protection360';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';
import { formatPlanStageLabel } from '@/lib/ui/humanLanguage';

export type EpistemicBadgeKind =
  | 'FACT'
  | 'ILLUSTRATION'
  | 'RECOMMENDATION'
  | 'INSTRUCTION'
  | 'AWAITING CONFIRMATION'
  | 'CONFIRMED'
  | 'CONTINUE WITH PROVIDER'
  | 'OPS EXCEPTION';

// Calmer executive semantic palette: soft surfaces instead of loud saturated stamps
const BADGE_STYLES: Record<EpistemicBadgeKind, string> = {
  FACT: 'bg-[#F2F7F4] text-[#007A40] border-[#CFE8DA]',
  ILLUSTRATION: 'bg-[#F3F5FA] text-[#3B4E8A] border-[#D7DFEE]',
  RECOMMENDATION: 'bg-[#EEF0F5] text-[#282B3E] border-[#CFD5E0]',
  INSTRUCTION: 'bg-[#E9F7F0] text-[#007A40] border-[#9ADBB8]',
  'AWAITING CONFIRMATION': 'bg-[#FFF8EE] text-[#9A5B00] border-[#F3D8B0]',
  CONFIRMED: 'bg-[#E9F7F0] text-[#007A40] border-[#00A758]',
  'CONTINUE WITH PROVIDER': 'bg-[#EDF9F8] text-[#006E67] border-[#BBEAE5]',
  'OPS EXCEPTION': 'bg-[#FFF3F1] text-[#C63D2F] border-[#F3BFB8]',
};

export function EpistemicBadge({ kind, className = '' }: { kind: string; className?: string }) {
  const { copy } = useHkLocale();
  const normalized = (kind || 'FACT').toUpperCase() as EpistemicBadgeKind;
  const style = BADGE_STYLES[normalized] || 'bg-[#F5F7F8] text-[#282B3E] border-[#DCE2E8]';
  const label =
    normalized === 'FACT'
      ? copy.badges.fact
      : normalized === 'ILLUSTRATION'
        ? copy.badges.illustration
        : normalized === 'RECOMMENDATION'
          ? copy.badges.recommendation
          : normalized === 'INSTRUCTION'
            ? copy.badges.instruction
            : normalized === 'AWAITING CONFIRMATION'
              ? 'Processing'
              : normalized === 'CONTINUE WITH PROVIDER'
                ? 'Continue on eMPF'
                : normalized === 'OPS EXCEPTION'
                  ? 'Needs Follow-Up'
                  : normalized === 'CONFIRMED'
                    ? 'Confirmed'
                    : normalized;

  return (
    <span
      className={`inline-flex items-center rounded-full text-[11px] font-semibold tracking-normal px-2.5 py-0.5 border ${style} ${className}`}
    >
      {label}
    </span>
  );
}

export function IllustrationWatermarkFrame({
  children,
  label = 'Illustrative estimate — not guaranteed',
  className = '',
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-white border border-[#E2E6EA] rounded-md ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.03] -rotate-12"
      >
        <span className="text-2xl sm:text-3xl font-bold tracking-[0.22em] text-[#282B3E] whitespace-nowrap">
          ILLUSTRATION · NOT GUARANTEED
        </span>
      </div>
      <div className="relative z-10">
        <div className="bg-[#F8F9FB] border-b border-[#E8ECF0] px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#5B6172]">{label}</span>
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
    <div className="mt-3 pt-2.5 border-t border-[#E8ECF0]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-xs font-semibold text-[#5B6172] hover:text-[#007A40] underline underline-offset-4 cursor-pointer min-h-[34px] inline-flex items-center"
      >
        {open ? 'Hide explanation' : 'Why am I seeing this?'}
      </button>
      {open ? (
        <div className="mt-2 p-3 bg-[#F8F9FB] border border-[#E8ECF0] rounded-md text-xs text-[#5B6172] space-y-1.5">
          <div>
            <strong className="text-[#282B3E]">Basis:</strong> {rule.ruleName}
          </div>
          <div>
            <strong className="text-[#282B3E]">Shared Information Used:</strong>{' '}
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
  const stage = formatPlanStageLabel(caseRecord.plan_version, caseRecord.status);

  return (
    <div className="bg-[#282B3E] text-white px-4 py-3 rounded-md border-l-4 border-l-[#00A758] flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
        <span className="font-mono font-semibold text-[#06C7BA]">{caseRecord.case_number}</span>
        <span className="px-2.5 py-0.5 rounded-full bg-white/10 font-semibold text-white">
          {stage.label} · {stage.auditTag}
        </span>
        <span className="text-[#D7DCE6]">
          {clientName} · <strong className="text-white">{caseRecord.status}</strong>
        </span>
        {caseRecord.annual_review_acknowledged ? (
          <span className="px-2.5 py-0.5 rounded-full bg-[#00A758]/25 text-[#9BF2C7] font-semibold">
            Review Confirmed
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[#D7DCE6]">
          Risk Profile: <strong className="text-white">{riskProfile}</strong>
        </span>
        {expired ? (
          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF6EB] text-[#9A5B00] font-bold">
            Suitability Check Overdue (2 min)
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full bg-[#00A758]/25 text-[#9BF2C7] font-semibold">
            Suitability Current
          </span>
        )}
        <span className="hidden sm:inline text-[11px] text-[#B8C0D0]">
          {surface === 'client' ? 'Synced live with Alex Cheung' : 'Synced with Client Portal'}
        </span>
      </div>
    </div>
  );
}

export function emitCaseSync(clientId: string, reason: string) {
  if (typeof window === 'undefined') return;
  const timestamp = Date.now();
  const payload = { type: 'CLIENT_REFRESH' as const, clientId, reason, timestamp };
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel('one-manulife-sync');
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore in restricted environments
  }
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

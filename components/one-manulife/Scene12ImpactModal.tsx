'use client';

import React, { useEffect, useState } from 'react';
import { getDemoSessionId, getElapsedPrepSeconds, logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface Scene12ImpactModalProps {
  open: boolean;
  onClose: () => void;
}

interface TelemetrySummary {
  totalEvents: number;
  appAndLoginSwitches: number;
  rekeyedFields: number;
  prepSecondsObserved: number;
  eventCounts: Record<string, number>;
}

const DEMO_VS_PRODUCTION_GATES = [
  {
    capability: 'Cross-entity single view',
    demo: 'Full 4-pillar view on 20 synthetic HK personas',
    production: 'Purpose-based PDPO consent, entity rights, certified EDL lineage',
  },
  {
    capability: 'MPF & TVC orchestration',
    demo: '29 Manulife Global Select funds + honest eMPF handoff',
    production: 'Retirement Legal/Compliance & MPF Ordinance s.41 trustee clearance',
  },
  {
    capability: 'ILP switch & future premiums',
    demo: 'Dual-view comparator + processing confirmation / exception workflow',
    production: 'Manulife ILP Business/IT controls, client e-auth & authoritative status return',
  },
  {
    capability: 'Private Health & AI Guardrails',
    demo: 'Client-only Health Vault + server-stripped AI context + Cantonese/EN',
    production: 'Joint GWAM & Manulife AI evaluation, Privacy/Risk sign-off, Cantonese QA',
  },
];

export function Scene12ImpactModal({ open, onClose }: Scene12ImpactModalProps) {
  const [summary, setSummary] = useState<TelemetrySummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let active = true;
    const sessionId = getDemoSessionId();
    logDemoEvent('scene12_opened', { source: 'executive_close_modal' });

    setLoading(true);
    fetch(`/api/telemetry?sessionId=${encodeURIComponent(sessionId)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.summary) setSummary(data.summary);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open]);

  if (!open) return null;

  const observedSecs = summary?.prepSecondsObserved || getElapsedPrepSeconds();
  const formattedPrep =
    observedSecs < 60
      ? `${observedSecs}s`
      : `${Math.floor(observedSecs / 60)}m ${observedSecs % 60}s`;

  const comparisonRows = [
    {
      metric: 'Advisor Annual Review Prep Time',
      legacy: '~45 minutes (manual cross-checking)',
      unified: `${formattedPrep} observed in demo (Pilot target: < 5 min)`,
      delta: 'Demo observation (validate in pilot)',
    },
    {
      metric: 'App & Login Switches per Review',
      legacy: '4 separate apps & logins (Life, ILP, MPF, iFUNDS)',
      unified: `${summary?.appAndLoginSwitches ?? 0} switches in unified shell`,
      delta: '1 unified demo shell (validate in pilot)',
    },
    {
      metric: 'Re-Keyed Verified Client Fields',
      legacy: '14+ repeated fields across forms',
      unified: `${summary?.rekeyedFields ?? 0} fields re-keyed via pre-filled fact-find`,
      delta: 'Pre-filled in demo (validate in pilot)',
    },
    {
      metric: 'Suitability & Privacy Controls',
      legacy: 'Manual checklists · risk of data/claim bleed',
      unified: 'Hard expired-risk block · Private Health Vault · 1-tap Consent revoke',
      delta: 'Built-in by design',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Pilot & Governance: One Manulife Impact Summary"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white max-w-5xl w-full max-h-[88vh] flex flex-col border border-[#E2E6EA] border-t-4 border-t-[#00A758] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 bg-[#282B3E] text-white p-5 sm:p-6 flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              Executive Close · Pilot Validation &amp; Session Telemetry
            </div>
            <h2 className="text-xl font-bold mt-1">
              The One Manulife Difference — Federated Experience, Local Controls
            </h2>
            <p className="text-xs text-[#D7DCE6] mt-1">
              One client, one plan, one shared case across Life, Health, ILP, MPF &amp; iFUNDS — without a core-system migration.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Impact Summary"
            className="min-h-[40px] min-w-[40px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 flex-1 min-h-0 overflow-y-auto">
          {/* Live Session KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#E9F7F0] border border-[#BFE8D3] p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#007A40]">Session Prep Time</div>
              <div className="text-2xl font-bold text-[#282B3E] tabular-nums mt-1">{formattedPrep}</div>
              <div className="text-[11px] text-[#5B6172]">Demo target: &lt; 5 min</div>
            </div>
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#5B6172]">App / Login Switches</div>
              <div className="text-2xl font-bold text-[#007A40] tabular-nums mt-1">
                {loading ? '…' : summary?.appAndLoginSwitches ?? 0}
              </div>
              <div className="text-[11px] text-[#5B6172]">vs. 4 legacy apps</div>
            </div>
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#5B6172]">Re-Keyed Fields</div>
              <div className="text-2xl font-bold text-[#007A40] tabular-nums mt-1">
                {loading ? '…' : summary?.rekeyedFields ?? 0}
              </div>
              <div className="text-[11px] text-[#5B6172]">Verified KYC reused</div>
            </div>
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#5B6172]">Live Session Events</div>
              <div className="text-2xl font-bold text-[#282B3E] tabular-nums mt-1">
                {loading ? '…' : summary?.totalEvents ?? 0}
              </div>
              <div className="text-[11px] text-[#5B6172]">Recorded in session log</div>
            </div>
          </div>

          {/* Before / After Comparison Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E] mb-2">
              1. Before vs. After (Synthetic Demo Usability Benchmark)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse border border-[#E2E6EA]">
                <thead>
                  <tr className="bg-[#F5F7F8] text-left">
                    <th className="p-2.5 border border-[#E2E6EA] font-bold text-[#282B3E]">Metric</th>
                    <th className="p-2.5 border border-[#E2E6EA] font-bold text-[#5B6172]">Legacy Siloed Flow</th>
                    <th className="p-2.5 border border-[#E2E6EA] font-bold text-[#007A40] bg-[#E9F7F0]/60">
                      One Manulife Unified Demo
                    </th>
                    <th className="p-2.5 border border-[#E2E6EA] font-bold text-[#282B3E]">Impact</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.metric}>
                      <td className="p-2.5 border border-[#E2E6EA] font-semibold text-[#282B3E]">{row.metric}</td>
                      <td className="p-2.5 border border-[#E2E6EA] text-[#5B6172]">{row.legacy}</td>
                      <td className="p-2.5 border border-[#E2E6EA] bg-[#E9F7F0]/30 font-semibold text-[#1E202B]">
                        {row.unified}
                      </td>
                      <td className="p-2.5 border border-[#E2E6EA] font-bold text-[#007A40]">{row.delta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 10 Honest Demo vs. Production Boundary */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E] mb-2">
              2. Honest Governance: Demo Scope vs. Hong Kong Production Discovery Gates
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse border border-[#E2E6EA]">
                <thead>
                  <tr className="bg-[#282B3E] text-white text-left">
                    <th className="p-2.5 border border-[#282B3E]">Capability</th>
                    <th className="p-2.5 border border-[#282B3E]">Shown in Demo (Synthetic Data)</th>
                    <th className="p-2.5 border border-[#282B3E]">Required Before Production</th>
                  </tr>
                </thead>
                <tbody>
                  {DEMO_VS_PRODUCTION_GATES.map((g) => (
                    <tr key={g.capability}>
                      <td className="p-2.5 border border-[#E2E6EA] font-bold text-[#282B3E]">{g.capability}</td>
                      <td className="p-2.5 border border-[#E2E6EA] text-[#5B6172]">{g.demo}</td>
                      <td className="p-2.5 border border-[#E2E6EA] text-[#1E202B]">{g.production}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="shrink-0 px-5 sm:px-6 py-3.5 bg-[#F8FAFB] border-t border-[#E2E6EA] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#5B6172]">
          <span className="max-w-3xl">
            Synthetic demonstration observations only — no live ROI, conversion, or return uplift is claimed prior to
            moderated HK pilots (proposed usability benchmarks: ≥80% task completion &amp; comprehension).
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Close Summary
          </button>
        </div>
      </div>
    </div>
  );
}

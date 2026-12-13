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
    demo: 'Full 4-account view on 20 synthetic HK personas (zero retail banking)',
    production: 'Purpose-based HK PDPO (DPP3) consent, entity rights, certified EDL lineage',
  },
  {
    capability: 'MPF & TVC orchestration',
    demo: '29 Manulife Global Select funds + 1-tap PDPO opt-in + honest eMPF handoff',
    production: 'Retirement Legal/Compliance & MPF Ordinance s.41 trustee clearance',
  },
  {
    capability: 'ILP switch & future premiums',
    demo: 'Dual-view comparator + 6-step visual tracker & simulated admin confirmation',
    production: 'LifeCo ILAS Business/IT controls, client e-auth & authoritative status return',
  },
  {
    capability: 'Private Health & AI Guardrails',
    demo: 'Client-only Health Vault + PHI auto-blocker on notes + Cantonese/EN Vertex AI',
    production: 'Joint GWAM & LifeCo AI evaluation, Privacy/Risk sign-off, Cantonese QA',
  },
];

export function Scene12ImpactModal({ open, onClose }: Scene12ImpactModalProps) {
  const [summary, setSummary] = useState<TelemetrySummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [showProductionGates, setShowProductionGates] = useState(false);

  useEffect(() => {
    if (!open) return;
    const sessionId = getDemoSessionId();
    logDemoEvent('scene12_opened', { source: 'executive_close_modal' });

    setLoading(true);
    fetch(`/api/telemetry?sessionId=${encodeURIComponent(sessionId)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.summary) setSummary(data.summary);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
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
      unified: `${formattedPrep} (Target: < 5 min)`,
      delta: '~90% faster',
    },
    {
      metric: 'App & Login Switches per Review',
      legacy: '4 separate apps & logins (Life, ILP, MPF, iFUNDS)',
      unified: `${summary?.appAndLoginSwitches ?? 0} switches (One Shared Case)`,
      delta: 'Zero switching',
    },
    {
      metric: 'Re-Keyed Verified Client Fields',
      legacy: '14+ repeated fields across forms',
      unified: `${summary?.rekeyedFields ?? 0} fields (Pre-filled 1-tap confirm)`,
      delta: 'Zero re-keying',
    },
    {
      metric: 'Suitability, MPF Consent & Health Privacy',
      legacy: 'Manual checklists · risk of data/claim bleed',
      unified: 'Suitability lock · 1-tap MPF PDPO sharing · Private Health Vault',
      delta: 'Built-in by design',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Scene 12: One Manulife Impact Summary"
      onClick={onClose}
    >
      <div
        className="bg-white max-w-4xl w-full rounded-md border border-[#E2E6EA] border-t-4 border-t-[#00A758] shadow-2xl my-6 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crisp Executive Header */}
        <div className="bg-[#282B3E] text-white p-5 flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              Scene 12 · Live Session Impact
            </div>
            <h2 className="text-xl font-bold mt-1">
              The One Manulife Difference — Federated Experience, Local Controls
            </h2>
            <p className="text-xs text-[#D7DCE6] mt-1">
              One client, one plan, one shared case across Life, Health, ILP, MPF &amp; iFUNDS — without a core-system
              migration.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Impact Summary"
            className="min-h-[38px] min-w-[38px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* First Screen (<5s Wow): 4 Live Session KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#F2F7F4] border border-[#CFE8DA] rounded-md p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#007A40]">Session Prep Time</div>
              <div className="text-2xl font-bold text-[#282B3E] tabular-nums mt-1">{formattedPrep}</div>
              <div className="text-[11px] text-[#5B6172]">Target: &lt; 5 min</div>
            </div>
            <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#5B6172]">App / Login Switches</div>
              <div className="text-2xl font-bold text-[#007A40] tabular-nums mt-1">
                {summary?.appAndLoginSwitches ?? 0}
              </div>
              <div className="text-[11px] text-[#5B6172]">vs. 4 legacy portals</div>
            </div>
            <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#5B6172]">Re-Keyed Fields</div>
              <div className="text-2xl font-bold text-[#007A40] tabular-nums mt-1">
                {summary?.rekeyedFields ?? 0}
              </div>
              <div className="text-[11px] text-[#5B6172]">Verified KYC reused</div>
            </div>
            <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-3.5">
              <div className="text-[10px] uppercase font-bold text-[#5B6172]">Live Session Actions</div>
              <div className="text-2xl font-bold text-[#282B3E] tabular-nums mt-1">
                {loading ? '…' : summary?.totalEvents ?? 0}
              </div>
              <div className="text-[11px] text-[#5B6172]">Recorded live today</div>
            </div>
          </div>

          {/* Before / After Comparison Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E] mb-2">
              Before vs. After (Usability Benchmark)
            </h3>
            <div className="overflow-x-auto rounded-md border border-[#E2E6EA]">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F8F9FB] text-left border-b border-[#E2E6EA]">
                    <th className="p-2.5 font-bold text-[#282B3E]">Metric</th>
                    <th className="p-2.5 font-bold text-[#5B6172]">Legacy Siloed Flow</th>
                    <th className="p-2.5 font-bold text-[#007A40] bg-[#F2F7F4]">One Manulife Unified</th>
                    <th className="p-2.5 font-bold text-[#282B3E]">Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {comparisonRows.map((row) => (
                    <tr key={row.metric}>
                      <td className="p-2.5 font-semibold text-[#282B3E]">{row.metric}</td>
                      <td className="p-2.5 text-[#5B6172]">{row.legacy}</td>
                      <td className="p-2.5 bg-[#F2F7F4]/50 font-semibold text-[#1E202B]">{row.unified}</td>
                      <td className="p-2.5 font-bold text-[#007A40]">{row.delta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Collapsible Governance Drawer (On-Demand — Keeps Opening Screen Scannable in <5s) */}
          <div className="border border-[#E2E6EA] rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => setShowProductionGates((v) => !v)}
              aria-expanded={showProductionGates}
              className="w-full px-4 py-3 bg-[#F8F9FB] hover:bg-[#F2F7F4] flex items-center justify-between gap-2 text-xs font-bold text-[#282B3E] cursor-pointer text-left"
            >
              <span>Honest Governance: Demo Scope vs. Hong Kong Production Discovery Gates</span>
              <span className="text-[#007A40] shrink-0">
                {showProductionGates ? 'Hide ▲' : 'View 4 Production Gates ▼'}
              </span>
            </button>

            {showProductionGates ? (
              <div className="p-3 border-t border-[#E8ECF0] overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#282B3E] text-white text-left">
                      <th className="p-2.5">Capability</th>
                      <th className="p-2.5">Shown in Demo (Synthetic Data)</th>
                      <th className="p-2.5">Required Before Production</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F5]">
                    {DEMO_VS_PRODUCTION_GATES.map((g) => (
                      <tr key={g.capability}>
                        <td className="p-2.5 font-bold text-[#282B3E]">{g.capability}</td>
                        <td className="p-2.5 text-[#5B6172]">{g.demo}</td>
                        <td className="p-2.5 text-[#1E202B]">{g.production}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8ECF0] text-[11px] text-[#5B6172]">
            <span>
              Targets (≥80% task completion &amp; consent clarity) are pilot usability benchmarks on synthetic data.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-5 py-2 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold cursor-pointer"
            >
              Return to Stage
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState, useCallback } from 'react';
import type {
  ConsentRecord,
  ConsentEventRecord,
  PillarKey,
} from '@/lib/types/one-manulife';
import {
  PILLAR_LABELS,
  formatAsOf,
  broadcastOneManulifeSync,
} from '@/lib/types/one-manulife';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface ConsentCentreProps {
  clientId: string;
  clientName: string;
  onConsentMutated?: () => Promise<void> | void;
}

const ORDERED_PILLARS: PillarKey[] = ['life', 'health', 'ilp', 'mpf', 'investment'];
const SMART_BUNDLE_PILLARS: PillarKey[] = ['life', 'ilp', 'mpf', 'investment'];

export function ConsentCentre({ clientId, clientName, onConsentMutated }: ConsentCentreProps) {
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [events, setEvents] = useState<ConsentEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [showGranular, setShowGranular] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const loadConsents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/consents?clientId=${encodeURIComponent(clientId)}`, {
        headers: { 'x-demo-surface': 'client' },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to fetch consents');
      const data = await res.json();
      setConsents(Array.isArray(data.consents) ? data.consents : []);
      setEvents(Array.isArray(data.events || data.consent_events) ? data.events || data.consent_events : []);
    } catch {
      setBanner('Unable to load consent records.');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadConsents();
  }, [loadConsents]);

  const isPillarShared = (p: PillarKey) => {
    const row = consents.find((c) => c.pillar === p);
    return row ? row.shared_with_advisor : true;
  };

  const smartBundleActive = SMART_BUNDLE_PILLARS.every((p) => isPillarShared(p));

  async function toggleSmartBundle(enable: boolean) {
    setSavingKey('smart_bundle');
    setBanner(null);
    try {
      await Promise.all(
        SMART_BUNDLE_PILLARS.map((pillar) =>
          fetch('/api/consents', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
            body: JSON.stringify({
              client_id: clientId,
              pillar,
              shared_with_advisor: enable,
              action: enable ? 'granted' : 'withdrawn',
              actor_role: 'Client',
              purpose: 'Annual Review Smart Bundle (Life, ILP, MPF & iFUNDS)',
            }),
          })
        )
      );
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId });
      logDemoEvent(enable ? 'consent_granted' : 'consent_withdrawn', { bundle: 'smart_4_pillar' }, clientId);
      setBanner(
        enable
          ? 'Annual Review Smart Bundle enabled: Life, ILP, MPF & iFUNDS shared with your advisor. Health claims stay strictly private.'
          : 'All 4 wealth & protection pillars paused from advisor sharing. Your standalone Manulife & eMPF services remain unaffected.'
      );
      await loadConsents();
      await onConsentMutated?.();
    } catch {
      setBanner('Could not update Smart Bundle right now.');
    } finally {
      setSavingKey(null);
    }
  }

  async function togglePillar(pillar: PillarKey, nextShared: boolean) {
    setSavingKey(pillar);
    setBanner(null);
    try {
      const res = await fetch('/api/consents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'client' },
        body: JSON.stringify({
          client_id: clientId,
          pillar,
          shared_with_advisor: nextShared,
          action: nextShared ? 'granted' : 'withdrawn',
          actor_role: 'Client',
        }),
      });
      if (!res.ok) throw new Error('Failed to update consent');
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar });
      logDemoEvent(nextShared ? 'consent_granted' : 'consent_withdrawn', { pillar }, clientId);
      setBanner(
        nextShared
          ? `${PILLAR_LABELS[pillar].title} sharing enabled for your advisor.`
          : `${PILLAR_LABELS[pillar].title} sharing withdrawn. Advisor view and AI context updated immediately — your standalone access is unaffected.`
      );
      await loadConsents();
      await onConsentMutated?.();
    } catch {
      setBanner('Could not update sharing preference. Please retry.');
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-[#282B3E] text-white p-5 border-l-4 border-l-[#00A758]">
        <div className="text-[11px] uppercase tracking-widest text-[#06C7BA] font-semibold">
          Consent Centre · HK PDPO Trust Control
        </div>
        <h2 className="text-lg font-bold mt-1">Simple, Purpose-Based Sharing</h2>
        <p className="text-xs sm:text-sm text-[#D7DCE6] mt-1 max-w-2xl">
          Turn on holistic sharing in one tap for your Annual Review, or customize any business line individually.
          Declining never restricts standalone Manulife or eMPF services. Private health claims are always locked out.
        </p>
      </div>

      {banner ? (
        <div
          role="status"
          className="bg-[#E9F7F0] border border-[#BFE8D3] border-l-4 border-l-[#00A758] px-4 py-3 text-xs sm:text-sm text-[#1E202B]"
        >
          {banner}
        </div>
      ) : null}

      {/* 1-Tap Annual Review Smart Bundle */}
      <div className="bg-white border-2 border-[#00A758] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#00A758] text-white">
              RECOMMENDED · 1-TAP SETUP
            </span>
            <span className="text-xs font-bold text-[#282B3E]">
              Annual Review Smart Bundle (Life · ILP · MPF · iFUNDS)
            </span>
          </div>
          <p className="text-xs text-[#5B6172]">
            Share all 4 wealth &amp; protection pillars with your advisor for fee-overlap, protection-gap &amp; HK tax checks.{' '}
            <strong className="text-[#282B3E]">Medical diagnoses &amp; health claims remain strictly private.</strong>
          </p>
        </div>

        <button
          type="button"
          disabled={savingKey === 'smart_bundle'}
          onClick={() => toggleSmartBundle(!smartBundleActive)}
          className={`min-h-[44px] px-4 py-2 text-xs font-bold shrink-0 cursor-pointer transition-colors ${
            smartBundleActive
              ? 'border border-[#282B3E] text-[#282B3E] bg-white hover:bg-[#F5F7F8]'
              : 'bg-[#00A758] hover:bg-[#008F4B] text-white'
          }`}
        >
          {savingKey === 'smart_bundle'
            ? 'Updating...'
            : smartBundleActive
            ? '✓ All 4 Shared (Pause Bundle)'
            : 'Share All 4 Pillars in 1 Tap'}
        </button>
      </div>

      {/* Collapsible Granular Per-Business-Line Overrides */}
      <div className="bg-white border border-[#E2E6EA]">
        <button
          type="button"
          onClick={() => setShowGranular((v) => !v)}
          aria-expanded={showGranular}
          className="w-full px-4 sm:px-5 py-3.5 bg-[#F5F7F8] border-b border-[#E2E6EA] flex items-center justify-between text-xs font-bold text-[#282B3E] cursor-pointer"
        >
          <span>Customize by Business Line (Granular 1-Tap Controls)</span>
          <span>{showGranular ? '▲ Hide' : '▼ Expand'}</span>
        </button>

        {showGranular ? (
          <div className="divide-y divide-[#E2E6EA]">
            {loading ? (
              <div className="p-6 text-sm text-[#5B6172]">Loading consent ledger for {clientName}...</div>
            ) : (
              ORDERED_PILLARS.map((pillarKey) => {
                const row = consents.find((c) => c.pillar === pillarKey);
                const shared = row ? row.shared_with_advisor : true;
                const requested = Boolean(row?.access_requested_at) && !shared;
                const meta = PILLAR_LABELS[pillarKey];

                return (
                  <div
                    key={pillarKey}
                    data-pillar={pillarKey}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#282B3E]">{meta.title}</span>
                        <span className="text-[11px] px-2 py-0.5 bg-[#F5F7F8] border border-[#E2E6EA] text-[#5B6172]">
                          {meta.entity}
                        </span>
                        {shared ? (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#E9F7F0] text-[#007A40]">
                            Shared
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#FFF6EB] text-[#9A5B00]">
                            Not Shared
                          </span>
                        )}
                        {requested ? (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#E6FAF8] text-[#006E67]">
                            Advisor Requested
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[#5B6172]">
                        Purpose: {row?.purpose || 'Holistic Annual Review & Cross-Line Advisory'}
                        {pillarKey === 'health'
                          ? ' (Coverage tier only — diagnoses & claims are always strictly private.)'
                          : ''}
                      </p>
                      <div className="text-[11px] text-[#5B6172]">Expires: {formatAsOf(row?.expires_at)}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {shared ? (
                        <button
                          type="button"
                          disabled={savingKey === pillarKey}
                          onClick={() => togglePillar(pillarKey, false)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#EC6453] text-[#C63D2F] bg-white hover:bg-[#FFF2F0] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {savingKey === pillarKey ? 'Updating...' : 'Withdraw Sharing'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={savingKey === pillarKey}
                          onClick={() => togglePillar(pillarKey, true)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#00A758] hover:bg-[#008F4B] text-white disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {savingKey === pillarKey ? 'Updating...' : 'Share With Advisor'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </div>

      {/* Audit History Ledger */}
      <div className="bg-white border border-[#E2E6EA] p-4 sm:p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E] mb-3">
          Consent Ledger History
        </h3>
        {events.length === 0 ? (
          <p className="text-xs text-[#5B6172]">
            No consent changes recorded yet. Toggling any option above writes an immutable ledger event.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {events.slice(0, 8).map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-[#F0F2F5] pb-2 last:border-b-0"
              >
                <div>
                  <span className="font-semibold text-[#282B3E]">
                    {PILLAR_LABELS[ev.pillar]?.title || ev.pillar.toUpperCase()}
                  </span>{' '}
                  <span className="text-[#5B6172]">
                    — {ev.action.replace(/_/g, ' ')} by {ev.actor_role}
                  </span>
                </div>
                <span className="text-[11px] text-[#5B6172] tabular-nums">
                  {new Date(ev.created_at).toLocaleString('en-HK')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

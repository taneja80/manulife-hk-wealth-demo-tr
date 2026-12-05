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

export function ConsentCentre({ clientId, clientName, onConsentMutated }: ConsentCentreProps) {
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [events, setEvents] = useState<ConsentEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPillar, setSavingPillar] = useState<PillarKey | null>(null);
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

  async function togglePillar(pillar: PillarKey, nextShared: boolean) {
    setSavingPillar(pillar);
    setBanner(null);
    try {
      const res = await fetch('/api/consents', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': 'client',
        },
        body: JSON.stringify({
          client_id: clientId,
          pillar,
          shared_with_advisor: nextShared,
          action: nextShared ? 'granted' : 'withdrawn',
          actor_role: 'Client',
        }),
      });
      if (!res.ok) throw new Error('Failed to update consent');
      setBanner(
        nextShared
          ? `${PILLAR_LABELS[pillar].title} sharing enabled for your advisor.`
          : `${PILLAR_LABELS[pillar].title} sharing withdrawn. Advisor view and AI context updated immediately — your standalone access is unaffected.`
      );
      broadcastOneManulifeSync({ type: 'CONSENT_UPDATED', clientId, pillar });
      void logDemoEvent(
        nextShared ? 'consent_granted' : 'consent_withdrawn',
        { pillar },
        clientId,
      );
      await loadConsents();
      await onConsentMutated?.();
    } catch {
      setBanner('Could not update sharing preference. Please retry.');
    } finally {
      setSavingPillar(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-[#282B3E] text-white p-5 border-l-4 border-l-[#00A758]">
        <div className="text-[11px] uppercase tracking-widest text-[#06C7BA] font-semibold">
          Consent Centre · HK PDPO Trust Control
        </div>
        <h2 className="text-lg font-bold mt-1">Manage What You Share With Your Advisor</h2>
        <p className="text-xs sm:text-sm text-[#D7DCE6] mt-1 max-w-2xl">
          Every Manulife entity keeps its own authoritative records. Sharing is granular by business line,
          purpose-bound, and revocable in one tap. Declining never limits standalone services (including eMPF).
          Private health claims are always excluded from advisor and AI views.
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

      {/* Per-Pillar Granular Toggles */}
      <div className="bg-white border border-[#E2E6EA] divide-y divide-[#E2E6EA]">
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
                  <div className="text-[11px] text-[#5B6172]">
                    Expires: {formatAsOf(row?.expires_at)}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {shared ? (
                    <button
                      type="button"
                      disabled={savingPillar === pillarKey}
                      onClick={() => togglePillar(pillarKey, false)}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#EC6453] text-[#C63D2F] bg-white hover:bg-[#FFF2F0] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {savingPillar === pillarKey ? 'Updating...' : 'Withdraw Sharing'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingPillar === pillarKey}
                      onClick={() => togglePillar(pillarKey, true)}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#00A758] hover:bg-[#008F4B] text-white disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {savingPillar === pillarKey ? 'Updating...' : 'Share With Advisor'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Audit History Ledger */}
      <div className="bg-white border border-[#E2E6EA] p-4 sm:p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#282B3E] mb-3">
          Consent Ledger History
        </h3>
        {events.length === 0 ? (
          <p className="text-xs text-[#5B6172]">
            No consent changes recorded yet. Toggling any pillar above writes an immutable ledger event.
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

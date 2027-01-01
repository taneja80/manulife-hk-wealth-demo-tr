'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { EpistemicBadge } from './EpistemicPrimitives';
import { useOneManulifeSync, type OneManulifeSyncMessage } from './useOneManulifeSync';
import { humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

export interface NotificationAlertItem {
  id: string;
  client_id: string;
  client_name?: string;
  pillar: string;
  event_type: string;
  title: string;
  status_badge: string;
  next_actor?: string | null;
  created_at: string;
}

interface AdvisorNotificationsPopoverProps {
  clients: Array<{ id: string; full_name: string }>;
  onSelectAlert: (clientId: string, targetSection: 'review' | 'builder' | 'rails' | 'xray') => void;
}

export function AdvisorNotificationsPopover({
  clients,
  onSelectAlert,
}: AdvisorNotificationsPopoverProps) {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<NotificationAlertItem[]>([]);
  const [seenIds, setSeenIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clientsRef = useRef(clients);
  clientsRef.current = clients;

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/timeline?limit=25', {
        headers: { 'x-demo-surface': 'advisor' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      const rows = Array.isArray(data.events) ? data.events : [];
      const nameMap = new Map<string, string>();
      for (const c of clientsRef.current) nameMap.set(c.id, c.full_name);
      const enriched: NotificationAlertItem[] = rows.map((r: NotificationAlertItem) => ({
        ...r,
        client_name: nameMap.get(r.client_id) || 'HK Client',
      }));
      setAlerts(enriched.slice(0, 12));
    } catch {
      // keep existing alerts
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (clients.length === 0) return;
    setAlerts((prev) => {
      if (prev.length === 0) return prev;
      const nameMap = new Map<string, string>();
      for (const c of clients) nameMap.set(c.id, c.full_name);
      let changed = false;
      const next = prev.map((ev) => {
        const resolved = nameMap.get(ev.client_id);
        if (resolved && resolved !== ev.client_name) {
          changed = true;
          return { ...ev, client_name: resolved };
        }
        return ev;
      });
      return changed ? next : prev;
    });
  }, [clients]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    const onOtherPopover = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source !== 'notifications') setOpen(false);
    };
    window.addEventListener('one-manulife:close-popovers', onOtherPopover);
    return () => window.removeEventListener('one-manulife:close-popovers', onOtherPopover);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const handleSync = useCallback((msg: OneManulifeSyncMessage) => {
    if (
      msg.type === 'CONSENT_UPDATED' ||
      msg.type === 'HEALTH_CLAIM_UPDATED' ||
      msg.type === 'CLIENT_REFRESH' ||
      msg.type === 'STAGE_RESET_DEMO'
    ) {
      void loadAlerts();
    }
  }, [loadAlerts]);

  useOneManulifeSync(handleSync);

  const unreadCount = alerts.filter((a) => !seenIds.has(a.id)).length;

  function routeForEvent(ev: NotificationAlertItem): 'review' | 'builder' | 'rails' | 'xray' {
    if (ev.event_type.includes('external_policy')) return 'xray';
    if (ev.event_type.includes('esign') || ev.event_type.includes('rail')) return 'rails';
    if (ev.event_type.includes('maturity') || ev.event_type.includes('derisk')) return 'builder';
    // Journey J3 life milestones open the Annual Review canvas with updated Protection 360°.
    if (ev.event_type.includes('life_event')) return 'review';
    return 'review';
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => {
            const next = !v;
            if (next) {
              window.dispatchEvent(
                new CustomEvent('one-manulife:close-popovers', { detail: { source: 'notifications' } })
              );
            }
            return next;
          });
        }}
        aria-label={`Advisor notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative min-h-[38px] min-w-[38px] px-2 flex items-center justify-center border border-[#E2E6EA] bg-white hover:border-[#00A758] text-[#282B3E] cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 ? (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#EC6453] text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Live Advisor Alerts"
          className="absolute right-0 mt-2 w-[360px] max-w-[92vw] bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] shadow-xl z-50"
        >
          <div className="px-4 py-3 bg-[#F5F7F8] border-b border-[#E2E6EA] flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#282B3E]">Live Book Alerts &amp; Client Triggers</div>
              <div className="text-[11px] text-[#5B6172]">Click any alert to open client &amp; act</div>
            </div>
            <button
              type="button"
              onClick={() => setSeenIds(new Set(alerts.map((a) => a.id)))}
              className="text-[11px] font-semibold text-[#007A40] hover:underline cursor-pointer"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-[#E2E6EA]">
            {loading && alerts.length === 0 ? (
              <div className="p-4 text-xs text-[#5B6172]">Loading live triggers...</div>
            ) : alerts.length === 0 ? (
              <div className="p-4 text-xs text-[#5B6172]">No live alerts right now.</div>
            ) : (
              alerts.map((ev) => {
                const isUnread = !seenIds.has(ev.id);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      setSeenIds((prev) => new Set(prev).add(ev.id));
                      setOpen(false);
                      onSelectAlert(ev.client_id, routeForEvent(ev));
                    }}
                    className={`w-full text-left p-3.5 hover:bg-[#F5F7F8] transition-colors cursor-pointer ${
                      isUnread ? 'bg-[#E9F7F0]/35' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#282B3E]">{ev.client_name}</span>
                      <EpistemicBadge kind={ev.status_badge} />
                    </div>
                    <p className="text-xs text-[#1E202B] mt-1 leading-snug">{humanizeDisplayCopy(ev.title)}</p>
                    {ev.next_actor ? (
                      <div className="text-[11px] font-semibold text-[#007A40] mt-1">
                        Next: {humanizeDisplayCopy(ev.next_actor)}
                      </div>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

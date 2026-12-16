'use client';

import { useEffect } from 'react';

export interface OneManulifeSyncMessage {
  type:
    | 'CONSENT_UPDATED'
    | 'HEALTH_CLAIM_UPDATED'
    | 'CLIENT_REFRESH'
    | 'STAGE_SELECT_CLIENT'
    | 'STAGE_SELECT_TAB'
    | 'STAGE_RESET_DEMO'
    | 'STAGE_LOCALE_CHANGE';
  clientId?: string;
  tab?: string;
  surface?: 'advisor' | 'client';
  locale?: string;
  textScale?: string;
  reason?: string;
  timestamp?: number;
}

export function useOneManulifeSync(onMessage: (msg: OneManulifeSyncMessage) => void) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('one-manulife-sync');
        channel.onmessage = (event) => {
          if (event?.data && typeof event.data === 'object') {
            onMessage(event.data as OneManulifeSyncMessage);
          }
        };
      } catch {
        // Ignore restricted BroadcastChannel environments
      }
    }

    const handleWindowMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.channel === 'one-manulife-sync' && event.data?.payload) {
        onMessage(event.data.payload as OneManulifeSyncMessage);
      }
    };

    window.addEventListener('message', handleWindowMessage);

    return () => {
      window.removeEventListener('message', handleWindowMessage);
      try {
        channel?.close();
      } catch {
        // ignore
      }
    };
  }, [onMessage]);
}

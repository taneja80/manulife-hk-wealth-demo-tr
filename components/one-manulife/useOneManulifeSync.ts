'use client';

import { useEffect, useRef } from 'react';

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

const SYNC_CHANNEL = 'one-manulife-sync';
const DEDUPE_WINDOW_MS = 250;

function syncMessageKey(msg: OneManulifeSyncMessage): string {
  return [
    msg.type,
    msg.clientId ?? '',
    msg.tab ?? '',
    msg.surface ?? '',
    msg.timestamp ?? '',
  ].join('|');
}

export function relaySyncToSiblingFrames(
  event: { origin: string; source: MessageEventSource | null; data: unknown },
  expectedOrigin: string,
  frames: Array<(Pick<Window, 'postMessage'> & object) | null | undefined>,
) {
  if (event.origin !== expectedOrigin) return;
  const envelopeData = event.data as { channel?: string; payload?: unknown } | null | undefined;
  if (envelopeData?.channel !== SYNC_CHANNEL || !envelopeData.payload || typeof envelopeData.payload !== 'object') {
    return;
  }
  const envelope = { channel: SYNC_CHANNEL, payload: envelopeData.payload };
  for (const frame of frames) {
    if (frame && event.source !== frame) {
      frame.postMessage(envelope, expectedOrigin);
    }
  }
}

export function useOneManulifeSync(onMessage: (msg: OneManulifeSyncMessage) => void) {
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const recentMessages = new Map<string, number>();

    const dispatch = (msg: OneManulifeSyncMessage) => {
      const now = Date.now();
      const key = syncMessageKey(msg);
      const lastSeen = recentMessages.get(key);
      if (lastSeen !== undefined && now - lastSeen <= DEDUPE_WINDOW_MS) {
        return;
      }
      recentMessages.set(key, now);
      if (recentMessages.size > 50) {
        for (const [entryKey, seenAt] of recentMessages) {
          if (now - seenAt > DEDUPE_WINDOW_MS) {
            recentMessages.delete(entryKey);
          }
        }
      }
      onMessageRef.current(msg);
    };

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL);
        channel.onmessage = (event) => {
          if (event?.data && typeof event.data === 'object') {
            dispatch(event.data as OneManulifeSyncMessage);
          }
        };
      } catch {
        // Ignore restricted BroadcastChannel environments
      }
    }

    const handleWindowMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (
        event.data?.channel === SYNC_CHANNEL &&
        event.data?.payload &&
        typeof event.data.payload === 'object'
      ) {
        dispatch(event.data.payload as OneManulifeSyncMessage);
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
  }, []);
}

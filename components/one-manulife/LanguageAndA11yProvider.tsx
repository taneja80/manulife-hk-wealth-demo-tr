'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { HK_COPY, type HkDictionary, type HkLocale, type TextScale } from '@/lib/i18n/hkCopy';

export function isHkLocale(val: unknown): val is HkLocale {
  return val === 'en' || val === 'zh-HK' || val === 'yue-HK';
}

export function isTextScale(val: unknown): val is TextScale {
  return val === 'normal' || val === 'large' || val === 'xlarge';
}

export function broadcastLocaleSync(patch: {
  locale?: HkLocale;
  textScale?: TextScale;
}): void {
  if (typeof window === 'undefined') return;
  const payload = {
    type: 'STAGE_LOCALE_CHANGE',
    ...patch,
    timestamp: Date.now(),
  };
  if ('BroadcastChannel' in window) {
    try {
      const ch = new BroadcastChannel('one-manulife-sync');
      ch.postMessage(payload);
      ch.close();
    } catch {
      // ignore BroadcastChannel restrictions
    }
  }
  const envelope = { channel: 'one-manulife-sync', payload };
  try {
    window.postMessage(envelope, window.location.origin);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(envelope, window.location.origin);
    }
  } catch {
    // ignore cross-frame postMessage errors
  }
}

interface LanguageAndA11yContextValue {
  locale: HkLocale;
  setLocale: (l: HkLocale) => void;
  textScale: TextScale;
  setTextScale: (s: TextScale) => void;
  copy: HkDictionary;
}

const LanguageAndA11yContext = createContext<LanguageAndA11yContextValue>({
  locale: 'en',
  setLocale: () => {},
  textScale: 'normal',
  setTextScale: () => {},
  copy: HK_COPY.en,
});

export function LanguageAndA11yProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<HkLocale>('en');
  const [textScale, setTextScaleState] = useState<TextScale>('normal');
  const localeRef = useRef<HkLocale>('en');
  const textScaleRef = useRef<TextScale>('normal');

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    textScaleRef.current = textScale;
  }, [textScale]);

  useEffect(() => {
    function applySyncPatch(nextLocale: unknown, nextScale: unknown) {
      if (isHkLocale(nextLocale) && nextLocale !== localeRef.current) {
        localeRef.current = nextLocale;
        setLocaleState(nextLocale);
      }
      if (isTextScale(nextScale) && nextScale !== textScaleRef.current) {
        textScaleRef.current = nextScale;
        setTextScaleState(nextScale);
      }
    }

    try {
      const savedLocale = window.localStorage.getItem('one-manulife-locale');
      const savedScale = window.localStorage.getItem('one-manulife-text-scale');
      applySyncPatch(savedLocale, savedScale);
    } catch {
      // ignore storage errors
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === 'one-manulife-locale') {
        applySyncPatch(event.newValue, null);
      } else if (event.key === 'one-manulife-text-scale') {
        applySyncPatch(null, event.newValue);
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.channel !== 'one-manulife-sync') return;
      const payload = event.data?.payload as
        | { type?: string; locale?: unknown; textScale?: unknown }
        | undefined;
      if (payload?.type !== 'STAGE_LOCALE_CHANGE') return;
      applySyncPatch(payload.locale, payload.textScale);
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('message', onMessage);

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('one-manulife-sync');
        channel.onmessage = (event) => {
          const payload = event?.data as
            | { type?: string; locale?: unknown; textScale?: unknown }
            | undefined;
          if (payload?.type !== 'STAGE_LOCALE_CHANGE') return;
          applySyncPatch(payload.locale, payload.textScale);
        };
      } catch {
        // ignore BroadcastChannel errors
      }
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('message', onMessage);
      try {
        channel?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const pct = textScale === 'xlarge' ? '122%' : textScale === 'large' ? '112%' : '100%';
    document.documentElement.style.fontSize = pct;
    document.documentElement.lang = locale;
  }, [locale, textScale]);

  const setLocale = (l: HkLocale) => {
    localeRef.current = l;
    setLocaleState(l);
    try {
      window.localStorage.setItem('one-manulife-locale', l);
    } catch {
      // ignore
    }
    broadcastLocaleSync({ locale: l });
  };

  const setTextScale = (s: TextScale) => {
    textScaleRef.current = s;
    setTextScaleState(s);
    try {
      window.localStorage.setItem('one-manulife-text-scale', s);
    } catch {
      // ignore
    }
    broadcastLocaleSync({ textScale: s });
  };

  return (
    <LanguageAndA11yContext.Provider
      value={{ locale, setLocale, textScale, setTextScale, copy: HK_COPY[locale] }}
    >
      {children}
    </LanguageAndA11yContext.Provider>
  );
}

export function useHkLocale() {
  return useContext(LanguageAndA11yContext);
}

export function LanguageAndA11yControls({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, textScale, setTextScale } = useHkLocale();

  const controlHeight = compact ? 'min-h-[32px]' : 'min-h-[36px]'

  return (
    <div
      className="inline-flex flex-nowrap items-center gap-1"
      role="group"
      aria-label="Language and Accessibility Controls"
    >
      <div className="inline-flex border border-[#D4DAE2] bg-white overflow-hidden shrink-0">
        {(
          [
            { id: 'en', label: 'EN' },
            { id: 'zh-HK', label: '繁體' },
            { id: 'yue-HK', label: '粵語' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLocale(item.id)}
            aria-pressed={locale === item.id}
            className={`${controlHeight} px-2 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              locale === item.id
                ? 'bg-[#282B3E] text-white'
                : 'bg-white text-[#282B3E] hover:bg-[#F5F7F8]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {!compact ? (
        <div
          className="inline-flex border border-[#D4DAE2] bg-white overflow-hidden"
          role="group"
          aria-label="Text Size"
        >
          {(
            [
              { id: 'normal', label: 'A' },
              { id: 'large', label: 'A+' },
              { id: 'xlarge', label: 'A++' },
            ] as const
          ).map((sz) => (
            <button
              key={sz.id}
              type="button"
              onClick={() => setTextScale(sz.id)}
              aria-pressed={textScale === sz.id}
              className={`min-h-[36px] px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                textScale === sz.id
                  ? 'bg-[#00A758] text-white'
                  : 'bg-white text-[#282B3E] hover:bg-[#F5F7F8]'
              }`}
            >
              {sz.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

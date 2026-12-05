'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { HK_COPY, type HkDictionary, type HkLocale, type TextScale } from '@/lib/i18n/hkCopy';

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

  useEffect(() => {
    try {
      const savedLocale = window.localStorage.getItem('one-manulife-locale') as HkLocale | null;
      const savedScale = window.localStorage.getItem('one-manulife-text-scale') as TextScale | null;
      if (savedLocale && HK_COPY[savedLocale]) setLocaleState(savedLocale);
      if (savedScale === 'normal' || savedScale === 'large' || savedScale === 'xlarge') {
        setTextScaleState(savedScale);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const pct = textScale === 'xlarge' ? '122%' : textScale === 'large' ? '112%' : '100%';
    document.documentElement.style.fontSize = pct;
    document.documentElement.lang = locale;
  }, [locale, textScale]);

  const setLocale = (l: HkLocale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem('one-manulife-locale', l);
    } catch {
      // ignore
    }
  };

  const setTextScale = (s: TextScale) => {
    setTextScaleState(s);
    try {
      window.localStorage.setItem('one-manulife-text-scale', s);
    } catch {
      // ignore
    }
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

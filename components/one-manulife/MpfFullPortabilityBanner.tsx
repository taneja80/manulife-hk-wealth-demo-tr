'use client';

import React from 'react';
import { useHkLocale } from './LanguageAndA11yProvider';
import { EpistemicBadge } from './EpistemicPrimitives';

interface MpfFullPortabilityBannerProps {
  compact?: boolean;
  onLaunchEmpfHandoff?: () => void;
}

export function MpfFullPortabilityBanner({
  compact = false,
  onLaunchEmpfHandoff,
}: MpfFullPortabilityBannerProps) {
  const { copy } = useHkLocale();

  return (
    <div
      role="region"
      aria-label={copy.mpfPortability.title}
      className={`bg-[#E6FAF8] border border-[#B2ECE7] border-l-4 border-l-[#06C7BA] ${
        compact ? 'p-3' : 'p-4'
      } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
    >
      <div className="space-y-1 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#282B3E] text-[#06C7BA]">
            {copy.mpfPortability.dateBadge}
          </span>
          <EpistemicBadge kind="CONTINUE WITH PROVIDER" />
        </div>
        <h4 className="text-xs sm:text-sm font-bold text-[#282B3E]">
          {copy.mpfPortability.title}
        </h4>
        <p className="text-[11px] sm:text-xs text-[#1E202B] leading-relaxed">
          {copy.mpfPortability.description}
        </p>
      </div>

      {onLaunchEmpfHandoff ? (
        <button
          type="button"
          onClick={onLaunchEmpfHandoff}
          className="min-h-[40px] px-3.5 py-2 bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          {copy.mpfPortability.cta}
        </button>
      ) : null}
    </div>
  );
}

'use client';

import React from 'react';
import { useHkLocale, LanguageAndA11yControls } from './LanguageAndA11yProvider';
import { AdvisorNotificationsPopover } from './AdvisorNotificationsPopover';
import { AdvisorSettingsPopover } from './AdvisorSettingsPopover';

interface AdvisorCompactHeaderProps {
  advisorName?: string;
  activeNavLabel: string;
  clients: Array<{ id: string; full_name: string }>;
  lastRefreshedLabel?: string | null;
  refreshing?: boolean;
  failSafeMode: boolean;
  onToggleFailSafeMode: (next: boolean) => void;
  onOpenTodayQueue: () => void;
  onExportOverview: () => void;
  onRefresh: () => void;
  onOpenClientWorkspace: () => void;
  onOpenCopilot: () => void;
  onSelectAlert: (clientId: string, targetSection: 'review' | 'builder' | 'rails' | 'xray') => void;
  onResetDemo?: () => Promise<void> | void;
  compactEmbed?: boolean;
}

/**
 * Merges the previously 3-layer stacked header (breadcrumb + language bar + greeting/actions)
 * into one tight, responsive executive band — freeing ~90px vertical height so the 4 KPI cards
 * and top 5 priority clients sit cleanly above the fold on 1440x900 boardroom displays.
 */
export function AdvisorCompactHeader({
  advisorName = 'Alex',
  activeNavLabel,
  clients,
  lastRefreshedLabel,
  refreshing = false,
  failSafeMode,
  onToggleFailSafeMode,
  onOpenTodayQueue,
  onExportOverview,
  onRefresh,
  onOpenClientWorkspace,
  onOpenCopilot,
  onSelectAlert,
  onResetDemo,
  compactEmbed = false,
}: AdvisorCompactHeaderProps) {
  const { copy } = useHkLocale();

  return (
    <header className="bg-white border-b border-[#E2E6EA] px-4 sm:px-6 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Compact Greeting + Active Section Context */}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[#00A758] inline-block shrink-0" aria-hidden="true" />
            <h1 className="text-lg sm:text-xl font-bold text-[#282B3E] tracking-tight leading-tight">
              {copy.advisorHeader.greeting.replace('{name}', advisorName)}
            </h1>
          </div>
          <span className="text-xs font-semibold text-[#5B6172]">
            · {activeNavLabel}
          </span>
          {lastRefreshedLabel ? (
            <span className="hidden xl:inline text-[11px] text-[#5B6172] tabular-nums">
              ({copy.advisorHeader.updatedAt} {lastRefreshedLabel})
            </span>
          ) : null}
        </div>

        {/* Right: Single-Row Controls (Queue, Export, Refresh, Language/A11y, AI, Bell, Gear, Open) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenTodayQueue}
            className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] cursor-pointer"
          >
            {copy.advisorHeader.todayQueue}
          </button>

          {!compactEmbed ? (
            <button
              type="button"
              onClick={onExportOverview}
              className="hidden md:inline-flex items-center min-h-[36px] px-2.5 py-1.5 text-xs font-semibold border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] cursor-pointer"
            >
              {copy.advisorHeader.exportOverview}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold border border-[#D4DAE2] bg-[#F5F7F8] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
          >
            {refreshing ? '…' : copy.advisorHeader.refresh}
          </button>

          <LanguageAndA11yControls compact={compactEmbed} />

          <button
            type="button"
            onClick={onOpenCopilot}
            className="min-h-[36px] px-3 py-1.5 text-xs font-bold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer"
          >
            ✦ {copy.navAdvisor.copilot}
          </button>

          <AdvisorNotificationsPopover clients={clients} onSelectAlert={onSelectAlert} />

          <AdvisorSettingsPopover
            failSafeMode={failSafeMode}
            onToggleFailSafeMode={onToggleFailSafeMode}
            onResetDemo={onResetDemo}
          />

          {!compactEmbed ? (
            <button
              type="button"
              onClick={onOpenClientWorkspace}
              className="hidden xl:inline-flex items-center min-h-[36px] px-3 py-1.5 text-xs font-bold bg-[#282B3E] hover:bg-[#1A1C29] text-white cursor-pointer"
            >
              {copy.advisorHeader.openWorkspace}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

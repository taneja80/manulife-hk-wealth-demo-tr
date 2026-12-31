'use client';

import React from 'react';
import { CircleHelp, LogOut } from 'lucide-react';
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
  onOpenSupport?: () => void;
  onSignOut?: () => void;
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
  onOpenSupport,
  onSignOut,
  compactEmbed = false,
}: AdvisorCompactHeaderProps) {
  const { copy } = useHkLocale();

  return (
    <header className="bg-white border-b border-[#E2E6EA] px-4 sm:px-6 py-1.5">
      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 min-h-[40px]">
        {/* Left: Compact Greeting + Active Section Context */}
        <div className="flex items-baseline gap-x-2 min-w-0 shrink">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 bg-[#00A758] inline-block shrink-0" aria-hidden="true" />
            <h1 className="text-base sm:text-lg font-bold text-[#282B3E] tracking-tight leading-none truncate">
              {copy.advisorHeader.greeting.replace('{name}', advisorName)}
            </h1>
          </div>
          <span className="hidden sm:inline text-xs font-semibold text-[#5B6172] shrink-0">
            · {activeNavLabel}
          </span>
          {lastRefreshedLabel ? (
            <span className="hidden 2xl:inline text-[11px] text-[#5B6172] tabular-nums shrink-0">
              ({copy.advisorHeader.updatedAt} {lastRefreshedLabel})
            </span>
          ) : null}
        </div>

        {/* Right: Single-Row Controls — nowrap so boardroom 1440×900 keeps one band */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onOpenTodayQueue}
            className="min-h-[32px] px-2 py-1 text-[11px] font-semibold border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] cursor-pointer whitespace-nowrap"
          >
            {copy.advisorHeader.todayQueue}
          </button>

          {!compactEmbed ? (
            <button
              type="button"
              onClick={onExportOverview}
              className="hidden lg:inline-flex items-center min-h-[32px] px-2 py-1 text-[11px] font-semibold border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-[#282B3E] cursor-pointer whitespace-nowrap"
            >
              {copy.advisorHeader.exportOverview}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="min-h-[32px] px-2 py-1 text-[11px] font-semibold border border-[#D4DAE2] bg-[#F5F7F8] hover:border-[#00A758] text-[#282B3E] cursor-pointer whitespace-nowrap"
          >
            {refreshing ? '…' : copy.advisorHeader.refresh}
          </button>

          <LanguageAndA11yControls compact />

          <button
            type="button"
            onClick={onOpenCopilot}
            className="min-h-[32px] px-2.5 py-1 text-[11px] font-bold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer whitespace-nowrap"
          >
            {copy.navAdvisor.copilot}
          </button>

          <AdvisorNotificationsPopover clients={clients} onSelectAlert={onSelectAlert} />

          <AdvisorSettingsPopover
            failSafeMode={failSafeMode}
            onToggleFailSafeMode={onToggleFailSafeMode}
            onResetDemo={onResetDemo}
            onExportOverview={!compactEmbed ? onExportOverview : undefined}
            onOpenClientWorkspace={!compactEmbed ? onOpenClientWorkspace : undefined}
          />

          {!compactEmbed && onOpenSupport ? (
            <button
              type="button"
              onClick={onOpenSupport}
              aria-label="Help and support"
              className="min-[1001px]:hidden min-h-[32px] min-w-[32px] inline-flex items-center justify-center border border-[#D4DAE2] bg-white text-[#5B6172] hover:border-[#00A758] hover:text-[#282B3E] cursor-pointer shrink-0"
            >
              <CircleHelp size={15} />
            </button>
          ) : null}

          {!compactEmbed && onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              className="min-[1001px]:hidden min-h-[32px] min-w-[32px] inline-flex items-center justify-center border border-[#D4DAE2] bg-white text-[#5B6172] hover:border-[#282B3E] hover:text-[#282B3E] cursor-pointer shrink-0"
            >
              <LogOut size={15} />
            </button>
          ) : null}

          {!compactEmbed ? (
            <button
              type="button"
              onClick={onOpenClientWorkspace}
              className="hidden 2xl:inline-flex items-center min-h-[32px] px-2.5 py-1 text-[11px] font-bold bg-[#282B3E] hover:bg-[#1A1C29] text-white cursor-pointer whitespace-nowrap"
            >
              {copy.advisorHeader.openWorkspace}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

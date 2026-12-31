'use client';

import React from 'react';
import { useHkLocale } from './LanguageAndA11yProvider';

export type ClientNavTab = 'home' | 'wealth' | 'goals' | 'activity';

export type ResolvedClientPortalTab = 'home' | 'wealth' | 'goals' | 'activity' | 'ask' | 'privacyHealth' | 'health';

export function resolveClientPortalTab(tab?: string): ResolvedClientPortalTab {
  switch (tab) {
    case 'wealth':
      return 'wealth';
    case 'goals':
    case 'plan':
      return 'goals';
    case 'activity':
    case 'approvals':
      return 'activity';
    case 'ask':
      return 'ask';
    case 'privacyHealth':
    case 'privacy_health':
    case 'profile':
    case 'consent':
      return 'privacyHealth';
    case 'health':
      return 'health';
    case 'home':
    default:
      return 'home';
  }
}

interface ClientMobileBottomNavProps {
  activeTab: ClientNavTab | null;
  onSelectTab: (tab: ClientNavTab) => void;
  forceShow?: boolean; // True when rendered inside /demo-stage mobile phone frame
  pendingApprovalsCount?: number;
}

export function ClientMobileBottomNav({
  activeTab,
  onSelectTab,
  forceShow = false,
  pendingApprovalsCount = 0,
}: ClientMobileBottomNavProps) {
  const { copy } = useHkLocale();

  const items: Array<{ id: ClientNavTab; label: string; icon: string; badge?: number }> = [
    { id: 'home', label: copy.navClient.home, icon: '⌂' },
    { id: 'wealth', label: copy.navClient.wealth, icon: '◧' },
    { id: 'goals', label: copy.navClient.goals, icon: '◎' },
    { id: 'activity', label: copy.navClient.activity, icon: '≡', badge: pendingApprovalsCount },
  ];

  return (
    <nav
      aria-label="Client Mobile Navigation"
      className={`${
        forceShow ? 'fixed' : 'fixed md:hidden'
      } bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E6EA] shadow-[0_-2px_10px_rgba(0,0,0,0.06)]`}
    >
      <div className="grid grid-cols-4 max-w-lg mx-auto">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-[#007A40] border-t-2 border-t-[#00A758] bg-[#E9F7F0]/40'
                  : 'text-[#5B6172] border-t-2 border-t-transparent hover:text-[#282B3E]'
              }`}
            >
              <span className="text-base leading-none" aria-hidden="true">
                {item.icon}
              </span>
              <span className="truncate max-w-full">{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute top-1.5 right-2.5 min-w-[16px] h-4 px-1 bg-[#EC6453] text-white text-[9px] font-bold flex items-center justify-center rounded-full tabular-nums">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

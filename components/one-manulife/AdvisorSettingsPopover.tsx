'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { resetDemoPrepTimer } from '@/lib/telemetry/demoTelemetry';
import { Scene12ImpactModal } from './Scene12ImpactModal';

interface AdvisorSettingsPopoverProps {
  failSafeMode: boolean;
  onToggleFailSafeMode: (next: boolean) => void;
  onResetDemo?: () => Promise<void> | void;
  onExportOverview?: () => void;
  onOpenClientWorkspace?: () => void;
}

export function AdvisorSettingsPopover({
  failSafeMode,
  onToggleFailSafeMode,
  onResetDemo,
  onExportOverview,
  onOpenClientWorkspace,
}: AdvisorSettingsPopoverProps) {
  const [open, setOpen] = useState(false);
  const [impactOpen, setImpactOpen] = useState(false);
  const [healthText, setHealthText] = useState<string | null>(null);
  const [healthIsError, setHealthIsError] = useState(false);
  const [checking, setChecking] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOtherPopover = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source !== 'settings') setOpen(false);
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

  async function runQuickHealthCheck() {
    setChecking(true);
    setHealthText(null);
    setHealthIsError(false);
    try {
      const res = await fetch('/api/health?diagnostics=1', { cache: 'no-store', credentials: 'include' });
      const data = await res.json();
      if (data.ok) {
        setHealthText(
          `Ready · ${data.checks?.clientCount ?? 0} clients · Live Assist ${data.checks?.vertexConfigured ? 'Ready' : 'Standby'}`
        );
      } else {
        setHealthIsError(true);
        setHealthText(
          `Check warning: ${data.checks?.dbError || data.checks?.diagnostics || 'Not fully ready'}`
        );
      }
    } catch {
      setHealthIsError(true);
      setHealthText('Unable to verify workspace readiness right now.');
    } finally {
      setChecking(false);
    }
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
                new CustomEvent('one-manulife:close-popovers', { detail: { source: 'settings' } })
              );
            }
            return next;
          });
        }}
        aria-label="Workspace and Demo Settings"
        aria-expanded={open}
        className="min-h-[38px] min-w-[38px] px-2 flex items-center justify-center border border-[#E2E6EA] bg-white hover:border-[#00A758] text-[#282B3E] cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
        </svg>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Workspace Settings"
          className="absolute right-0 mt-2 w-72 bg-white border border-[#E2E6EA] border-t-4 border-t-[#282B3E] shadow-xl z-50 p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between border-b border-[#E2E6EA] pb-2">
            <span className="font-bold text-[#282B3E]">Advisor Workspace Settings</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close settings"
              className="text-[#5B6172] hover:text-[#282B3E] font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>

          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <div>
              <div className="font-semibold text-[#282B3E]">
                {failSafeMode ? 'Fail-Safe Mode' : 'Live Advisory Assist'}
              </div>
              <div className="text-[11px] text-[#5B6172]">
                {failSafeMode
                  ? 'Offline reference responses when live assist is unavailable'
                  : 'Verified records & live reference assist active'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={failSafeMode}
              onChange={(e) => onToggleFailSafeMode(e.target.checked)}
              className="w-4 h-4 accent-[#00A758]"
              aria-label="Toggle Fail-Safe Mode"
            />
          </label>

          <div className="pt-2 border-t border-[#E2E6EA] space-y-2">
            {onExportOverview ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onExportOverview();
                }}
                className="lg:hidden w-full min-h-[36px] px-3 py-1.5 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-left font-semibold text-[#282B3E] cursor-pointer"
              >
                Export CSV
              </button>
            ) : null}

            {onOpenClientWorkspace ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenClientWorkspace();
                }}
                className="2xl:hidden w-full min-h-[36px] px-3 py-1.5 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-left font-semibold text-[#282B3E] cursor-pointer"
              >
                Open Client File →
              </button>
            ) : null}

            <button
              type="button"
              onClick={runQuickHealthCheck}
              disabled={checking}
              className="w-full min-h-[36px] px-3 py-1.5 border border-[#D4DAE2] bg-[#F5F7F8] hover:border-[#00A758] text-left font-semibold text-[#282B3E] cursor-pointer"
            >
              {checking ? 'Checking workspace readiness...' : 'Run Workspace Readiness Check'}
            </button>
            {healthText ? (
              <div
                role={healthIsError ? 'alert' : 'status'}
                className={`text-[11px] font-mono px-2.5 py-1.5 border ${
                  healthIsError
                    ? 'text-[#C63D2F] bg-[#FFF3F1] border-[#F5C2BB]'
                    : 'text-[#007A40] bg-[#E9F7F0] border-[#BFE8D3]'
                }`}
              >
                {healthText}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => {
                resetDemoPrepTimer();
                setHealthText('Session prep-time timer restarted at 0s.');
              }}
              className="w-full min-h-[36px] px-3 py-1.5 border border-[#D4DAE2] bg-white hover:border-[#282B3E] text-left font-semibold text-[#282B3E] cursor-pointer"
            >
              Restart Session Prep Timer
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setImpactOpen(true);
              }}
              className="w-full min-h-[36px] px-3 py-1.5 border border-[#00A758] bg-[#E9F7F0] hover:bg-[#D5F2E3] text-left font-semibold text-[#007A40] cursor-pointer"
            >
              Pilot &amp; Governance Summary
            </button>

            <Link
              href="/demo-stage"
              onClick={() => setOpen(false)}
              className="block w-full min-h-[36px] px-3 py-2 bg-[#282B3E] text-white font-semibold text-center"
            >
              Launch Split-Screen Stage ↗
            </Link>

            {onResetDemo ? (
              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await onResetDemo();
                }}
                className="w-full min-h-[36px] px-3 py-1.5 border border-[#EC6453] text-[#C63D2F] hover:bg-[#FFF2F0] font-semibold cursor-pointer"
              >
                Reset Demo Book
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      <Scene12ImpactModal open={impactOpen} onClose={() => setImpactOpen(false)} />
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

interface SupportCentreModalProps {
  open: boolean;
  onClose: () => void;
  surface?: 'advisor' | 'client';
}

export function SupportCentreModal({
  open,
  onClose,
  surface = 'advisor',
}: SupportCentreModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const isAdvisor = surface === 'advisor';

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="One Manulife Support and Compliance Reference"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white max-w-2xl w-full border border-[#E2E6EA] border-t-4 border-t-[#00A758] shadow-2xl overflow-hidden">
        <div className="bg-[#282B3E] text-white p-5 flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
              {isAdvisor
                ? 'One Manulife Hong Kong · Support & Governance Reference'
                : 'One Manulife Hong Kong · Client Privacy & Support'}
            </div>
            <h2 className="text-base sm:text-lg font-bold mt-1">
              {isAdvisor
                ? 'Advisor Support Centre & Hong Kong Regulatory Guardrails'
                : 'Support Centre & Your Privacy Protections'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Support Centre"
            className="min-h-[38px] min-w-[38px] text-white hover:bg-white/10 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-[#1E202B] max-h-[74vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5 space-y-1">
              <div className="font-bold text-[#282B3E]">HK IA GL27 (Policy Replacement)</div>
              <p className="text-[#5B6172]">
                Prefer additive layering or contractual Term-to-Permanent conversion. Replacing an existing life policy
                requires an IFS-PR disclosure and carries a 21-calendar-day cooling-off period.
              </p>
            </div>
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5 space-y-1">
              <div className="font-bold text-[#282B3E]">HK PDPO &amp; Principle 9 (Health Privacy)</div>
              <p className="text-[#5B6172]">
                Medical claims, diagnoses, and receipts live exclusively in the client&apos;s Private Health Vault and
                are kept strictly private from Advisor View, Presentation Mode, and AI reference tools.
              </p>
            </div>
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5 space-y-1">
              <div className="font-bold text-[#282B3E]">eMPF &amp; 21 Dec 2026 Full Portability</div>
              <p className="text-[#5B6172]">
                Manulife MPF schemes operate on Hong Kong&apos;s centralized eMPF Platform. MPF consolidation &amp; TVC
                actions hand off cleanly as &ldquo;Continue with provider&rdquo; without assumed callbacks.
              </p>
            </div>
            <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3.5 space-y-1">
              <div className="font-bold text-[#282B3E]">AI Governance (SFC 24EC55 / PCPD 2026)</div>
              <p className="text-[#5B6172]">
                AI assists, humans advise. Recommendations draw exclusively from the 9 approved model portfolios with a
                mandatory Current / Proposed / No Change comparator.
              </p>
            </div>
          </div>

          <div
            className={`flex flex-wrap items-center gap-2 pt-3 border-t border-[#E2E6EA] ${
              isAdvisor ? 'justify-between' : 'justify-end'
            }`}
          >
            {isAdvisor ? (
              <div className="flex flex-wrap gap-2 items-center">
                <Link
                  href="/demo-stage"
                  onClick={onClose}
                  className="min-h-[38px] px-3.5 py-2 bg-[#00A758] text-white font-semibold inline-flex items-center"
                >
                  Open 12-Scene Split-Screen Stage ↗
                </Link>
                <span className="text-[11px] text-[#5B6172]">
                  Workspace readiness check available in Settings
                </span>
              </div>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 bg-[#282B3E] text-white font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

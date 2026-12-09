'use client';

import React from 'react';
import { formatSubmissionStatusLabel } from '@/lib/ui/humanLanguage';

export function LoadingSkeletonCard({
  lines = 3,
  label = 'Loading…',
}: {
  lines?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className="bg-white border border-[#E2E6EA] rounded-md p-4 space-y-2.5 animate-pulse"
    >
      <div className="h-3.5 w-1/3 bg-[#E6EAEF] rounded" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={`h-3 bg-[#EEF1F5] rounded ${idx === lines - 1 ? 'w-3/5' : 'w-full'}`}
        />
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

const VISUAL_STEPS = [
  { key: 'Draft', label: 'Draft' },
  { key: 'Sent', label: 'Sent' },
  { key: 'Client Approved', label: 'Signed' },
  { key: 'Supervisor Approved', label: 'Checked' },
  { key: 'With Provider: Awaiting confirmation', label: 'Submitted' },
  { key: 'Confirmed', label: 'Confirmed' },
] as const;

export function ProposalProgressStepper({
  railState,
  processingChannel,
}: {
  railState: string;
  processingChannel: string;
}) {
  const isException = railState === 'Ops Exception';
  const stepIndex = VISUAL_STEPS.findIndex((s) => s.key === railState);
  const effectiveIdx = stepIndex >= 0 ? stepIndex : 0;

  const nextStepHint = isException
    ? 'Action needed: Service & Operations team is reviewing this submission (no duplicate submission sent).'
    : railState === 'Draft' || railState === 'Sent'
    ? 'Next step: Client reviews comparison and completes 1-tap e-signature.'
    : railState === 'Client Approved'
    ? 'Next step: Supervisor suitability sign-off, then submit to Manulife administration.'
    : railState === 'Supervisor Approved'
    ? `Next step: Submit signed instruction to ${processingChannel}.`
    : railState === 'With Provider: Awaiting confirmation'
    ? `In progress: Awaiting official confirmation from ${processingChannel}.`
    : 'Completed: Official confirmation recorded on both advisor and client records.';

  return (
    <div className="bg-[#FAFBFD] border border-[#E8ECF0] rounded-md p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-[#282B3E]">
          Status:{' '}
          <span className={isException ? 'text-[#C63D2F]' : 'text-[#007A40]'}>
            {formatSubmissionStatusLabel(railState)}
          </span>
        </span>
        <span className="text-[#5B6172] tabular-nums">
          {isException ? 'Paused for review' : `Step ${effectiveIdx + 1} of ${VISUAL_STEPS.length}`}
        </span>
      </div>

      {/* Horizontal Visual Stepper */}
      <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Proposal submission progress">
        {VISUAL_STEPS.map((step, idx) => {
          const completed = !isException && effectiveIdx > idx;
          const current = !isException && effectiveIdx === idx;
          return (
            <li key={step.key} className="flex flex-col items-center text-center gap-1">
              <div className="flex items-center w-full">
                <span
                  className={`h-0.5 flex-1 ${
                    idx === 0
                      ? 'bg-transparent'
                      : completed || current
                      ? 'bg-[#00A758]'
                      : 'bg-[#DCE2E8]'
                  }`}
                />
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-colors ${
                    completed
                      ? 'bg-[#00A758] text-white'
                      : current
                      ? 'bg-[#282B3E] text-white ring-4 ring-[#00A758]/20'
                      : 'bg-[#E8ECF0] text-[#5B6172]'
                  }`}
                >
                  {completed ? '✓' : idx + 1}
                </span>
                <span
                  className={`h-0.5 flex-1 ${
                    idx === VISUAL_STEPS.length - 1
                      ? 'bg-transparent'
                      : completed
                      ? 'bg-[#00A758]'
                      : 'bg-[#DCE2E8]'
                  }`}
                />
              </div>
              <span
                className={`text-[11px] leading-tight ${
                  current
                    ? 'font-bold text-[#282B3E]'
                    : completed
                    ? 'font-semibold text-[#007A40]'
                    : 'text-[#5B6172]'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      <div
        className={`text-xs px-3 py-2 rounded ${
          isException
            ? 'bg-[#FFF2F0] text-[#8E261A] border border-[#F5C2BC]'
            : 'bg-white text-[#5B6172] border border-[#E8ECF0]'
        }`}
      >
        {nextStepHint}
      </div>
    </div>
  );
}

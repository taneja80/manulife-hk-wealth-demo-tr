'use client';

import React from 'react';
import type { Protection360Report } from '@/lib/quant/protection360';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { IllustrationWatermarkFrame, WhyAmISeeingThisDrawer } from './EpistemicPrimitives';

interface Protection360WheelProps {
  report: Protection360Report;
}

function quadrantColor(status: 'Covered' | 'Partial Gap' | 'Unprotected') {
  if (status === 'Covered') return '#00A758';
  if (status === 'Partial Gap') return '#E89B2D';
  return '#EC6453';
}

export function Protection360Wheel({ report }: Protection360WheelProps) {
  const qMap = {
    medical: report.quadrants.find((q) => q.key === 'medical'),
    ci: report.quadrants.find((q) => q.key === 'critical_illness'),
    life: report.quadrants.find((q) => q.key === 'life_income'),
    disability: report.quadrants.find((q) => q.key === 'disability_accident'),
  };

  return (
    <IllustrationWatermarkFrame label="PROTECTION 360° DIAGNOSTIC · ILLUSTRATION ONLY">
      <div className="p-5">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          {/* 4-Quadrant Radial SVG Wheel */}
          <div className="shrink-0 flex flex-col items-center">
            <svg
              viewBox="0 0 180 180"
              className="w-40 h-40"
              role="img"
              aria-label={`Protection 360 overall score ${report.overallScore} out of 100`}
            >
              {/* Top-Right: Medical / VHIS */}
              <path
                d="M 94 16 A 74 74 0 0 1 164 86 L 128 86 A 38 38 0 0 0 94 52 Z"
                fill={quadrantColor(qMap.medical?.status || 'Unprotected')}
              />
              {/* Bottom-Right: Critical Illness */}
              <path
                d="M 164 94 A 74 74 0 0 1 94 164 L 94 128 A 38 38 0 0 0 128 94 Z"
                fill={quadrantColor(qMap.ci?.status || 'Unprotected')}
              />
              {/* Bottom-Left: Life / Income */}
              <path
                d="M 86 164 A 74 74 0 0 1 16 94 L 52 94 A 38 38 0 0 0 86 128 Z"
                fill={quadrantColor(qMap.life?.status || 'Unprotected')}
              />
              {/* Top-Left: Disability / Accident */}
              <path
                d="M 16 86 A 74 74 0 0 1 86 16 L 86 52 A 38 38 0 0 0 52 86 Z"
                fill={quadrantColor(qMap.disability?.status || 'Unprotected')}
              />
              <circle cx="90" cy="90" r="34" fill="#FFFFFF" />
              <text
                x="90"
                y="87"
                textAnchor="middle"
                className="fill-[#282B3E] text-[24px] font-bold"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {report.overallScore}
              </text>
              <text x="90" y="104" textAnchor="middle" className="fill-[#5B6172] text-[9px] font-semibold">
                / 100 SCORE
              </text>
            </svg>
            <div className="flex items-center gap-3 text-[10px] text-[#5B6172] mt-1">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 bg-[#00A758] inline-block" /> Covered
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 bg-[#E89B2D] inline-block" /> Partial Gap
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 bg-[#EC6453] inline-block" /> Unprotected
              </span>
            </div>
          </div>

          {/* Right: 4 Quadrant Cards */}
          <div className="flex-1 w-full">
            <h3 className="text-base font-bold text-[#282B3E]">Protection 360° Coverage Check</h3>
            <p className="text-xs text-[#5B6172] mt-0.5 mb-3">{report.headlineNudge}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {report.quadrants.map((q) => {
                const borderCol =
                  q.status === 'Covered'
                    ? 'border-l-[#00A758]'
                    : q.status === 'Partial Gap'
                    ? 'border-l-[#E89B2D]'
                    : 'border-l-[#EC6453]';
                const pillCol =
                  q.status === 'Covered'
                    ? 'bg-[#E9F7F0] text-[#007A40]'
                    : q.status === 'Partial Gap'
                    ? 'bg-[#FFF6EB] text-[#9A5B00]'
                    : 'bg-[#FFF2F0] text-[#C63D2F]';

                return (
                  <div
                    key={q.key}
                    className={`bg-[#F5F7F8] border border-[#E2E6EA] border-l-4 ${borderCol} p-3 text-xs`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#282B3E]">{q.label}</span>
                      <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 ${pillCol}`}>
                        {q.status}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between text-[11px] text-[#5B6172] tabular-nums">
                      <span>
                        Current: <strong className="text-[#1E202B]">{formatHkdCompact(q.currentCoverHkd)}</strong>
                      </span>
                      <span>Guideline: {formatHkdCompact(q.illustrativeBenchmarkHkd)}</span>
                    </div>
                    <p className="text-[11px] text-[#5B6172] mt-1 leading-snug">{q.summary}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <WhyAmISeeingThisDrawer rule={report.whyAmISeeingThis} />
      </div>
    </IllustrationWatermarkFrame>
  );
}

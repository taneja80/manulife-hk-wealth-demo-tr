'use client';

import React, { useMemo, useState } from 'react';
import {
  buildPortfolioBreakdown,
  type PortfolioDimension,
} from '@/lib/quant/portfolioAnalytics';
import type { PillarKey } from '@/lib/quant/holisticSummary';
import { formatAsOf, type DemoSurface } from '@/lib/types/one-manulife';
import { formatCurrencyCompact, type DisplayCurrency } from '@/lib/format';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';
import type { Holding } from '@/lib/types';

interface HoldingsDrilldownPanelProps {
  holdings: Holding[];
  riskProfile: string;
  surface: DemoSurface;
  currency?: DisplayCurrency;
  excludedPillars?: PillarKey[];
  onActionCta?: () => void;
  actionCtaLabel?: string;
}

const DIMENSION_IDS: PortfolioDimension[] = [
  'asset_class',
  'product',
  'fund',
  'account',
  'currency',
];

export function HoldingsDrilldownPanel({
  holdings,
  riskProfile,
  surface,
  currency = 'HKD',
  excludedPillars = [],
  onActionCta,
  actionCtaLabel,
}: HoldingsDrilldownPanelProps) {
  const { copy } = useHkLocale();
  const dimensionTabs = DIMENSION_IDS.map((id) => ({
    id,
    label: copy.wave1Copy.holdings.dimensions[id],
  }));
  const [dimension, setDimension] = useState<PortfolioDimension>('asset_class');
  const [selectedSliceKey, setSelectedSliceKey] = useState<string | null>(null);
  const [showContext, setShowContext] = useState(true);

  const report = useMemo(
    () => buildPortfolioBreakdown(holdings, riskProfile, dimension),
    [holdings, riskProfile, dimension],
  );

  const activeSlice =
    report.slices.find((s) => s.key === selectedSliceKey) || null;

  const fmt = (val: number | null | undefined) => formatCurrencyCompact(val, currency);

  return (
    <section
      aria-label="Drillable AUM and Portfolio Breakdown"
      className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#282B3E] rounded-md p-4 sm:p-5 space-y-4"
    >
      {/* Layer 0: Reconciled Summary, Attribution, Freshness & Coverage Scope */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-3 border-b border-[#E8ECF0]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5B6172]">
              {copy.wave1Copy.holdings.title}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]">
              {copy.wave1Copy.holdings.reconciledBadge}
            </span>
            <span
              className={`text-[10px] font-medium px-2 py-0.5 border ${
                report.freshness.status === 'known'
                  ? 'bg-[#F5F7F8] text-[#5B6172] border-[#E2E6EA]'
                  : 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
              }`}
            >
              {report.freshness.label}
            </span>
            {excludedPillars.length > 0 && surface !== 'client' ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
                Excludes unshared: {excludedPillars.map((p) => p.toUpperCase()).join(', ')}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-2xl font-bold text-[#282B3E] tabular-nums">
              {fmt(report.totalAumHkd)}
            </span>
            <span
              className={`text-xs font-semibold tabular-nums ${
                report.marketMovementHkd >= 0 ? 'text-[#007A40]' : 'text-[#C63D2F]'
              }`}
            >
              Market movement vs. cost: {report.marketMovementHkd >= 0 ? '+' : ''}
              {fmt(report.marketMovementHkd)} ({report.marketMovementPct >= 0 ? '+' : ''}
              {report.marketMovementPct}%)
            </span>
            <span className="text-xs text-[#5B6172] tabular-nums">
              Weighted fee: <strong className="text-[#282B3E]">{report.weightedFeePct.toFixed(2)}% p.a.</strong> (~{fmt(report.annualFeeHkd)}/yr)
            </span>
          </div>

          <p className="text-[11px] text-[#5B6172]">
            {copy.wave1Copy.holdings.scopeNote}
          </p>
        </div>

        {onActionCta ? (
          <button
            type="button"
            onClick={onActionCta}
            className="min-h-[40px] px-4 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            {actionCtaLabel || 'Model Rebalance Proposal →'}
          </button>
        ) : null}
      </div>

      {/* Concentration / ILP Future Premium Alerts */}
      {report.concentrationAlerts.length > 0 ||
      (report.ilpDualView.hasIlp &&
        (report.ilpDualView.existingAsiaPct >= 50 ||
          (report.ilpDualView.futureAsiaPct ?? 0) >= 80)) ? (
        <div className="p-3 bg-[#FFF8EE] border border-[#F3D8B0] border-l-4 border-l-[#E89B2D] text-xs space-y-1">
          <div className="font-bold text-[#9A5B00]">
            ▲ Concentration &amp; Allocation Drift Check
          </div>
          {report.concentrationAlerts.map((alert) => (
            <div key={alert} className="text-[#7A4500]">
              • {alert}
            </div>
          ))}
          {report.ilpDualView.hasIlp && report.ilpDualView.futureAsiaPct !== null ? (
            <div className="text-[#7A4500]">
              • ILP Dual View: <strong>{report.ilpDualView.existingAsiaPct}%</strong> of existing ILP units and{' '}
              <strong>{report.ilpDualView.futureAsiaPct}%</strong> of ongoing future premiums flow into HK/China Equity.
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Layer 1: 5-Dimension Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label={copy.wave1Copy.holdings.dimensionLabel}
        >
          {dimensionTabs.map((t) => {
            const active = dimension === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setDimension(t.id);
                  setSelectedSliceKey(null);
                }}
                className={`min-h-[34px] px-3 py-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#282B3E] text-white border-[#282B3E]'
                    : 'bg-[#F8F9FB] text-[#282B3E] border-[#E2E6EA] hover:border-[#00A758]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowContext((v) => !v)}
          className="text-xs font-semibold text-[#007A40] hover:underline cursor-pointer"
        >
          {showContext ? 'Hide Target vs. Current ▲' : 'Show Target vs. Current ▼'}
        </button>
      </div>

      {holdings.length === 0 ? (
        <div
          aria-live="polite"
          className="p-5 bg-[#F8F9FB] border border-dashed border-[#C7CFD9] text-xs text-[#5B6172]"
        >
          {copy.wave1Copy.holdings.noHoldings}
        </div>
      ) : (
        <div aria-live="polite" className="space-y-4">
          {/* Layer 2: Horizontal Stacked Allocation Bar + Clickable Breakdown Table */}
          <div className="space-y-3">
            <div
              className="w-full h-3.5 bg-[#EBEEF2] rounded-sm flex overflow-hidden"
              role="group"
              aria-label={`Allocation breakdown: ${report.slices
                .map((s) => `${s.label} ${s.weightPct}%`)
                .join(', ')}`}
            >
              {report.slices.map((slice) => (
                <button
                  key={slice.key}
                  type="button"
                  title={`${slice.label}: ${slice.weightPct}% (${fmt(slice.valueHkd)})`}
                  onClick={() =>
                    setSelectedSliceKey((prev) => (prev === slice.key ? null : slice.key))
                  }
                  style={{
                    width: `${Math.max(2, slice.weightPct)}%`,
                    backgroundColor: slice.color,
                  }}
                  className="h-full border-r border-white/40 last:border-r-0 cursor-pointer hover:opacity-90 transition-opacity"
                  aria-label={`Inspect ${slice.label} (${slice.weightPct}%)`}
                />
              ))}
            </div>

            <div className="overflow-x-auto border border-[#E8ECF0] rounded-md">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F8F9FB] text-left text-[#5B6172] border-b border-[#E8ECF0]">
                    <th className="py-2 px-3 font-semibold">{copy.wave1Copy.holdings.dimensionLabel} ({dimensionTabs.find((t) => t.id === dimension)?.label})</th>
                    <th className="py-2 px-3 font-semibold text-right">Weight</th>
                    <th className="py-2 px-3 font-semibold text-right">Market Value</th>
                    <th className="py-2 px-3 font-semibold text-right">Movement vs. Cost</th>
                    <th className="py-2 px-3 font-semibold text-right">Avg Fee</th>
                    <th className="py-2 px-3 font-semibold text-right">Drill-In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8ECF0]">
                  {report.slices.map((slice) => {
                    const selected = selectedSliceKey === slice.key;
                    return (
                      <tr
                        key={slice.key}
                        className={`transition-colors ${
                          selected ? 'bg-[#F2F7F4]' : 'hover:bg-[#FAFBFD]'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-semibold text-[#282B3E]">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 inline-block shrink-0 rounded-xs"
                              style={{ backgroundColor: slice.color }}
                              aria-hidden="true"
                            />
                            <span>{slice.label}</span>
                            <span className="text-[10px] font-normal text-[#5B6172]">
                              ({slice.itemCount})
                            </span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#282B3E]">
                          {slice.weightPct}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[#282B3E]">
                          {fmt(slice.valueHkd)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                            slice.marketMovementHkd >= 0 ? 'text-[#007A40]' : 'text-[#C63D2F]'
                          }`}
                        >
                          {slice.marketMovementHkd >= 0 ? '+' : ''}
                          {slice.marketMovementPct}%
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[#5B6172]">
                          {slice.weightedFeePct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedSliceKey((prev) =>
                                prev === slice.key ? null : slice.key,
                              )
                            }
                            className="px-2.5 py-1 rounded border border-[#D4DAE2] bg-white hover:border-[#00A758] text-[11px] font-semibold text-[#282B3E] cursor-pointer"
                          >
                            {selected ? 'Hide ▲' : 'View Funds →'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Layer 3: Underlying Fund / Account / Wrapper Drill-Down */}
          {activeSlice ? (
            <div className="bg-[#F8F9FB] border border-[#D4DAE2] rounded-md p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#282B3E]">
                  All Consented Holdings &gt; <span className="text-[#007A40]">{activeSlice.label}</span> ({activeSlice.items.length} item{activeSlice.items.length === 1 ? '' : 's'})
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSliceKey(null)}
                  className="text-xs font-semibold text-[#5B6172] hover:text-[#282B3E] cursor-pointer"
                >
                  ← Back to full breakdown
                </button>
              </div>

              <div className="space-y-2">
                {activeSlice.items.map((item) => {
                  const mv = Number(item.market_value_hkd || 0);
                  const cost = Number(item.cost_basis_hkd || 0);
                  const diff = mv - cost;
                  const diffPct = cost > 0 ? ((diff / cost) * 100).toFixed(1) : '0.0';
                  return (
                    <div
                      key={item.id || item.product_name}
                      className="bg-white border border-[#E2E6EA] rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-[#282B3E]">{item.product_name}</div>
                        <div className="text-[11px] text-[#5B6172] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-medium text-[#282B3E]">
                            {item.source_system || item.category}
                          </span>
                          <span>· {item.asset_class}</span>
                          <span>· {item.currency || 'HKD'}</span>
                          <span>· {formatAsOf(item.as_of_at)}</span>
                          {item.future_premium_allocation_pct !== null &&
                          item.future_premium_allocation_pct !== undefined ? (
                            <span className="px-1.5 py-0.5 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1] font-semibold">
                              Future premiums: {item.future_premium_allocation_pct}%
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-sm font-bold text-[#282B3E]">{fmt(mv)}</div>
                        <div className="text-[11px] text-[#5B6172]">
                          Cost {fmt(cost)} ·{' '}
                          <span className={diff >= 0 ? 'text-[#007A40] font-semibold' : 'text-[#C63D2F] font-semibold'}>
                            {diff >= 0 ? '+' : ''}
                            {diffPct}%
                          </span>{' '}
                          · Fee {Number(item.annual_fee_pct || 0).toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Layer 4: Target vs. Current Allocation Diverging Context */}
          {showContext ? (
            <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded-md p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#282B3E]">
                    Current Mix vs. Risk-Matched Benchmark ({report.benchmarkModelCode}: {report.benchmarkModelName})
                  </div>
                  <div className="text-[11px] text-[#5B6172]">
                    Benchmark comparison illustration for {riskProfile} profile — not automatic advice.
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {report.targetVsCurrent.map((row) => (
                  <div key={row.assetClass} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <div className="col-span-4 sm:col-span-3 font-medium text-[#282B3E] truncate">
                      {row.assetClass}
                    </div>
                    <div className="col-span-5 sm:col-span-6 space-y-1">
                      <div className="w-full h-2 bg-[#E8ECF0] rounded-full overflow-hidden relative">
                        <div
                          className={`h-full ${
                            row.status === 'Overweight'
                              ? 'bg-[#E89B2D]'
                              : row.status === 'Underweight'
                              ? 'bg-[#3B5BDB]'
                              : 'bg-[#00A758]'
                          }`}
                          style={{ width: `${Math.min(100, row.currentPct)}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-[#5B6172] tabular-nums">
                        Current {row.currentPct}% vs. Target {row.targetPct}%
                      </div>
                    </div>
                    <div className="col-span-3 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums border ${
                          row.status === 'Overweight'
                            ? 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                            : row.status === 'Underweight'
                            ? 'bg-[#EEF2FF] text-[#2F46A8] border-[#C7D2FE]'
                            : 'bg-[#E9F7F0] text-[#007A40] border-[#BFE8D3]'
                        }`}
                      >
                        {row.status === 'Overweight'
                          ? `▲ +${row.driftPct}%`
                          : row.status === 'Underweight'
                          ? `▼ ${row.driftPct}%`
                          : '✓ Aligned'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

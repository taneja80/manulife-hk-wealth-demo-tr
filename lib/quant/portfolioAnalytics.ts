import { APPROVED_MODEL_PORTFOLIOS, mapClientRiskToModelTier, type ApprovedModelPortfolio } from '@/data/model-portfolios';
import {
  calculateReconciledAum,
  inferHoldingPillar,
  summarizeFreshness,
  type FreshnessMeta,
  type HoldingRow,
} from '@/lib/quant/holisticSummary';
import type { Holding } from '@/lib/types';

export type PortfolioDimension = 'asset_class' | 'product' | 'fund' | 'account' | 'currency';

export interface PortfolioSlice {
  key: string;
  label: string;
  valueHkd: number;
  weightPct: number;
  costBasisHkd: number;
  marketMovementHkd: number;
  marketMovementPct: number;
  weightedFeePct: number;
  itemCount: number;
  color: string;
  items: Holding[];
}

export interface AllocationDriftRow {
  assetClass: string;
  currentPct: number;
  targetPct: number;
  driftPct: number;
  status: 'Overweight' | 'Underweight' | 'Aligned';
}

export interface PortfolioBreakdownReport {
  dimension: PortfolioDimension;
  totalAumHkd: number;
  totalCostBasisHkd: number;
  marketMovementHkd: number;
  marketMovementPct: number;
  weightedFeePct: number;
  annualFeeHkd: number;
  benchmarkModelCode: string;
  benchmarkModelName: string;
  freshness: FreshnessMeta;
  slices: PortfolioSlice[];
  targetVsCurrent: AllocationDriftRow[];
  concentrationAlerts: string[];
  ilpDualView: {
    hasIlp: boolean;
    totalIlpHkd: number;
    existingAsiaPct: number;
    futureAsiaPct: number | null;
  };
}

const SLICE_COLORS = [
  '#00A758',
  '#282B3E',
  '#06C7BA',
  '#3B5BDB',
  '#E89B2D',
  '#7A8499',
  '#8B5CF6',
  '#EC6453',
];

export function toHoldingRow(h: Holding): HoldingRow {
  return {
    category: h.category,
    product_name: h.product_name,
    market_value_hkd: Number(h.market_value_hkd || 0),
    cost_basis_hkd: Number(h.cost_basis_hkd || 0),
    annual_fee_pct: Number(h.annual_fee_pct || 0),
    asset_class: h.asset_class,
    pillar: h.pillar ?? null,
    source_system: h.source_system ?? null,
    as_of_at: h.as_of_at ?? null,
    future_premium_allocation_pct: h.future_premium_allocation_pct ?? null,
  };
}

function productWrapperLabel(h: Holding): string {
  const pillar = inferHoldingPillar(toHoldingRow(h));
  if (pillar === 'ilp') return 'Investment-Linked (ILP)';
  if (pillar === 'mpf') return 'Retirement (MPF & TVC)';
  if (pillar === 'life') return 'Endowment / Savings';
  return 'Investments (iFUNDS)';
}

function dimensionKeyAndLabel(h: Holding, dimension: PortfolioDimension): { key: string; label: string } {
  if (dimension === 'asset_class') {
    const label = h.asset_class || 'Other';
    return { key: label, label };
  }
  if (dimension === 'product') {
    const label = productWrapperLabel(h);
    return { key: label, label };
  }
  if (dimension === 'fund') {
    const label = h.product_name || 'Unnamed Holding';
    return { key: label, label };
  }
  if (dimension === 'account') {
    const label = h.source_system || h.category || 'Manulife Account';
    return { key: label, label };
  }
  const currency = (h.currency || 'HKD').toUpperCase();
  return { key: currency, label: currency };
}

function canonicalAssetBucket(assetClass: string): string {
  const lower = (assetClass || '').toLowerCase();
  if (lower.includes('hk') || lower.includes('china') || lower.includes('asia equity')) {
    return 'HK/China Equity';
  }
  if (lower.includes('global equity') || lower.includes('equity')) {
    return 'Global Equity';
  }
  if (lower.includes('fixed income') || lower.includes('bond')) {
    return 'Fixed Income';
  }
  if (lower.includes('multi-asset') || lower.includes('balanced')) {
    return 'Multi-Asset Income';
  }
  if (lower.includes('money market') || lower.includes('cash') || lower.includes('conservative')) {
    return 'Money Market / Conservative';
  }
  return 'Fixed Income';
}

function selectBenchmarkModel(riskProfile: string): ApprovedModelPortfolio {
  const tier = mapClientRiskToModelTier(riskProfile);
  if (tier === 'Conservative') {
    return APPROVED_MODEL_PORTFOLIOS.find((m) => m.code === 'MNL-CB-02') || APPROVED_MODEL_PORTFOLIOS[0];
  }
  if (tier === 'Balanced') {
    return APPROVED_MODEL_PORTFOLIOS.find((m) => m.code === 'MNL-BB-05') || APPROVED_MODEL_PORTFOLIOS[4];
  }
  return APPROVED_MODEL_PORTFOLIOS.find((m) => m.code === 'MNL-GB-08') || APPROVED_MODEL_PORTFOLIOS[7];
}

export function buildPortfolioBreakdown(
  holdings: Holding[],
  riskProfile: string,
  dimension: PortfolioDimension,
  nowMs: number = Date.now(),
): PortfolioBreakdownReport {
  const rows = holdings.map(toHoldingRow);
  const { totalAumHkd } = calculateReconciledAum(rows);
  const totalCostBasisHkd = holdings.reduce((s, h) => s + Number(h.cost_basis_hkd || 0), 0);
  const marketMovementHkd = totalAumHkd - totalCostBasisHkd;
  const marketMovementPct =
    totalCostBasisHkd > 0 ? Number(((marketMovementHkd / totalCostBasisHkd) * 100).toFixed(1)) : 0;
  const annualFeeHkd = Math.round(
    holdings.reduce(
      (s, h) => s + Number(h.market_value_hkd || 0) * (Number(h.annual_fee_pct || 0) / 100),
      0,
    ),
  );
  const weightedFeePct =
    totalAumHkd > 0 ? Number(((annualFeeHkd / totalAumHkd) * 100).toFixed(2)) : 0;

  const groups = new Map<string, { label: string; items: Holding[] }>();
  for (const h of holdings) {
    const { key, label } = dimensionKeyAndLabel(h, dimension);
    const existing = groups.get(key);
    if (existing) existing.items.push(h);
    else groups.set(key, { label, items: [h] });
  }

  const sortedEntries = Array.from(groups.entries())
    .map(([key, g]) => {
      const valueHkd = g.items.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
      const costBasisHkd = g.items.reduce((s, h) => s + Number(h.cost_basis_hkd || 0), 0);
      const sliceMovementHkd = valueHkd - costBasisHkd;
      const sliceMovementPct =
        costBasisHkd > 0 ? Number(((sliceMovementHkd / costBasisHkd) * 100).toFixed(1)) : 0;
      const sliceFeePct =
        valueHkd > 0
          ? Number(
              g.items
                .reduce(
                  (s, h) =>
                    s +
                    (Number(h.market_value_hkd || 0) / valueHkd) *
                      Number(h.annual_fee_pct || 0),
                  0,
                )
                .toFixed(2),
            )
          : 0;
      const weightPct =
        totalAumHkd > 0 ? Number(((valueHkd / totalAumHkd) * 100).toFixed(1)) : 0;
      return {
        key,
        label: g.label,
        valueHkd,
        weightPct,
        costBasisHkd,
        marketMovementHkd: sliceMovementHkd,
        marketMovementPct: sliceMovementPct,
        weightedFeePct: sliceFeePct,
        itemCount: g.items.length,
        items: g.items
          .slice()
          .sort((a, b) => Number(b.market_value_hkd || 0) - Number(a.market_value_hkd || 0)),
      };
    })
    .sort((a, b) => b.valueHkd - a.valueHkd);

  const slices: PortfolioSlice[] = sortedEntries.map((entry, idx) => ({
    ...entry,
    color: SLICE_COLORS[idx % SLICE_COLORS.length],
  }));

  const benchmark = selectBenchmarkModel(riskProfile);
  const bucketTotals = new Map<string, number>();
  for (const h of holdings) {
    const bucket = canonicalAssetBucket(h.asset_class);
    bucketTotals.set(bucket, (bucketTotals.get(bucket) || 0) + Number(h.market_value_hkd || 0));
  }

  const targetByBucket: Array<[string, number]> = [
    ['Global Equity', benchmark.allocation.globalEquityPct],
    ['HK/China Equity', benchmark.allocation.hkChinaAsiaEquityPct],
    ['Fixed Income', benchmark.allocation.globalFixedIncomePct],
    ['Multi-Asset Income', benchmark.allocation.multiAssetIncomePct],
    ['Money Market / Conservative', benchmark.allocation.cashMoneyMarketPct],
  ];

  const targetVsCurrent: AllocationDriftRow[] = targetByBucket.map(([assetClass, targetPct]) => {
    const val = bucketTotals.get(assetClass) || 0;
    const currentPct = totalAumHkd > 0 ? Number(((val / totalAumHkd) * 100).toFixed(1)) : 0;
    const driftPct = Number((currentPct - targetPct).toFixed(1));
    const status: AllocationDriftRow['status'] =
      driftPct >= 5 ? 'Overweight' : driftPct <= -5 ? 'Underweight' : 'Aligned';
    return { assetClass, currentPct, targetPct, driftPct, status };
  });

  const concentrationAlerts: string[] = [];
  const hkChinaRow = targetVsCurrent.find((r) => r.assetClass === 'HK/China Equity');
  if (hkChinaRow && hkChinaRow.currentPct >= 35) {
    concentrationAlerts.push(
      `HK/China Equity is ${hkChinaRow.currentPct}% of consented wealth (${hkChinaRow.driftPct >= 0 ? `+${hkChinaRow.driftPct}%` : `${hkChinaRow.driftPct}%`} vs. ${benchmark.code} benchmark).`,
    );
  }
  const mmRow = targetVsCurrent.find((r) => r.assetClass === 'Money Market / Conservative');
  if (mmRow && mmRow.currentPct >= 35) {
    concentrationAlerts.push(
      `${mmRow.currentPct}% sits in Money Market / Conservative funds — check inflation drag against goal horizon.`,
    );
  }
  for (const h of holdings) {
    const w = totalAumHkd > 0 ? (Number(h.market_value_hkd || 0) / totalAumHkd) * 100 : 0;
    if (w >= 40 && holdings.length > 1) {
      concentrationAlerts.push(
        `Single holding "${h.product_name}" represents ${w.toFixed(1)}% of consented AUM.`,
      );
    }
  }

  const ilpHoldings = holdings.filter((h) => inferHoldingPillar(toHoldingRow(h)) === 'ilp');
  const totalIlpHkd = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const ilpAsiaVal = ilpHoldings
    .filter((h) => h.asset_class === 'HK/China Equity')
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const existingAsiaPct = totalIlpHkd > 0 ? Math.round((ilpAsiaVal / totalIlpHkd) * 100) : 0;
  const hasFutureAlloc = ilpHoldings.some(
    (h) => h.future_premium_allocation_pct !== null && h.future_premium_allocation_pct !== undefined,
  );
  const futureAsiaPct = hasFutureAlloc
    ? Math.round(
        ilpHoldings
          .filter((h) => h.asset_class === 'HK/China Equity')
          .reduce((s, h) => s + Number(h.future_premium_allocation_pct || 0), 0),
      )
    : null;

  return {
    dimension,
    totalAumHkd,
    totalCostBasisHkd,
    marketMovementHkd,
    marketMovementPct,
    weightedFeePct,
    annualFeeHkd,
    benchmarkModelCode: benchmark.code,
    benchmarkModelName: benchmark.name,
    freshness: summarizeFreshness(
      holdings.map((h) => h.as_of_at),
      nowMs,
      'No linked valuation',
    ),
    slices,
    targetVsCurrent,
    concentrationAlerts,
    ilpDualView: {
      hasIlp: ilpHoldings.length > 0,
      totalIlpHkd,
      existingAsiaPct,
      futureAsiaPct,
    },
  };
}

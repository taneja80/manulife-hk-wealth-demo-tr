import type { PortfolioHealthResult, QuantHolding, QuantPolicy } from '@/lib/types'
import { calculateReconciledAum, type HoldingRow } from '@/lib/quant/holisticSummary'

export function calculatePortfolioHealth(
  holdings: Array<QuantHolding & Partial<HoldingRow>>,
  policies: QuantPolicy[],
): PortfolioHealthResult {
  const { totalAumHkd } = calculateReconciledAum(
    holdings.map((h) => ({
      category: h.category || '',
      product_name: h.product_name || '',
      market_value_hkd: Number(h.market_value_hkd || 0),
      cost_basis_hkd: Number(h.cost_basis_hkd || 0),
      annual_fee_pct: Number(h.annual_fee_pct || 0),
      asset_class: h.asset_class || '',
      pillar: h.pillar ?? null,
    })),
  )
  const totalCostHkd = holdings.reduce((sum, holding) => sum + Number(holding.cost_basis_hkd || 0), 0)
  const totalUnrealizedPnlHkd = totalAumHkd - totalCostHkd
  const unrealizedPnlPct = totalCostHkd > 0 ? (totalUnrealizedPnlHkd / totalCostHkd) * 100 : 0

  const weightedFeePct =
    totalAumHkd > 0
      ? holdings.reduce((sum, holding) => sum + (Number(holding.market_value_hkd || 0) / totalAumHkd) * Number(holding.annual_fee_pct || 0), 0)
      : 0

  const hkChinaValue = holdings
    .filter((holding) => holding.asset_class === 'HK/China Equity')
    .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0)
  const hkChinaConcentrationPct = totalAumHkd > 0 ? (hkChinaValue / totalAumHkd) * 100 : 0

  const cashValue = holdings
    .filter((holding) => holding.asset_class === 'Cash' || holding.asset_class === 'Money Market')
    .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0)
  const cashDragPct = totalAumHkd > 0 ? (cashValue / totalAumHkd) * 100 : 0

  const concentrationScore = Math.max(20, Math.round(100 - Math.max(0, hkChinaConcentrationPct - 25) * 1.5))
  const feeScore = Math.max(25, Math.round(100 - Math.max(0, weightedFeePct - 0.8) * 40))
  const cashScore = Math.max(30, Math.round(100 - Math.max(0, cashDragPct - 15) * 1.2))
  const drawdownScore = unrealizedPnlPct < 0 ? Math.max(20, Math.round(100 + unrealizedPnlPct * 2.2)) : 92
  const activePolicies = policies.filter((policy) => (policy as { status?: string }).status !== 'Lapsed')
  const hasCiOrVhis = activePolicies.some((policy) => policy.policy_type === 'Critical Illness' || policy.policy_type === 'VHIS')
  const protectionScore = hasCiOrVhis ? 80 : 35

  const overallScore = Math.round(
    concentrationScore * 0.25 + feeScore * 0.2 + cashScore * 0.15 + drawdownScore * 0.2 + protectionScore * 0.2,
  )

  return {
    overallScore,
    totalAumHkd,
    totalUnrealizedPnlHkd,
    unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(1)),
    weightedFeePct: Number(weightedFeePct.toFixed(2)),
    hkChinaConcentrationPct: Number(hkChinaConcentrationPct.toFixed(1)),
    cashDragPct: Number(cashDragPct.toFixed(1)),
    isUnderwaterAlert: unrealizedPnlPct <= -10,
    diagnostics: [
      {
        label: 'HK/China Concentration',
        score: concentrationScore,
        status: hkChinaConcentrationPct > 40 ? 'Alert' : hkChinaConcentrationPct > 25 ? 'Watch' : 'Healthy',
        detail: `${hkChinaConcentrationPct.toFixed(1)}% allocated to single regional equity block`,
      },
      {
        label: 'Weighted Fee Drag',
        score: feeScore,
        status: weightedFeePct > 1.7 ? 'Alert' : weightedFeePct > 1.2 ? 'Watch' : 'Healthy',
        detail: `${weightedFeePct.toFixed(2)}% p.a. weighted TER/policy fee`,
      },
      {
        label: 'Conservative Fund Over-Allocation',
        score: cashScore,
        status: cashDragPct > 35 ? 'Alert' : cashDragPct > 18 ? 'Watch' : 'Healthy',
        detail: `${cashDragPct.toFixed(1)}% over-allocated in MPF Conservative Fund (SHK125)`,
      },
      {
        label: 'Drawdown Resilience',
        score: drawdownScore,
        status: unrealizedPnlPct <= -10 ? 'Alert' : unrealizedPnlPct < 0 ? 'Watch' : 'Healthy',
        detail: `${unrealizedPnlPct >= 0 ? '+' : ''}${unrealizedPnlPct.toFixed(1)}% vs. cost basis`,
      },
      {
        label: 'Protection Shield Alignment',
        score: protectionScore,
        status: protectionScore < 50 ? 'Alert' : 'Healthy',
        detail: hasCiOrVhis ? 'Active medical/CI foundation detected' : 'Missing personal VHIS/CI shield',
      },
    ],
  }
}

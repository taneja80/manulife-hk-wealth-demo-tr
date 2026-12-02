import type { DrawdownPathProjection, DrawdownPathsResult } from '@/lib/types'

export function calculateThreeForwardPaths(currentPortfolioValueHkd: number): DrawdownPathsResult {
  const projections: DrawdownPathProjection[] = []
  const incomeSleeve = currentPortfolioValueHkd * 0.4
  const remainingSleeve = currentPortfolioValueHkd * 0.6
  const annualYieldRate = 0.06
  const pathBMonthlyIncomeHkd = Math.round((incomeSleeve * annualYieldRate) / 12)

  for (let year = 0; year <= 5; year++) {
    const pathA = Math.round(currentPortfolioValueHkd * Math.pow(1.052, year))
    const cumulativeIncome = Math.round(incomeSleeve * annualYieldRate * year)
    const pathBTotal = Math.round(
      remainingSleeve * Math.pow(1.058, year) + incomeSleeve * Math.pow(1.025, year) + cumulativeIncome,
    )
    const pathC = Math.round(currentPortfolioValueHkd * Math.pow(1.036, year))
    projections.push({
      year: 2026 + year,
      pathA_HoldRebalance: pathA,
      pathB_PivotIncomeTotalWealth: pathBTotal,
      pathB_CumulativeCashIncome: cumulativeIncome,
      pathC_PhasedDcaExit: pathC,
    })
  }

  return { projections, pathBMonthlyIncomeHkd, volatilityReductionPct: 31 }
}

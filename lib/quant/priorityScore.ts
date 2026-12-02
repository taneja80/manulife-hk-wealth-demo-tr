import type { PriorityResult, QuantHolding, QuantPolicy } from '@/lib/types'
import { calculatePortfolioHealth } from './healthScore'

export function calculatePriorityScore(client: {
  lapse_risk_flag: boolean
  digital_intent_score: number
  days_since_last_contact: number
  holdings: QuantHolding[]
  policies: QuantPolicy[]
}): PriorityResult {
  const health = calculatePortfolioHealth(client.holdings, client.policies)
  let score = 20
  let urgencyTag = 'Routine Review'

  if (client.lapse_risk_flag) {
    score += 35
    urgencyTag = 'Lapse / Surrender Risk'
  }
  if (health.isUnderwaterAlert) {
    score += 30
    urgencyTag = `Drawdown (${health.unrealizedPnlPct}%)`
  }
  if (client.digital_intent_score >= 80) {
    score += 25
    urgencyTag = 'Hot Inbound Signal'
  }
  const hasImminentMaturity = client.holdings.some(
    (holding) => holding.maturity_date && new Date(holding.maturity_date).getTime() - Date.now() < 60 * 86400000,
  )
  if (hasImminentMaturity) {
    score += 25
    urgencyTag = 'Policy Maturing < 45d'
  }
  if (client.days_since_last_contact > 90) score += 10

  return { score: Math.min(100, score), urgencyTag }
}

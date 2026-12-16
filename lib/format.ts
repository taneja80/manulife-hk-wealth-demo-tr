export type DisplayCurrency = 'HKD' | 'USD' | 'CNY'

export const ILLUSTRATIVE_FX_RATES: Record<
  DisplayCurrency,
  { rateFromHkd: number; symbol: string; basisLabel: string }
> = {
  HKD: {
    rateFromHkd: 1,
    symbol: 'HK$',
    basisLabel: 'Base currency (HKD)',
  },
  USD: {
    rateFromHkd: 1 / 7.8,
    symbol: 'US$',
    basisLabel: 'Illustrative FX 1 USD = 7.80 HKD (linked-rate benchmark)',
  },
  CNY: {
    rateFromHkd: 0.92,
    symbol: 'CN¥',
    basisLabel: 'Illustrative FX 1 HKD = 0.92 CNY (indicative reference)',
  },
}

export function normalizeDisplayCurrency(raw?: string | null): DisplayCurrency {
  if (raw === 'USD' || raw === 'CNY') return raw
  return 'HKD'
}

export function formatCurrencyCompact(
  valueHkd: number | null | undefined,
  currency: DisplayCurrency = 'HKD',
): string {
  if (valueHkd === null || valueHkd === undefined) return '—'
  const cfg = ILLUSTRATIVE_FX_RATES[currency] || ILLUSTRATIVE_FX_RATES.HKD
  const converted = Math.round(Number(valueHkd) * cfg.rateFromHkd)
  return `${cfg.symbol}${converted.toLocaleString('en-US')}`
}

export function hkd(value: number) {
  return `HK$ ${Math.round(value).toLocaleString('en-HK')}`
}

export function hkdMillions(value: number) {
  return `HK$ ${(value / 1_000_000).toFixed(2)}M`
}

export function bookMillions(value: number) {
  return `HK$ ${(value / 1_000_000).toFixed(1)}M`
}

export const COHORT_ORDER = [
  'Paper-Loss Recovery',
  'Insurance-to-Wealth & Tax',
  'Long-Tail Autopilot',
  'HNW & Next-Gen',
  'Specialized HK',
]

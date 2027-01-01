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
  const raw = Number(valueHkd)
  if (!Number.isFinite(raw)) return `${cfg.symbol}0`
  const converted = Math.round(raw * cfg.rateFromHkd)
  return `${cfg.symbol}${converted.toLocaleString('en-US')}`
}

export function hkd(value: number) {
  const num = Number.isFinite(value) ? value : 0
  return `HK$ ${Math.round(num).toLocaleString('en-HK')}`
}

export function hkdMillions(value: number) {
  const num = Number.isFinite(value) ? value : 0
  return `HK$ ${(num / 1_000_000).toFixed(2)}M`
}

export function bookMillions(value: number) {
  const num = Number.isFinite(value) ? value : 0
  return `HK$ ${(num / 1_000_000).toFixed(1)}M`
}

export function extractFirstName(fullName?: string | null): string {
  const cleaned = (fullName || '')
    .trim()
    .replace(/^(Madam|Dr\.|Uncle|Auntie|Mr\.|Mrs\.|Ms\.)\s+/i, '')
  const jointMatch = cleaned.match(/^([^\s&]+\s*&\s*[^\s&]+)/)
  if (jointMatch) return jointMatch[1].replace(/\s*&\s*/, ' & ')
  return cleaned.split(/\s+/)[0] || 'Client'
}

export const COHORT_ORDER = [
  'Paper-Loss Recovery',
  'Insurance-to-Wealth & Tax',
  'Long-Tail Autopilot',
  'HNW & Next-Gen',
  'Specialized HK',
]

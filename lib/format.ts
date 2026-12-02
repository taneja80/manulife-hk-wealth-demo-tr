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

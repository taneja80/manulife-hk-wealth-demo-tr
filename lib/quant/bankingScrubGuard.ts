/**
 * Single source of truth ensuring ZERO retail-banking / time-deposit signals
 * ever leak into Manulife Hong Kong client prioritization, seeds, or AI copy.
 */

export const PROHIBITED_BANKING_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'time deposit', regex: /\b(rolling\s+)?time\s+deposits?\b/i },
  { label: 'fixed deposit', regex: /\bfixed\s+deposits?\b/i },
  { label: 'savings account', regex: /\b(retail\s+|bank\s+)?savings\s+accounts?\b/i },
  { label: 'bank balance', regex: /\bbank\s+(cash\s+)?balances?\b/i },
  { label: 'bank account', regex: /\bbank\s+accounts?\b/i },
  { label: 'idle cash drag', regex: /\bsitting\s+in\s+cash\b/i },
];

export interface BankingLeakMatch {
  label: string;
  excerpt: string;
}

export function findProhibitedBankingTerms(text: string): BankingLeakMatch[] {
  const hits: BankingLeakMatch[] = [];
  for (const rule of PROHIBITED_BANKING_PATTERNS) {
    const m = rule.regex.exec(text);
    if (m && m.index !== undefined) {
      const start = Math.max(0, m.index - 35);
      const end = Math.min(text.length, m.index + m[0].length + 35);
      hits.push({
        label: rule.label,
        excerpt: text.slice(start, end).replace(/\s+/g, ' ').trim(),
      });
    }
  }
  return hits;
}

/**
 * Replaces any accidental banking/cash-drag wording with Manulife-observable HK signals.
 */
export function sanitizeManulifeObservableCopy(text: string): string {
  return text
    .replace(/\b(rolling\s+)?time\s+deposits?\b/gi, 'MPF Conservative Fund (SHK125) & policy dividends')
    .replace(/\bfixed\s+deposits?\b/gi, 'MPF Conservative Fund (SHK125)')
    .replace(/\b(retail\s+|bank\s+)?savings\s+accounts?\b/gi, 'uninvested policy dividend balance')
    .replace(/\bbank\s+(cash\s+)?balances?\b/gi, 'Manulife accumulated dividend balance')
    .replace(/\bbank\s+accounts?\b/gi, 'Manulife policy account')
    .replace(/\bsitting\s+in\s+cash\b/gi, 'over-allocated in MPF Conservative Fund (SHK125)');
}

export type MarketBriefingRuleType =
  | 'asia_equity_concentration'
  | 'mpf_portability_check'
  | 'pre_retirement_income_pivot'
  | 'hk_tax_headroom';

export interface MarketBriefingItem {
  id: string;
  publishedAt: string;
  source: string;
  audience: 'Advisor Briefing';
  riskFactor: string;
  headline: string;
  houseViewSummary: string;
  permittedTalkingPoints: string[];
  complianceCaveat: string;
  ruleType: MarketBriefingRuleType;
}

export const MARKET_BRIEFINGS: MarketBriefingItem[] = [
  {
    id: 'mkt-asia-vol-2026',
    publishedAt: '2026-12-15T08:30:00Z',
    source: 'Manulife Investment Management HK (Synthetic Demo House View)',
    audience: 'Advisor Briefing',
    riskFactor: 'Greater China & Asia Regional Equity Concentration',
    headline: 'Asia equity volatility elevated; review single-region concentration',
    houseViewSummary:
      'Near-term earnings dispersion across HK/China equities increases sequence risk for portfolios with >25% single-region concentration or unaligned future ILP premium splits.',
    permittedTalkingPoints: [
      'Compare current regional weight against the client’s risk-matched approved model alongside a No Change baseline.',
      'Check ILP future premium allocations separately from existing unit holdings.',
    ],
    complianceCaveat:
      'Market commentary only — any fund switch requires current suitability profile and explicit client instruction.',
    ruleType: 'asia_equity_concentration',
  },
  {
    id: 'mkt-mpf-portability-2026',
    publishedAt: '2026-12-14T09:00:00Z',
    source: 'Manulife HK Retirement Desk (Synthetic Demo House View)',
    audience: 'Advisor Briefing',
    riskFactor: 'MPF Fragmentation & Conservative Over-Allocation',
    headline: 'Phase One MPF Full Portability (21 Dec 2026): prepare fee & SHK125 checks',
    houseViewSummary:
      'With Phase One MPF Full Portability launching on 21 Dec 2026, members holding multiple employer MPF accounts or heavy Conservative Fund (SHK125) balances benefit from an upfront fee and glidepath review.',
    permittedTalkingPoints: [
      'Review Fund Expense Ratios across consented MPF schemes and check whether SHK125 weight matches the client’s retirement horizon.',
      'Prepare the consolidation checklist in One Manulife and hand off execution cleanly to Hong Kong’s eMPF Platform.',
    ],
    complianceCaveat:
      'Only consented MPF balances are matched; MPF instructions execute exclusively on the HK eMPF Platform.',
    ruleType: 'mpf_portability_check',
  },
  {
    id: 'mkt-pre-retire-glidepath-2026',
    publishedAt: '2026-12-13T10:00:00Z',
    source: 'Manulife Investment Management HK (Synthetic Demo House View)',
    audience: 'Advisor Briefing',
    riskFactor: 'Pre-Retirement Drawdown & Maturing Endowment Reinvestment',
    headline: 'Rate normalization favours multi-asset income glidepaths near age 55+',
    houseViewSummary:
      'Clients approaching retirement or receiving maturing endowment proceeds can lock in diversified multi-asset income exposure to cushion sequence-of-returns shocks.',
    permittedTalkingPoints: [
      'Stress-test income sustainability across Conservative, Balanced, and Income models without implying guaranteed yields.',
      'Distinguish non-guaranteed monthly distributions from guaranteed policy maturity proceeds.',
    ],
    complianceCaveat:
      'Illustrative income models are non-guaranteed and subject to risk-profile currency.',
    ruleType: 'pre_retirement_income_pivot',
  },
  {
    id: 'mkt-hk-tax-2026',
    publishedAt: '2026-12-12T08:00:00Z',
    source: 'Manulife HK Tax & Wealth Insights (Synthetic Demo House View)',
    audience: 'Advisor Briefing',
    riskFactor: 'Unused HK Salaries-Tax Allowance (TVC / QDAP / VHIS)',
    headline: 'Q1 HK tax planning window: check HK$60,000 TVC/QDAP & HK$8,000 VHIS caps',
    houseViewSummary:
      'High-marginal-bracket clients with unutilized HK$60,000 combined TVC/QDAP or HK$8,000/insured VHIS allowances can pair tax efficiency with retirement and medical resilience.',
    permittedTalkingPoints: [
      'Confirm whether the client uses progressive salaries tax or standard rate before illustrating potential HK$10,200 TVC/QDAP tax relief.',
      'Highlight VHIS per-insured-person caps for spouses and children.',
    ],
    complianceCaveat:
      'Tax relief estimates are illustrative and depend on HK Inland Revenue Department assessment.',
    ruleType: 'hk_tax_headroom',
  },
];

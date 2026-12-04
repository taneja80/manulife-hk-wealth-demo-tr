export type ModelRiskTier = 'Conservative' | 'Balanced' | 'Growth';
export type ModelObjective = 'Income' | 'Balanced Growth' | 'Long-Term Growth';

export interface ApprovedModelPortfolio {
  id: string;
  code: string;
  name: string;
  riskTier: ModelRiskTier;
  objective: ModelObjective;
  eligibleForIlp: boolean;
  eligibleForIfunds: boolean;
  indicativeTerPct: number;
  minInvestmentHkd: number;
  illustrativeAnnualReturnRangePct: [number, number];
  illustrativeVolatilityPct: number;
  allocation: {
    globalEquityPct: number;
    hkChinaAsiaEquityPct: number;
    globalFixedIncomePct: number;
    multiAssetIncomePct: number;
    cashMoneyMarketPct: number;
  };
  governanceNote: string;
}

export const APPROVED_MODEL_PORTFOLIOS: ApprovedModelPortfolio[] = [
  {
    id: 'mdl-cons-inc',
    code: 'MNL-CI-01',
    name: 'Capital Preservation & Monthly Income',
    riskTier: 'Conservative',
    objective: 'Income',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.05,
    minInvestmentHkd: 50000,
    illustrativeAnnualReturnRangePct: [3.2, 4.6],
    illustrativeVolatilityPct: 5.2,
    allocation: { globalEquityPct: 10, hkChinaAsiaEquityPct: 5, globalFixedIncomePct: 55, multiAssetIncomePct: 20, cashMoneyMarketPct: 10 },
    governanceNote: 'Approved shelf model. Monthly distributions are non-guaranteed and may be paid out of capital.',
  },
  {
    id: 'mdl-cons-bal',
    code: 'MNL-CB-02',
    name: 'Defensive Multi-Asset Core',
    riskTier: 'Conservative',
    objective: 'Balanced Growth',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.12,
    minInvestmentHkd: 50000,
    illustrativeAnnualReturnRangePct: [3.6, 5.1],
    illustrativeVolatilityPct: 6.4,
    allocation: { globalEquityPct: 20, hkChinaAsiaEquityPct: 5, globalFixedIncomePct: 50, multiAssetIncomePct: 15, cashMoneyMarketPct: 10 },
    governanceNote: 'Approved shelf model for Conservative/Moderate profiles seeking modest real purchasing-power preservation.',
  },
  {
    id: 'mdl-cons-gro',
    code: 'MNL-CG-03',
    name: 'Cautious Global Compounder',
    riskTier: 'Conservative',
    objective: 'Long-Term Growth',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.15,
    minInvestmentHkd: 50000,
    illustrativeAnnualReturnRangePct: [4.0, 5.6],
    illustrativeVolatilityPct: 7.5,
    allocation: { globalEquityPct: 30, hkChinaAsiaEquityPct: 5, globalFixedIncomePct: 45, multiAssetIncomePct: 15, cashMoneyMarketPct: 5 },
    governanceNote: 'Approved shelf model capping total equity exposure at 35%.',
  },
  {
    id: 'mdl-bal-inc',
    code: 'MNL-BI-04',
    name: 'Global Multi-Asset Diversified Income',
    riskTier: 'Balanced',
    objective: 'Income',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.32,
    minInvestmentHkd: 50000,
    illustrativeAnnualReturnRangePct: [4.5, 6.4],
    illustrativeVolatilityPct: 9.1,
    allocation: { globalEquityPct: 25, hkChinaAsiaEquityPct: 10, globalFixedIncomePct: 30, multiAssetIncomePct: 30, cashMoneyMarketPct: 5 },
    governanceNote: 'Approved shelf model. Suitable for drawdown recovery pivot or pre-retirement cash flow.',
  },
  {
    id: 'mdl-bal-bal',
    code: 'MNL-BB-05',
    name: 'Manulife Balanced Global Core (ILP / iFUNDS)',
    riskTier: 'Balanced',
    objective: 'Balanced Growth',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.38,
    minInvestmentHkd: 25000,
    illustrativeAnnualReturnRangePct: [5.0, 7.2],
    illustrativeVolatilityPct: 10.6,
    allocation: { globalEquityPct: 45, hkChinaAsiaEquityPct: 10, globalFixedIncomePct: 30, multiAssetIncomePct: 10, cashMoneyMarketPct: 5 },
    governanceNote: 'Flagship approved Balanced model eliminating single-region HK/China concentration risk.',
  },
  {
    id: 'mdl-bal-gro',
    code: 'MNL-BG-06',
    name: 'Education & Mid-Horizon Balanced Growth',
    riskTier: 'Balanced',
    objective: 'Long-Term Growth',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.4,
    minInvestmentHkd: 1000, // Eligible for Monthly RSP
    illustrativeAnnualReturnRangePct: [5.4, 7.8],
    illustrativeVolatilityPct: 11.8,
    allocation: { globalEquityPct: 55, hkChinaAsiaEquityPct: 10, globalFixedIncomePct: 25, multiAssetIncomePct: 10, cashMoneyMarketPct: 0 },
    governanceNote: 'Approved shelf model supporting monthly Regular Savings Plans (RSP) from HK$1,000/mo.',
  },
  {
    id: 'mdl-gro-inc',
    code: 'MNL-GI-07',
    name: 'Dividend Equity & Credit Income',
    riskTier: 'Growth',
    objective: 'Income',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.48,
    minInvestmentHkd: 50000,
    illustrativeAnnualReturnRangePct: [5.6, 8.2],
    illustrativeVolatilityPct: 13.4,
    allocation: { globalEquityPct: 50, hkChinaAsiaEquityPct: 15, globalFixedIncomePct: 15, multiAssetIncomePct: 20, cashMoneyMarketPct: 0 },
    governanceNote: 'Approved Growth-tier income model for investors accepting higher NAV fluctuation.',
  },
  {
    id: 'mdl-gro-bal',
    code: 'MNL-GB-08',
    name: 'Global Dynamic Growth & ESG',
    riskTier: 'Growth',
    objective: 'Balanced Growth',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.52,
    minInvestmentHkd: 1000,
    illustrativeAnnualReturnRangePct: [6.2, 9.0],
    illustrativeVolatilityPct: 15.1,
    allocation: { globalEquityPct: 65, hkChinaAsiaEquityPct: 15, globalFixedIncomePct: 15, multiAssetIncomePct: 5, cashMoneyMarketPct: 0 },
    governanceNote: 'Approved Growth-tier diversified portfolio with ESG tilt; eligible for ILP & iFUNDS RSP.',
  },
  {
    id: 'mdl-gro-gro',
    code: 'MNL-GG-09',
    name: 'All-Equity Global Leaders',
    riskTier: 'Growth',
    objective: 'Long-Term Growth',
    eligibleForIlp: true,
    eligibleForIfunds: true,
    indicativeTerPct: 1.55,
    minInvestmentHkd: 1000,
    illustrativeAnnualReturnRangePct: [6.8, 9.8],
    illustrativeVolatilityPct: 17.2,
    allocation: { globalEquityPct: 75, hkChinaAsiaEquityPct: 15, globalFixedIncomePct: 5, multiAssetIncomePct: 5, cashMoneyMarketPct: 0 },
    governanceNote: 'Approved high-growth model for long horizons (10+ years) and Growth/Aggressive risk profiles only.',
  },
];

export function mapClientRiskToModelTier(riskProfile: string): ModelRiskTier {
  if (riskProfile === 'Conservative' || riskProfile === 'Moderate') return 'Conservative';
  if (riskProfile === 'Balanced') return 'Balanced';
  return 'Growth';
}

export function getEligibleModelsForClient(riskProfile: string, productRail: 'ilp' | 'ifunds') {
  const tier = mapClientRiskToModelTier(riskProfile);
  const allowedTiers: ModelRiskTier[] =
    tier === 'Conservative'
      ? ['Conservative']
      : tier === 'Balanced'
      ? ['Conservative', 'Balanced']
      : ['Conservative', 'Balanced', 'Growth'];

  return APPROVED_MODEL_PORTFOLIOS.filter((m) => {
    const tierOk = allowedTiers.includes(m.riskTier);
    const railOk = productRail === 'ilp' ? m.eligibleForIlp : m.eligibleForIfunds;
    return tierOk && railOk;
  });
}

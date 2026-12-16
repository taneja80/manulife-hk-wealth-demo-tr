import { deterministicUuid } from '@/data/ids';
import {
  APPROVED_MODEL_PORTFOLIOS,
  type ApprovedModelPortfolio,
} from '@/data/model-portfolios';
import { evaluateGoalTrajectory } from '@/lib/quant/goalTracker';
import {
  calculateReconciledAum,
  computeNoChangeBaseline,
  inferHoldingPillar,
  type HoldingRow,
} from '@/lib/quant/holisticSummary';
import type { Goal, Holding } from '@/lib/types';

export interface ConfirmedOutcomeSummary {
  proposalTitle: string;
  modelCode: string | null;
  before: {
    asiaConcentrationPct: number;
    weightedFeePct: number;
    totalAumHkd: number;
    fundedGoalsCount: number;
    totalGoalsCount: number;
  };
  after: {
    asiaConcentrationPct: number;
    weightedFeePct: number;
    totalAumHkd: number;
    fundedGoalsCount: number;
    totalGoalsCount: number;
  };
  headlineDelta: string;
  changesApplied: string[];
}

function toHoldingRow(h: Holding): HoldingRow {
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

function resolveTargetModel(
  proposal: {
    title: string;
    recommended_actions?: Array<{ actionType: string; description: string; amountHkd: number }>;
    no_change_baseline?: Record<string, number | string> | null;
  },
): ApprovedModelPortfolio {
  const fromBaseline = proposal.no_change_baseline?.selectedModelCode;
  if (typeof fromBaseline === 'string') {
    const found = APPROVED_MODEL_PORTFOLIOS.find((m) => m.code === fromBaseline);
    if (found) return found;
  }

  const combinedText = `${proposal.title} ${(proposal.recommended_actions || [])
    .map((a) => a.description)
    .join(' ')}`;
  const codeMatch = combinedText.match(/MNL-[A-Z]{2}-\d{2}/i);
  if (codeMatch) {
    const found = APPROVED_MODEL_PORTFOLIOS.find(
      (m) => m.code.toUpperCase() === codeMatch[0].toUpperCase(),
    );
    if (found) return found;
  }

  if (/income|maturity|glidepath|MNL-CI-01/i.test(combinedText)) {
    return (
      APPROVED_MODEL_PORTFOLIOS.find((m) => m.code === 'MNL-CI-01') ||
      APPROVED_MODEL_PORTFOLIOS[0]
    );
  }
  return (
    APPROVED_MODEL_PORTFOLIOS.find((m) => m.code === 'MNL-BB-05') ||
    APPROVED_MODEL_PORTFOLIOS[4]
  );
}

function parseMonthlyRspAmount(
  text: string,
  fallbackAnnualHkd?: number,
): number {
  const m = text.match(/HK\$\s*([\d,]+)\s*\/\s*mo/i);
  if (m) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0) return val;
  }
  if (fallbackAnnualHkd && fallbackAnnualHkd > 0) {
    return Math.min(25000, Math.max(5000, Math.round(fallbackAnnualHkd / 12 / 500) * 500));
  }
  return 8000;
}

export function computeConfirmedPortfolioShift(params: {
  proposal: {
    id: string;
    title: string;
    pillar?: string | null;
    recommended_actions?: Array<{ actionType: string; description: string; amountHkd: number }>;
    no_change_baseline?: Record<string, number | string> | null;
  };
  clientId: string;
  currentHoldings: Holding[];
  currentGoals: Goal[];
  confirmedAtIso?: string;
}): {
  nextHoldings: Holding[];
  nextGoals: Goal[];
  outcome: ConfirmedOutcomeSummary;
} {
  const {
    proposal,
    clientId,
    currentHoldings,
    currentGoals,
    confirmedAtIso = new Date().toISOString(),
  } = params;

  const actions = Array.isArray(proposal.recommended_actions)
    ? proposal.recommended_actions
    : [];
  const combinedText = `${proposal.title} ${actions.map((a) => a.description).join(' ')}`;

  const beforeRows = currentHoldings.map(toHoldingRow);
  const beforeBaseline = computeNoChangeBaseline(beforeRows);
  const beforeAum = calculateReconciledAum(beforeRows).totalAumHkd;
  const beforeFundedCount = currentGoals.filter(
    (g) =>
      evaluateGoalTrajectory({
        goal: g,
        holdings: beforeRows,
        mpfShared: true,
      }).status === 'On Track',
  ).length;

  const model = resolveTargetModel(proposal);
  const hasSwitch =
    proposal.pillar === 'ilp' ||
    actions.some((a) => /switch/i.test(a.actionType)) ||
    /switch|rebalance|ilp|glidepath|maturity|diversification/i.test(combinedText);
  const rspAction = actions.find((a) =>
    /rsp|regular savings|university|education|new policy/i.test(
      `${a.actionType} ${a.description}`,
    ),
  );
  const hasRsp =
    Boolean(rspAction) ||
    /rsp|regular savings|university|education/i.test(combinedText);

  let nextHoldings: Holding[] = currentHoldings.map((h) => ({ ...h }));
  const changesApplied: string[] = [];

  if (hasSwitch) {
    const ilpHoldings = nextHoldings.filter(
      (h) => inferHoldingPillar(toHoldingRow(h)) === 'ilp',
    );
    const nonIlpHoldings = nextHoldings.filter(
      (h) => inferHoldingPillar(toHoldingRow(h)) !== 'ilp',
    );
    const ilpTotal = ilpHoldings.reduce(
      (s, h) => s + Number(h.market_value_hkd || 0),
      0,
    );
    const ilpCostTotal = ilpHoldings.reduce(
      (s, h) => s + Number(h.cost_basis_hkd || 0),
      0,
    );

    if (ilpTotal > 0) {
      const globalEqPct = model.allocation.globalEquityPct;
      const asiaEqPct = model.allocation.hkChinaAsiaEquityPct;
      const bondPct = Math.max(0, 100 - globalEqPct - asiaEqPct);

      const globalMv = Math.round((ilpTotal * globalEqPct) / 100);
      const asiaMv = Math.round((ilpTotal * asiaEqPct) / 100);
      const bondMv = ilpTotal - globalMv - asiaMv;

      const globalCost = Math.round((ilpCostTotal * globalEqPct) / 100);
      const asiaCost = Math.round((ilpCostTotal * asiaEqPct) / 100);
      const bondCost = ilpCostTotal - globalCost - asiaCost;

      const rebalancedIlp: Holding[] = [
        {
          id: deterministicUuid(`confirmed-ilp:${clientId}:${proposal.id}:global`),
          client_id: clientId,
          category: 'ILAS',
          pillar: 'ilp',
          source_system: 'LifeCo ILAS Policy Admin',
          product_name: `Manulife InvestReady ILP (${model.code}) - Global Equity Sleeve`,
          currency: 'HKD',
          market_value_hkd: globalMv,
          cost_basis_hkd: globalCost,
          annual_fee_pct: model.indicativeTerPct,
          asset_class: 'Global Equity',
          as_of_at: confirmedAtIso,
          future_premium_allocation_pct: globalEqPct,
        },
        {
          id: deterministicUuid(`confirmed-ilp:${clientId}:${proposal.id}:bond`),
          client_id: clientId,
          category: 'ILAS',
          pillar: 'ilp',
          source_system: 'LifeCo ILAS Policy Admin',
          product_name: `Manulife InvestReady ILP (${model.code}) - Global Bond & Income Sleeve`,
          currency: 'HKD',
          market_value_hkd: bondMv,
          cost_basis_hkd: bondCost,
          annual_fee_pct: model.indicativeTerPct,
          asset_class: 'Fixed Income',
          as_of_at: confirmedAtIso,
          future_premium_allocation_pct: bondPct,
        },
        {
          id: deterministicUuid(`confirmed-ilp:${clientId}:${proposal.id}:asia`),
          client_id: clientId,
          category: 'ILAS',
          pillar: 'ilp',
          source_system: 'LifeCo ILAS Policy Admin',
          product_name: `Manulife InvestReady ILP (${model.code}) - Asia Core Equity Sleeve`,
          currency: 'HKD',
          market_value_hkd: asiaMv,
          cost_basis_hkd: asiaCost,
          annual_fee_pct: model.indicativeTerPct,
          asset_class: 'HK/China Equity',
          as_of_at: confirmedAtIso,
          future_premium_allocation_pct: asiaEqPct,
        },
      ].filter((h) => h.market_value_hkd > 0);

      nextHoldings = [...rebalancedIlp, ...nonIlpHoldings];
      changesApplied.push(
        `Rebalanced ILP holdings & future premiums to ${model.code} (${model.name})`,
      );
    } else if (/maturity/i.test(combinedText)) {
      const maturingIdx = nextHoldings.findIndex((h) =>
        /matur/i.test(h.product_name),
      );
      if (maturingIdx >= 0) {
        const maturing = nextHoldings[maturingIdx];
        nextHoldings[maturingIdx] = {
          ...maturing,
          category: 'Unit Trust',
          pillar: 'investment',
          source_system: 'GWAM iFUNDS / InvestChoice',
          product_name: `iFUNDS ${model.name} (${model.code}) - Maturity Redeployment`,
          annual_fee_pct: model.indicativeTerPct,
          asset_class: 'Multi-Asset Income',
          as_of_at: confirmedAtIso,
        };
        changesApplied.push(
          `Redeployed maturing proceeds into ${model.code} (${model.name})`,
        );
      }
    }
  }

  let nextGoals = currentGoals.map((g) => ({ ...g }));
  if (hasRsp) {
    const monthlyRsp = parseMonthlyRspAmount(
      rspAction?.description || combinedText,
      rspAction?.amountHkd,
    );
    const targetGoalIdx = nextGoals.findIndex(
      (g) =>
        /university|education|rsp|goal/i.test(g.title) ||
        Number(g.monthly_contribution_hkd || 0) === 0,
    );
    if (targetGoalIdx >= 0) {
      const g = nextGoals[targetGoalIdx];
      nextGoals[targetGoalIdx] = {
        ...g,
        monthly_contribution_hkd: Math.max(
          Number(g.monthly_contribution_hkd || 0),
          monthlyRsp,
        ),
        current_allocated_hkd: Number(g.current_allocated_hkd || 0) + monthlyRsp,
      };
      changesApplied.push(
        `Activated HK$${monthlyRsp.toLocaleString('en-US')}/mo RSP for "${g.title}"`,
      );
    }

    // Reflect initial RSP installment in iFUNDS holdings when not already added
    const existingIfundsIdx = nextHoldings.findIndex(
      (h) => inferHoldingPillar(toHoldingRow(h)) === 'investment',
    );
    if (existingIfundsIdx >= 0) {
      const inv = nextHoldings[existingIfundsIdx];
      nextHoldings[existingIfundsIdx] = {
        ...inv,
        market_value_hkd: Number(inv.market_value_hkd || 0) + monthlyRsp,
        cost_basis_hkd: Number(inv.cost_basis_hkd || 0) + monthlyRsp,
        as_of_at: confirmedAtIso,
      };
    } else {
      nextHoldings.push({
        id: deterministicUuid(`confirmed-rsp:${clientId}:${proposal.id}`),
        client_id: clientId,
        category: 'Unit Trust',
        pillar: 'investment',
        source_system: 'GWAM iFUNDS / InvestChoice',
        product_name: `iFUNDS ${model.name} (${model.code}) - Monthly RSP`,
        currency: 'HKD',
        market_value_hkd: monthlyRsp,
        cost_basis_hkd: monthlyRsp,
        annual_fee_pct: model.indicativeTerPct,
        asset_class: 'Global Equity',
        as_of_at: confirmedAtIso,
      });
    }
  }

  const afterRows = nextHoldings.map(toHoldingRow);
  const afterBaseline = computeNoChangeBaseline(afterRows);
  const afterAum = calculateReconciledAum(afterRows).totalAumHkd;
  const afterFundedCount = nextGoals.filter(
    (g) =>
      evaluateGoalTrajectory({
        goal: g,
        holdings: afterRows,
        mpfShared: true,
      }).status === 'On Track',
  ).length;

  const deltaParts: string[] = [];
  if (afterBaseline.currentAsiaConcentrationPct !== beforeBaseline.currentAsiaConcentrationPct) {
    deltaParts.push(
      `HK/China exposure ${beforeBaseline.currentAsiaConcentrationPct}% → ${afterBaseline.currentAsiaConcentrationPct}%`,
    );
  }
  if (afterBaseline.currentWeightedTerPct !== beforeBaseline.currentWeightedTerPct) {
    deltaParts.push(
      `Weighted fee ${beforeBaseline.currentWeightedTerPct.toFixed(2)}% → ${afterBaseline.currentWeightedTerPct.toFixed(2)}%`,
    );
  }
  if (afterFundedCount !== beforeFundedCount) {
    deltaParts.push(`Goals on track ${beforeFundedCount} → ${afterFundedCount}/${nextGoals.length}`);
  } else if (changesApplied.length > 0) {
    deltaParts.push(changesApplied[changesApplied.length - 1]);
  }

  const headlineDelta =
    deltaParts.join(' · ') || 'Provider confirmation recorded and balances refreshed.';

  return {
    nextHoldings,
    nextGoals,
    outcome: {
      proposalTitle: proposal.title,
      modelCode: model.code,
      before: {
        asiaConcentrationPct: beforeBaseline.currentAsiaConcentrationPct,
        weightedFeePct: beforeBaseline.currentWeightedTerPct,
        totalAumHkd: beforeAum,
        fundedGoalsCount: beforeFundedCount,
        totalGoalsCount: currentGoals.length,
      },
      after: {
        asiaConcentrationPct: afterBaseline.currentAsiaConcentrationPct,
        weightedFeePct: afterBaseline.currentWeightedTerPct,
        totalAumHkd: afterAum,
        fundedGoalsCount: afterFundedCount,
        totalGoalsCount: nextGoals.length,
      },
      headlineDelta,
      changesApplied,
    },
  };
}

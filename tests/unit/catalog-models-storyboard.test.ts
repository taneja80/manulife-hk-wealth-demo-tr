import { describe, it, expect } from 'vitest';
import {
  APPROVED_MODEL_PORTFOLIOS,
  getEligibleModelsForClient,
} from '@/data/model-portfolios';
import {
  MANULIFE_HK_MPF_FUNDS,
  MANULIFE_HK_FLAGSHIP_FUNDS,
  ALL_MANULIFE_HK_CATALOG,
  searchHkFundCatalog,
} from '@/data/hk-fund-catalog';
import { ONE_MANULIFE_STORYBOARD } from '@/data/demo-storyboard';

describe('Approved Model Portfolios (9-Model Risk x Objective Matrix)', () => {
  it('maintains 9 unique models with allocations summing to 100% and enforces risk suitability caps', () => {
    expect(APPROVED_MODEL_PORTFOLIOS).toHaveLength(9);

    for (const model of APPROVED_MODEL_PORTFOLIOS) {
      const sum =
        model.allocation.globalEquityPct +
        model.allocation.hkChinaAsiaEquityPct +
        model.allocation.globalFixedIncomePct +
        model.allocation.multiAssetIncomePct +
        model.allocation.cashMoneyMarketPct;
      expect(sum).toBe(100);
    }

    const consModels = getEligibleModelsForClient('Conservative', 'ilp');
    expect(consModels.every((m) => m.riskTier === 'Conservative')).toBe(true);

    const balModels = getEligibleModelsForClient('Balanced', 'ifunds');
    expect(balModels.some((m) => m.riskTier === 'Growth')).toBe(false);
    expect(balModels.some((m) => m.riskTier === 'Balanced')).toBe(true);
  });
});

describe('Manulife HK Curated Fund Catalog (29 MPF + 15 Flagship)', () => {
  it('contains all 29 Manulife Global Select MPF funds + 15 flagship MGF/ILAS items with bilingual names', () => {
    expect(MANULIFE_HK_MPF_FUNDS).toHaveLength(29);
    expect(MANULIFE_HK_FLAGSHIP_FUNDS).toHaveLength(15);
    expect(ALL_MANULIFE_HK_CATALOG).toHaveLength(44);

    const codes = new Set(ALL_MANULIFE_HK_CATALOG.map((f) => f.code));
    expect(codes.size).toBe(44);

    for (const item of ALL_MANULIFE_HK_CATALOG) {
      expect(item.nameEn.length).toBeGreaterThan(3);
      expect(item.nameZhHk.length).toBeGreaterThan(2);
      expect(item.indicativeFeePct).toBeGreaterThan(0);
    }
  });

  it('retrieves relevant DIS, Retirement Income, and Apollo ILAS funds from bilingual queries', () => {
    const disHits = searchHkFundCatalog('Core Accumulation 核心累積 low fee DIS', 4);
    expect(disHits.some((f) => f.code === 'DIS148')).toBe(true);

    const ilasHits = searchHkFundCatalog('Apollo ILAS 投連險', 4);
    expect(ilasHits.some((f) => f.code === 'ILAS-APOLLO')).toBe(true);
  });
});

describe('12-Scene Executive Demo Storyboard', () => {
  it('defines all 12 sequential scenes with presenter cues and valid targets', () => {
    expect(ONE_MANULIFE_STORYBOARD).toHaveLength(12);
    ONE_MANULIFE_STORYBOARD.forEach((scene, idx) => {
      expect(scene.sceneNumber).toBe(idx + 1);
      expect(scene.title.length).toBeGreaterThan(3);
      expect(scene.momentToLand.length).toBeGreaterThan(10);
      expect(scene.presenterCue.length).toBeGreaterThan(10);
      expect(scene.blueprintPrinciples.length).toBeGreaterThan(0);
    });
  });
});

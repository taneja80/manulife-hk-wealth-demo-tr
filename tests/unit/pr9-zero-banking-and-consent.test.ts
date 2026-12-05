import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  findProhibitedBankingTerms,
  sanitizeManulifeObservableCopy,
} from '@/lib/quant/bankingScrubGuard';
import { buildBookOverviewCsv } from '@/lib/export/bookOverviewCsv';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';
import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas';

const FILES_TO_AUDIT_FOR_ZERO_BANKING = [
  'data/seed-hk-personas.ts',
  'data/seed-kelvin-wong.ts',
  'data/seed-velocity-personas.ts',
  'data/hk-fund-catalog.ts',
  'data/model-portfolios.ts',
  'data/cached-ai-fallbacks.ts',
  'lib/quant/priorityScore.ts',
  'lib/ai/talkingPointsBuilder.ts',
];

describe('PR 9: Zero-Banking Data Guardrail Across All 20 Personas & Engines', () => {
  it('contains zero prohibited retail-banking / time-deposit phrases across all seed & quant files', () => {
    const violations: Array<{ file: string; label: string; excerpt: string }> = [];

    for (const relPath of FILES_TO_AUDIT_FOR_ZERO_BANKING) {
      const fullPath = path.resolve(process.cwd(), relPath);
      if (!fs.existsSync(fullPath)) continue;
      const content = fs.readFileSync(fullPath, 'utf8');
      const hits = findProhibitedBankingTerms(content);
      for (const h of hits) {
        violations.push({ file: relPath, label: h.label, excerpt: h.excerpt });
      }
    }

    expect(violations).toEqual([]);
  });

  it('sanitizes accidental banking language into Manulife-observable HK equivalents', () => {
    const dirty = '63.6% sitting in cash or rolling time deposits in a retail bank savings account';
    const clean = sanitizeManulifeObservableCopy(dirty);
    expect(findProhibitedBankingTerms(clean)).toEqual([]);
    expect(clean).toContain('SHK125');
  });
});

describe('PR 9: Privacy-Safe Book Overview CSV Exporter', () => {
  it('generates valid sorted CSV with zero health claim leakage', () => {
    const sample = VELOCITY_PERSONA_BUNDLES.map((b) => {
      const holdings = b.persona.holdings.map((h, i) => ({ ...h, ...b.persona.holding_meta[i] }));
      const policies = b.persona.policies.map((p, i) => ({ ...p, ...b.persona.policy_meta[i] }));
      const priority = calculateClosingPriority({
        id: b.persona.id,
        full_name: b.persona.full_name,
        age: b.persona.age,
        annual_income_hkd: b.persona.annual_income_hkd,
        risk_profile: b.persona.risk_profile,
        digital_intent_score: b.persona.digital_intent_score,
        holdings,
        policies,
        riskProfileExpiresAt: b.caseRecord.risk_profile_expires_at,
      });
      return {
        full_name: b.persona.full_name,
        age: b.persona.age,
        caseNumber: b.caseRecord.case_number,
        consentedAumHkd: holdings.reduce((s, h) => s + h.market_value_hkd, 0),
        priority,
      };
    });

    const csv = buildBookOverviewCsv(sample);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(sample.length + 1);
    expect(lines[0]).toContain('Closing Score');
    expect(csv.toLowerCase()).not.toContain('mri');
    expect(csv.toLowerCase()).not.toContain('gleneagles');
    expect(findProhibitedBankingTerms(csv)).toEqual([]);
  });
});

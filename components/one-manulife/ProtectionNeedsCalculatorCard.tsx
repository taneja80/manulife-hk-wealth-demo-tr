'use client';

import React, { useMemo, useState } from 'react';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { extractFirstName } from '@/lib/format';
import { EpistemicBadge } from './EpistemicPrimitives';
import type { Gl27Mode } from '@/data/sample-external-policies';

export interface ProtectionNeedsProposalSeed {
  title: string;
  coverNote: string;
  gl27Mode: Gl27Mode;
  actions: Array<{ actionType: string; description: string; amountHkd: number }>;
}

interface ProtectionPolicyInput {
  policy_type: string;
  sum_assured_hkd: number;
  plan_name: string;
}

interface ProtectionNeedsCalculatorCardProps {
  clientName: string;
  annualIncomeHkd: number;
  policies: ProtectionPolicyInput[];
  ilpAccountValueHkd: number;
  onBuildProposal?: (seed: ProtectionNeedsProposalSeed) => void;
}

export function ProtectionNeedsCalculatorCard({
  clientName,
  annualIncomeHkd,
  policies,
  ilpAccountValueHkd,
  onBuildProposal,
}: ProtectionNeedsCalculatorCardProps) {
  const [lifeMultiple, setLifeMultiple] = useState<number>(5);
  const [ciMultiple, setCiMultiple] = useState<number>(3);
  const [mortgageBufferHkd, setMortgageBufferHkd] = useState<number>(0);
  const [vhisFamilyMembers, setVhisFamilyMembers] = useState<number>(2);

  const hasStepUp = useMemo(
    () => (policies || []).some((p) => /step-up|jumps|renewable term/i.test(p.plan_name)),
    [policies],
  );

  const calcMetrics = useMemo(() => {
    const income = Math.max(300000, Number(annualIncomeHkd || 0));
    const currentLife =
      (policies || [])
        .filter((p) => p.policy_type === 'Whole Life' || p.policy_type === 'Term Life')
        .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0) +
      Math.round(Number(ilpAccountValueHkd || 0) * 1.05);
    const currentCi = (policies || [])
      .filter((p) => p.policy_type === 'Critical Illness')
      .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0);

    const targetLife = Math.round(income * lifeMultiple + mortgageBufferHkd);
    const targetCi = Math.round(income * ciMultiple);
    const lifeGap = Math.max(0, targetLife - currentLife);
    const ciGap = Math.max(0, targetCi - currentCi);

    const vhisDeductionCap = vhisFamilyMembers * 8000;
    const estVhisTaxSaving = Math.round(vhisDeductionCap * 0.17);

    return {
      currentLife,
      currentCi,
      targetLife,
      targetCi,
      lifeGap,
      ciGap,
      vhisDeductionCap,
      estVhisTaxSaving,
    };
  }, [annualIncomeHkd, policies, ilpAccountValueHkd, lifeMultiple, ciMultiple, mortgageBufferHkd, vhisFamilyMembers]);

  function handleBuildProposal() {
    if (!onBuildProposal) return;
    const actions: ProtectionNeedsProposalSeed['actions'] = [];
    if (hasStepUp) {
      actions.push({
        actionType: 'Conversion',
        description:
          'Exercise contractual Term-to-Permanent Conversion Privilege prior to Age-50 renewal jump (no medical re-underwriting; GL27 exempt)',
        amountHkd: 2000000,
      });
    }
    if (calcMetrics.ciGap > 0) {
      const ciAmt = Math.min(3000000, Math.max(1000000, calcMetrics.ciGap));
      actions.push({
        actionType: 'Top-Up',
        description: `Add ${formatHkdCompact(ciAmt)} Multi-Stage Critical Illness Shield (${ciMultiple}x income guideline)`,
        amountHkd: ciAmt,
      });
    }
    if (calcMetrics.lifeGap > 0 && !hasStepUp) {
      const lifeAmt = Math.min(5000000, calcMetrics.lifeGap);
      actions.push({
        actionType: 'New Policy',
        description: `Layer ${formatHkdCompact(lifeAmt)} Level Term Life Shield (${lifeMultiple}x income + mortgage buffer)`,
        amountHkd: lifeAmt,
      });
    }
    if (actions.length === 0) {
      actions.push({
        actionType: 'New Policy',
        description: `Add Manulife VHIS Flexi Plan for ${vhisFamilyMembers} family member(s) (up to ${formatHkdCompact(calcMetrics.vhisDeductionCap)} HK tax deduction)`,
        amountHkd: 6000000,
      });
    }

    onBuildProposal({
      title: hasStepUp
        ? 'Pre-Age-50 Term Conversion & Multi-Stage CI Shield'
        : `Protection 360° Gap Closure Plan (${clientName})`,
      coverNote: `Hi ${extractFirstName(clientName)}, based on our Protection 360° review (${lifeMultiple}x income life guideline and ${ciMultiple}x CI recovery buffer), I have prepared an additive Manulife protection option compared openly against "No Change".`,
      gl27Mode: hasStepUp ? 'contractual_conversion' : 'additive_layer',
      actions,
    });
  }

  return (
    <div className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] p-5 space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[#282B3E]">
            Interactive Protection Needs &amp; HK VHIS Tax Calculator
          </h3>
          <EpistemicBadge kind="ILLUSTRATION" />
        </div>
        <p className="text-xs text-[#5B6172] mt-0.5">
          Adjust income replacement multiples &amp; mortgage obligations live with explicit assumptions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <label className="block">
          <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
            <span>Life Income Multiple</span>
            <span className="text-[#007A40] tabular-nums">{lifeMultiple}x</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={lifeMultiple}
            onChange={(e) => setLifeMultiple(Number(e.target.value))}
            className="w-full accent-[#00A758]"
          />
        </label>

        <label className="block">
          <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
            <span>CI Recovery Multiple</span>
            <span className="text-[#007A40] tabular-nums">{ciMultiple}x</span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={ciMultiple}
            onChange={(e) => setCiMultiple(Number(e.target.value))}
            className="w-full accent-[#00A758]"
          />
        </label>

        <label className="block">
          <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
            <span>HK Mortgage Buffer</span>
            <span className="text-[#007A40] tabular-nums">
              {formatHkdCompact(mortgageBufferHkd)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={10000000}
            step={500000}
            value={mortgageBufferHkd}
            onChange={(e) => setMortgageBufferHkd(Number(e.target.value))}
            className="w-full accent-[#00A758]"
          />
        </label>

        <label className="block">
          <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
            <span>VHIS Insured Relatives</span>
            <span className="text-[#007A40] tabular-nums">{vhisFamilyMembers}</span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={vhisFamilyMembers}
            onChange={(e) => setVhisFamilyMembers(Number(e.target.value))}
            className="w-full accent-[#00A758]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
        <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
          <div className="text-[10px] uppercase font-bold text-[#5B6172]">
            Illustrated Life Cover Gap
          </div>
          <div className="text-lg font-bold text-[#C63D2F] mt-0.5">
            {calcMetrics.lifeGap > 0
              ? formatHkdCompact(calcMetrics.lifeGap)
              : 'Fully Covered'}
          </div>
          <div className="text-[11px] text-[#5B6172]">
            Target {formatHkdCompact(calcMetrics.targetLife)} vs.{' '}
            {formatHkdCompact(calcMetrics.currentLife)}
          </div>
        </div>

        <div className="bg-[#F5F7F8] border border-[#E2E6EA] p-3">
          <div className="text-[10px] uppercase font-bold text-[#5B6172]">
            Illustrated Critical Illness Gap
          </div>
          <div className="text-lg font-bold text-[#E89B2D] mt-0.5">
            {calcMetrics.ciGap > 0
              ? formatHkdCompact(calcMetrics.ciGap)
              : 'Fully Covered'}
          </div>
          <div className="text-[11px] text-[#5B6172]">
            Target {formatHkdCompact(calcMetrics.targetCi)} vs.{' '}
            {formatHkdCompact(calcMetrics.currentCi)}
          </div>
        </div>

        <div className="bg-[#E9F7F0] border border-[#BFE8D3] p-3">
          <div className="text-[10px] uppercase font-bold text-[#007A40]">
            HK VHIS Tax Deduction Headroom
          </div>
          <div className="text-lg font-bold text-[#007A40] mt-0.5">
            Up to {formatHkdCompact(calcMetrics.estVhisTaxSaving)}/yr
          </div>
          <div className="text-[11px] text-[#1E202B]">
            {vhisFamilyMembers} × HK$8,000 cap (
            {formatHkdCompact(calcMetrics.vhisDeductionCap)} deductible)
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E6EA]">
        <span className="text-[11px] text-[#5B6172]">
          All protection options compare cleanly against &ldquo;No Change&rdquo; and respect HK IA GL27 rules.
        </span>
        {onBuildProposal ? (
          <button
            type="button"
            onClick={handleBuildProposal}
            className="min-h-[42px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
          >
            Customize &amp; Send Protection Proposal →
          </button>
        ) : null}
      </div>
    </div>
  );
}

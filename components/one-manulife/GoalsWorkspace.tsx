'use client';

import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  evaluateGoalTrajectory,
  type GoalTrackStatus,
} from '@/lib/quant/goalTracker';
import type { HoldingRow } from '@/lib/quant/holisticSummary';
import { formatCurrencyCompact, type DisplayCurrency } from '@/lib/format';
import { emitCaseSync } from '@/components/one-manulife/EpistemicPrimitives';
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider';
import type { HkDictionary } from '@/lib/i18n/hkCopy';
import type { DemoSurface } from '@/lib/types/one-manulife';
import type { Goal } from '@/lib/types';

interface GoalsWorkspaceProps {
  clientId: string;
  caseId?: string | null;
  goals: Goal[];
  holdings: HoldingRow[];
  mpfShared: boolean;
  surface: DemoSurface;
  currency?: DisplayCurrency;
  readOnly?: boolean;
  onMutated?: () => Promise<void> | void;
  onModelGoalProposal?: (goal: Goal) => void;
}

type ScenarioOverrides = {
  monthlyContributionHkd?: number;
  targetYear?: number;
  targetAmountHkd?: number;
};

function statusBadgeMeta(
  status: GoalTrackStatus,
  goalsCopy: HkDictionary['wave1Copy']['goals'],
): {
  label: string;
  className: string;
} {
  if (status === 'On Track') {
    return {
      label: goalsCopy.statusOnTrack,
      className: 'bg-[#E9F7F0] text-[#007A40] border-[#BFE8D3]',
    };
  }
  if (status === 'Needs Attention') {
    return {
      label: goalsCopy.statusNeedsAttention,
      className: 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]',
    };
  }
  return {
    label: goalsCopy.statusOffTrack,
    className: 'bg-[#FFF3F1] text-[#C63D2F] border-[#F5C2BB]',
  };
}

export function GoalsWorkspace({
  clientId,
  caseId,
  goals,
  holdings,
  mpfShared,
  surface,
  currency = 'HKD',
  readOnly = false,
  onMutated,
  onModelGoalProposal,
}: GoalsWorkspaceProps) {
  const { copy } = useHkLocale();
  const gCopy = copy.wave1Copy.goals;
  const [overridesByGoal, setOverridesByGoal] = useState<
    Record<string, ScenarioOverrides>
  >({});
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(
    goals[0]?.id ?? null,
  );
  const [savingGoalId, setSavingGoalId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<Record<string, string>>({});
  const [statusIsError, setStatusIsError] = useState<Record<string, boolean>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTargetHkd, setNewTargetHkd] = useState('2000000');
  const [newTargetYear, setNewTargetYear] = useState('2036');
  const [newMonthlyHkd, setNewMonthlyHkd] = useState('5000');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const evaluations = useMemo(
    () =>
      goals.map((goal) => ({
        goal,
        evalResult: evaluateGoalTrajectory({
          goal,
          holdings,
          mpfShared,
          overrides: overridesByGoal[goal.id],
        }),
      })),
    [goals, holdings, mpfShared, overridesByGoal],
  );

  const fmt = (val: number | null | undefined) =>
    formatCurrencyCompact(val, currency);

  const onTrackCount = evaluations.filter(
    (e) => e.evalResult.status === 'On Track',
  ).length;

  function setOverride(
    goalId: string,
    patch: Partial<ScenarioOverrides>,
  ) {
    setOverridesByGoal((prev) => ({
      ...prev,
      [goalId]: { ...(prev[goalId] || {}), ...patch },
    }));
  }

  async function handleSaveGoalPlan(goal: Goal) {
    if (readOnly) return;
    const ov = overridesByGoal[goal.id];
    if (!ov) return;
    setSavingGoalId(goal.id);
    setStatusNotice((prev) => ({ ...prev, [goal.id]: '' }));
    setStatusIsError((prev) => ({ ...prev, [goal.id]: false }));
    try {
      const res = await fetch('/api/goals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          id: goal.id,
          client_id: clientId,
          case_id: caseId,
          actor_role: surface === 'client' ? 'Client' : 'Advisor',
          ...(ov.monthlyContributionHkd !== undefined
            ? { monthly_contribution_hkd: ov.monthlyContributionHkd }
            : {}),
          ...(ov.targetYear !== undefined ? { target_year: ov.targetYear } : {}),
          ...(ov.targetAmountHkd !== undefined
            ? { target_amount_hkd: ov.targetAmountHkd }
            : {}),
        }),
      });
      if (!res.ok) throw new Error('Failed to save goal plan');
      setOverridesByGoal((prev) => {
        const next = { ...prev };
        delete next[goal.id];
        return next;
      });
      setStatusIsError((prev) => ({ ...prev, [goal.id]: false }));
      setStatusNotice((prev) => ({
        ...prev,
        [goal.id]: gCopy.savedNotice,
      }));
      emitCaseSync(clientId, 'goal_plan_saved');
      await onMutated?.();
    } catch {
      setStatusIsError((prev) => ({ ...prev, [goal.id]: true }));
      setStatusNotice((prev) => ({
        ...prev,
        [goal.id]: 'Could not save goal plan right now.',
      }));
    } finally {
      setSavingGoalId(null);
    }
  }

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || !newTitle.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseId,
          actor_role: surface === 'client' ? 'Client' : 'Advisor',
          title: newTitle.trim(),
          target_amount_hkd: Number(newTargetHkd) || 2000000,
          current_allocated_hkd: 0,
          target_year: Number(newTargetYear) || 2036,
          monthly_contribution_hkd: newMonthlyHkd === '' ? 5000 : Number(newMonthlyHkd),
        }),
      });
      if (!res.ok) throw new Error('Create failed');
      setNewTitle('');
      setCreateError(null);
      setAddOpen(false);
      emitCaseSync(clientId, 'goal_plan_created');
      await onMutated?.();
    } catch {
      setCreateError('Unable to add this goal right now. Please try again.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <section
      aria-label="Persistent Financial Goals Tracker"
      className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#00A758] rounded-md p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8ECF0]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5B6172]">
              {gCopy.title}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
              Illustration · Versioned Plan
            </span>
            <span className="text-xs font-semibold text-[#282B3E] tabular-nums">
              {onTrackCount}/{goals.length} {gCopy.summaryOnTrack}
            </span>
          </div>
          <p className="text-xs text-[#5B6172] mt-0.5">
            {gCopy.subtitle}
          </p>
        </div>

        {!readOnly ? (
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setAddOpen((v) => !v);
            }}
            className="min-h-[36px] px-3 py-1.5 rounded border border-[#D4DAE2] bg-white hover:border-[#00A758] text-xs font-semibold text-[#282B3E] cursor-pointer"
          >
            {addOpen ? gCopy.cancelBtn : gCopy.addGoalBtn}
          </button>
        ) : null}
      </div>

      {createError ? (
        <div
          role="alert"
          className="p-3 bg-[#FFF3F1] border border-[#F5C2BB] border-l-4 border-l-[#EC6453] text-xs text-[#C63D2F] font-medium"
        >
          {createError}
        </div>
      ) : null}

      {addOpen ? (
        <form
          onSubmit={handleCreateGoal}
          className="bg-[#F8F9FB] border border-[#E2E6EA] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end"
        >
          <label className="block lg:col-span-2">
            <span className="font-semibold text-[#282B3E]">Goal Name</span>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Home Deposit or Parents Care Reserve"
              className="mt-1 w-full rounded border border-[#D4DAE2] px-2.5 py-2 bg-white text-[#282B3E]"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-[#282B3E]">Target (HKD)</span>
            <input
              type="number"
              min={50000}
              step={50000}
              value={newTargetHkd}
              onChange={(e) => setNewTargetHkd(e.target.value)}
              className="mt-1 w-full rounded border border-[#D4DAE2] px-2.5 py-2 bg-white text-[#282B3E] tabular-nums"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-[#282B3E]">Target Year</span>
            <input
              type="number"
              min={2027}
              max={2065}
              value={newTargetYear}
              onChange={(e) => setNewTargetYear(e.target.value)}
              className="mt-1 w-full rounded border border-[#D4DAE2] px-2.5 py-2 bg-white text-[#282B3E] tabular-nums"
            />
          </label>
          <div className="flex gap-2">
            <label className="block flex-1">
              <span className="font-semibold text-[#282B3E]">Monthly (HKD)</span>
              <input
                type="number"
                min={0}
                step={500}
                value={newMonthlyHkd}
                onChange={(e) => setNewMonthlyHkd(e.target.value)}
                className="mt-1 w-full rounded border border-[#D4DAE2] px-2.5 py-2 bg-white text-[#282B3E] tabular-nums"
              />
            </label>
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="min-h-[38px] px-3.5 py-2 rounded bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white font-bold cursor-pointer shrink-0"
            >
              {creating ? 'Adding...' : 'Save'}
            </button>
          </div>
        </form>
      ) : null}

      {evaluations.length === 0 ? (
        <div className="p-5 bg-[#F8F9FB] border border-dashed border-[#C7CFD9] text-xs text-[#5B6172]">
          No financial goals recorded yet. Add a goal above to begin tracking funding progress.
        </div>
      ) : (
        <div className="space-y-3">
          {evaluations.map(({ goal, evalResult }) => {
            const badge = statusBadgeMeta(evalResult.status, gCopy);
            const isExpanded = expandedGoalId === goal.id;
            const currentOv = overridesByGoal[goal.id] || {};

            return (
              <div
                key={goal.id}
                className="border border-[#E2E6EA] rounded-md overflow-hidden bg-white"
              >
                {/* Goal Header Summary */}
                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#282B3E]">
                          {evalResult.title}
                        </h3>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.className}`}
                        >
                          {badge.label} ({evalResult.fundedRatioPct}%)
                        </span>
                        {evalResult.isPartial ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF6EB] text-[#9A5B00] border border-[#F5D3A1]">
                            Partial · MPF Excluded
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[#5B6172]">
                        {evalResult.driverSummary}
                      </p>
                      {evalResult.partialNotice ? (
                        <p className="text-[11px] text-[#9A5B00]">
                          {evalResult.partialNotice}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGoalId((prev) =>
                          prev === goal.id ? null : goal.id,
                        )
                      }
                      className="min-h-[34px] px-3 py-1 rounded border border-[#D4DAE2] bg-[#F8F9FB] hover:border-[#00A758] text-xs font-semibold text-[#282B3E] shrink-0 cursor-pointer"
                    >
                      {isExpanded ? 'Hide Trajectory ▲' : 'Trajectory & What-If ▼'}
                    </button>
                  </div>

                  {/* 4 Key Numbers */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-[#5B6172]">
                        Target ({evalResult.targetYear})
                      </div>
                      <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
                        {fmt(evalResult.targetAmountHkd)}
                      </div>
                      <div className="text-[11px] text-[#5B6172]">
                        {evalResult.yearsRemaining} yrs remaining
                      </div>
                    </div>

                    <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-[#5B6172]">
                        Allocated Assets
                      </div>
                      <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
                        {fmt(evalResult.currentAllocatedHkd)}
                      </div>
                      <div className="text-[11px] text-[#5B6172]">
                        Monthly: {fmt(evalResult.monthlyContributionHkd)}/mo
                      </div>
                    </div>

                    <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-[#5B6172]">
                        Projected ({evalResult.assumptions.netRealReturnPct}% Real)
                      </div>
                      <div className="text-sm font-bold text-[#282B3E] tabular-nums mt-0.5">
                        {fmt(evalResult.projectedBaseHkd)}
                      </div>
                      <div className="text-[10px] text-[#5B6172] tabular-nums">
                        Range: {fmt(evalResult.projectedConservativeHkd)} –{' '}
                        {fmt(evalResult.projectedOptimisticHkd)}
                      </div>
                    </div>

                    <div className="bg-[#F8F9FB] border border-[#E8ECF0] rounded p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-[#5B6172]">
                        Projected Gap / Surplus
                      </div>
                      <div
                        className={`text-sm font-bold tabular-nums mt-0.5 ${
                          evalResult.fundingGapHkd > 0
                            ? 'text-[#C63D2F]'
                            : 'text-[#007A40]'
                        }`}
                      >
                        {evalResult.fundingGapHkd > 0
                          ? `-${fmt(evalResult.fundingGapHkd)}`
                          : `+${fmt(evalResult.projectedBaseHkd - evalResult.targetAmountHkd)}`}
                      </div>
                      <div className="text-[11px] text-[#5B6172]">
                        {evalResult.fundingGapHkd > 0
                          ? `Need ~${fmt(evalResult.additionalMonthlyNeededHkd)}/mo more`
                          : 'Meets real-value target'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expandable Baseline vs What-If Chart & Sliders */}
                {isExpanded ? (
                  <div className="bg-[#F8F9FB] border-t border-[#E8ECF0] p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#282B3E]">
                        Baseline vs. What-If Trajectory &amp; Sensitivity Range (±{evalResult.assumptions.sensitivitySpreadPct}% p.a.)
                      </span>
                      {evalResult.hasScenarioOverrides ? (
                        <span className="px-2 py-0.5 rounded bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3] font-semibold tabular-nums">
                          Scenario delta: {evalResult.scenarioDeltaHkd >= 0 ? '+' : ''}
                          {fmt(evalResult.scenarioDeltaHkd)}
                        </span>
                      ) : null}
                    </div>

                    <div style={{ width: '100%', height: 220 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={evalResult.timeline}
                          margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                        >
                          <CartesianGrid
                            stroke="#E2E6EA"
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="year"
                            tick={{ fontSize: 11, fill: '#5B6172' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#5B6172' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => fmt(Number(v))}
                          />
                          <Tooltip
                            formatter={(value) => fmt(Number(value))}
                            contentStyle={{
                              border: '1px solid #E2E6EA',
                              borderRadius: 4,
                              fontSize: 12,
                            }}
                          />
                          <ReferenceLine
                            y={evalResult.targetAmountHkd}
                            stroke="#282B3E"
                            strokeDasharray="4 4"
                            ifOverflow="extendDomain"
                            label={{
                              value: 'Target',
                              position: 'insideTopRight',
                              fill: '#282B3E',
                              fontSize: 10,
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="optimisticHkd"
                            name="Optimistic (+1.5%)"
                            stroke="#06C7BA"
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="conservativeHkd"
                            name="Conservative (-1.5%)"
                            stroke="#9AA6AE"
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="baselineValueHkd"
                            name="Saved Baseline"
                            stroke="#5B6172"
                            strokeWidth={2}
                            strokeDasharray="5 3"
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="scenarioValueHkd"
                            name="What-If Plan"
                            stroke="#00A758"
                            strokeWidth={3}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Interactive What-If Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <label className="block">
                        <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                          <span>Monthly Funding</span>
                          <span className="tabular-nums text-[#007A40]">
                            {fmt(
                              currentOv.monthlyContributionHkd ??
                                goal.monthly_contribution_hkd,
                            )}
                            /mo
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label={`${goal.title}: ${gCopy.monthlyContributionLabel}`}
                          min={0}
                          max={Math.max(40000, goal.monthly_contribution_hkd)}
                          step={1000}
                          value={
                            currentOv.monthlyContributionHkd ??
                            goal.monthly_contribution_hkd
                          }
                          onChange={(e) =>
                            setOverride(goal.id, {
                              monthlyContributionHkd: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#00A758]"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                          <span>Target Year</span>
                          <span className="tabular-nums text-[#007A40]">
                            {currentOv.targetYear ?? goal.target_year}
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label={`${goal.title}: Target Year`}
                          min={Math.min(2028, goal.target_year)}
                          max={Math.max(2055, goal.target_year)}
                          step={1}
                          value={currentOv.targetYear ?? goal.target_year}
                          onChange={(e) =>
                            setOverride(goal.id, {
                              targetYear: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#00A758]"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between font-semibold text-[#282B3E] mb-1">
                          <span>Target Amount</span>
                          <span className="tabular-nums text-[#007A40]">
                            {fmt(
                              currentOv.targetAmountHkd ??
                                goal.target_amount_hkd,
                            )}
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label={`${goal.title}: Target Amount`}
                          min={Math.min(500000, goal.target_amount_hkd)}
                          max={Math.max(15000000, goal.target_amount_hkd)}
                          step={250000}
                          value={
                            currentOv.targetAmountHkd ?? goal.target_amount_hkd
                          }
                          onChange={(e) =>
                            setOverride(goal.id, {
                              targetAmountHkd: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#00A758]"
                        />
                      </label>
                    </div>

                    {statusNotice[goal.id] ? (
                      <div
                        role={statusIsError[goal.id] ? 'alert' : 'status'}
                        aria-live="polite"
                        className={`p-2.5 border text-xs font-medium ${
                          statusIsError[goal.id]
                            ? 'bg-[#FFF3F1] border-[#F5C2BB] text-[#C63D2F]'
                            : 'bg-[#E9F7F0] border-[#BFE8D3] text-[#007A40]'
                        }`}
                      >
                        {statusNotice[goal.id]}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E6EA]">
                      <span className="text-[11px] text-[#5B6172] max-w-xl">
                        {evalResult.assumptions.methodologyNote} (Assumes{' '}
                        {evalResult.assumptions.grossNominalReturnPct}% gross −{' '}
                        {evalResult.assumptions.weightedFeePct}% fee −{' '}
                        {evalResult.assumptions.inflationPct}% inflation.)
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {evalResult.hasScenarioOverrides ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setOverridesByGoal((prev) => {
                                  const next = { ...prev };
                                  delete next[goal.id];
                                  return next;
                                })
                              }
                              className="min-h-[36px] px-3 py-1.5 rounded border border-[#D4DAE2] bg-white text-xs font-semibold text-[#282B3E] cursor-pointer"
                            >
                              Reset What-If
                            </button>
                            {!readOnly ? (
                              <button
                                type="button"
                                disabled={savingGoalId === goal.id}
                                onClick={() => handleSaveGoalPlan(goal)}
                                className="min-h-[36px] px-3.5 py-1.5 rounded bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                              >
                                {savingGoalId === goal.id
                                  ? gCopy.savingBtn
                                  : gCopy.saveGoalBtn}
                              </button>
                            ) : null}
                          </>
                        ) : null}
                        {surface !== 'client' && onModelGoalProposal ? (
                          <button
                            type="button"
                            onClick={() => onModelGoalProposal(goal)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold cursor-pointer"
                          >
                            Model Funding Proposal →
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

'use client'

import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { ConsentValueExchangeNudge } from '@/components/one-manulife/ConsentValueExchangeNudge'
import { ConsentCentre } from '@/components/one-manulife/ConsentCentre'
import { ConsentRequestToast } from '@/components/one-manulife/ConsentRequestToast'
import { InlineConsentStrip } from '@/components/one-manulife/InlineConsentStrip'
import { ClientHomeSummaryCard } from '@/components/one-manulife/ClientHomeSummaryCard'
import { GoalsWorkspace } from '@/components/one-manulife/GoalsWorkspace'
import { HoldingsDrilldownPanel } from '@/components/one-manulife/HoldingsDrilldownPanel'
import { PrivateHealthVault } from '@/components/one-manulife/PrivateHealthVault'
import { AnnualReviewAndFactFind } from '@/components/one-manulife/AnnualReviewAndFactFind'
import { Protection360Wheel } from '@/components/one-manulife/Protection360Wheel'
import { RetirementReadinessCard } from '@/components/one-manulife/RetirementReadinessCard'
import { LifeEventSimulatorCard } from '@/components/one-manulife/LifeEventSimulatorCard'
import { PortfolioBuilderAndComparator } from '@/components/one-manulife/PortfolioBuilderAndComparator'
import { ApprovalsAndRailsTimeline } from '@/components/one-manulife/ApprovalsAndRailsTimeline'
import { AskManulifePanel } from '@/components/one-manulife/AskManulifePanel'
import { isDraftProposal } from '@/lib/ui/proposalRail'
import { ClientDocumentsVault } from '@/components/one-manulife/ClientDocumentsVault'
import { ExternalPolicyXRayPanel } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'
import {
  ClientMobileBottomNav,
  resolveClientPortalTab,
  type ClientNavTab,
} from '@/components/one-manulife/ClientMobileBottomNav'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case'
import { isConsentActive } from '@/lib/quant/holisticSummary'
import { evaluateGoalTrajectory } from '@/lib/quant/goalTracker'
import {
  ILLUSTRATIVE_FX_RATES,
  normalizeDisplayCurrency,
  type DisplayCurrency,
} from '@/lib/format'
import type { ContextualNudge } from '@/lib/quant/retirementReadiness'

export type PortalTab = 'home' | 'wealth' | 'goals' | 'activity' | 'ask' | 'health' | 'consent'
type WealthSegment = 'holdings_models' | 'protection'
type GoalsSegment = 'goals_retirement' | 'review_life'
type ActivityMode = 'approvals' | 'documents'
type ProfileMode = 'consent' | 'health'

export function portalToNavTab(tab: PortalTab): ClientNavTab | null {
  if (tab === 'wealth') return 'wealth'
  if (tab === 'goals') return 'goals'
  if (tab === 'activity') return 'activity'
  if (tab === 'ask' || tab === 'consent' || tab === 'health') return null
  return 'home'
}

export function ClientPortal({ id, embedMobile = false }: { id?: string; embedMobile?: boolean }) {
  const demo = useDemoState()
  const { copy } = useHkLocale()
  const person = id
    ? demo.clients.find((client) => client.id === id || client.slug === id)
    : demo.clients.find((client) => client.full_name === 'Kelvin Wong')
      || demo.clients.find((client) => client.slug === 'chloe-tam')
      || demo.clients.find((client) => client.id === demo.selected)
      || demo.clients[0]
  const [portalTab, setPortalTab] = useState<PortalTab>('home')
  const [currency, setCurrency] = useState<DisplayCurrency>(
    normalizeDisplayCurrency(person?.preferred_currency),
  )
  const [pendingAskPrompt, setPendingAskPrompt] = useState<string | null>(null)
  const [wealthSegment, setWealthSegment] = useState<WealthSegment>('holdings_models')
  const [goalsSegment, setGoalsSegment] = useState<GoalsSegment>('goals_retirement')
  const [activityMode, setActivityMode] = useState<ActivityMode>('approvals')
  const [profileMode, setProfileMode] = useState<ProfileMode>('consent')

  const onSync = useCallback((msg: OneManulifeSyncMessage) => {
    if (
      msg.type === 'CONSENT_UPDATED' ||
      msg.type === 'HEALTH_CLAIM_UPDATED' ||
      msg.type === 'CLIENT_REFRESH' ||
      msg.type === 'STAGE_RESET_DEMO'
    ) {
      if (msg.type === 'STAGE_RESET_DEMO') resetLocalDemo()
      void refreshClients('client')
    }
    if (msg.type === 'STAGE_SELECT_TAB' && msg.surface === 'client') {
      const resolved = resolveClientPortalTab(msg.tab)
      if (resolved === 'wealth') {
        setPortalTab('wealth')
        setWealthSegment('holdings_models')
      } else if (resolved === 'goals') {
        setPortalTab('goals')
        setGoalsSegment(msg.tab === 'plan' ? 'review_life' : 'goals_retirement')
      } else if (resolved === 'activity') {
        setPortalTab('activity')
        setActivityMode('approvals')
      } else if (resolved === 'privacyHealth') {
        setPortalTab('consent')
        setProfileMode('consent')
      } else if (resolved === 'health') {
        setPortalTab('health')
        setProfileMode('health')
      } else {
        setPortalTab(resolved)
      }
    }
  }, [])

  useOneManulifeSync(onSync)
  useEffect(() => { if (person) selectPersona(person.id) }, [person?.id])
  useEffect(() => {
    if (person?.preferred_currency) {
      setCurrency(normalizeDisplayCurrency(person.preferred_currency))
    }
  }, [person?.id, person?.preferred_currency])

  if (!demo.loaded || !person) return <main className="content"><p className="empty-state">{demo.error || 'Loading your financial picture…'}</p></main>

  const holistic = person.computed?.holisticSummary
  const consents = person.consents || []
  const vhisPolicy = person.policies.find((policy) => policy.policy_type === 'VHIS' || policy.pillar === 'health')
  const hasOpenHealthRequest = Boolean(
    holistic?.pillars.some(
      (pillar) =>
        pillar.key === 'protection' && pillar.secondaryDetail.includes('Health service request open'),
    ),
  )

  const caseRecord = getActiveCase(person)
  const nudges = (person.computed?.contextualNudges || []) as ContextualNudge[]
  const protection360 = person.computed?.protection360
  const mpfShared = mpfSharedFromConsents(consents, 'client')
  const hasChequePaymentMode = person.policies.some((policy) => policy.payment_mode === 'Annual Cheque')
  const refreshClient = async () => {
    await refreshClients('client')
  }
  const ilpAccountValueHkd = person.holdings
    .filter((holding) => holding.category === 'ILAS' || (holding as { pillar?: string }).pillar === 'ilp')
    .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0)

  const pendingApprovalsCount = person.proposals.filter(
    (proposal) =>
      !isDraftProposal(proposal) &&
      proposal.status !== 'Approved for Execution' &&
      proposal.rail_status !== 'Confirmed',
  ).length
  const unsharedPillarsCount = (['life', 'ilp', 'mpf', 'investment'] as const).filter(
    (pillar) => !isConsentActive(consents, pillar, 'advisor'),
  ).length
  const hasAdvisorAccessRequest = consents.some(
    (consent) => !consent.shared_with_advisor && Boolean(consent.access_requested_at),
  )

  const primaryTabs: Array<{ id: ClientNavTab; label: string; badge?: number }> = [
    { id: 'home', label: copy.navClient.home },
    { id: 'wealth', label: copy.navClient.wealth },
    { id: 'goals', label: copy.navClient.goals },
    { id: 'activity', label: copy.navClient.activity, badge: pendingApprovalsCount },
  ]

  function goWealth(segment: WealthSegment, scrollId?: string) {
    setWealthSegment(segment)
    setPortalTab('wealth')
    if (scrollId) {
      window.setTimeout(() => {
        document.getElementById(scrollId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
    }
  }

  function goGoals(segment: GoalsSegment, scrollId?: string) {
    setGoalsSegment(segment)
    setPortalTab('goals')
    if (scrollId) {
      window.setTimeout(() => {
        document.getElementById(scrollId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
    }
  }

  function goProfile(mode: ProfileMode) {
    setProfileMode(mode)
    setPortalTab(mode === 'health' ? 'health' : 'consent')
  }

  function goActivity(mode: ActivityMode) {
    setActivityMode(mode)
    setPortalTab('activity')
  }

  const segmentBtn = (active: boolean) =>
    `min-h-[44px] flex-1 px-2 py-2 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
      active
        ? 'bg-[#00A758] text-white'
        : 'bg-white border border-[#E2E6EA] text-[#282B3E] hover:border-[#00A758]'
    }`

  return <main className={`content portal-content overflow-x-hidden ${embedMobile ? 'pb-24 single-column-mobile' : 'pb-24 md:pb-8'}`}>
    {/* Home already mounts ConsentValueExchangeNudge for the above-fold 1-tap decision;
        keep the sticky toast for non-Home tabs so live advisor requests still interrupt. */}
    {portalTab !== 'home' ? (
      <ConsentRequestToast
        clientId={person.id}
        consents={consents}
        advisorName="Alex Cheung"
        onUpdated={refreshClient}
      />
    ) : null}
    {!embedMobile && (
      <>
        <div className="page-heading">
          <div>
            <div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div>
            <h1>Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1>
            <p className="hidden sm:block">A clearer view of your finances. A more confident way forward.</p>
          </div>
          <div className="hidden md:flex flex-col items-end gap-1">
            <label className="currency-label">
              <span className="sr-only">Currency</span>
              <select
                aria-label="Display currency"
                value={currency}
                onChange={(event) => setCurrency(normalizeDisplayCurrency(event.target.value))}
              >
                {(['HKD', 'USD', 'CNY'] as const).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            {currency !== 'HKD' ? (
              <span className="text-[11px] text-[#5B6172]">
                {ILLUSTRATIVE_FX_RATES[currency].basisLabel}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex md:hidden flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPortalTab('ask')}
              className={`min-h-[36px] px-3 py-1.5 text-[11px] font-semibold rounded-full transition-colors cursor-pointer ${
                portalTab === 'ask'
                  ? 'bg-[#282B3E] text-white'
                  : 'bg-[#F4F6F9] text-[#282B3E] border border-[#E2E6EA]'
              }`}
            >
              {copy.navClient.ask}
            </button>
            <button
              type="button"
              onClick={() => goProfile('consent')}
              className={`min-h-[36px] px-3 py-1.5 text-[11px] font-semibold rounded-full transition-colors cursor-pointer inline-flex items-center gap-1 ${
                portalTab === 'consent' || portalTab === 'health'
                  ? 'bg-[#00A758] text-white'
                  : 'bg-white text-[#282B3E] border border-[#E2E6EA]'
              }`}
            >
              <span>⚙ {copy.navClient.privacyHealth}</span>
              {unsharedPillarsCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-[#EC6453] text-white text-[9px] font-bold tabular-nums">
                  {unsharedPillarsCount}
                </span>
              ) : null}
            </button>
          </div>
          <label className="currency-label">
            <span className="sr-only">Currency</span>
            <select
              aria-label="Display currency"
              value={currency}
              onChange={(event) => setCurrency(normalizeDisplayCurrency(event.target.value))}
              className="min-h-[36px]"
            >
              {(['HKD', 'USD', 'CNY'] as const).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          {currency !== 'HKD' ? (
            <span className="w-full text-[11px] text-[#5B6172]">
              {ILLUSTRATIVE_FX_RATES[currency].basisLabel}
            </span>
          ) : null}
        </div>
      </>
    )}
    {embedMobile && (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div>
          <h1 className="text-xl font-bold tracking-tight mt-1">Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPortalTab('ask')}
            className={`min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-full transition-colors cursor-pointer ${
              portalTab === 'ask'
                ? 'bg-[#282B3E] text-white'
                : 'bg-[#F4F6F9] text-[#282B3E] border border-[#E2E6EA]'
            }`}
          >
            {copy.navClient.ask}
          </button>
          <button
            type="button"
            onClick={() => goProfile('consent')}
            className={`min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-full transition-colors cursor-pointer inline-flex items-center gap-1 ${
              portalTab === 'consent' || portalTab === 'health'
                ? 'bg-[#00A758] text-white'
                : 'bg-white text-[#282B3E] border border-[#E2E6EA]'
            }`}
          >
            <span>⚙ {copy.navClient.privacyHealth}</span>
            {unsharedPillarsCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-[#EC6453] text-white text-[9px] font-bold">
                {unsharedPillarsCount}
              </span>
            ) : null}
          </button>
          <label className="currency-label">
            <span className="sr-only">Currency</span>
            <select
              aria-label="Display currency"
              value={currency}
              onChange={(event) => setCurrency(normalizeDisplayCurrency(event.target.value))}
              className="min-h-[34px]"
            >
              {(['HKD', 'USD', 'CNY'] as const).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
      </div>
    )}

    {!embedMobile && (
      <nav
        aria-label="Client portal sections"
        className="hidden md:flex flex-wrap items-center justify-between gap-2 mb-5 border-b border-[#E2E6EA] pb-3"
      >
        <div className="flex flex-wrap gap-2">
          {primaryTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'wealth') goWealth('holdings_models')
                else if (tab.id === 'goals') goGoals('goals_retirement')
                else if (tab.id === 'activity') goActivity('approvals')
                else setPortalTab('home')
              }}
              className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                portalTab === tab.id
                  ? 'bg-[#00A758] text-white'
                  : 'bg-white border border-[#E2E6EA] text-[#282B3E] hover:border-[#00A758]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-[#EC6453] text-white text-[10px] font-bold tabular-nums">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPortalTab('ask')}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
              portalTab === 'ask'
                ? 'bg-[#282B3E] text-white'
                : 'bg-[#F4F6F9] border border-[#E2E6EA] text-[#282B3E] hover:border-[#282B3E]'
            }`}
          >
            {copy.navClient.ask}
          </button>
          <button
            type="button"
            onClick={() => goProfile('consent')}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              portalTab === 'consent' || portalTab === 'health'
                ? 'bg-[#00A758] text-white'
                : 'bg-white border border-[#E2E6EA] text-[#282B3E] hover:border-[#00A758]'
            }`}
          >
            <span>⚙ {copy.navClient.privacyHealth}</span>
            {unsharedPillarsCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-[#EC6453] text-white text-[10px] font-bold tabular-nums">
                {unsharedPillarsCount}
              </span>
            ) : null}
          </button>
        </div>
      </nav>
    )}

    {portalTab === 'home' ? (
      <div className="space-y-4 mb-6">
        <InlineConsentStrip
          clientId={person.id}
          consents={consents}
          advisorName="Alex Cheung"
          onConsentMutated={refreshClient}
          onOpenFullConsentCentre={() => goProfile('consent')}
        />
        {hasAdvisorAccessRequest ? (
          <ConsentValueExchangeNudge
            clientId={person.id}
            consents={consents}
            advisorName="Alex Cheung"
            onUpdated={() => { void refreshClients('client') }}
            onOpenConsentCentre={() => goProfile('consent')}
          />
        ) : null}
        {holistic ? (
          <ClientHomeSummaryCard
            clientId={person.id}
            clientName={person.full_name}
            summary={holistic}
            currency={currency}
            caseRecord={caseRecord}
            pendingProposalsCount={pendingApprovalsCount}
            hasOpenHealthRequest={hasOpenHealthRequest}
            advisorName="Alex Cheung"
            onAdvisorReachLogged={refreshClient}
            onActionRenewOrReview={() => goGoals('review_life')}
            onActionViewApprovals={() => goActivity('approvals')}
            onExplorePillar={(pillar) => {
              if (pillar === 'protection') {
                goWealth('protection')
                return
              }
              if (pillar === 'retirement') {
                goGoals('goals_retirement', 'plan-retirement-readiness')
                return
              }
              goWealth('holdings_models', 'plan-portfolio-builder')
            }}
            onOpenPrivateHealthVault={() => goProfile('health')}
            onOpenLifeMilestone={() => goGoals('review_life', 'plan-life-events')}
            onOpenPolicyUpload={() => goWealth('protection')}
          />
        ) : null}
        <div className="bg-white border border-[#E2E6EA] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-bold text-[#282B3E] text-[13px]">Holdings &amp; Asset Mix</div>
            <div className="text-[#5B6172]">
              View your full fund breakdown, concentration, fees, and model portfolio comparisons in My Wealth.
            </div>
          </div>
          <button
            type="button"
            onClick={() => goWealth('holdings_models')}
            className="min-h-[38px] px-3.5 py-1.5 rounded border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white font-semibold shrink-0 cursor-pointer"
          >
            Explore Full Holdings &amp; Asset Mix →
          </button>
        </div>
        {person.goals.length > 0 ? (
          <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-[#282B3E] text-[13px]">
                {copy.wave1Copy.goals.title} ({person.goals.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {person.goals.map((g) => {
                  const res = evaluateGoalTrajectory({
                    goal: g,
                    holdings: person.holdings,
                    mpfShared,
                  })
                  return (
                    <span
                      key={g.id}
                      className={`px-2 py-0.5 rounded-full border font-semibold ${
                        res.status === 'On Track'
                          ? 'bg-[#E9F7F0] text-[#007A40] border-[#BFE8D3]'
                          : res.status === 'Needs Attention'
                          ? 'bg-[#FFF6EB] text-[#9A5B00] border-[#F5D3A1]'
                          : 'bg-[#FFF3F1] text-[#C63D2F] border-[#F5C2BB]'
                      }`}
                    >
                      {g.title}: {res.status} ({res.fundedRatioPct}%)
                    </span>
                  )
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={() => goGoals('goals_retirement', 'plan-goals-workspace')}
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white font-semibold shrink-0 cursor-pointer"
            >
              Open Goals &amp; What-If →
            </button>
          </div>
        ) : null}
      </div>
    ) : null}

    {portalTab === 'wealth' ? (
      <div className="space-y-4 mb-6">
        <div
          className="grid grid-cols-2 gap-1.5"
          role="tablist"
          aria-label="Wealth sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={wealthSegment === 'holdings_models'}
            className={segmentBtn(wealthSegment === 'holdings_models')}
            onClick={() => setWealthSegment('holdings_models')}
          >
            {copy.wave1Copy.navigation.wealthSubHoldings}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={wealthSegment === 'protection'}
            className={segmentBtn(wealthSegment === 'protection')}
            onClick={() => setWealthSegment('protection')}
          >
            {copy.wave1Copy.navigation.wealthSubProtection}
          </button>
        </div>

        {wealthSegment === 'holdings_models' ? (
          <div className="space-y-4">
            <HoldingsDrilldownPanel
              holdings={person.holdings}
              riskProfile={person.risk_profile}
              surface="client"
              currency={currency}
              onActionCta={() => {
                document.getElementById('plan-portfolio-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}
              actionCtaLabel="Compare Model Portfolios ↓"
            />
            <div id="plan-portfolio-builder">
              <PortfolioBuilderAndComparator
                clientId={person.id}
                clientName={person.full_name}
                riskProfile={person.risk_profile}
                holdings={person.holdings}
                caseRecord={caseRecord}
                surface="client"
                onProposalPublished={refreshClient}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {protection360 ? <Protection360Wheel report={protection360} /> : null}
            <ExternalPolicyXRayPanel
              clientId={person.id}
              clientName={person.full_name}
              caseId={caseRecord?.id}
              surface="client"
              zeroManulifeProtection={person.policies.length === 0}
            />
          </div>
        )}
      </div>
    ) : null}

    {portalTab === 'goals' ? (
      <div className="space-y-4 mb-6">
        <div
          className="grid grid-cols-2 gap-1.5"
          role="tablist"
          aria-label="Goals sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={goalsSegment === 'goals_retirement'}
            className={segmentBtn(goalsSegment === 'goals_retirement')}
            onClick={() => setGoalsSegment('goals_retirement')}
          >
            {copy.wave1Copy.navigation.goalsSubRetirement}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={goalsSegment === 'review_life'}
            className={segmentBtn(goalsSegment === 'review_life')}
            onClick={() => setGoalsSegment('review_life')}
          >
            {copy.wave1Copy.navigation.goalsSubReview}
          </button>
        </div>

        {goalsSegment === 'goals_retirement' ? (
          <div className="space-y-4">
            <div id="plan-goals-workspace">
              <GoalsWorkspace
                clientId={person.id}
                caseId={caseRecord?.id}
                goals={person.goals}
                holdings={person.holdings}
                mpfShared={mpfShared}
                surface="client"
                currency={currency}
                onMutated={refreshClient}
              />
            </div>
            <div id="plan-retirement-readiness">
              <RetirementReadinessCard
                clientId={person.id}
                caseId={caseRecord?.id}
                age={person.age}
                annualIncomeHkd={person.annual_income_hkd}
                holdings={person.holdings}
                mpfShared={mpfShared}
                surface="client"
                onOpenConsentCentre={() => goProfile('consent')}
                onTimelineMutated={refreshClient}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <AnnualReviewAndFactFind
              clientId={person.id}
              clientName={person.full_name}
              riskProfile={person.risk_profile}
              annualIncomeHkd={person.annual_income_hkd}
              householdSummary={person.household_summary || undefined}
              caseRecord={caseRecord}
              nudges={nudges}
              surface="client"
              onMutated={refreshClient}
              onJumpToPillar={(pillar) => {
                if (pillar === 'consent') {
                  goProfile('consent')
                  return
                }
                if (pillar === 'protection') {
                  goWealth('protection')
                  return
                }
                if (pillar === 'retirement') {
                  goGoals('goals_retirement', 'plan-retirement-readiness')
                  return
                }
                goWealth('holdings_models', 'plan-portfolio-builder')
              }}
            />
            <div id="plan-life-events">
              <LifeEventSimulatorCard
                clientId={person.id}
                caseId={caseRecord?.id}
                annualIncomeHkd={person.annual_income_hkd}
                householdSummary={person.household_summary}
                policies={person.policies}
                ilpAccountValueHkd={ilpAccountValueHkd}
                onMilestoneApplied={refreshClient}
              />
            </div>
          </div>
        )}
      </div>
    ) : null}

    {portalTab === 'activity' ? (
      <div className="mb-6 space-y-4">
        <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Activity sections">
          <button type="button" role="tab" aria-selected={activityMode === 'approvals'} className={segmentBtn(activityMode === 'approvals')} onClick={() => setActivityMode('approvals')}>
            {copy.wave1Copy.navigation.activitySubApprovals}
          </button>
          <button type="button" role="tab" aria-selected={activityMode === 'documents'} className={segmentBtn(activityMode === 'documents')} onClick={() => setActivityMode('documents')}>
            {copy.wave1Copy.navigation.activitySubDocs}
          </button>
        </div>
        {activityMode === 'approvals' ? (
          <ApprovalsAndRailsTimeline
            clientId={person.id}
            caseId={caseRecord?.id}
            proposals={person.proposals}
            surface="client"
            hasChequePaymentMode={hasChequePaymentMode}
            onMutated={refreshClient}
          />
        ) : (
          <ClientDocumentsVault
            clientName={person.full_name}
            policies={person.policies}
            proposals={person.proposals}
            onExplainInAskManulife={(prompt) => {
              setPendingAskPrompt(prompt)
              setPortalTab('ask')
            }}
          />
        )}
      </div>
    ) : null}

    {portalTab === 'ask' ? (
      <div className="mb-6">
        <AskManulifePanel
          clientId={person.id}
          clientName={person.full_name}
          caseId={caseRecord?.id || null}
          failSafeMode={demo.fallbackMode}
          initialPrompt={pendingAskPrompt}
          onInitialPromptConsumed={() => setPendingAskPrompt(null)}
          onHandoffLogged={() => { void refreshClients('client') }}
        />
      </div>
    ) : null}

    {(portalTab === 'consent' || portalTab === 'health') ? (
      <div className="mb-6 space-y-4">
        <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Profile sections">
          <button
            type="button"
            role="tab"
            aria-selected={portalTab === 'consent' && profileMode === 'consent'}
            className={segmentBtn(portalTab === 'consent' && profileMode === 'consent')}
            onClick={() => goProfile('consent')}
          >
            {copy.wave1Copy.navigation.privacySubConsent}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={portalTab === 'health' || profileMode === 'health'}
            className={segmentBtn(portalTab === 'health' || profileMode === 'health')}
            onClick={() => goProfile('health')}
          >
            {copy.wave1Copy.navigation.privacySubHealth}
          </button>
        </div>
        {portalTab === 'consent' ? (
          <ConsentCentre
            clientId={person.id}
            clientName={person.full_name}
            onConsentMutated={refreshClient}
          />
        ) : (
          <PrivateHealthVault
            clientId={person.id}
            clientName={person.full_name}
            surface="client"
            vhisPlanName={vhisPolicy?.plan_name || 'Manulife VHIS Flexi Plan (Family)'}
            annualLimitHkd={vhisPolicy?.sum_assured_hkd || 6000000}
          />
        )}
      </div>
    ) : null}

    <div className="page-footnote"><ShieldCheck size={13}/> Currency conversion uses illustrative rates. Health and tax figures are calculated, not generated.</div>
    <ClientMobileBottomNav
      activeTab={portalToNavTab(portalTab)}
      onSelectTab={(tab) => {
        if (tab === 'activity') goActivity('approvals')
        else if (tab === 'wealth') goWealth('holdings_models')
        else if (tab === 'goals') goGoals('goals_retirement')
        else setPortalTab('home')
      }}
      forceShow={embedMobile}
      pendingApprovalsCount={pendingApprovalsCount}
    />
  </main>
}

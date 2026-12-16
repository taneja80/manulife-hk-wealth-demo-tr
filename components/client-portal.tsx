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
import { ClientDocumentsVault } from '@/components/one-manulife/ClientDocumentsVault'
import { ExternalPolicyXRayPanel } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'
import {
  ClientMobileBottomNav,
  type ClientNavTab,
} from '@/components/one-manulife/ClientMobileBottomNav'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case'
import { evaluateGoalTrajectory } from '@/lib/quant/goalTracker'
import {
  ILLUSTRATIVE_FX_RATES,
  normalizeDisplayCurrency,
  type DisplayCurrency,
} from '@/lib/format'
import type { ContextualNudge } from '@/lib/quant/retirementReadiness'

type PortalTab = 'home' | 'plan' | 'approvals' | 'ask' | 'health' | 'consent'
type PlanSegment = 'review_life' | 'protection' | 'retirement_models'
type ActivityMode = 'approvals' | 'documents'
type ProfileMode = 'consent' | 'health'

function navTabToPortal(tab: ClientNavTab): PortalTab {
  if (tab === 'activity') return 'approvals'
  if (tab === 'profile') return 'consent'
  return tab
}

function portalToNavTab(tab: PortalTab): ClientNavTab {
  if (tab === 'approvals') return 'activity'
  if (tab === 'consent' || tab === 'health') return 'profile'
  return tab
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
  const [planSegment, setPlanSegment] = useState<PlanSegment>('review_life')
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
      const tab = (msg.tab || 'home') as ClientNavTab
      const next = navTabToPortal(tab)
      setPortalTab(next)
      if (next === 'approvals') setActivityMode('approvals')
      if (next === 'consent' || next === 'health') setProfileMode('consent')
      if (next === 'plan') setPlanSegment('review_life')
    }
  }, [])

  useOneManulifeSync(onSync)
  useEffect(() => { if (person) selectPersona(person.id) }, [person?.id])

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
  const refreshClient = () => { void refreshClients('client') }
  const ilpAccountValueHkd = person.holdings
    .filter((holding) => holding.category === 'ILAS' || (holding as { pillar?: string }).pillar === 'ilp')
    .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0)

  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'home', label: copy.navClient.home },
    { id: 'plan', label: copy.navClient.plan },
    { id: 'approvals', label: copy.navClient.activity },
    { id: 'ask', label: copy.navClient.ask },
    { id: 'consent', label: 'Profile' },
  ]

  const pendingApprovalsCount = person.proposals.filter(
    (proposal) => proposal.status !== 'Approved for Execution' && !demo.approved[proposal.id],
  ).length
  const unsharedPillarsCount = consents.filter((consent) => !consent.shared_with_advisor).length

  function goPlan(segment: PlanSegment, scrollId?: string) {
    setPlanSegment(segment)
    setPortalTab('plan')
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
    setPortalTab('approvals')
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
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div>
          <h1>Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1>
          <p className="hidden sm:block">A clearer view of your finances. A more confident way forward.</p>
        </div>
        <div className="heading-actions flex flex-col items-end gap-1">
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
    )}
    {embedMobile && (
      <div className="mb-3">
        <div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div>
        <h1 className="text-xl font-bold tracking-tight mt-1">Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1>
      </div>
    )}

    {!embedMobile && (
      <nav
        aria-label="Client portal sections"
        className="hidden md:flex flex-wrap gap-2 mb-5 border-b border-[#E2E6EA] pb-3"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              if (tab.id === 'consent') goProfile('consent')
              else if (tab.id === 'approvals') goActivity('approvals')
              else if (tab.id === 'plan') goPlan('review_life')
              else setPortalTab(tab.id)
            }}
            className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              (tab.id === 'consent' && (portalTab === 'consent' || portalTab === 'health'))
              || (tab.id !== 'consent' && portalTab === tab.id)
                ? 'bg-[#00A758] text-white'
                : 'bg-white border border-[#E2E6EA] text-[#282B3E] hover:border-[#00A758]'
            }`}
          >
            {tab.label}
          </button>
        ))}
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
        <ConsentValueExchangeNudge
          clientId={person.id}
          consents={consents}
          advisorName="Alex Cheung"
          onUpdated={() => { void refreshClients('client') }}
          onOpenConsentCentre={() => goProfile('consent')}
        />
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
            onActionRenewOrReview={() => goPlan('review_life')}
            onActionViewApprovals={() => goActivity('approvals')}
            onExplorePillar={(pillar) => {
              if (pillar === 'protection') {
                goPlan('protection')
                return
              }
              if (pillar === 'retirement') {
                goPlan('retirement_models', 'plan-retirement-readiness')
                return
              }
              goPlan('retirement_models', 'plan-portfolio-builder')
            }}
            onOpenLifeMilestone={() => goPlan('review_life', 'plan-life-events')}
            onOpenPolicyUpload={() => goPlan('protection')}
          />
        ) : null}
        <div id="my-wealth-drilldown">
          <HoldingsDrilldownPanel
            holdings={person.holdings}
            riskProfile={person.risk_profile}
            surface="client"
            currency={currency}
            onActionCta={() => goPlan('retirement_models', 'plan-portfolio-builder')}
            actionCtaLabel="Explore Model Portfolios →"
          />
        </div>
        {person.goals.length > 0 ? (
          <div className="bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-[#282B3E] text-[13px]">
                Your Financial Goals ({person.goals.length})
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
              onClick={() => goPlan('review_life', 'plan-goals-workspace')}
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white font-semibold shrink-0 cursor-pointer"
            >
              Open Goals &amp; What-If →
            </button>
          </div>
        ) : null}
      </div>
    ) : null}

    {portalTab === 'plan' ? (
      <div className="space-y-4 mb-6">
        <div
          className="grid grid-cols-3 gap-1.5"
          role="tablist"
          aria-label="Plan sections"
        >
          <button type="button" role="tab" aria-selected={planSegment === 'review_life'} className={segmentBtn(planSegment === 'review_life')} onClick={() => setPlanSegment('review_life')}>
            Review &amp; Life
          </button>
          <button type="button" role="tab" aria-selected={planSegment === 'protection'} className={segmentBtn(planSegment === 'protection')} onClick={() => setPlanSegment('protection')}>
            Protection
          </button>
          <button type="button" role="tab" aria-selected={planSegment === 'retirement_models'} className={segmentBtn(planSegment === 'retirement_models')} onClick={() => setPlanSegment('retirement_models')}>
            Retirement &amp; Models
          </button>
        </div>

        {planSegment === 'review_life' ? (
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
                  setPlanSegment('protection')
                  return
                }
                if (pillar === 'retirement') {
                  setPlanSegment('retirement_models')
                  window.setTimeout(() => {
                    document.getElementById('plan-retirement-readiness')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }, 50)
                  return
                }
                setPlanSegment('retirement_models')
                window.setTimeout(() => {
                  document.getElementById('plan-portfolio-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }, 50)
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
        ) : null}

        {planSegment === 'protection' ? (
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
        ) : null}

        {planSegment === 'retirement_models' ? (
          <div className="space-y-4">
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
        ) : null}
      </div>
    ) : null}

    {portalTab === 'approvals' ? (
      <div className="mb-6 space-y-4">
        <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Activity sections">
          <button type="button" role="tab" aria-selected={activityMode === 'approvals'} className={segmentBtn(activityMode === 'approvals')} onClick={() => setActivityMode('approvals')}>
            Approvals &amp; Status
          </button>
          <button type="button" role="tab" aria-selected={activityMode === 'documents'} className={segmentBtn(activityMode === 'documents')} onClick={() => setActivityMode('documents')}>
            Documents &amp; Tax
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
            Sharing &amp; Consent
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={portalTab === 'health' || profileMode === 'health'}
            className={segmentBtn(portalTab === 'health' || profileMode === 'health')}
            onClick={() => goProfile('health')}
          >
            Private Health Vault 🔒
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
        const next = navTabToPortal(tab)
        if (next === 'approvals') goActivity('approvals')
        else if (next === 'consent') goProfile('consent')
        else if (next === 'plan') goPlan('review_life')
        else setPortalTab(next)
      }}
      forceShow={embedMobile}
      pendingApprovalsCount={pendingApprovalsCount}
      unsharedPillarsCount={unsharedPillarsCount}
    />
  </main>
}

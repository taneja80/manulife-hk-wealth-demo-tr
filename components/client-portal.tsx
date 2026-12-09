'use client'

import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { HolisticSummaryStrip } from '@/components/one-manulife/HolisticSummaryStrip'
import { FourPillarGrid } from '@/components/one-manulife/FourPillarGrid'
import { ConsentValueExchangeNudge } from '@/components/one-manulife/ConsentValueExchangeNudge'
import { ConsentCentre } from '@/components/one-manulife/ConsentCentre'
import { ConsentRequestToast } from '@/components/one-manulife/ConsentRequestToast'
import { InlineConsentStrip } from '@/components/one-manulife/InlineConsentStrip'
import { PrivateHealthVault } from '@/components/one-manulife/PrivateHealthVault'
import { SharedCaseBanner } from '@/components/one-manulife/EpistemicPrimitives'
import { AnnualReviewAndFactFind } from '@/components/one-manulife/AnnualReviewAndFactFind'
import { Protection360Wheel } from '@/components/one-manulife/Protection360Wheel'
import { RetirementReadinessCard } from '@/components/one-manulife/RetirementReadinessCard'
import { LifeEventSimulatorCard } from '@/components/one-manulife/LifeEventSimulatorCard'
import { MpfFullPortabilityBanner } from '@/components/one-manulife/MpfFullPortabilityBanner'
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
import type { ContextualNudge } from '@/lib/quant/retirementReadiness'

type PortalTab = 'home' | 'plan' | 'approvals' | 'ask' | 'health' | 'consent'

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
  const [scope, setScope] = useState('Individual')
  const [currency, setCurrency] = useState(person?.preferred_currency || 'HKD')
  const [homeDetail, setHomeDetail] = useState<'retirement' | null>(null)
  const [pendingAskPrompt, setPendingAskPrompt] = useState<string | null>(null)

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
      setPortalTab(navTabToPortal(tab))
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
    { id: 'health', label: 'Health (Private)' },
    { id: 'consent', label: 'Consent Centre' },
  ]

  const pendingApprovalsCount = person.proposals.filter(
    (proposal) => proposal.status !== 'Approved for Execution' && !demo.approved[proposal.id],
  ).length
  const unsharedPillarsCount = consents.filter((consent) => !consent.shared_with_advisor).length

  return <main className={`content portal-content overflow-x-hidden ${embedMobile ? 'pb-24 single-column-mobile' : 'pb-20 md:pb-8'}`}>
    <ConsentRequestToast
      clientId={person.id}
      consents={consents}
      advisorName="Alex Cheung"
      onUpdated={refreshClient}
    />
    {!embedMobile && (
      <div className="page-heading"><div><div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div><h1>Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1><p>A clearer view of your finances. A more confident way forward.</p></div><div className="heading-actions"><div className="segmented">{['Individual', 'Household'].map((item) => <button className={scope === item ? 'active' : ''} onClick={() => setScope(item)} key={item}>{item}</button>)}</div><label className="currency-label"><span className="sr-only">Currency</span><select value={currency} onChange={(event) => setCurrency(event.target.value)}>{['HKD', 'USD', 'CNY'].map((item) => <option key={item}>{item}</option>)}</select></label></div></div>
    )}
    {embedMobile && (
      <div className="mb-4">
        <div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div>
        <h1 className="text-xl font-bold tracking-tight mt-1">Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1>
      </div>
    )}

    <div className="mb-4">
      <SharedCaseBanner
        caseRecord={caseRecord}
        clientName={person.full_name}
        riskProfile={person.risk_profile}
        surface="client"
      />
    </div>

    <div className="mb-5">
      <InlineConsentStrip
        clientId={person.id}
        consents={consents}
        onConsentMutated={refreshClient}
        onOpenFullConsentCentre={() => setPortalTab('consent')}
      />
    </div>

    {!embedMobile && (
      <nav
        aria-label="Client portal sections"
        className="hidden md:flex flex-wrap gap-2 mb-5 border-b border-[#E2E6EA] pb-3"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPortalTab(tab.id)}
            className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              portalTab === tab.id
                ? 'bg-[#00A758] text-white'
                : 'bg-white border border-[#E2E6EA] text-[#282B3E] hover:border-[#00A758]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>
    )}

    {portalTab === 'plan' ? (
      <div className="space-y-4 mb-6">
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
              setPortalTab('consent')
              return
            }
            if (pillar === 'protection') {
              setPortalTab('health')
              return
            }
            setPortalTab('plan')
            window.setTimeout(() => {
              const targetId =
                pillar === 'retirement'
                  ? 'plan-retirement-readiness'
                  : pillar === 'ilp'
                    ? 'plan-portfolio-builder'
                    : 'plan-portfolio-builder'
              document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }, 50)
          }}
        />
        <LifeEventSimulatorCard
          clientId={person.id}
          caseId={caseRecord?.id}
          annualIncomeHkd={person.annual_income_hkd}
          householdSummary={person.household_summary}
          policies={person.policies}
          ilpAccountValueHkd={ilpAccountValueHkd}
          onMilestoneApplied={refreshClient}
        />
        {protection360 ? <Protection360Wheel report={protection360} /> : null}
        <div id="plan-retirement-readiness">
          <RetirementReadinessCard
            clientId={person.id}
            caseId={caseRecord?.id}
            age={person.age}
            annualIncomeHkd={person.annual_income_hkd}
            holdings={person.holdings}
            mpfShared={mpfShared}
            surface="client"
            onOpenConsentCentre={() => setPortalTab('consent')}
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

    {portalTab === 'approvals' ? (
      <div className="mb-6 space-y-4">
        <ApprovalsAndRailsTimeline
          clientId={person.id}
          caseId={caseRecord?.id}
          proposals={person.proposals}
          surface="client"
          hasChequePaymentMode={hasChequePaymentMode}
          onMutated={refreshClient}
        />
        <ClientDocumentsVault
          clientName={person.full_name}
          policies={person.policies}
          proposals={person.proposals}
          onExplainInAskManulife={(prompt) => {
            setPendingAskPrompt(prompt)
            setPortalTab('ask')
          }}
        />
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

    {portalTab === 'health' ? (
      <div className="space-y-4 mb-6">
        <ExternalPolicyXRayPanel
          clientId={person.id}
          clientName={person.full_name}
          caseId={caseRecord?.id}
          surface="client"
          zeroManulifeProtection={person.policies.length === 0}
        />
        <PrivateHealthVault
          clientId={person.id}
          clientName={person.full_name}
          surface="client"
          vhisPlanName={vhisPolicy?.plan_name || 'Manulife VHIS Flexi Plan (Family)'}
          annualLimitHkd={vhisPolicy?.sum_assured_hkd || 6000000}
        />
      </div>
    ) : null}

    {portalTab === 'consent' ? (
      <ConsentCentre
        clientId={person.id}
        clientName={person.full_name}
        onConsentMutated={refreshClient}
      />
    ) : null}

    {portalTab === 'home' ? (
      <>
        {holistic ? (
          <div className="space-y-4 mb-6">
            <HolisticSummaryStrip
              summary={holistic}
              surface="client"
              hasOpenHealthRequest={hasOpenHealthRequest}
              onOpenConsentCentre={() => setPortalTab('consent')}
            />
            <ConsentValueExchangeNudge
              clientId={person.id}
              consents={consents}
              advisorName="Alex Cheung"
              onUpdated={() => { void refreshClients('client') }}
              onOpenConsentCentre={() => setPortalTab('consent')}
            />
            <FourPillarGrid
              clientId={person.id}
              pillars={holistic.pillars}
              consents={consents}
              surface="client"
              onSelectPillar={(pillar) => {
                if (pillar === 'protection') {
                  setPortalTab('health')
                  return
                }
                if (pillar === 'ilp' || pillar === 'investment') {
                  setPortalTab('plan')
                  window.setTimeout(() => {
                    document.getElementById('plan-portfolio-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }, 50)
                  return
                }
                if (pillar === 'retirement') {
                  setHomeDetail('retirement')
                }
              }}
              onConsentMutated={() => { void refreshClients('client') }}
            />
            <LifeEventSimulatorCard
              clientId={person.id}
              caseId={caseRecord?.id}
              annualIncomeHkd={person.annual_income_hkd}
              householdSummary={person.household_summary}
              policies={person.policies}
              ilpAccountValueHkd={ilpAccountValueHkd}
              onMilestoneApplied={refreshClient}
            />
            {homeDetail === 'retirement' ? (
              <div className="space-y-3" aria-label="Retirement and MPF detail">
                <MpfFullPortabilityBanner
                  compact
                  onLaunchEmpfHandoff={() => {
                    setPortalTab('plan')
                    window.setTimeout(() => {
                      window.dispatchEvent(new Event('one-manulife:open-empf'))
                    }, 50)
                  }}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </>
    ) : null}

    <div className="page-footnote"><ShieldCheck size={13}/> Currency conversion uses illustrative rates. Health and tax figures are calculated, not generated.</div>
    <ClientMobileBottomNav
      activeTab={portalToNavTab(portalTab)}
      onSelectTab={(tab) => setPortalTab(navTabToPortal(tab))}
      forceShow={embedMobile}
      pendingApprovalsCount={pendingApprovalsCount}
      unsharedPillarsCount={unsharedPillarsCount}
    />
  </main>
}

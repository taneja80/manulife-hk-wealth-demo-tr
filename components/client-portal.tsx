'use client'

import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, HeartPulse, Landmark, MessageCircle, Send, ShieldCheck, Sparkles, TrendingUp, X } from 'lucide-react'
import { modeLabel, postAi } from '@/lib/api-client'
import { approveProposal, refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { hkd } from '@/lib/format'
import { healthLabel } from '@/data/cached-ai-fallbacks'
import { openProposalPdf } from '@/lib/open-proposal-pdf'
import { FinancialChart } from './financial-chart'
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

const rates: Record<string, number> = { HKD: 1, USD: 1 / 7.8, CNY: 0.92 }

type Knowledge = { answer: string; citations: string[]; escalation: string }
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
  const [equity, setEquity] = useState(60)
  const [market, setMarket] = useState(false)
  const [illness, setIllness] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<Knowledge | null>(null)
  const [mode, setMode] = useState('')
  const [shared, setShared] = useState(false)
  const [homeDetail, setHomeDetail] = useState<'retirement' | null>(null)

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
  const wealth = person?.pillars.wealth || 0
  const money = (value: number) => {
    const scaled = value * (rates[currency] || 1) * (scope === 'Household' && person && !person.full_name.includes('&') ? 1.35 : 1)
    return `${currency} ${scaled.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
  }

  if (!demo.loaded || !person) return <main className="content"><p className="empty-state">{demo.error || 'Loading your financial picture…'}</p></main>

  async function shareDraft() {
    if (!person) return
    await fetch('/api/proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: person.id,
        title: 'Client portfolio draft',
        initiated_by: 'Client',
        status: 'Draft',
        recommended_actions: [{ actionType: 'Allocation', description: `${equity}% growth / ${100 - equity}% defensive. Please review this mix with me.`, amountHkd: 0 }],
        projected_impact: { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: person.tax.totalPotentialTaxSavingHkd, monthlyIncomeBoostHkd: 0 },
        advisor_suitability_rationale: 'Client-initiated draft. Advisor suitability sign-off is required before anything is recommended.',
        pdf_email_draft: `Dear ${person.full_name},\n\nThank you for sharing a draft. I will review it with you before any change.\n\nBest,\nAlex Cheung`,
      }),
    })
    setShared(true)
    await refreshClients('client')
  }

  async function ask(text: string) {
    if (!person) return
    const result = await postAi<Knowledge>('knowledge', { clientId: person.id, question: text })
    setAnswer(result.data)
    setMode(result.mode)
  }

  async function approve(proposalId: string) {
    await fetch('/api/proposals', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: proposalId, status: 'Approved for Execution', comment: { author_role: 'Client', message: 'I approve this proposal for a fulfillment handoff. I understand nothing trades until the formal documents are signed.' } }) })
    approveProposal(proposalId)
    await refreshClients('client')
  }

  const draft = person.proposals.find((proposal) => proposal.initiated_by === 'Client') || person.proposals[0]
  const shocked = Math.max(0, wealth * (market ? 0.75 : 1) - (illness ? 240000 : 0))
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
            if (pillar === 'consent') setPortalTab('consent')
            if (pillar === 'protection') setPortalTab('health')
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
    ) : null}

    {portalTab === 'approvals' ? (
      <div className="mb-6">
        <ApprovalsAndRailsTimeline
          clientId={person.id}
          caseId={caseRecord?.id}
          proposals={person.proposals}
          surface="client"
          hasChequePaymentMode={hasChequePaymentMode}
          onMutated={refreshClient}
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
                if (pillar === 'protection') setPortalTab('health')
                if (pillar === 'retirement') setHomeDetail('retirement')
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

        <div className="section-topline"><div><h2>Your financial resilience</h2><p>Four pillars. One complete picture.</p></div><span className="live-badge">FROM YOUR FILE</span></div>
        <div className="pillar-grid">{[{ icon: TrendingUp, label: 'Wealth', value: person.pillars.wealth, note: 'Investments & savings' }, { icon: Landmark, label: 'Retirement', value: person.pillars.retirement, note: 'MPF & retirement' }, { icon: HeartPulse, label: 'Health', value: person.pillars.health, note: 'Medical protection' }, { icon: ShieldCheck, label: 'Protection', value: person.pillars.protection, note: 'Life & critical illness' }].map((item) => <button type="button" className="pillar-card text-left cursor-pointer" key={item.label} onClick={() => { if (item.label === 'Health' || item.label === 'Protection') setPortalTab('health') }}><div className="pillar-top"><span className="section-icon"><item.icon size={17}/></span><ChevronRight size={15}/></div><span>{item.label}</span><strong>{money(item.value)}</strong><small>{item.note}</small></button>)}</div>
        <div className="portal-grid"><section className="panel work-panel"><div className="work-panel-heading"><div><h2>Portfolio health check</h2><p>A 0–100 X-Ray calculated from your holdings.</p></div><span className="live-badge">SCORE {person.health.overallScore}</span></div><div className="health-layout"><div className="health-score"><div className="score-ring"><strong>{person.health.overallScore}</strong><span>out of 100</span></div><b>{healthLabel(person.health.overallScore)}</b><small>{person.health.unrealizedPnlPct}% vs cost</small></div><div className="diagnostic-list">{person.health.diagnostics.map((item) => <div key={item.label}><div><span>{item.label}</span><strong>{item.score}/100</strong></div><div className="diagnostic-track"><i style={{ width: `${item.score}%`, background: item.status === 'Alert' ? '#EC6453' : '#00A758' }}/></div></div>)}</div></div></section>
          <section className="panel work-panel"><div className="work-panel-heading"><div><h2>Compound life-shock stress tester</h2><p>See how invested wealth might respond. Benefits are not included.</p></div><span className="section-icon"><HeartPulse size={17}/></span></div><div className="shock-box"><span>CHOOSE SCENARIOS</span><label className="shock-toggle"><input type="checkbox" checked={market} onChange={(event) => setMarket(event.target.checked)}/> 25% market crash</label><label className="shock-toggle"><input type="checkbox" checked={illness} onChange={(event) => setIllness(event.target.checked)}/> 12-month critical illness</label></div><div className="shock-result"><span>Illustrative invested wealth after selected shocks</span><strong>{money(shocked)}</strong><p>{illness ? 'Includes a hypothetical HK$240,000 income or cost impact. Cover is not deducted here.' : 'Select scenarios above to explore the effect.'} Not a forecast.</p></div></section></div>
        <div className="portal-grid"><section className="panel work-panel"><div className="work-panel-heading"><div><h2>Interactive portfolio builder</h2><p>Explore a mix, then share a draft. This is not a buy button.</p></div></div><div className="allocation"><div><span>Growth assets</span><strong>{equity}%</strong></div><input aria-label="Growth assets allocation" type="range" min="0" max="100" value={equity} onChange={(event) => { setEquity(Number(event.target.value)); setShared(false) }}/><div><span>Defensive assets</span><strong>{100 - equity}%</strong></div></div><p className="small-disclaimer">Educational illustration. Your advisor still has to sign off suitability.</p><button className="primary-button" onClick={shareDraft}>Share Draft with My Advisor <ArrowRight size={14}/></button>{shared && <p className="inline-notice">Draft shared. Your advisor will see digital intent at 96.</p>}</section><section className="panel work-panel"><div className="work-panel-heading"><div><h2>Your goals over time</h2><p>1,000 simulations · 5% annual return, 12% volatility.</p></div></div><FinancialChart monte startAmount={person.health.totalAumHkd / 1_000_000}/><p className="small-disclaimer">Illustrative scenarios only; not a forecast.</p></section></div>
        <section className="panel work-panel portal-proposal"><div><div className="eyebrow"><span/> YOUR NEXT STEP</div><h2>Proposal review & approval</h2>{draft ? <><p>{draft.title} · {draft.status}</p><p>{draft.recommended_actions.map((action) => action.description).join(' ')}</p><p>Illustrative tax figure {hkd(draft.projected_impact.estimatedTaxSavingHkd || 0)}.</p>{draft.comments?.map((item) => <p key={item.id}><b>{item.author_role}:</b> {item.message}</p>)}</> : <p>No proposal is waiting.</p>}</div><div><button className="outline-button" type="button" onClick={() => openProposalPdf(draft?.id, { proposalId: draft?.id, title: draft?.title || 'Client portfolio draft', status: draft?.status || 'Draft Preview', initiatedBy: 'Client', client: { fullName: person.full_name, age: person.age, occupation: person.occupation || undefined, householdSummary: person.household_summary || undefined, riskProfile: person.risk_profile, preferredCurrency: currency, totalInvestedHkd: person.health.totalAumHkd, unrealizedPnlPct: person.health.unrealizedPnlPct, healthScore: person.health.overallScore }, actions: draft?.recommended_actions || [{ actionType: 'Allocation', description: `${equity}% growth / ${100 - equity}% defensive.`, amountHkd: 0 }], projectedImpact: draft?.projected_impact || { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: person.tax.totalPotentialTaxSavingHkd, monthlyIncomeBoostHkd: 0 }, suitabilityRationale: draft?.advisor_suitability_rationale || 'Client-initiated draft. Advisor suitability sign-off is required before anything is recommended.' })}>Download PDF</button>{draft && <button className="primary-button" onClick={() => approve(draft.id)} disabled={draft.status === 'Approved for Execution' || demo.approved[draft.id]}>{draft.status === 'Approved for Execution' || demo.approved[draft.id] ? 'Approved for handoff' : 'Approve & Proceed to Execution'}</button>}{(draft?.status === 'Approved for Execution' || (draft && demo.approved[draft.id])) && <p className="inline-notice">Approval records a fulfillment handoff. No order has been sent to a market.</p>}</div></section>
      </>
    ) : null}

    <div className="page-footnote"><ShieldCheck size={13}/> Currency conversion uses illustrative rates. Health and tax figures are calculated, not generated.</div>
    {!embedMobile && (
      <button className="bot-launcher md:flex hidden" onClick={() => setDrawer(true)}><MessageCircle size={19}/> Ask a question</button>
    )}
    {drawer && <div className="drawer-overlay" onClick={() => setDrawer(false)}><aside className="bot-drawer" role="dialog" aria-modal="true" aria-labelledby="bot-title" onClick={(event) => event.stopPropagation()}><div className="drawer-header"><div><span className="section-icon"><Sparkles size={17}/></span><div><h2 id="bot-title">Your knowledge guide</h2><p>{modeLabel(mode)} · cites your file</p></div></div><button aria-label="Close knowledge guide" onClick={() => setDrawer(false)}><X size={19}/></button></div><div className="bot-body"><div className="bot-message"><b>Welcome.</b><p>Ask about VHIS, MPF or diversification. Answers use your holdings and public rules.</p></div><div className="bot-suggestions"><button onClick={() => { setQuestion('What is diversification?'); void ask('What is diversification?') }}>What is diversification?</button><button onClick={() => { setQuestion('How does VHIS work?'); void ask('How does VHIS work?') }}>How does VHIS work?</button></div>{answer && <div className="bot-message"><b>Guide</b><p>{answer.answer}</p><p>{answer.citations?.join(' · ')}</p></div>}<button className="outline-button" onClick={async () => { await postAi('knowledge', { clientId: person.id, escalate: true, question: 'Please call me' }); setAnswer({ answer: 'Your advisor has been asked to arrange an F2F or phone call.', citations: [], escalation: 'Requested' }) }}>Request F2F/Phone Call</button></div><form className="bot-form" onSubmit={(event) => { event.preventDefault(); if (question.trim()) void ask(question.trim()) }}><label className="sr-only" htmlFor="question">Your question</label><input id="question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about your finances..."/><button aria-label="Send question" disabled={!question.trim()}><Send size={17}/></button></form></aside></div>}
    <ClientMobileBottomNav
      activeTab={portalToNavTab(portalTab)}
      onSelectTab={(tab) => setPortalTab(navTabToPortal(tab))}
      forceShow={embedMobile}
      pendingApprovalsCount={pendingApprovalsCount}
      unsharedPillarsCount={unsharedPillarsCount}
    />
  </main>
}

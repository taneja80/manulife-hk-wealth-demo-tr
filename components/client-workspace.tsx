'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, HeartPulse, Landmark, Mail, Presentation, ShieldCheck, Sparkles, TrendingUp, Upload, X } from 'lucide-react'
import { modeLabel, postAi } from '@/lib/api-client'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { hkd, hkdMillions } from '@/lib/format'
import { calculateHkTaxOptimization } from '@/lib/quant/hkTax'
import type { EnrichedClient } from '@/lib/types'
import { AdvisorBattlecards } from './advisor-battlecards'
import { FinancialChart } from './financial-chart'
import { SAMPLE_TRANSCRIPTS } from '@/data/cached-ai-fallbacks'
import { openProposalPdf } from '@/lib/open-proposal-pdf'
import { HolisticSummaryStrip } from '@/components/one-manulife/HolisticSummaryStrip'
import { FourPillarGrid } from '@/components/one-manulife/FourPillarGrid'
import { SharedCaseBanner } from '@/components/one-manulife/EpistemicPrimitives'
import { AnnualReviewAndFactFind } from '@/components/one-manulife/AnnualReviewAndFactFind'
import { Protection360Wheel } from '@/components/one-manulife/Protection360Wheel'
import { RetirementReadinessCard } from '@/components/one-manulife/RetirementReadinessCard'
import { PortfolioBuilderAndComparator } from '@/components/one-manulife/PortfolioBuilderAndComparator'
import { ApprovalsAndRailsTimeline } from '@/components/one-manulife/ApprovalsAndRailsTimeline'
import { ExternalPolicyXRayPanel, type XRayProposalSeed } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import { VerbatimTalkingPointsCard } from '@/components/one-manulife/VerbatimTalkingPointsCard'
import { AdvisorNotesMemoryPanel } from '@/components/one-manulife/AdvisorNotesMemoryPanel'
import {
  CustomizeAndSendProposalModal,
  type CustomizableActionItem,
} from '@/components/one-manulife/CustomizeAndSendProposalModal'
import type { Gl27Mode } from '@/data/sample-external-policies'
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case'
import { consumeClientSectionOpen } from '@/lib/open-client-section'
import type { ContextualNudge } from '@/lib/quant/retirementReadiness'

const tabs = ['10-Sec Brief', 'Drawdown Workbench', 'Investment Translator', '2-Way Proposals', 'Meeting Debrief']
const reviewTabs = [
  'Health Check & Annual Review',
  'Portfolio Builder',
  'Orchestration & Timeline',
  'Policy X-Ray & Compare',
] as const
type ReviewTab = (typeof reviewTabs)[number]

type CustomizeModalSeed = {
  title: string
  coverNote: string
  actions: CustomizableActionItem[]
  gl27Mode?: Gl27Mode
  whatsappDraft?: string
  emailBody?: string
  noChangeBaseline?: Record<string, number | string>
}

function findClient(clients: EnrichedClient[], id: string) {
  return clients.find((client) => client.id === id || client.slug === id)
}

function BalanceSheet({ person }: { person: EnrichedClient }) {
  const shared = (pillar: 'investment' | 'mpf' | 'health' | 'life') => {
    const row = person.consents?.find((consent) => consent.pillar === pillar)
    return row ? row.shared_with_advisor : true
  }
  const rows = [
    { icon: TrendingUp, label: 'Invested Wealth', value: shared('investment') ? hkd(person.pillars.wealth) : 'Not shared', detail: 'Investments & savings' },
    { icon: Landmark, label: 'MPF', value: shared('mpf') ? hkd(person.pillars.retirement) : 'Not shared', detail: shared('mpf') ? 'Retirement savings' : 'Not shared by client' },
    { icon: HeartPulse, label: 'VHIS', value: shared('health') ? hkd(person.pillars.health) : 'Not shared', detail: shared('health') ? 'Coverage tier only' : 'Private to client' },
    { icon: ShieldCheck, label: 'CI / Life', value: shared('life') ? hkd(person.pillars.protection) : 'Not shared', detail: 'Protection coverage' },
  ]
  return <div className="balance-list">{rows.map((row) => <div className="balance-row" key={row.label}><span className="balance-icon"><row.icon size={16}/></span><div><b>{row.label}</b><small>{row.detail}</small></div><strong>{row.value}</strong></div>)}</div>
}

function Paths({ person }: { person: EnrichedClient }) {
  const end = person.drawdown.projections[person.drawdown.projections.length - 1]
  const cards = [
    { n: 'A', title: 'Hold & Rebalance', text: 'Maintain the portfolio and rebalance to the intended allocation.', value: end?.pathA_HoldRebalance || 0 },
    { n: 'B', title: 'Pivot 40% to Global Multi-Asset Income', text: `Illustrated income on the 40% sleeve is ${hkd(person.drawdown.pathBMonthlyIncomeHkd)} a month. Not guaranteed.`, value: end?.pathB_PivotIncomeTotalWealth || 0 },
    { n: 'C', title: 'Phased Exit', text: 'Reduce exposure over 12 months into a conservative fixed-income path.', value: end?.pathC_PhasedDcaExit || 0 },
  ]
  return <div className="paths-grid">{cards.map((card) => <div className="path-card" key={card.n}><span>PATH {card.n}</span><h3>{card.title}</h3><p>{card.text}</p><strong>{hkdMillions(card.value)}</strong><small>Illustrative value in {end?.year}</small></div>)}</div>
}

type Brief = { whatChanged: string[]; topOpportunities: string[]; riskAndLossSensitivity: string; recommendedOpeningQuestion: string; complianceFlags: string[] }
type DrawdownCopy = { empathyOpener: string; behavioralAnchor: string; pathComparisonNarrative: string; deEscalationTips: string[] }
type Translation = { oneSentenceEngine: string; realisticDownside: string; everydayAnalogy: string; vsTimeDepositComparison: string; top3Objections: Array<{ objection: string; compliantResponse: string }> }
type Debrief = { crmSummary: string; updatedGoalsOrLifeEvents: string[]; suitabilityAuditTrail: { clientObjective: string; riskAlignment: string; alternativesConsidered: string; advisorAccountabilityNote: string }; clientFollowUpEmailEn: string; clientFollowUpSummaryZhHK: string }

export function ClientWorkspace({
  id,
  embedStage = false,
  forcedReviewTab,
  forceOpenXray = false,
  onReviewTabChange,
}: {
  id: string
  embedStage?: boolean
  forcedReviewTab?: ReviewTab
  forceOpenXray?: boolean
  onReviewTabChange?: (tab: ReviewTab) => void
}) {
  const demo = useDemoState()
  const person = findClient(demo.clients, id)
  const [tab, setTab] = useState(tabs[0])
  const [openedDrawdown, setOpenedDrawdown] = useState(false)
  const [modal, setModal] = useState<'pdf' | 'email' | null>(null)
  const [comment, setComment] = useState('')
  const [brief, setBrief] = useState<{ mode: string; data: Brief } | null>(null)
  const [drawdown, setDrawdown] = useState<{ mode: string; data: DrawdownCopy } | null>(null)
  const [translation, setTranslation] = useState<{ mode: string; data: Translation } | null>(null)
  const [section, setSection] = useState('Explainer')
  const [taxWhatIf, setTaxWhatIf] = useState(0)
  const [vhisWhatIf, setVhisWhatIf] = useState(0)
  const [transcriptId, setTranscriptId] = useState('')
  const [debrief, setDebrief] = useState<{ mode: string; data: Debrief } | null>(null)
  const [busy, setBusy] = useState(false)
  const [reviewTab, setReviewTab] = useState<ReviewTab>(
    forceOpenXray ? 'Policy X-Ray & Compare' : forcedReviewTab || 'Health Check & Annual Review',
  )
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [customizeSeed, setCustomizeSeed] = useState<CustomizeModalSeed | null>(null)
  const [forceProtectionXray, setForceProtectionXray] = useState(false)
  const [notesRefreshKey, setNotesRefreshKey] = useState(0)

  useEffect(() => {
    if (forcedReviewTab) setReviewTab(forcedReviewTab)
  }, [forcedReviewTab])

  useEffect(() => {
    if (forceOpenXray) {
      setReviewTab('Policy X-Ray & Compare')
      onReviewTabChange?.('Policy X-Ray & Compare')
    }
  }, [forceOpenXray, onReviewTabChange])

  useEffect(() => {
    const targetId = person?.id || id
    if (!targetId) return
    const pending = consumeClientSectionOpen(targetId)
    if (!pending) return
    if (pending === 'protection') setForceProtectionXray(true)
    const nextTab: ReviewTab =
      pending === 'xray'
        ? 'Policy X-Ray & Compare'
        : pending === 'builder'
          ? 'Portfolio Builder'
          : pending === 'rails'
            ? 'Orchestration & Timeline'
            : 'Health Check & Annual Review'
    setReviewTab(nextTab)
    onReviewTabChange?.(nextTab)
  }, [person?.id, id, onReviewTabChange])

  const onSync = useCallback((msg: OneManulifeSyncMessage) => {
    if (
      msg.type === 'CONSENT_UPDATED' ||
      msg.type === 'HEALTH_CLAIM_UPDATED' ||
      msg.type === 'CLIENT_REFRESH' ||
      msg.type === 'STAGE_RESET_DEMO'
    ) {
      if (msg.type === 'STAGE_RESET_DEMO') resetLocalDemo()
      void refreshClients('advisor')
    }
  }, [])

  useOneManulifeSync(onSync)
  useEffect(() => { if (person) selectPersona(person.id) }, [person?.id])
  useEffect(() => {
    if (person?.health.isUnderwaterAlert && !openedDrawdown) {
      setTab('Drawdown Workbench')
      setOpenedDrawdown(true)
    }
  }, [person?.health.isUnderwaterAlert, openedDrawdown])
  useEffect(() => {
    if (!person) return
    let cancel = false
    const run = tab === '10-Sec Brief' ? postAi<Brief>('brief', { clientId: person.id }).then((result) => { if (!cancel) setBrief(result) })
      : tab === 'Drawdown Workbench' ? postAi<DrawdownCopy>('drawdown', { clientId: person.id }).then((result) => { if (!cancel) setDrawdown(result) })
      : tab === 'Investment Translator' && section === 'Explainer' ? postAi<Translation>('translate', { clientId: person.id }).then((result) => { if (!cancel) setTranslation(result) })
      : Promise.resolve()
    return () => { cancel = true; void run }
  }, [person?.id, tab, section, demo.fallbackMode])

  if (!demo.loaded) return <main className="content"><p className="empty-state">Loading the client file…</p></main>
  if (!person) return <main className="content"><p className="empty-state">{demo.error || 'This client is not on the book.'}</p></main>

  const series = person.drawdown.projections.map((point) => ({
    year: String(point.year),
    stay: point.pathA_HoldRebalance / 1_000_000,
    rebalance: point.pathB_PivotIncomeTotalWealth / 1_000_000,
    protect: point.pathC_PhasedDcaExit / 1_000_000,
  }))
  const joint = person.full_name.includes('&')
  const taxPreview = calculateHkTaxOptimization({
    annualIncomeHkd: person.annual_income_hkd,
    isJointHousehold: joint,
    eligibleVhisMembers: joint ? 2 : 1,
    existingQdapPremiumHkd: Math.max(0, 60000 * (joint ? 2 : 1) - taxWhatIf),
    existingVhisPremiumHkd: Math.max(0, 8000 * (joint ? 2 : 1) - vhisWhatIf),
  })
  const latest = person.proposals[0]

  async function createProposal(description?: string, amount?: number) {
    if (!person) return
    setBusy(true)
    await fetch('/api/proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: person.id,
        title: description ? 'External policy gap closure' : person.health.isUnderwaterAlert ? 'Drawdown recovery discussion' : 'Advisory proposal',
        initiated_by: 'Advisor',
        status: 'Draft',
        recommended_actions: [{ actionType: description ? 'Protection' : 'Review', description: description || person.next_action, amountHkd: amount || person.health.totalAumHkd }],
        projected_impact: { annualFeeDeltaPct: -0.2, estimatedTaxSavingHkd: person.tax.totalPotentialTaxSavingHkd, monthlyIncomeBoostHkd: person.drawdown.pathBMonthlyIncomeHkd },
        advisor_suitability_rationale: `Prepared for ${person.full_name} (${person.risk_profile}). Figures are the deterministic book, not a model estimate. No transaction is executed.`,
        pdf_email_draft: `Dear ${person.full_name},\n\nThank you for our conversation. The attached note is for discussion only. Nothing will be bought, switched or surrendered unless you approve it in writing.\n\nBest,\nAlex Cheung`,
      }),
    })
    await refreshClients()
    setBusy(false)
    setTab('2-Way Proposals')
  }

  async function addComment() {
    if (!comment.trim() || !latest) return
    await fetch('/api/proposals', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: latest.id, comment: { author_role: 'Advisor', message: comment.trim() } }) })
    setComment('')
    await refreshClients()
  }

  const holistic = person.computed?.holisticSummary
  const consents = person.consents || []
  const hasOpenHealthRequest = Boolean(person.hasOpenHealthRequest)
  const caseRecord = getActiveCase(person)
  const nudges = (person.computed?.contextualNudges || []) as ContextualNudge[]
  const protection360 = person.computed?.protection360
  const mpfShared = mpfSharedFromConsents(consents, 'advisor')
  const hasChequePaymentMode = person.policies.some((policy) => policy.payment_mode === 'Annual Cheque')
  const refreshAdvisor = () => { void refreshClients('advisor') }
  const zeroManulifeProtection = person.policies.length === 0
  const showInlineXRay =
    forceProtectionXray
    || zeroManulifeProtection
    || Boolean(person.priority?.filterTags?.includes('premium_step_up'))

  function selectReviewTab(next: ReviewTab) {
    setReviewTab(next)
    onReviewTabChange?.(next)
  }

  function openCustomizeModal(seed: CustomizeModalSeed) {
    setCustomizeSeed(seed)
    setCustomizeOpen(true)
  }

  function openCustomizeFromXRay(seed: XRayProposalSeed) {
    openCustomizeModal({
      title: seed.title,
      coverNote: seed.coverNote,
      actions: seed.actions,
      gl27Mode: seed.gl27Mode,
    })
  }

  const nextAction = person.next_action
  const clientFullName = person.full_name
  const totalAumHkd = person.health.totalAumHkd || 500000

  function defaultRecommendedActions(): CustomizableActionItem[] {
    if (nextAction) {
      return [
        {
          actionType: zeroManulifeProtection ? 'Protection' : 'Review',
          description: nextAction,
          amountHkd: totalAumHkd,
        },
      ]
    }
    return [
      {
        actionType: 'Review',
        description: `Personalized suitability proposal for ${clientFullName}`,
        amountHkd: totalAumHkd,
      },
    ]
  }

  return <main className={`content workspace-content overflow-x-hidden${embedStage ? ' embed-stage-workspace' : ''}`}>
    {!embedStage && <Link className="back-link" href="/advisor"><ArrowLeft size={14}/> Back to overview</Link>}
    <div className={`page-heading client-heading${embedStage ? ' embed-compact-heading' : ''}`}><div><div className="eyebrow"><span/> CLIENT WORKSPACE <span className="eyebrow-divider">/</span> 360° VIEW</div><div className="profile-heading"><span className={`avatar profile-avatar ${person.color}`}>{person.initials}</span><div><h1 className={embedStage ? 'text-xl' : undefined}>{person.full_name}</h1><p>{person.cohort_label} <span>•</span> Age {person.age_label} <span>•</span> Hong Kong</p></div><span className={`intent-badge ${person.lapse_risk_flag ? '' : 'high'}`}>{person.lapse_risk_flag ? 'Grace period' : 'Active client'}</span></div></div>{!embedStage && <Link className="outline-button" href={`/advisor/clients/${person.id}/co-browse`}><Presentation size={15}/> Start co-browse <ArrowUpRight size={14}/></Link>}</div>
    {holistic ? (
      <div className="space-y-4 mb-6">
        <SharedCaseBanner
          caseRecord={caseRecord}
          clientName={person.full_name}
          riskProfile={person.risk_profile}
          surface="advisor"
        />
        <HolisticSummaryStrip
          summary={holistic}
          surface="advisor"
          hasOpenHealthRequest={hasOpenHealthRequest}
        />
        <FourPillarGrid
          clientId={person.id}
          pillars={holistic.pillars}
          consents={consents}
          surface="advisor"
          onConsentMutated={refreshAdvisor}
        />
        {showInlineXRay && reviewTab !== 'Policy X-Ray & Compare' ? (
          <ExternalPolicyXRayPanel
            clientId={person.id}
            clientName={person.full_name}
            caseId={caseRecord?.id}
            surface="advisor"
            zeroManulifeProtection={zeroManulifeProtection}
            onFastTrackProposal={openCustomizeFromXRay}
          />
        ) : null}
        <section className="panel work-panel">
          <div className="work-panel-heading">
            <div>
              <div className="eyebrow"><span/> ADVISOR REVIEW CANVAS</div>
              <h2>J2 annual review, Protection 360°, readiness &amp; rails</h2>
              <p>Shared case spine under the federated pillar cards. Private health claims stay in the client vault only.</p>
            </div>
          </div>
          <div className="tabs workspace-tabs mb-4 overflow-x-auto">
            {reviewTabs.map((item) => (
              <button
                key={item}
                type="button"
                className={reviewTab === item ? 'active' : ''}
                onClick={() => selectReviewTab(item)}
              >
                {item}
              </button>
            ))}
          </div>
          {reviewTab === 'Health Check & Annual Review' ? (
            <div className="space-y-4">
              <AnnualReviewAndFactFind
                clientId={person.id}
                clientName={person.full_name}
                riskProfile={person.risk_profile}
                annualIncomeHkd={person.annual_income_hkd}
                householdSummary={person.household_summary || undefined}
                caseRecord={caseRecord}
                nudges={nudges}
                surface="advisor"
                onMutated={refreshAdvisor}
                onJumpToPillar={(pillar) => {
                  if (pillar === 'ilp' || pillar === 'investment') selectReviewTab('Portfolio Builder')
                  if (pillar === 'protection') selectReviewTab('Health Check & Annual Review')
                }}
              />
              {protection360 ? <Protection360Wheel report={protection360} /> : null}
              <RetirementReadinessCard
                clientId={person.id}
                caseId={caseRecord?.id}
                age={person.age}
                annualIncomeHkd={person.annual_income_hkd}
                holdings={person.holdings}
                mpfShared={mpfShared}
                surface="advisor"
                onTimelineMutated={refreshAdvisor}
              />
              <AdvisorNotesMemoryPanel
                clientId={person.id}
                clientName={person.full_name}
                surface="advisor"
                failSafeMode={demo.fallbackMode}
                onNotesMutated={() => setNotesRefreshKey((key) => key + 1)}
              />
              <VerbatimTalkingPointsCard
                clientId={person.id}
                clientName={person.full_name}
                surface="advisor"
                failSafeMode={demo.fallbackMode}
                notesRefreshKey={notesRefreshKey}
                onCustomizeAndSend={(prefill) =>
                  openCustomizeModal({
                    title: `${person.full_name.split(' ')[0]} Personalized Suitability Proposal`,
                    coverNote: prefill.coverNote,
                    actions: defaultRecommendedActions(),
                    whatsappDraft: prefill.whatsappDraft,
                    emailBody: prefill.emailBody,
                    gl27Mode: zeroManulifeProtection ? 'additive_layer' : 'none',
                    noChangeBaseline: {
                      currentAsiaConcentrationPct: 70,
                      currentWeightedTerPct: 2.02,
                      proposedAsiaConcentrationPct: 10,
                      proposedTerPct: 1.38,
                    },
                  })
                }
              />
            </div>
          ) : null}
          {reviewTab === 'Portfolio Builder' ? (
            <PortfolioBuilderAndComparator
              clientId={person.id}
              clientName={person.full_name}
              riskProfile={person.risk_profile}
              holdings={person.holdings}
              caseRecord={caseRecord}
              surface="advisor"
              onProposalPublished={refreshAdvisor}
              onCustomizeAndSend={(seed) =>
                openCustomizeModal({
                  title: seed.title,
                  coverNote: seed.coverNote,
                  actions: seed.actions,
                  noChangeBaseline: seed.noChangeBaseline,
                  gl27Mode: 'none',
                })
              }
            />
          ) : null}
          {reviewTab === 'Orchestration & Timeline' ? (
            <ApprovalsAndRailsTimeline
              clientId={person.id}
              caseId={caseRecord?.id}
              proposals={person.proposals}
              surface="advisor"
              hasChequePaymentMode={hasChequePaymentMode}
              onMutated={refreshAdvisor}
            />
          ) : null}
          {reviewTab === 'Policy X-Ray & Compare' ? (
            <ExternalPolicyXRayPanel
              clientId={person.id}
              clientName={person.full_name}
              caseId={caseRecord?.id}
              surface="advisor"
              zeroManulifeProtection={zeroManulifeProtection}
              onFastTrackProposal={openCustomizeFromXRay}
            />
          ) : null}
        </section>
      </div>
    ) : null}
    <div className="client-workspace-grid"><aside className="panel balance-panel"><div className="panel-padding"><div className="title-with-icon"><span className="section-icon"><Landmark size={17}/></span><h2>360° Manulife Wealth Balance Sheet</h2></div><p className="side-description">{person.household_summary}</p><div className="balance-total"><span>PORTFOLIO HEALTH</span><strong>{person.health.overallScore}/100</strong><small>{person.health.unrealizedPnlPct}% vs cost · consented AUM shown in Holistic Bar above</small></div><BalanceSheet person={person}/><button className="outline-button full-width" onClick={() => selectReviewTab('Policy X-Ray & Compare')}><Upload size={15}/> + Scan External Policy (PDF)</button>{person.external_policy_scans[0] && <p className="small-disclaimer">Latest scan: {person.external_policy_scans[0].insurer_name} · gap {hkd(person.external_policy_scans[0].deterministic_gaps.estimatedOutOfPocketGapHkd)}</p>}<p className="small-disclaimer">Protection amounts are cover, not assets. Private health claims never appear here.</p></div></aside>
    <div className="workspace-main"><div className="tabs workspace-tabs">{tabs.map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}</div>
      {tab === '10-Sec Brief' && <section className="panel work-panel"><div className="work-panel-heading"><div><div className="eyebrow"><span/> YOUR 10-SECOND BRIEF</div><h2>Know the person behind the portfolio.</h2><p>Prepared for {person.full_name}. The model may only cite the verified figures.</p></div><span className="live-badge">{modeLabel(brief?.mode)}</span></div>{!brief && <p className="side-description">Preparing the brief…</p>}{brief && <><div className="brief-highlight"><Sparkles size={19}/><div><b>What changed</b>{brief.data.whatChanged?.map((line) => <p key={line}>{line}</p>)}</div></div><div className="brief-grid"><div><span>TOP OPPORTUNITIES</span>{brief.data.topOpportunities?.map((line) => <p key={line}>{line}</p>)}</div><div><span>LOSS SENSITIVITY</span><b>{person.health.isUnderwaterAlert ? 'Elevated' : 'Explore in conversation'}</b><p>{brief.data.riskAndLossSensitivity}</p></div><div><span>COMPLIANCE FLAGS</span>{brief.data.complianceFlags?.map((line) => <p key={line}>{line}</p>)}</div></div><div className="explanation"><h3>Recommended opening question</h3><p>{brief.data.recommendedOpeningQuestion}</p></div></>}</section>}
      {tab === 'Drawdown Workbench' && <section className="panel work-panel"><div className="work-panel-heading"><div><div className="eyebrow"><span/> ADVISOR GUIDANCE</div><h2>Navigate the drawdown together</h2><p>{person.priority.urgencyTag}. Volatility reduction illustrated at {person.drawdown.volatilityReductionPct}%.</p></div><span className="internal-badge">INTERNAL ONLY</span></div><div className="brief-highlight"><Sparkles size={19}/><div><b>Empathy-first opening</b><p>{drawdown?.data.empathyOpener || 'Preparing the conversation…'}</p></div></div><div className="explanation"><h3>Behavioral Anchor</h3><p>{drawdown?.data.behavioralAnchor}</p><p>{drawdown?.data.pathComparisonNarrative}</p></div><h3 className="chart-title">Three forward paths</h3><p className="side-description">Values are HKD millions from the deterministic paths. Not a forecast.</p><FinancialChart series={series}/><Paths person={person}/><span className="live-badge">{modeLabel(drawdown?.mode)}</span></section>}
      {tab === 'Investment Translator' && <section className="panel work-panel"><div className="work-panel-heading"><div><h2>Investment translator</h2><p>Make the complex feel a little more familiar.</p></div><span className="live-badge">{modeLabel(translation?.mode)}</span></div><div className="mini-tabs">{['Explainer', 'HK tax & MPF/dividends', 'Competitive Battlecards'].map((item) => <button key={item} className={section === item ? 'active' : ''} onClick={() => setSection(item)}>{item}{item === 'Competitive Battlecards' && <small> INTERNAL ONLY</small>}</button>)}</div>
        {section === 'Explainer' && <div className="paths-grid">{[['Return engine', translation?.data.oneSentenceEngine || 'Preparing…'], ['Realistic downside', translation?.data.realisticDownside || ''], ['Everyday analogy', translation?.data.everydayAnalogy || '']].map(([title, copy], index) => <div className="path-card" key={title}><span>0{index + 1} / PLAIN ENGLISH</span><h3>{title}</h3><p>{copy}</p></div>)}{translation?.data.top3Objections?.map((item) => <div className="explanation" key={item.objection}><h3>{item.objection}</h3><p>{item.compliantResponse}</p></div>)}</div>}
        {section === 'HK tax & MPF/dividends' && <><div className="proposal-grid"><div className="proposal-card"><h3>MPF Conservative (SHK125)</h3><p>Capital-preservation MPF sleeve with a known fee. Often over-allocated relative to age-based glidepaths.</p><b>Manulife-observable reserve, not a bank product.</b></div><div className="proposal-card"><h3>Multi-Asset Income</h3><p>{translation?.data.vsTimeDepositComparison}</p><b>Illustrative income {hkd(person.drawdown.pathBMonthlyIncomeHkd)} / mo</b></div></div><div className="explanation tax-box"><h3>HK Tax Optimizer</h3><p>Household QDAP/TVC headroom {hkd(person.tax.remainingQdapTvcCapHkd)} · VHIS headroom {hkd(person.tax.remainingVhisCapHkd)} · marginal band {person.tax.marginalTaxRatePct}%.</p><label>Additional QDAP / TVC <b>{hkd(taxWhatIf)}</b><input type="range" min="0" max={person.tax.remainingQdapTvcCapHkd} step="1000" value={taxWhatIf} onChange={(event) => setTaxWhatIf(Number(event.target.value))}/></label><label>Additional VHIS <b>{hkd(vhisWhatIf)}</b><input type="range" min="0" max={person.tax.remainingVhisCapHkd} step="500" value={vhisWhatIf} onChange={(event) => setVhisWhatIf(Number(event.target.value))}/></label><strong>Illustrative tax saving if this headroom qualifies: {hkd(taxPreview.totalPotentialTaxSavingHkd)}</strong><p className="small-disclaimer">QDAP and TVC share a HK$60,000 cap per taxpayer. VHIS is generally capped at HK$8,000 per insured person.</p></div></>}
        {section === 'Competitive Battlecards' && <AdvisorBattlecards clientId={person.id} />}
      </section>}
      {tab === '2-Way Proposals' && <section className="panel work-panel"><div className="work-panel-heading"><div><h2>Make the next step together.</h2><p>Drafts stay proposals until the client approves execution.</p></div><div className="heading-actions"><button className="outline-button" onClick={() => createProposal()} disabled={busy}>Create proposal</button><button className="outline-button" type="button" onClick={() => openProposalPdf(latest?.id, { proposalId: latest?.id, title: latest?.title || (person.health.isUnderwaterAlert ? 'Drawdown recovery discussion' : 'Personalised Wealth & Protection Advisory Proposal'), status: latest?.status || 'Draft Preview', initiatedBy: latest?.initiated_by === 'Client' ? 'Client' : 'Advisor', client: { fullName: person.full_name, age: person.age, occupation: person.occupation || undefined, householdSummary: person.household_summary || undefined, riskProfile: person.risk_profile, preferredCurrency: person.preferred_currency || 'HKD', totalInvestedHkd: person.health.totalAumHkd, unrealizedPnlPct: person.health.unrealizedPnlPct, healthScore: person.health.overallScore }, actions: latest?.recommended_actions || [], projectedImpact: latest?.projected_impact || { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: person.tax.totalPotentialTaxSavingHkd, monthlyIncomeBoostHkd: person.drawdown.pathBMonthlyIncomeHkd }, suitabilityRationale: latest?.advisor_suitability_rationale || person.next_action })}>Export branded PDF</button><button className="primary-button" onClick={() => setModal('email')}><Mail size={14}/> Draft client email</button></div></div>
        <div className="proposal-grid">{person.proposals.length === 0 && <p className="empty-state">No proposal on file yet.</p>}{person.proposals.map((proposal) => <div className="proposal-card" key={proposal.id}><div className="proposal-top"><span className={`intent-badge ${proposal.initiated_by === 'Client' ? 'high' : ''}`}>{proposal.initiated_by === 'Client' ? 'CLIENT DRAFT' : proposal.status}</span><span>{proposal.initiated_by}</span></div><h3>{proposal.title}</h3><p>{proposal.recommended_actions.map((action) => action.description).join(' ')}</p><div className="proposal-stat"><span>Tax saving</span><b>{hkd(proposal.projected_impact.estimatedTaxSavingHkd || 0)}</b></div><div className="proposal-stat"><span>Income illustration</span><b>{hkd(proposal.projected_impact.monthlyIncomeBoostHkd || 0)} / mo</b></div>{proposal.comments?.map((item) => <p className="comment-item" key={item.id}><b>{item.author_role}:</b> {item.message}</p>)}</div>)}</div>
        {latest && <><label className="field-label" htmlFor="comment">Comments</label><div className="comment-row"><input id="comment" className="demo-field" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Add a comment for this proposal"/><button className="outline-button" onClick={addComment}>Add comment</button></div></>}
        <p className="small-disclaimer">Client drafts set digital intent to 96. Approval does not execute a trade.</p></section>}
      {tab === 'Meeting Debrief' && <section className="panel work-panel"><div className="work-panel-heading"><div><h2>Meeting debrief</h2><p>Turn a sample conversation into a suitability note.</p></div><span className="live-badge">{modeLabel(debrief?.mode)}</span></div><label className="field-label" htmlFor="preset">Choose a preset transcript</label><select id="preset" className="demo-field" value={transcriptId} onChange={(event) => { setTranscriptId(event.target.value); setDebrief(null) }}><option value="">Select a conversation</option>{SAMPLE_TRANSCRIPTS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>{transcriptId && <div className="explanation"><b>{SAMPLE_TRANSCRIPTS.find((item) => item.id === transcriptId)?.channel}</b><p className="preserve-lines">{SAMPLE_TRANSCRIPTS.find((item) => item.id === transcriptId)?.text}</p></div>}<button className="primary-button" disabled={!transcriptId || busy} onClick={async () => { setBusy(true); const result = await postAi<Debrief>('debrief', { clientId: person.id, transcriptId }); setDebrief(result); setBusy(false); await refreshClients() }}><Sparkles size={15}/> Generate debrief</button>{debrief && <div className="debrief-results"><div className="explanation"><h3>Structured CRM notes</h3><p>{debrief.data.crmSummary}</p><h3>Suitability audit trail</h3><p><b>Objective:</b> {debrief.data.suitabilityAuditTrail?.clientObjective}</p><p><b>Risk:</b> {debrief.data.suitabilityAuditTrail?.riskAlignment}</p><p><b>Alternatives:</b> {debrief.data.suitabilityAuditTrail?.alternativesConsidered}</p><p>{debrief.data.suitabilityAuditTrail?.advisorAccountabilityNote}</p></div><div className="explanation"><h3>Follow-up email · English</h3><p className="preserve-lines">{debrief.data.clientFollowUpEmailEn}</p><h3>跟進電郵 · 繁體中文</h3><p className="preserve-lines">{debrief.data.clientFollowUpSummaryZhHK}</p></div></div>}</section>}
    </div></div>
    <div className="page-footnote"><ShieldCheck size={13}/> Advisor workspace · Advisory only. Do not enter real client data.</div>
    <CustomizeAndSendProposalModal
      open={customizeOpen}
      onClose={() => setCustomizeOpen(false)}
      clientId={person.id}
      clientName={person.full_name}
      riskProfile={person.risk_profile}
      caseRecord={caseRecord}
      initialTitle={customizeSeed?.title || `${person.full_name.split(' ')[0]} Personalized Suitability Proposal`}
      initialCoverNote={customizeSeed?.coverNote || ''}
      initialActions={customizeSeed?.actions || defaultRecommendedActions()}
      initialGl27Mode={customizeSeed?.gl27Mode || 'none'}
      initialWhatsappDraft={customizeSeed?.whatsappDraft}
      initialEmailBody={customizeSeed?.emailBody}
      noChangeBaseline={customizeSeed?.noChangeBaseline}
      onPublished={async () => {
        await refreshClients('advisor')
        selectReviewTab('Orchestration & Timeline')
      }}
    />
    {modal === 'email' && <div className="modal-backdrop" onClick={() => setModal(null)}><div className="modal document-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}><div className="modal-head"><h2>Draft client email</h2><button onClick={() => setModal(null)} aria-label="Close"><X size={20}/></button></div><textarea rows={9} defaultValue={latest?.pdf_email_draft || `Dear ${person.full_name},\n\nThank you for our conversation.\n\nBest,\nAlex Cheung`}/><p className="small-disclaimer">Draft only. No email is sent from this demo.</p></div></div>}
  </main>
}

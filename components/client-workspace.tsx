'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react'
import { modeLabel, postAi } from '@/lib/api-client'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { hkd, hkdMillions } from '@/lib/format'
import { computeNoChangeBaseline } from '@/lib/quant/holisticSummary'
import { calculateHkTaxOptimization } from '@/lib/quant/hkTax'
import type { EnrichedClient } from '@/lib/types'
import { AdvisorBattlecards } from './advisor-battlecards'
import { FinancialChart } from './financial-chart'
import { SAMPLE_TRANSCRIPTS } from '@/data/cached-ai-fallbacks'
import { FourPillarGrid } from '@/components/one-manulife/FourPillarGrid'
import { GoalsWorkspace } from '@/components/one-manulife/GoalsWorkspace'
import { HoldingsDrilldownPanel } from '@/components/one-manulife/HoldingsDrilldownPanel'
import { isRiskProfileExpired } from '@/components/one-manulife/EpistemicPrimitives'
import { ClientCommandHeader } from '@/components/one-manulife/ClientCommandHeader'
import { AdvisorMpfConsentBanner } from '@/components/one-manulife/AdvisorMpfConsentBanner'
import { AdvisorCoachAndNotesDock } from '@/components/one-manulife/AdvisorCoachAndNotesDock'
import { AdvisorOverviewActionHooks } from '@/components/one-manulife/AdvisorOverviewActionHooks'
import { AnnualReviewAndFactFind } from '@/components/one-manulife/AnnualReviewAndFactFind'
import { Protection360Wheel } from '@/components/one-manulife/Protection360Wheel'
import { RetirementReadinessCard } from '@/components/one-manulife/RetirementReadinessCard'
import { PortfolioBuilderAndComparator } from '@/components/one-manulife/PortfolioBuilderAndComparator'
import { ApprovalsAndRailsTimeline } from '@/components/one-manulife/ApprovalsAndRailsTimeline'
import { ExternalPolicyXRayPanel, type XRayProposalSeed } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import {
  CustomizeAndSendProposalModal,
  type CustomizableActionItem,
} from '@/components/one-manulife/CustomizeAndSendProposalModal'
import type { Gl27Mode } from '@/data/sample-external-policies'
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case'
import { consumeClientSectionOpen, type AdvisorOpenSection } from '@/lib/open-client-section'
import type { ContextualNudge } from '@/lib/quant/retirementReadiness'
import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore'

const reviewTabs = [
  'Overview',
  'Diagnostics',
  'Proposals & Tracking',
  'Policy X-Ray',
] as const
export type ReviewTab = (typeof reviewTabs)[number]

const diagnosticsSegments = [
  'Protection 360°',
  'Retirement & MPF',
  'Drawdown & HK Tax',
  'Translator & Debrief',
] as const
type DiagnosticsSegment = (typeof diagnosticsSegments)[number]

export type ProposalsMode = 'Build Proposal' | 'Submission & Tracking'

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

function Paths({ person }: { person: EnrichedClient }) {
  const end = person.drawdown.projections[person.drawdown.projections.length - 1]
  const cards = [
    { n: 'A', title: 'Hold & Rebalance', text: 'Maintain the portfolio and rebalance to the intended allocation.', value: end?.pathA_HoldRebalance || 0 },
    { n: 'B', title: 'Pivot 40% to Global Multi-Asset Income', text: `Illustrated income on the 40% sleeve is ${hkd(person.drawdown.pathBMonthlyIncomeHkd)} a month. Not guaranteed.`, value: end?.pathB_PivotIncomeTotalWealth || 0 },
    { n: 'C', title: 'Phased Exit', text: 'Reduce exposure over 12 months into a conservative fixed-income path.', value: end?.pathC_PhasedDcaExit || 0 },
  ]
  return <div className="paths-grid">{cards.map((card) => <div className="path-card" key={card.n}><span>PATH {card.n}</span><h3>{card.title}</h3><p>{card.text}</p><strong>{hkdMillions(card.value)}</strong><small>Illustrative value in {end?.year}</small></div>)}</div>
}

type DrawdownCopy = { empathyOpener: string; behavioralAnchor: string; pathComparisonNarrative: string; deEscalationTips: string[] }
type Translation = { oneSentenceEngine: string; realisticDownside: string; everydayAnalogy: string; vsTimeDepositComparison: string; top3Objections: Array<{ objection: string; compliantResponse: string }> }
type Debrief = { crmSummary: string; updatedGoalsOrLifeEvents: string[]; suitabilityAuditTrail: { clientObjective: string; riskAlignment: string; alternativesConsidered: string; advisorAccountabilityNote: string }; clientFollowUpEmailEn: string; clientFollowUpSummaryZhHK: string }

export function ClientWorkspace({
  id,
  embedStage = false,
  forcedReviewTab,
  forcedProposalsMode,
  forceOpenXray = false,
  onReviewTabChange,
}: {
  id: string
  embedStage?: boolean
  forcedReviewTab?: ReviewTab
  forcedProposalsMode?: ProposalsMode
  forceOpenXray?: boolean
  onReviewTabChange?: (tab: ReviewTab) => void
}) {
  const demo = useDemoState()
  const person = findClient(demo.clients, id)
  const [diagnosticsSegment, setDiagnosticsSegment] = useState<DiagnosticsSegment>('Protection 360°')
  const [proposalsMode, setProposalsMode] = useState<ProposalsMode>(forcedProposalsMode || 'Build Proposal')
  const [openedDrawdown, setOpenedDrawdown] = useState(false)
  const [drawdown, setDrawdown] = useState<{ mode: string; data: DrawdownCopy } | null>(null)
  const [translation, setTranslation] = useState<{ mode: string; data: Translation } | null>(null)
  const [section, setSection] = useState('Explainer')
  const [taxWhatIf, setTaxWhatIf] = useState(0)
  const [vhisWhatIf, setVhisWhatIf] = useState(0)
  const [transcriptId, setTranscriptId] = useState('')
  const [debrief, setDebrief] = useState<{ mode: string; data: Debrief } | null>(null)
  const [busy, setBusy] = useState(false)
  const [reviewTab, setReviewTab] = useState<ReviewTab>(
    forceOpenXray ? 'Policy X-Ray' : forcedReviewTab || 'Overview',
  )
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [customizeSeed, setCustomizeSeed] = useState<CustomizeModalSeed | null>(null)
  const [forceProtectionXray, setForceProtectionXray] = useState(false)
  const [notesRefreshKey, setNotesRefreshKey] = useState(0)
  const [activeNotesCount, setActiveNotesCount] = useState(0)
  const [coachDockOpen, setCoachDockOpen] = useState(false)
  const [coachDockTab, setCoachDockTab] = useState<'pitch' | 'notes'>('pitch')

  function sectionToReviewTab(section: AdvisorOpenSection | string): ReviewTab {
    if (section === 'xray') return 'Policy X-Ray'
    if (section === 'builder' || section === 'rails') return 'Proposals & Tracking'
    if (section === 'protection') return 'Diagnostics'
    return 'Overview'
  }

  function applyOpenSection(section: AdvisorOpenSection | string) {
    if (section === 'protection') {
      setForceProtectionXray(true)
      setDiagnosticsSegment('Protection 360°')
    } else {
      setForceProtectionXray(false)
    }
    if (section === 'builder') setProposalsMode('Build Proposal')
    if (section === 'rails') setProposalsMode('Submission & Tracking')
    const nextTab = sectionToReviewTab(section)
    setReviewTab(nextTab)
    onReviewTabChange?.(nextTab)
  }

  function openCoachDock(tab: 'pitch' | 'notes') {
    setCoachDockTab(tab)
    setCoachDockOpen(true)
  }

  useEffect(() => {
    if (forcedReviewTab) setReviewTab(forcedReviewTab)
  }, [forcedReviewTab])

  useEffect(() => {
    if (forcedProposalsMode) setProposalsMode(forcedProposalsMode)
  }, [forcedProposalsMode])

  useEffect(() => {
    if (forceOpenXray) {
      setReviewTab('Policy X-Ray')
      onReviewTabChange?.('Policy X-Ray')
    }
  }, [forceOpenXray, onReviewTabChange])

  useEffect(() => {
    if (!forceProtectionXray) return
    setDiagnosticsSegment('Protection 360°')
    setReviewTab('Diagnostics')
    onReviewTabChange?.('Diagnostics')
  }, [forceProtectionXray, onReviewTabChange])

  useEffect(() => {
    const targetId = person?.id || id
    if (!targetId) return
    const pending = consumeClientSectionOpen(targetId)
    if (!pending) return
    applyOpenSection(pending)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply once per pending open for this client
  }, [person?.id, id])

  useEffect(() => {
    const targetId = person?.id || id
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ clientId?: string; section?: AdvisorOpenSection }>).detail
      if (!detail?.section) return
      if (detail.clientId && targetId && detail.clientId !== targetId && detail.clientId !== id) return
      applyOpenSection(detail.section)
    }
    const syncHash = () => {
      const hash = typeof window !== 'undefined' ? window.location.hash : ''
      if (hash === '#xray') applyOpenSection('xray')
      else if (hash === '#protection') applyOpenSection('protection')
      else if (hash === '#builder') applyOpenSection('builder')
      else if (hash === '#rails') applyOpenSection('rails')
      else if (hash === '#review') applyOpenSection('review')
    }
    window.addEventListener('one-manulife:open-client-section', onOpen as EventListener)
    window.addEventListener('hashchange', syncHash)
    syncHash()
    return () => {
      window.removeEventListener('one-manulife:open-client-section', onOpen as EventListener)
      window.removeEventListener('hashchange', syncHash)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keep listener bound to current client identity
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
      setReviewTab('Diagnostics')
      setDiagnosticsSegment('Drawdown & HK Tax')
      setOpenedDrawdown(true)
      onReviewTabChange?.('Diagnostics')
    }
  }, [person?.health.isUnderwaterAlert, openedDrawdown, onReviewTabChange])
  useEffect(() => {
    if (!person || reviewTab !== 'Diagnostics') return
    let cancel = false
    const run = diagnosticsSegment === 'Drawdown & HK Tax'
      ? postAi<DrawdownCopy>('drawdown', { clientId: person.id }).then((result) => { if (!cancel) setDrawdown(result) })
      : diagnosticsSegment === 'Translator & Debrief' && section === 'Explainer'
        ? postAi<Translation>('translate', { clientId: person.id }).then((result) => { if (!cancel) setTranslation(result) })
        : Promise.resolve()
    return () => { cancel = true; void run }
  }, [person?.id, reviewTab, diagnosticsSegment, section, demo.fallbackMode])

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
  const riskProfileExpired = isRiskProfileExpired(caseRecord?.risk_profile_expires_at)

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

  const dynamicBaseline = computeNoChangeBaseline(person.holdings)

  function openDefaultCustomizeProposal() {
    openCustomizeModal({
      title: `${clientFullName.split(' ')[0]} Personalized Suitability Proposal`,
      coverNote: '',
      actions: defaultRecommendedActions(),
      gl27Mode: zeroManulifeProtection ? 'additive_layer' : 'none',
      noChangeBaseline: dynamicBaseline,
    })
  }

  return <main className={`content workspace-content overflow-x-hidden${embedStage ? ' embed-stage-workspace' : ''}`}>
    {!embedStage && <Link className="back-link" href="/advisor"><ArrowLeft size={14}/> Back to overview</Link>}
    {holistic ? (
      <div className="space-y-4 mb-6">
        <ClientCommandHeader
          clientId={person.id}
          clientName={person.full_name}
          ageLabel={person.age_label}
          cohortLabel={person.cohort_label}
          riskProfile={person.risk_profile}
          lapseRiskFlag={person.lapse_risk_flag}
          caseRecord={caseRecord}
          summary={holistic}
          hasOpenHealthRequest={hasOpenHealthRequest}
          activeNotesCount={activeNotesCount}
          embedStage={embedStage}
          onOpenCoachDock={openCoachDock}
          onOpenCustomizeProposal={openDefaultCustomizeProposal}
          onJumpToSuitability={() => {
            selectReviewTab('Overview')
            window.setTimeout(() => {
              document.getElementById('annual-review-and-fact-find')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }, 50)
          }}
          onJumpToMpfConsent={() => selectReviewTab('Overview')}
        />
        <AdvisorCoachAndNotesDock
          open={coachDockOpen}
          initialTab={coachDockTab}
          onClose={() => setCoachDockOpen(false)}
          clientId={person.id}
          clientName={person.full_name}
          surface="advisor"
          failSafeMode={demo.fallbackMode}
          notesRefreshKey={notesRefreshKey}
          onNotesMutated={(count) => {
            setNotesRefreshKey((key) => key + 1)
            if (typeof count === 'number') setActiveNotesCount(count)
          }}
          onCustomizeAndSend={(prefill) =>
            openCustomizeModal({
              title: `${person.full_name.split(' ')[0]} Personalized Suitability Proposal`,
              coverNote: prefill.coverNote,
              actions: defaultRecommendedActions(),
              whatsappDraft: prefill.whatsappDraft,
              emailBody: prefill.emailBody,
              gl27Mode: zeroManulifeProtection ? 'additive_layer' : 'none',
              noChangeBaseline: dynamicBaseline,
            })
          }
        />
        <section className="panel work-panel">
          <div className="work-panel-heading">
            <div>
              <div className="eyebrow"><span/> ADVISOR REVIEW CANVAS</div>
              <h2>Overview, diagnostics, proposals &amp; Policy X-Ray</h2>
              <p>
                One workspace for case review, diagnostics, proposal tracking, and external policy compare.
              </p>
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

          {reviewTab === 'Overview' ? (
            <div className="space-y-4">
              <AdvisorMpfConsentBanner
                clientId={person.id}
                clientName={person.full_name}
                consents={consents}
                onRequested={refreshAdvisor}
              />
              <AdvisorOverviewActionHooks
                clientName={person.full_name}
                priority={person.computed?.closingPriority ?? (person.priority as ClosingPriorityAssessment)}
                unrealizedPnlPct={person.health.unrealizedPnlPct}
                riskProfileExpired={riskProfileExpired}
                zeroManulifeProtection={zeroManulifeProtection}
                externalPolicyScansCount={(person.external_policy_scans || []).length}
                onOpenCallPitch={() => openCoachDock('pitch')}
                onOpenQuickNote={() => openCoachDock('notes')}
                onOpenPolicyXRay={() => selectReviewTab('Policy X-Ray')}
              />
              <div id="annual-review-and-fact-find">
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
                    if (pillar === 'protection') {
                      setDiagnosticsSegment('Protection 360°')
                      selectReviewTab('Diagnostics')
                      return
                    }
                    if (pillar === 'retirement' || pillar === 'consent') {
                      setDiagnosticsSegment('Retirement & MPF')
                      selectReviewTab('Diagnostics')
                      return
                    }
                    if (pillar === 'ilp' || pillar === 'investment') {
                      setProposalsMode('Build Proposal')
                      selectReviewTab('Proposals & Tracking')
                    }
                  }}
                />
              </div>
              <HoldingsDrilldownPanel
                holdings={person.holdings}
                riskProfile={person.risk_profile}
                surface="advisor"
                excludedPillars={holistic.managedWealthAum.excludedPillars}
                onActionCta={() => {
                  setProposalsMode('Build Proposal')
                  selectReviewTab('Proposals & Tracking')
                }}
              />
              <GoalsWorkspace
                clientId={person.id}
                caseId={caseRecord?.id}
                goals={person.goals}
                holdings={person.holdings}
                mpfShared={mpfShared}
                surface="advisor"
                onMutated={refreshAdvisor}
                onModelGoalProposal={(goal) => {
                  openCustomizeModal({
                    title: `Goal Funding Plan: ${goal.title}`,
                    coverNote: `Tailored funding plan to close the projected gap on ${goal.title} (target ${goal.target_year}).`,
                    actions: [
                      {
                        actionType: 'New Policy',
                        description: `Monthly RSP toward ${goal.title}`,
                        amountHkd: Math.max(60000, Number(goal.monthly_contribution_hkd || 8000) * 12),
                      },
                    ],
                    gl27Mode: 'none',
                    noChangeBaseline: dynamicBaseline,
                  })
                }}
              />
              <FourPillarGrid
                clientId={person.id}
                pillars={holistic.pillars}
                consents={consents}
                surface="advisor"
                onConsentMutated={refreshAdvisor}
                onSelectPillar={(pillar) => {
                  if (pillar === 'protection') {
                    setDiagnosticsSegment('Protection 360°')
                    selectReviewTab('Diagnostics')
                    return
                  }
                  if (pillar === 'ilp' || pillar === 'investment') {
                    setProposalsMode('Build Proposal')
                    selectReviewTab('Proposals & Tracking')
                    return
                  }
                  if (pillar === 'retirement') {
                    setDiagnosticsSegment('Retirement & MPF')
                    selectReviewTab('Diagnostics')
                  }
                }}
              />
            </div>
          ) : null}

          {reviewTab === 'Diagnostics' ? (
            <div className="space-y-4">
              <div className="tabs workspace-tabs mb-2 overflow-x-auto">
                {diagnosticsSegments.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={diagnosticsSegment === item ? 'active' : ''}
                    onClick={() => setDiagnosticsSegment(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>

              {diagnosticsSegment === 'Protection 360°' ? (
                protection360 ? <Protection360Wheel report={protection360} /> : (
                  <p className="empty-state">Protection 360° report is not available for this client yet.</p>
                )
              ) : null}

              {diagnosticsSegment === 'Retirement & MPF' ? (
                <div id="retirement-readiness" className="space-y-4">
                  <GoalsWorkspace
                    clientId={person.id}
                    caseId={caseRecord?.id}
                    goals={person.goals}
                    holdings={person.holdings}
                    mpfShared={mpfShared}
                    surface="advisor"
                    onMutated={refreshAdvisor}
                  />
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
                </div>
              ) : null}

              {diagnosticsSegment === 'Drawdown & HK Tax' ? (
                <div className="space-y-4">
                  <section className="panel work-panel !border-0 !shadow-none !p-0">
                    <div className="work-panel-heading">
                      <div>
                        <div className="eyebrow"><span/> ADVISOR GUIDANCE</div>
                        <h2>Navigate the drawdown together</h2>
                        <p>{person.priority.urgencyTag}. Volatility reduction illustrated at {person.drawdown.volatilityReductionPct}%.</p>
                      </div>
                      <span className="internal-badge">INTERNAL ONLY</span>
                    </div>
                    <div className="brief-highlight">
                      <Sparkles size={19}/>
                      <div>
                        <b>Empathy-first opening</b>
                        <p>{drawdown?.data.empathyOpener || 'Preparing the conversation…'}</p>
                      </div>
                    </div>
                    <div className="explanation">
                      <h3>Behavioral Anchor</h3>
                      <p>{drawdown?.data.behavioralAnchor}</p>
                      <p>{drawdown?.data.pathComparisonNarrative}</p>
                    </div>
                    <h3 className="chart-title">Three forward paths</h3>
                    <p className="side-description">Values are HKD millions calculated from your book. Not a forecast.</p>
                    <FinancialChart series={series}/>
                    <Paths person={person}/>
                    <span className="live-badge">{modeLabel(drawdown?.mode)}</span>
                  </section>
                  <div className="explanation tax-box">
                    <h3>HK Tax Optimizer</h3>
                    <p>Household QDAP/TVC headroom {hkd(person.tax.remainingQdapTvcCapHkd)} · VHIS headroom {hkd(person.tax.remainingVhisCapHkd)} · marginal band {person.tax.marginalTaxRatePct}%.</p>
                    <label>Additional QDAP / TVC <b>{hkd(taxWhatIf)}</b>
                      <input type="range" min="0" max={person.tax.remainingQdapTvcCapHkd} step="1000" value={taxWhatIf} onChange={(event) => setTaxWhatIf(Number(event.target.value))}/>
                    </label>
                    <label>Additional VHIS <b>{hkd(vhisWhatIf)}</b>
                      <input type="range" min="0" max={person.tax.remainingVhisCapHkd} step="500" value={vhisWhatIf} onChange={(event) => setVhisWhatIf(Number(event.target.value))}/>
                    </label>
                    <strong>Illustrative tax saving if this headroom qualifies: {hkd(taxPreview.totalPotentialTaxSavingHkd)}</strong>
                    <p className="small-disclaimer">QDAP and TVC share a HK$60,000 cap per taxpayer. VHIS is generally capped at HK$8,000 per insured person.</p>
                  </div>
                </div>
              ) : null}

              {diagnosticsSegment === 'Translator & Debrief' ? (
                <div className="space-y-4">
                  <section className="panel work-panel !border-0 !shadow-none !p-0">
                    <div className="work-panel-heading">
                      <div>
                        <h2>Investment translator</h2>
                        <p>Make the complex feel a little more familiar.</p>
                      </div>
                      <span className="live-badge">{modeLabel(translation?.mode)}</span>
                    </div>
                    <div className="mini-tabs">
                      {['Explainer', 'Competitive Battlecards'].map((item) => (
                        <button key={item} type="button" className={section === item ? 'active' : ''} onClick={() => setSection(item)}>
                          {item}{item === 'Competitive Battlecards' && <small> INTERNAL ONLY</small>}
                        </button>
                      ))}
                    </div>
                    {section === 'Explainer' ? (
                      <div className="paths-grid">
                        {[['Return engine', translation?.data.oneSentenceEngine || 'Preparing…'], ['Realistic downside', translation?.data.realisticDownside || ''], ['Everyday analogy', translation?.data.everydayAnalogy || '']].map(([title, copy], index) => (
                          <div className="path-card" key={title}>
                            <span>0{index + 1} / PLAIN ENGLISH</span>
                            <h3>{title}</h3>
                            <p>{copy}</p>
                          </div>
                        ))}
                        {translation?.data.top3Objections?.map((item) => (
                          <div className="explanation" key={item.objection}>
                            <h3>{item.objection}</h3>
                            <p>{item.compliantResponse}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {section === 'Competitive Battlecards' ? <AdvisorBattlecards clientId={person.id} /> : null}
                  </section>
                  <section className="panel work-panel !border-0 !shadow-none !p-0">
                    <div className="work-panel-heading">
                      <div>
                        <h2>Meeting debrief</h2>
                        <p>Turn a sample conversation into a suitability note.</p>
                      </div>
                      <span className="live-badge">{modeLabel(debrief?.mode)}</span>
                    </div>
                    <label className="field-label" htmlFor="preset">Choose a preset transcript</label>
                    <select
                      id="preset"
                      className="demo-field"
                      value={transcriptId}
                      onChange={(event) => { setTranscriptId(event.target.value); setDebrief(null) }}
                    >
                      <option value="">Select a conversation</option>
                      {SAMPLE_TRANSCRIPTS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                    </select>
                    {transcriptId ? (
                      <div className="explanation">
                        <b>{SAMPLE_TRANSCRIPTS.find((item) => item.id === transcriptId)?.channel}</b>
                        <p className="preserve-lines">{SAMPLE_TRANSCRIPTS.find((item) => item.id === transcriptId)?.text}</p>
                      </div>
                    ) : null}
                    <button
                      className="primary-button"
                      disabled={!transcriptId || busy}
                      onClick={async () => {
                        setBusy(true)
                        const result = await postAi<Debrief>('debrief', { clientId: person.id, transcriptId })
                        setDebrief(result)
                        setBusy(false)
                        await refreshClients()
                      }}
                    >
                      <Sparkles size={15}/> Generate debrief
                    </button>
                    {debrief ? (
                      <div className="debrief-results">
                        <div className="explanation">
                          <h3>Structured CRM notes</h3>
                          <p>{debrief.data.crmSummary}</p>
                          <h3>Suitability audit trail</h3>
                          <p><b>Objective:</b> {debrief.data.suitabilityAuditTrail?.clientObjective}</p>
                          <p><b>Risk:</b> {debrief.data.suitabilityAuditTrail?.riskAlignment}</p>
                          <p><b>Alternatives:</b> {debrief.data.suitabilityAuditTrail?.alternativesConsidered}</p>
                          <p>{debrief.data.suitabilityAuditTrail?.advisorAccountabilityNote}</p>
                        </div>
                        <div className="explanation">
                          <h3>Follow-up email · English</h3>
                          <p className="preserve-lines">{debrief.data.clientFollowUpEmailEn}</p>
                          <h3>跟進電郵 · 繁體中文</h3>
                          <p className="preserve-lines">{debrief.data.clientFollowUpSummaryZhHK}</p>
                        </div>
                      </div>
                    ) : null}
                  </section>
                </div>
              ) : null}
            </div>
          ) : null}

          {reviewTab === 'Proposals & Tracking' ? (
            <div className="space-y-4">
              <div className="tabs workspace-tabs mb-2 overflow-x-auto">
                {(['Build Proposal', 'Submission & Tracking'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={proposalsMode === item ? 'active' : ''}
                    onClick={() => setProposalsMode(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {proposalsMode === 'Build Proposal' ? (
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
              ) : (
                <ApprovalsAndRailsTimeline
                  clientId={person.id}
                  caseId={caseRecord?.id}
                  proposals={person.proposals}
                  surface="advisor"
                  hasChequePaymentMode={hasChequePaymentMode}
                  onMutated={refreshAdvisor}
                />
              )}
            </div>
          ) : null}

          {reviewTab === 'Policy X-Ray' ? (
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
        setProposalsMode('Submission & Tracking')
        selectReviewTab('Proposals & Tracking')
      }}
    />
  </main>
}

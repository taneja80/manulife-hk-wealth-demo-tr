'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { postAi } from '@/lib/api-client'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { hkd, hkdMillions } from '@/lib/format'
import { computeNoChangeBaseline, inferHoldingPillar } from '@/lib/quant/holisticSummary'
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
import { ProtectionNeedsCalculatorCard } from '@/components/one-manulife/ProtectionNeedsCalculatorCard'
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
  const [drawdown, setDrawdown] = useState<{ mode: string; data: DrawdownCopy } | null>(null)
  const [drawdownBusy, setDrawdownBusy] = useState(false)
  const [drawdownError, setDrawdownError] = useState<string | null>(null)
  const [translation, setTranslation] = useState<{ mode: string; data: Translation } | null>(null)
  const [translationBusy, setTranslationBusy] = useState(false)
  const [translationError, setTranslationError] = useState<string | null>(null)
  const [section, setSection] = useState('Explainer')
  const [taxWhatIf, setTaxWhatIf] = useState(0)
  const [vhisWhatIf, setVhisWhatIf] = useState(0)
  const [transcriptId, setTranscriptId] = useState('')
  const [debrief, setDebrief] = useState<{ mode: string; data: Debrief } | null>(null)
  const [debriefError, setDebriefError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const activeClientIdRef = useRef<string | undefined>(person?.id)
  activeClientIdRef.current = person?.id
  const drawdownSeqRef = useRef(0)
  const translationSeqRef = useRef(0)
  const debriefSeqRef = useRef(0)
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
  useEffect(() => {
    if (person) selectPersona(person.id)
    drawdownSeqRef.current += 1
    translationSeqRef.current += 1
    debriefSeqRef.current += 1
    setDrawdown(null)
    setDrawdownBusy(false)
    setDrawdownError(null)
    setTranslation(null)
    setTranslationBusy(false)
    setTranslationError(null)
    setDebrief(null)
    setDebriefError(null)
    setBusy(false)
    setTaxWhatIf(0)
    setVhisWhatIf(0)
  }, [person?.id])

  async function handleDraftDrawdown(clientId: string) {
    const seq = ++drawdownSeqRef.current
    setDrawdownBusy(true)
    setDrawdownError(null)
    try {
      const result = await postAi<DrawdownCopy>('drawdown', { clientId })
      if (activeClientIdRef.current !== clientId || seq !== drawdownSeqRef.current) return
      setDrawdown(result)
    } catch {
      if (activeClientIdRef.current !== clientId || seq !== drawdownSeqRef.current) return
      setDrawdownError('Unable to prepare the drawdown conversation guide right now. Please try again.')
    } finally {
      if (activeClientIdRef.current === clientId && seq === drawdownSeqRef.current) {
        setDrawdownBusy(false)
      }
    }
  }

  async function handleDraftTranslation(clientId: string) {
    const seq = ++translationSeqRef.current
    setTranslationBusy(true)
    setTranslationError(null)
    try {
      const result = await postAi<Translation>('translate', { clientId })
      if (activeClientIdRef.current !== clientId || seq !== translationSeqRef.current) return
      setTranslation(result)
    } catch {
      if (activeClientIdRef.current !== clientId || seq !== translationSeqRef.current) return
      setTranslationError('Unable to prepare the plain-language explainer right now. Please try again.')
    } finally {
      if (activeClientIdRef.current === clientId && seq === translationSeqRef.current) {
        setTranslationBusy(false)
      }
    }
  }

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
  const ilpAccountValueHkd = (person.holdings || [])
    .filter((holding) => inferHoldingPillar(holding) === 'ilp')
    .reduce((sum, holding) => sum + Number(holding.market_value_hkd || 0), 0)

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
          onJumpToMpfConsent={() => {
            selectReviewTab('Overview')
            window.setTimeout(() => {
              document.getElementById('advisor-mpf-consent-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 50)
          }}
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
              {person.health.isUnderwaterAlert ? (
                <div
                  role="region"
                  aria-label="Drawdown review banner"
                  className="bg-[#FFF6EB] border border-[#F5D3A1] border-l-4 border-l-[#E89B2D] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="font-semibold text-[#7A4500]">
                    Portfolio is {Math.abs(person.health.unrealizedPnlPct).toFixed(1)}% below cost — review recovery paths
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDiagnosticsSegment('Drawdown & HK Tax')
                      selectReviewTab('Diagnostics')
                    }}
                    className="min-h-[34px] px-3 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] text-white font-semibold cursor-pointer"
                  >
                    Open Drawdown &amp; HK Tax →
                  </button>
                </div>
              ) : null}
              <div id="advisor-mpf-consent-banner">
                <AdvisorMpfConsentBanner
                  clientId={person.id}
                  clientName={person.full_name}
                  consents={consents}
                  onRequested={refreshAdvisor}
                />
              </div>
              <AdvisorOverviewActionHooks
                clientName={person.full_name}
                priority={person.computed?.closingPriority ?? (person.priority as ClosingPriorityAssessment)}
                unrealizedPnlPct={person.health.unrealizedPnlPct}
                riskProfileExpired={riskProfileExpired}
                zeroManulifeProtection={zeroManulifeProtection}
                externalPolicyScansCount={(person.external_policy_scans || []).length}
                onOpenCallPitch={() => openCoachDock('pitch')}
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
                <div className="space-y-4">
                  {protection360 ? <Protection360Wheel report={protection360} /> : (
                    <p className="empty-state">Protection 360° report is not available for this client yet.</p>
                  )}
                  <ProtectionNeedsCalculatorCard
                    clientName={person.full_name}
                    annualIncomeHkd={person.annual_income_hkd}
                    policies={person.policies}
                    ilpAccountValueHkd={ilpAccountValueHkd}
                    onBuildProposal={(seed) =>
                      openCustomizeModal({
                        title: seed.title,
                        coverNote: seed.coverNote,
                        actions: seed.actions,
                        gl27Mode: seed.gl27Mode,
                        noChangeBaseline: dynamicBaseline,
                      })
                    }
                  />
                </div>
              ) : null}

              {diagnosticsSegment === 'Retirement & MPF' ? (
                <div id="retirement-readiness" className="space-y-4">
                  <div className="bg-[#F8F9FB] border border-[#E2E6EA] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#5B6172]">
                      <strong className="text-[#282B3E]">{person.goals.length}</strong> client goal{person.goals.length === 1 ? '' : 's'} tracked on this file.
                    </span>
                    <button
                      type="button"
                      onClick={() => selectReviewTab('Overview')}
                      className="font-semibold text-[#007A40] hover:underline cursor-pointer"
                    >
                      View &amp; edit goals on Overview →
                    </button>
                  </div>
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
                      <div className="w-full">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <b>Empathy-first opening</b>
                          <button
                            type="button"
                            disabled={drawdownBusy}
                            onClick={() => { void handleDraftDrawdown(person.id) }}
                            className="min-h-[34px] px-3 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            {drawdownBusy ? 'Drafting...' : drawdown ? 'Refresh Conversation Guide' : 'Draft Conversation Guide'}
                          </button>
                        </div>
                        {drawdownError ? (
                          <p role="alert" className="text-xs font-semibold text-[#C63D2F] mt-2">{drawdownError}</p>
                        ) : null}
                        <p className="mt-1">
                          {drawdown?.data.empathyOpener || 'Select “Draft Conversation Guide” to prepare a tailored opening from verified client records.'}
                        </p>
                      </div>
                    </div>
                    {drawdown ? (
                      <div className="explanation">
                        <h3>Behavioral Anchor</h3>
                        <p>{drawdown.data.behavioralAnchor}</p>
                        <p>{drawdown.data.pathComparisonNarrative}</p>
                      </div>
                    ) : null}
                    <h3 className="chart-title">Three forward paths</h3>
                    <p className="side-description">Values are HKD millions calculated from your book. Not a forecast.</p>
                    <FinancialChart series={series}/>
                    <Paths person={person}/>
                  </section>
                  <div className="explanation tax-box">
                    <h3>HK Tax Optimizer</h3>
                    <p>Household QDAP/TVC headroom {hkd(person.tax.remainingQdapTvcCapHkd)} · VHIS headroom {hkd(person.tax.remainingVhisCapHkd)} · marginal band {person.tax.marginalTaxRatePct}%.</p>
                    {person.tax.remainingQdapTvcCapHkd === 0 ? (
                      <div className="my-2">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E9F7F0] border border-[#BFE8D3] text-[11px] font-semibold text-[#007A40]">
                          Annual HK tax deduction allowance fully utilized (QDAP/TVC)
                        </span>
                      </div>
                    ) : (
                      <label>Additional QDAP / TVC <b>{hkd(taxWhatIf)}</b>
                        <input type="range" min="0" max={person.tax.remainingQdapTvcCapHkd} step="1000" value={taxWhatIf} onChange={(event) => setTaxWhatIf(Number(event.target.value))}/>
                      </label>
                    )}
                    {person.tax.remainingVhisCapHkd === 0 ? (
                      <div className="my-2">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E9F7F0] border border-[#BFE8D3] text-[11px] font-semibold text-[#007A40]">
                          Annual HK tax deduction allowance fully utilized (VHIS)
                        </span>
                      </div>
                    ) : (
                      <label>Additional VHIS <b>{hkd(vhisWhatIf)}</b>
                        <input type="range" min="0" max={person.tax.remainingVhisCapHkd} step="500" value={vhisWhatIf} onChange={(event) => setVhisWhatIf(Number(event.target.value))}/>
                      </label>
                    )}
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
                    </div>
                    <div className="mini-tabs">
                      {['Explainer', 'Competitive Battlecards'].map((item) => (
                        <button key={item} type="button" className={section === item ? 'active' : ''} onClick={() => setSection(item)}>
                          {item}{item === 'Competitive Battlecards' && <small> INTERNAL ONLY</small>}
                        </button>
                      ))}
                    </div>
                    {section === 'Explainer' ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[#5B6172]">Generate plain-language talking points on demand from verified client holdings.</span>
                          <button
                            type="button"
                            disabled={translationBusy}
                            onClick={() => { void handleDraftTranslation(person.id) }}
                            className="min-h-[34px] px-3 py-1.5 rounded bg-[#282B3E] hover:bg-[#1A1C29] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            {translationBusy ? 'Drafting...' : translation ? 'Refresh Plain-Language Explainer' : 'Draft Plain-Language Explainer'}
                          </button>
                        </div>
                        {translationError ? (
                          <p role="alert" className="text-xs font-semibold text-[#C63D2F]">{translationError}</p>
                        ) : null}
                        {translation ? (
                          <div className="paths-grid">
                            {[['Return engine', translation.data.oneSentenceEngine], ['Realistic downside', translation.data.realisticDownside], ['Everyday analogy', translation.data.everydayAnalogy]].map(([title, copy], index) => (
                              <div className="path-card" key={title}>
                                <span>0{index + 1} / PLAIN ENGLISH</span>
                                <h3>{title}</h3>
                                <p>{copy}</p>
                              </div>
                            ))}
                            {translation.data.top3Objections?.map((item) => (
                              <div className="explanation" key={item.objection}>
                                <h3>{item.objection}</h3>
                                <p>{item.compliantResponse}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="empty-state">Select “Draft Plain-Language Explainer” to prepare client-friendly explanations.</p>
                        )}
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
                    </div>
                    <label className="field-label" htmlFor="preset">Choose a preset transcript</label>
                    <select
                      id="preset"
                      className="demo-field"
                      value={transcriptId}
                      onChange={(event) => { setTranscriptId(event.target.value); setDebrief(null); setDebriefError(null) }}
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
                    {debriefError ? (
                      <p role="alert" className="text-xs font-semibold text-[#C63D2F] mb-2">{debriefError}</p>
                    ) : null}
                    <button
                      type="button"
                      className="primary-button"
                      disabled={!transcriptId || busy}
                      onClick={async () => {
                        const requestClientId = person.id
                        const seq = ++debriefSeqRef.current
                        setBusy(true)
                        setDebriefError(null)
                        try {
                          const result = await postAi<Debrief>('debrief', { clientId: requestClientId, transcriptId })
                          if (activeClientIdRef.current !== requestClientId || seq !== debriefSeqRef.current) return
                          setDebrief(result)
                          await refreshClients('advisor')
                        } catch {
                          if (activeClientIdRef.current !== requestClientId || seq !== debriefSeqRef.current) return
                          setDebriefError('Unable to generate meeting debrief right now. Please try again.')
                        } finally {
                          if (activeClientIdRef.current === requestClientId && seq === debriefSeqRef.current) {
                            setBusy(false)
                          }
                        }
                      }}
                    >
                      {busy ? 'Generating debrief...' : 'Generate debrief'}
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

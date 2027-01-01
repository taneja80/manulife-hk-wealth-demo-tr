'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, CircleDollarSign, FileText, Layers3, ShieldCheck, TrendingDown } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, setFallbackMode, useDemoState } from '@/lib/demo-state'
import { downloadBookOverviewCsv } from '@/lib/export/bookOverviewCsv'
import { bookMillions } from '@/lib/format'
import { queueClientSectionOpen, type AdvisorOpenSection } from '@/lib/open-client-section'
import type { ClosingPriorityAssessment, PriorityFilterTag } from '@/lib/quant/priorityScore'
import { buildTodayIntelligenceCockpit } from '@/lib/quant/todayIntelligence'
import { AdvisorCompactHeader } from '@/components/one-manulife/AdvisorCompactHeader'
import { CasesHubView } from '@/components/one-manulife/CasesHubView'
import {
  CustomizeAndSendProposalModal,
  type CustomizableActionItem,
} from '@/components/one-manulife/CustomizeAndSendProposalModal'
import { HkFundCatalogPanel } from '@/components/one-manulife/HkFundCatalogPanel'
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'
import { PolicyXRayWorkbench } from '@/components/one-manulife/PolicyXRayWorkbench'
import { PriorityQueueTable } from '@/components/one-manulife/PriorityQueueTable'
import { ProtectionReviewWorkbench } from '@/components/one-manulife/ProtectionReviewWorkbench'
import { TodayActionQueueDrawer } from '@/components/one-manulife/TodayActionQueueDrawer'
import { TodayIntelligenceCockpit } from '@/components/one-manulife/TodayIntelligenceCockpit'
import type { XRayProposalSeed } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import type { Gl27Mode } from '@/data/sample-external-policies'
import { getActiveCase } from '@/lib/active-case'
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry'
import { humanizeDisplayCopy } from '@/lib/ui/humanLanguage'
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong'

type AdvisorView = 'workbench' | 'knowledge' | 'cases' | 'policy-xray' | 'protection-review'

type CustomizeModalSeed = {
  title: string
  coverNote: string
  actions: CustomizableActionItem[]
  gl27Mode?: Gl27Mode
}

type WarmHandoff = {
  id: string
  client_id: string
  title: string
  event_type?: string
  created_at?: string
  status_badge?: string
}

function closingOf(client: {
  priority: { score: number; urgencyTag: string } & Partial<ClosingPriorityAssessment>
  computed?: { closingPriority?: ClosingPriorityAssessment }
}): ClosingPriorityAssessment {
  if (client.computed?.closingPriority) return client.computed.closingPriority
  const p = client.priority
  return {
    score: p.score,
    tier: p.tier || (p.score >= 82 ? 'Immediate Close' : p.score >= 65 ? 'High Priority' : 'Active Nurture'),
    opportunityValueHkd: p.opportunityValueHkd ?? 0,
    opportunityLabel: p.opportunityLabel || 'Reviewable Portfolio',
    primaryTrigger: p.primaryTrigger || p.urgencyTag,
    secondaryReason: p.secondaryReason || '',
    readinessStatus: p.readinessStatus || 'Ready to Close Today',
    isReadyToClose: p.isReadyToClose ?? true,
    recommendedFastTrackAction: p.recommendedFastTrackAction || 'Open Review',
    recommendedModelCode: p.recommendedModelCode,
    filterTags: p.filterTags || [],
    scoreBreakdown: p.scoreBreakdown || {
      eventUrgency: 0,
      opportunitySize: 0,
      digitalIntent: 0,
      closeReadiness: 0,
    },
  }
}

export function AdvisorDashboard({ embedStage = false }: { embedStage?: boolean }) {
  const demo = useDemoState()
  const router = useRouter()
  const { copy } = useHkLocale()
  const [tab, setTab] = useState<'cockpit' | 'queue' | 'autopilot'>('cockpit')
  const [view, setView] = useState<AdvisorView>('workbench')
  const [handoffs, setHandoffs] = useState<WarmHandoff[]>([])
  const [queueOpen, setQueueOpen] = useState(false)
  const [queueFilter, setQueueFilter] = useState<'all' | PriorityFilterTag>('all')
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [nudgeNotice, setNudgeNotice] = useState<string | null>(null)
  const [resetNotice, setResetNotice] = useState<string | null>(null)
  const [resetBusy, setResetBusy] = useState(false)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [customizeClientId, setCustomizeClientId] = useState<string | null>(null)
  const [customizeSeed, setCustomizeSeed] = useState<CustomizeModalSeed | null>(null)
  const [workbenchClientId, setWorkbenchClientId] = useState<string | null>(null)
  const [kpiFocus, setKpiFocus] = useState<'aum' | 'protection' | 'underwater' | 'proposals' | null>(null)
  const clients = demo.clients
  const headerClients = useMemo(
    () => clients.map((client) => ({ id: client.id, full_name: client.full_name })),
    [clients],
  )
  const aum = clients.reduce(
    (sum, client) =>
      sum +
      (client.computed?.holisticSummary?.managedWealthAum.totalConsentedAumHkd ??
        client.health.totalAumHkd),
    0,
  )
  const protection = clients.reduce((sum, client) => sum + client.policies.reduce((inner, policy) => inner + policy.sum_assured_hkd, 0), 0)
  const underwater = clients.filter((client) => client.health.isUnderwaterAlert)
  const activeProposals = clients.reduce(
    (sum, client) =>
      sum +
      client.proposals.filter((proposal) => {
        const effective = proposal.rail_status || proposal.status
        return effective !== 'Confirmed' && proposal.status !== 'Approved for Execution'
      }).length,
    0,
  )
  const hot = clients.filter((client) => client.digital_intent_score >= 80)
  const taxCount = clients.filter((client) => client.tax.remainingQdapTvcCapHkd > 0).length
  const mpfCount = clients.filter((client) => client.holdings.some((holding) => holding.category === 'MPF')).length
  const selected = demo.selected || clients[0]?.id || ''
  const metrics: Array<{
    id: 'aum' | 'protection' | 'underwater' | 'proposals'
    label: string
    value: string
    change: string
    note: string
    icon: typeof CircleDollarSign
    alert?: boolean
    filter?: 'all' | PriorityFilterTag
    hash?: string
  }> = [
    { id: 'aum', label: copy.advisorOverview.kpiBookAum, value: bookMillions(aum), change: copy.advisorOverview.kpiBookAumSub, note: `${clients.length} clients`, icon: CircleDollarSign, filter: 'all' },
    { id: 'protection', label: copy.advisorOverview.kpiProtectionInForce, value: bookMillions(protection), change: copy.advisorOverview.kpiProtectionInForceSub, note: '', icon: ShieldCheck, filter: 'zero_protection' },
    { id: 'underwater', label: copy.advisorOverview.kpiUnderwaterClients, value: String(underwater.length), change: copy.advisorOverview.kpiUnderwaterClientsSub, note: '', icon: TrendingDown, alert: underwater.length > 0, filter: 'underwater' },
    { id: 'proposals', label: copy.advisorOverview.kpiActiveProposals, value: String(activeProposals), change: copy.advisorOverview.kpiActiveProposalsSub, note: `${hot.length} high-intent`, icon: FileText, hash: '#cases' },
  ]

  const priorityRows = useMemo(
    () =>
      clients.map((client) => ({
        id: client.id,
        full_name: client.full_name,
        age: client.age,
        cohort: client.cohort_label || client.cohort,
        occupation: client.occupation || undefined,
        digital_intent_score: client.digital_intent_score,
        days_since_last_contact: client.days_since_last_contact,
        caseNumber: (client.cases?.[0]?.case_number as string | undefined) || null,
        consentedAumHkd:
          client.computed?.holisticSummary?.managedWealthAum.totalConsentedAumHkd ??
          client.health.totalAumHkd,
        priority: closingOf(client),
      })),
    [clients],
  )

  const topPriorityId = useMemo(
    () => [...priorityRows].sort((a, b) => b.priority.score - a.priority.score)[0]?.id || '',
    [priorityRows],
  )
  const openTargetId = selected || topPriorityId
  const longTailDigital = useMemo(
    () => priorityRows.filter((row) => row.priority.score < 65),
    [priorityRows],
  )
  const cockpit = useMemo(
    () => buildTodayIntelligenceCockpit(clients, handoffs),
    [clients, handoffs],
  )

  async function loadHandoffs() {
    try {
      const res = await fetch('/api/timeline?limit=40', {
        headers: { 'x-demo-surface': 'advisor' },
        cache: 'no-store',
      })
      if (!res.ok) return
      const data = await res.json()
      const events = ((data.events || []) as WarmHandoff[]).filter((event) => {
        const type = String(event.event_type || '')
        const title = String(event.title || '').toLowerCase()
        return (
          type === 'ai_warm_handoff_to_advisor'
          || title.includes('warm ai handoff')
          || title.includes('client callback request')
          || title.includes('client ai handoff')
          || title.includes('direct callback request')
        )
      })
      setHandoffs(events.slice(0, 8))
    } catch {
      // keep existing
    }
  }

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (cancelled) return
      await loadHandoffs()
    }
    if (clients.length > 0) void run()
    return () => { cancelled = true }
  }, [clients])

  async function handleRefreshBook() {
    setRefreshing(true)
    try {
      await Promise.all([refreshClients('advisor'), loadHandoffs()])
      const now = new Date()
      setLastRefreshedAt(
        now.toLocaleTimeString('en-HK', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      )
    } finally {
      setRefreshing(false)
    }
  }

  async function handleResetDemo() {
    if (resetBusy) return
    setResetBusy(true)
    setResetNotice(null)
    try {
      const res = await fetch('/api/clients/reset', { method: 'POST' })
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string }
        setResetNotice(payload.error || 'Unable to reset the client book right now. Please try again.')
        return
      }
      resetLocalDemo()
      await refreshClients('advisor')
      if (embedStage) {
        router.push(`/advisor?embed=stage&clientId=${KELVIN_WONG_ID}`)
      } else {
        router.push('/advisor')
      }
      router.refresh()
    } catch {
      setResetNotice('Unable to reach the reset service right now. Please try again.')
    } finally {
      setResetBusy(false)
    }
  }

  async function handleSignOut() {
    try {
      window.sessionStorage.removeItem('one-manulife:presenter-roster')
    } catch {
      // ignore storage errors
    }
    try {
      await fetch('/api/auth', { method: 'DELETE' })
    } catch {
      // still redirect to login
    }
    router.push('/login')
    router.refresh()
  }

  function handleExportOverview() {
    downloadBookOverviewCsv(
      priorityRows.map((row) => ({
        full_name: row.full_name,
        age: row.age,
        caseNumber: row.caseNumber,
        consentedAumHkd: row.consentedAumHkd,
        priority: row.priority,
      })),
    )
  }

  function applyQueueFilter(filter: 'all' | PriorityFilterTag) {
    setTab('queue')
    setQueueFilter(filter)
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        document.getElementById('prioritization-queue')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }

  const urgentOps = useMemo(() => {
    const items: Array<{ key: string; clientId: string; label: string; badge: string }> = []
    for (const event of handoffs) {
      const title = humanizeDisplayCopy(String(event.title || ''))
      const isCallback = title.toLowerCase().includes('direct callback')
      items.push({
        key: `handoff-${event.id}`,
        clientId: event.client_id,
        label: title,
        badge: isCallback ? 'Direct Callback' : 'Client Callback Request — Chat Summary Attached',
      })
    }
    for (const client of clients) {
      for (const proposal of client.proposals) {
        if ((proposal.rail_status || proposal.status) === 'Client Approved') {
          items.push({
            key: `approved-${proposal.id}`,
            clientId: client.id,
            label: humanizeDisplayCopy(
              `${client.full_name}: ${proposal.title} — Client Approved (same-day follow-through)`,
            ),
            badge: 'Client Approved',
          })
        }
      }
    }
    return items.slice(0, 6)
  }, [handoffs, clients])

  function handleKpiClick(metric: (typeof metrics)[number]) {
    setKpiFocus(metric.id)
    if (metric.hash === '#cases') {
      if (typeof window !== 'undefined') window.location.hash = 'cases'
      return
    }
    if (metric.filter) applyQueueFilter(metric.filter)
  }

  function sendBatchReviewNudge() {
    const count = longTailDigital.length
    logDemoEvent('batch_review_nudge', { count, surface: 'long_tail_autopilot' })
    setNudgeNotice(`Batch review nudge queued for ${count} lower-priority digital client${count === 1 ? '' : 's'}.`)
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const sync = () => {
      const hash = window.location.hash
      if (hash === '#knowledge') setView('knowledge')
      else if (hash === '#cases' || hash === '#activity') setView('cases')
      else if (hash === '#policy-xray') setView('policy-xray')
      else if (hash === '#protection-review') setView('protection-review')
      else setView('workbench')
    }
    sync()
    window.addEventListener('hashchange', sync)
    // Also catch popstate from pushState clears (Today nav).
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  function openClient(clientId: string, section: AdvisorOpenSection = 'review') {
    selectPersona(clientId)
    queueClientSectionOpen(clientId, section)
    setQueueOpen(false)
    if (embedStage) {
      window.dispatchEvent(
        new CustomEvent('one-manulife:open-client-section', { detail: { clientId, section } }),
      )
      return
    }
    router.push(`/advisor/clients/${clientId}`)
  }

  function openCustomizeFromWorkbench(clientId: string, seed: XRayProposalSeed) {
    selectPersona(clientId)
    setWorkbenchClientId(clientId)
    setCustomizeClientId(clientId)
    setCustomizeSeed({
      title: seed.title,
      coverNote: seed.coverNote,
      actions: seed.actions,
      gl27Mode: seed.gl27Mode,
    })
    setCustomizeOpen(true)
  }

  const customizeClient = clients.find((client) => client.id === customizeClientId) || null
  const customizeCase = customizeClient ? getActiveCase(customizeClient) : null

  const activeNavLabel =
    view === 'knowledge'
      ? copy.navAdvisor.knowledge
      : view === 'cases'
        ? copy.navAdvisor.cases
        : view === 'policy-xray'
          ? copy.navAdvisor.policyXray
          : view === 'protection-review'
            ? copy.navAdvisor.protectionReview
            : copy.navAdvisor.today

  // In /demo-stage embed mode, AppShell already renders .app-header.embed-stage-header above.
  const compactHeader = embedStage ? null : (
    <AdvisorCompactHeader
      advisorName="Alex"
      activeNavLabel={activeNavLabel}
      clients={headerClients}
      lastRefreshedLabel={lastRefreshedAt}
      refreshing={refreshing}
      failSafeMode={demo.fallbackMode}
      onToggleFailSafeMode={setFallbackMode}
      onOpenTodayQueue={() => setQueueOpen(true)}
      onExportOverview={handleExportOverview}
      onRefresh={() => { void handleRefreshBook() }}
      onOpenClientWorkspace={() => openClient(openTargetId, 'review')}
      onOpenCopilot={() => window.dispatchEvent(new CustomEvent('one-manulife:open-copilot'))}
      onSelectAlert={(clientId, section) => openClient(clientId, section)}
      onResetDemo={handleResetDemo}
      onOpenSupport={() => window.dispatchEvent(new CustomEvent('one-manulife:open-support'))}
      onSignOut={() => { void handleSignOut() }}
      compactEmbed={false}
    />
  )

  const sharedDrawers = (
    <>
      <TodayActionQueueDrawer
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        clients={priorityRows}
        onOpenClientAndAct={(clientId, actionKind) => openClient(clientId, actionKind)}
      />
      {customizeClient ? (
        <CustomizeAndSendProposalModal
          open={customizeOpen}
          onClose={() => setCustomizeOpen(false)}
          clientId={customizeClient.id}
          clientName={customizeClient.full_name}
          riskProfile={customizeClient.risk_profile}
          caseRecord={customizeCase}
          initialTitle={customizeSeed?.title || `${customizeClient.full_name.split(' ')[0]} Personalized Suitability Proposal`}
          initialCoverNote={customizeSeed?.coverNote || ''}
          initialActions={customizeSeed?.actions || []}
          initialGl27Mode={customizeSeed?.gl27Mode || 'none'}
          onPublished={async () => {
            await refreshClients('advisor')
            openClient(customizeClient.id, 'rails')
          }}
        />
      ) : null}
    </>
  )

  function switchActionSubView(next: 'cases' | 'policy-xray' | 'protection-review') {
    setView(next)
    if (typeof window !== 'undefined') {
      const nextHash = `#${next}`
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', `/advisor${window.location.search}${nextHash}`)
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      }
    }
  }

  const actionSubTabs = (
    <div
      role="tablist"
      aria-label="Actions workbenches"
      className="flex flex-wrap gap-2 mb-4 pb-3 border-b border-[#E2E6EA]"
    >
      {(
        [
          { id: 'cases', label: copy.navAdvisor.cases },
          { id: 'policy-xray', label: copy.navAdvisor.policyXray },
          { id: 'protection-review', label: copy.navAdvisor.protectionReview },
        ] as const
      ).map((item) => {
        const active = view === item.id
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => switchActionSubView(item.id)}
            className={`min-h-[38px] px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-[#00A758] text-white'
                : 'bg-white border border-[#E2E6EA] text-[#282B3E] hover:border-[#00A758]'
            }`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )

  if (view === 'knowledge') {
    return (
      <div className="min-w-0 w-full">
        {compactHeader}
        <main className={`content dashboard-content overflow-x-clip !pt-3${embedStage ? ' embed-stage-workspace' : ''}`}>
          {resetNotice ? <p role="alert" className="mb-3 p-2.5 bg-[#FFF2F0] border border-[#EC6453] text-xs font-semibold text-[#C63D2F]">{resetNotice}</p> : null}
          <section className="panel queue-panel" id="knowledge">
            <HkFundCatalogPanel onModelForClient={() => openClient(openTargetId, 'builder')} />
          </section>
          {sharedDrawers}
        </main>
      </div>
    )
  }

  if (view === 'cases') {
    return (
      <div className="min-w-0 w-full">
        {compactHeader}
        <main className={`content dashboard-content overflow-x-clip !pt-3${embedStage ? ' embed-stage-workspace' : ''}`}>
          {resetNotice ? <p role="alert" className="mb-3 p-2.5 bg-[#FFF2F0] border border-[#EC6453] text-xs font-semibold text-[#C63D2F]">{resetNotice}</p> : null}
          {actionSubTabs}
          <CasesHubView
            clients={clients}
            onOpenClientCase={(clientId, section) => openClient(clientId, section)}
            onMutated={async () => { await refreshClients('advisor') }}
          />
          {sharedDrawers}
        </main>
      </div>
    )
  }

  if (view === 'policy-xray') {
    return (
      <div className="min-w-0 w-full">
        {compactHeader}
        <main className={`content dashboard-content overflow-x-clip !pt-3${embedStage ? ' embed-stage-workspace' : ''}`}>
          {resetNotice ? <p role="alert" className="mb-3 p-2.5 bg-[#FFF2F0] border border-[#EC6453] text-xs font-semibold text-[#C63D2F]">{resetNotice}</p> : null}
          {actionSubTabs}
          <PolicyXRayWorkbench
            clients={clients}
            initialClientId={workbenchClientId || selected || null}
            onSelectClient={(clientId) => {
              selectPersona(clientId)
              setWorkbenchClientId(clientId)
            }}
            onFastTrackProposal={openCustomizeFromWorkbench}
            onLaunchCoBrowse={(clientId) => {
              selectPersona(clientId)
              router.push(`/advisor/clients/${clientId}/co-browse${embedStage ? '?embed=stage' : ''}`)
            }}
          />
          {sharedDrawers}
        </main>
      </div>
    )
  }

  if (view === 'protection-review') {
    return (
      <div className="min-w-0 w-full">
        {compactHeader}
        <main className={`content dashboard-content overflow-x-clip !pt-3${embedStage ? ' embed-stage-workspace' : ''}`}>
          {resetNotice ? <p role="alert" className="mb-3 p-2.5 bg-[#FFF2F0] border border-[#EC6453] text-xs font-semibold text-[#C63D2F]">{resetNotice}</p> : null}
          {actionSubTabs}
          <ProtectionReviewWorkbench
            clients={clients}
            initialClientId={workbenchClientId || selected || null}
            onSelectClient={(clientId) => {
              selectPersona(clientId)
              setWorkbenchClientId(clientId)
            }}
            onCustomizeProtectionProposal={openCustomizeFromWorkbench}
            onOpenPolicyXRay={(clientId) => {
              selectPersona(clientId)
              setWorkbenchClientId(clientId)
              if (typeof window !== 'undefined') {
                window.location.hash = 'policy-xray'
              }
            }}
            onLaunchCoBrowse={(clientId) => {
              selectPersona(clientId)
              router.push(`/advisor/clients/${clientId}/co-browse${embedStage ? '?embed=stage' : ''}`)
            }}
          />
          {sharedDrawers}
        </main>
      </div>
    )
  }

  return <div className="min-w-0 w-full">
    {compactHeader}
    <main className={`content dashboard-content boardroom-dense overflow-x-clip !pt-2 !pb-3${embedStage ? ' embed-stage-workspace' : ''}`}>
    {resetNotice ? <p role="alert" className="mb-2 p-2.5 bg-[#FFF2F0] border border-[#EC6453] text-xs font-semibold text-[#C63D2F]">{resetNotice}</p> : null}
    {demo.error && <p className="empty-state">{demo.error}</p>}
    {!demo.loaded && <p className="empty-state">Loading the client book…</p>}

    <div className="section-topline !mb-1.5 !items-center">
      <div>
        <h2 className="!text-[13px]">{copy.advisorOverview.bookOverviewTitle}</h2>
        {lastRefreshedAt ? (
          <p className="!mt-0.5 !text-[10px] 2xl:hidden">
            {copy.advisorHeader.updatedAt} {lastRefreshedAt}
          </p>
        ) : null}
      </div>
    </div>
    <div className="metric-grid boardroom-kpi-grid !mb-2 !gap-2">
      {metrics.map((metric) => {
        const active = kpiFocus === metric.id
        return (
          <button
            type="button"
            className={`metric-card boardroom-kpi-card text-left cursor-pointer transition-colors ${metric.alert ? 'alert-card' : ''} ${active ? 'ring-2 ring-[#00A758] border-[#00A758]' : ''}`}
            key={metric.label}
            onClick={() => handleKpiClick(metric)}
            aria-pressed={active}
          >
            <div className="metric-heading">
              <span>{metric.label}</span>
              <div className={`metric-icon ${metric.alert ? 'alert-icon' : ''}`}>
                <metric.icon size={15} />
              </div>
            </div>
            <div className="metric-value boardroom-kpi-value">{metric.value}</div>
            <div className="metric-footer">
              <span className={metric.alert ? 'alert-text' : 'positive'}>
                {!metric.alert && <ArrowUpRight size={12} />} {metric.change}
              </span>
              {metric.note ? <span>{metric.note}</span> : null}
            </div>
          </button>
        )
      })}
    </div>

    <section className="panel queue-panel boardroom-queue-panel w-full min-w-0" id="prioritization-queue">
      {urgentOps.length > 0 ? (
        <div
          className="mx-3 mt-2 mb-1 flex flex-wrap items-center gap-2 border border-[#F5D3A1] bg-[#FFF6EB] px-3 py-1.5"
          aria-label="Urgent Operations Bar"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#E89B2D] text-white shrink-0">
            Urgent · Same-Day
          </span>
          {urgentOps.map((item) => (
            <button
              key={item.key}
              type="button"
              className="inline-flex items-center gap-1.5 min-h-[32px] px-2 py-1 text-[11px] font-semibold text-[#7A4500] hover:bg-white/70 cursor-pointer"
              onClick={() => openClient(item.clientId, item.badge === 'Client Approved' ? 'rails' : 'review')}
            >
              <span className="text-[9px] font-bold uppercase tracking-wide text-[#9A5B00]">{item.badge}</span>
              <span className="truncate max-w-[280px]">{item.label}</span>
              <ArrowRight size={12} />
            </button>
          ))}
        </div>
      ) : null}
      <div className="tabs queue-tabs boardroom-queue-tabs overflow-x-auto">
        <button className={tab === 'cockpit' ? 'active' : ''} onClick={() => setTab('cockpit')}>
          {copy.wave1Copy.cockpit.tabTitle} <span>{copy.wave1Copy.cockpit.tabCountLabel}</span>
        </button>
        <button className={tab === 'queue' ? 'active' : ''} onClick={() => setTab('queue')}>Priority queue <span>{clients.length}</span></button>
        <button className={tab === 'autopilot' ? 'active' : ''} onClick={() => setTab('autopilot')}>Periodic Check-Ins</button>
      </div>
      {tab === 'cockpit' ? (
          <div className="p-3">
            <TodayIntelligenceCockpit
              cockpit={cockpit}
              onOpenClient={(clientId, section) => openClient(clientId, section || 'review')}
            />
          </div>
        ) : tab === 'queue' ? (
          <div className="px-3 pb-2 pt-1.5">
            <PriorityQueueTable
              clients={priorityRows}
              selectedClientId={selected}
              activeFilter={queueFilter}
              onActiveFilterChange={(filter) => {
                setQueueFilter(filter)
                setKpiFocus(null)
              }}
              onOpenClient={(clientId, section) => openClient(clientId, section || 'review')}
              dense
              defaultFocusLimit={8}
            />
          </div>
        ) : (
          <div className="autopilot-content">
            <div className="autopilot-intro">
              <div>
                <span className="eyebrow">PERIODIC CLIENT CHECK-INS</span>
                <h3>Lower-priority digital clients (score &lt; 65).</h3>
                <p>Keep nurture motion alive without stealing focus from ready-to-close cases.</p>
              </div>
              <span className="intent-badge high">{longTailDigital.length} nurture</span>
            </div>
            <div className="campaign-grid">
              <Campaign
                title="Q1 tax season check-in"
                text="QDAP, TVC and VHIS headroom still open"
                count={`${taxCount} clients`}
                onClick={() => applyQueueFilter('ready_to_close')}
              />
              <Campaign
                title="MPF contribution review"
                text="Fragmented or fee-heavy MPF holdings"
                count={`${mpfCount} clients`}
                onClick={() => applyQueueFilter('mpf_consent_needed')}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="subheading m-0">Nurture queue</h3>
              <button
                type="button"
                className="primary-button"
                disabled={longTailDigital.length === 0}
                onClick={sendBatchReviewNudge}
              >
                Send Batch Review Nudge ({longTailDigital.length})
              </button>
            </div>
            {nudgeNotice ? <p className="inline-notice mb-3">{nudgeNotice}</p> : null}
            {longTailDigital.length === 0 && <p className="empty-state">No clients currently sit below the score-65 digital nurture line.</p>}
            {longTailDigital.map((row) => {
              const client = clients.find((c) => c.id === row.id)
              return (
                <Link
                  className="lead-row"
                  href={embedStage ? `/advisor?embed=stage&clientId=${row.id}` : `/advisor/clients/${row.id}`}
                  key={row.id}
                  onClick={(e) => {
                    if (embedStage) {
                      e.preventDefault()
                      openClient(row.id, 'review')
                      return
                    }
                    queueClientSectionOpen(row.id, 'review')
                  }}
                >
                  <span className={`avatar ${client?.color || 'mint'}`}>{client?.initials || row.full_name.slice(0, 2)}</span>
                  <div>
                    <b>{row.full_name}</b>
                    <small>Closing score {row.priority.score} · Digital intent {row.digital_intent_score ?? 0}</small>
                  </div>
                  <ArrowRight size={16}/>
                </Link>
              )
            })}
            <h3 className="subheading">Hot inbound leads</h3>
            {hot.length === 0 && <p className="empty-state">No client draft has crossed the inbound threshold yet.</p>}
            {hot.map((client) => (
              <Link
                className="lead-row"
                href={embedStage ? `/advisor?embed=stage&clientId=${client.id}` : `/advisor/clients/${client.id}`}
                key={client.id}
                onClick={(e) => {
                  if (embedStage) {
                    e.preventDefault()
                    openClient(client.id, 'review')
                    return
                  }
                  queueClientSectionOpen(client.id, 'review')
                }}
              >
                <span className={`avatar ${client.color}`}>{client.initials}</span>
                <div>
                  <b>{client.full_name}</b>
                  <small>Digital intent {client.digital_intent_score} · {humanizeDisplayCopy(client.proposals[0]?.title || client.opportunity)}</small>
                </div>
                <ArrowRight size={16}/>
              </Link>
            ))}
          </div>
        )}
    </section>
    {sharedDrawers}
    <div className="page-footnote"><ShieldCheck size={13}/> For advisor use only. Figures are calculated from the book, not by a model. <span>MANULIFE WEALTH ADVISORY</span></div>
    </main>
  </div>
}

function Campaign({ title, text, count, onClick }: { title: string; text: string; count: string; onClick: () => void }) { return <button type="button" onClick={onClick} className="campaign text-left cursor-pointer w-full hover:border-[#00A758] transition-colors"><Layers3 size={18}/><h4>{title}</h4><p>{text}</p><b>{count}</b><span>Filter queue →</span></button> }

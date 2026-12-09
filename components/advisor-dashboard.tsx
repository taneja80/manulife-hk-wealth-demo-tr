'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, CircleDollarSign, Clock3, FileText, Layers3, ShieldCheck, Sparkles, TrendingDown } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, setFallbackMode, useDemoState } from '@/lib/demo-state'
import { downloadBookOverviewCsv } from '@/lib/export/bookOverviewCsv'
import { bookMillions } from '@/lib/format'
import { queueClientSectionOpen, type AdvisorOpenSection } from '@/lib/open-client-section'
import type { ClosingPriorityAssessment, PriorityFilterTag } from '@/lib/quant/priorityScore'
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
import type { XRayProposalSeed } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import type { Gl27Mode } from '@/data/sample-external-policies'
import { getActiveCase } from '@/lib/active-case'
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry'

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
  const [tab, setTab] = useState<'queue' | 'autopilot'>('queue')
  const [view, setView] = useState<AdvisorView>('workbench')
  const [handoffs, setHandoffs] = useState<WarmHandoff[]>([])
  const [queueOpen, setQueueOpen] = useState(false)
  const [queueFilter, setQueueFilter] = useState<'all' | PriorityFilterTag>('all')
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [nudgeNotice, setNudgeNotice] = useState<string | null>(null)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [customizeClientId, setCustomizeClientId] = useState<string | null>(null)
  const [customizeSeed, setCustomizeSeed] = useState<CustomizeModalSeed | null>(null)
  const [workbenchClientId, setWorkbenchClientId] = useState<string | null>(null)
  const clients = demo.clients
  const aum = clients.reduce((sum, client) => sum + client.health.totalAumHkd, 0)
  const protection = clients.reduce((sum, client) => sum + client.policies.reduce((inner, policy) => inner + policy.sum_assured_hkd, 0), 0)
  const underwater = clients.filter((client) => client.health.isUnderwaterAlert)
  const activeProposals = clients.reduce((sum, client) => sum + client.proposals.filter((proposal) => proposal.status !== 'Approved for Execution').length, 0)
  const hot = clients.filter((client) => client.digital_intent_score >= 80)
  const taxCount = clients.filter((client) => client.tax.remainingQdapTvcCapHkd > 0).length
  const mpfCount = clients.filter((client) => client.holdings.some((holding) => holding.category === 'MPF')).length
  const selected = demo.selected || clients[0]?.id || ''
  const metrics = [
    { label: copy.advisorOverview.kpiBookAum, value: bookMillions(aum), change: copy.advisorOverview.kpiBookAumSub, note: `${clients.length}`, icon: CircleDollarSign },
    { label: copy.advisorOverview.kpiProtectionInForce, value: bookMillions(protection), change: copy.advisorOverview.kpiProtectionInForceSub, note: '', icon: ShieldCheck },
    { label: copy.advisorOverview.kpiUnderwaterClients, value: String(underwater.length), change: copy.advisorOverview.kpiUnderwaterClientsSub, note: '', icon: TrendingDown, alert: underwater.length > 0 },
    { label: copy.advisorOverview.kpiActiveProposals, value: String(activeProposals), change: copy.advisorOverview.kpiActiveProposalsSub, note: `${hot.length}`, icon: FileText },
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
        consentedAumHkd: client.health.totalAumHkd,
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

  async function loadHandoffs() {
    try {
      const res = await fetch('/api/timeline?limit=40', {
        headers: { 'x-demo-surface': 'advisor' },
        cache: 'no-store',
      })
      if (!res.ok) return
      const data = await res.json()
      const events = ((data.events || []) as WarmHandoff[]).filter(
        (event) =>
          String(event.event_type || '') === 'ai_warm_handoff_to_advisor'
          || String(event.title || '').toLowerCase().includes('warm ai handoff'),
      )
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
    await fetch('/api/clients/reset', { method: 'POST' })
    resetLocalDemo()
    await refreshClients('advisor')
    router.push('/advisor')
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

  const compactHeader = (
    <AdvisorCompactHeader
      advisorName="Alex"
      activeNavLabel={activeNavLabel}
      clients={clients.map((client) => ({ id: client.id, full_name: client.full_name }))}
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
      compactEmbed={embedStage}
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
            selectPersona(customizeClient.id)
            queueClientSectionOpen(customizeClient.id, 'rails')
            router.push(`/advisor/clients/${customizeClient.id}`)
          }}
        />
      ) : null}
    </>
  )

  if (view === 'knowledge') {
    return (
      <main className={`content dashboard-content overflow-x-hidden !pt-0${embedStage ? ' embed-stage-workspace' : ''}`}>
        <div className="-mx-7 mb-3">{compactHeader}</div>
        <section className="panel queue-panel" id="knowledge">
          <HkFundCatalogPanel />
        </section>
        {sharedDrawers}
      </main>
    )
  }

  if (view === 'cases') {
    return (
      <main className={`content dashboard-content overflow-x-hidden !pt-0${embedStage ? ' embed-stage-workspace' : ''}`}>
        <div className="-mx-7 mb-3">{compactHeader}</div>
        <CasesHubView
          clients={clients}
          onOpenClientCase={(clientId, section) => openClient(clientId, section)}
          onMutated={async () => { await refreshClients('advisor') }}
        />
        {sharedDrawers}
      </main>
    )
  }

  if (view === 'policy-xray') {
    return (
      <main className={`content dashboard-content overflow-x-hidden !pt-0${embedStage ? ' embed-stage-workspace' : ''}`}>
        <div className="-mx-7 mb-3">{compactHeader}</div>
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
            router.push(`/advisor/clients/${clientId}/co-browse`)
          }}
        />
        {sharedDrawers}
      </main>
    )
  }

  if (view === 'protection-review') {
    return (
      <main className={`content dashboard-content overflow-x-hidden !pt-0${embedStage ? ' embed-stage-workspace' : ''}`}>
        <div className="-mx-7 mb-3">{compactHeader}</div>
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
            router.push(`/advisor/clients/${clientId}/co-browse`)
          }}
        />
        {sharedDrawers}
      </main>
    )
  }

  return <main className={`content dashboard-content boardroom-dense overflow-x-hidden !pt-0 !pb-3${embedStage ? ' embed-stage-workspace' : ''}`}>
    <div className="-mx-7 mb-2">{compactHeader}</div>
    {demo.error && <p className="empty-state">{demo.error}</p>}
    {!demo.loaded && <p className="empty-state">Loading the client book…</p>}

    {handoffs.length > 0 && (
      <div className="mb-2 space-y-1.5" aria-label="Client AI warm handoffs">
        {handoffs.map((event) => {
          const client = clients.find((row) => row.id === event.client_id)
          return (
            <Link
              key={event.id}
              href={`/advisor/clients/${event.client_id}`}
              className="flex flex-wrap items-center justify-between gap-3 border border-[#F5D3A1] bg-[#FFF6EB] px-4 py-2"
              onClick={() => queueClientSectionOpen(event.client_id, 'review')}
            >
              <div>
                <div className="inline-flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#E89B2D] text-white">
                    Client AI Handoff — Context Attached
                  </span>
                  <span className="text-[11px] text-[#9A5B00] font-semibold">{client?.full_name || 'Client'}</span>
                </div>
                <p className="text-xs text-[#7A4500]">{event.title}</p>
              </div>
              <span className="text-xs font-semibold text-[#9A5B00] inline-flex items-center gap-1">Open case <ArrowRight size={14}/></span>
            </Link>
          )
        })}
      </div>
    )}

    <div className="section-topline !mb-1.5 !items-center">
      <div>
        <h2 className="!text-[13px]">{copy.advisorOverview.bookOverviewTitle}</h2>
        {lastRefreshedAt ? (
          <p className="!mt-0.5 !text-[10px]">
            {copy.advisorHeader.updatedAt} {lastRefreshedAt}
          </p>
        ) : null}
      </div>
    </div>
    <div className="metric-grid boardroom-kpi-grid !mb-2 !gap-2">
      {metrics.map((metric) => (
        <div className={`metric-card boardroom-kpi-card ${metric.alert ? 'alert-card' : ''}`} key={metric.label}>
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
        </div>
      ))}
    </div>

    <TodayActionQueueDrawer
      open={queueOpen}
      onClose={() => setQueueOpen(false)}
      clients={priorityRows}
      onOpenClientAndAct={(clientId, actionKind) => openClient(clientId, actionKind)}
    />

    <div className="workspace-grid !gap-2"><div className="primary-column min-w-0">
      <section className="panel queue-panel boardroom-queue-panel" id="prioritization-queue">
        <div className="tabs queue-tabs boardroom-queue-tabs overflow-x-auto">
          <button className={tab === 'queue' ? 'active' : ''} onClick={() => setTab('queue')}>Priority queue <span>{clients.length}</span></button>
          <button className={tab === 'autopilot' ? 'active' : ''} onClick={() => setTab('autopilot')}>Long-tail autopilot</button>
        </div>
        {tab === 'queue' ? (
          <div className="px-3 pb-2 pt-1.5">
            <PriorityQueueTable
              clients={priorityRows}
              selectedClientId={selected}
              activeFilter={queueFilter}
              onActiveFilterChange={setQueueFilter}
              onOpenClient={(clientId, section) => openClient(clientId, section || 'review')}
              dense
            />
          </div>
        ) : (
          <div className="autopilot-content">
            <div className="autopilot-intro">
              <div>
                <span className="eyebrow">DIGITAL LONG-TAIL</span>
                <h3>Lower-priority digital clients (score &lt; 65).</h3>
                <p>Keep nurture motion alive without stealing focus from ready-to-close cases.</p>
              </div>
              <span className="intent-badge high">{longTailDigital.length} nurture</span>
            </div>
            <div className="campaign-grid">
              <Campaign title="Q1 tax season check-in" text="QDAP, TVC and VHIS headroom still open" count={`${taxCount} clients`}/>
              <Campaign title="MPF contribution review" text="Fragmented or fee-heavy MPF holdings" count={`${mpfCount} clients`}/>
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
                <Link className="lead-row" href={`/advisor/clients/${row.id}`} key={row.id} onClick={() => queueClientSectionOpen(row.id, 'review')}>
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
              <Link className="lead-row" href={`/advisor/clients/${client.id}`} key={client.id}>
                <span className={`avatar ${client.color}`}>{client.initials}</span>
                <div>
                  <b>{client.full_name}</b>
                  <small>Digital intent {client.digital_intent_score} · {client.proposals[0]?.title || client.opportunity}</small>
                </div>
                <ArrowRight size={16}/>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div><aside className="insights-column min-w-0" id="insights"><section className="panel insight-panel"><div className="side-title"><div className="title-with-icon"><span className="section-icon"><Sparkles size={16}/></span><h2>Today&apos;s insights</h2></div><span className="live-badge">BOOK</span></div><p className="side-description">Ranked from the deterministic closing-priority score.</p>
      {handoffs[0] ? (
        <div className="insight-card" style={{ borderLeftColor: '#E89B2D', background: '#FFF6EB' }}>
          <span className="insight-label" style={{ color: '#9A5B00' }}><span /> CLIENT AI HANDOFF</span>
          <h3>Context attached from Ask Manulife</h3>
          <p>{handoffs[0].title}</p>
          <Link href={`/advisor/clients/${handoffs[0].client_id}`} onClick={() => queueClientSectionOpen(handoffs[0].client_id, 'review')}>Open handoff <ArrowRight size={14}/></Link>
        </div>
      ) : null}
      <div className="insight-card coral-insight"><span className="insight-label"><span /> NEEDS ATTENTION</span><h3>Drawdown conversations</h3><p>{underwater.length} clients are more than 10% below cost.</p><button type="button" onClick={() => applyQueueFilter('underwater')}>Review clients <ArrowRight size={14}/></button></div><div className="insight-card green-insight"><span className="insight-label"><span /> OPPORTUNITY</span><h3>Maturing policies &amp; ready closes</h3><p>{taxCount} clients still have QDAP, TVC or VHIS headroom — prioritize maturing policies and ready-to-close cases.</p><button type="button" onClick={() => applyQueueFilter('maturing_policy')}>View opportunities <ArrowRight size={14}/></button></div><div className="insight-card blue-insight"><span className="insight-label"><span /> CLIENT ACTIVITY</span><h3>High digital engagement</h3><p>{hot.length} clients are at or above a digital intent of 80.</p><button type="button" onClick={() => applyQueueFilter('ready_to_close')}>View activity <ArrowRight size={14}/></button></div></section>
      <section className="panel activity-panel" id="activity"><div className="side-title"><h2>Recent activity</h2><Clock3 size={16}/></div>{clients.slice(0, 2).map((client) => <div className="activity-row" key={client.id}><span className="activity-icon"><FileText size={14}/></span><div><b>{client.proposals[0]?.title || 'Review queued'}</b><p>{client.full_name} · {client.crm_notes[0]?.summary || client.opportunity}</p><small>{client.last_activity}</small></div></div>)}<Link className="activity-link" href={`/advisor/clients/${selected}`}>View client workspace <ArrowRight size={14}/></Link></section>
    </aside></div><div className="page-footnote"><ShieldCheck size={13}/> For advisor use only. Figures are calculated from the book, not by a model. <span>MANULIFE WEALTH ADVISORY</span></div>
  </main>
}

function Campaign({ title, text, count }: { title: string; text: string; count: string }) { return <div className="campaign"><Layers3 size={18}/><h4>{title}</h4><p>{text}</p><b>{count}</b><span>Scheduled · Q1</span></div> }

'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, CircleDollarSign, Clock3, Download, FileText, Filter, Layers3, MoreHorizontal, PanelLeft, Search, ShieldCheck, Sparkles, TrendingDown, Users, X } from 'lucide-react'
import { refreshClients, useDemoState } from '@/lib/demo-state'
import { bookMillions } from '@/lib/format'
import { HkFundCatalogPanel } from '@/components/one-manulife/HkFundCatalogPanel'
import { useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'

type WarmHandoff = {
  id: string
  client_id: string
  title: string
  event_type?: string
  created_at?: string
  status_badge?: string
}

export function AdvisorDashboard({ embedStage = false }: { embedStage?: boolean }) {
  const demo = useDemoState()
  const { copy } = useHkLocale()
  const [tab, setTab] = useState<'queue' | 'autopilot' | 'knowledge'>('queue')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(false)
  const [handoffs, setHandoffs] = useState<WarmHandoff[]>([])
  const [queueOpen, setQueueOpen] = useState(false)
  const clients = demo.clients
  const rows = useMemo(() => clients.filter((client) => `${client.full_name} ${client.cohort_label} ${client.opportunity}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort ? a.priority.score - b.priority.score : b.priority.score - a.priority.score), [clients, query, sort])
  const aum = clients.reduce((sum, client) => sum + client.health.totalAumHkd, 0)
  const protection = clients.reduce((sum, client) => sum + client.policies.reduce((inner, policy) => inner + policy.sum_assured_hkd, 0), 0)
  const underwater = clients.filter((client) => client.health.isUnderwaterAlert)
  const activeProposals = clients.reduce((sum, client) => sum + client.proposals.filter((proposal) => proposal.status !== 'Approved for Execution').length, 0)
  const hot = clients.filter((client) => client.digital_intent_score >= 80)
  const taxCount = clients.filter((client) => client.tax.remainingQdapTvcCapHkd > 0).length
  const mpfCount = clients.filter((client) => client.holdings.some((holding) => holding.category === 'MPF')).length
  const selected = demo.selected || clients[0]?.id || ''
  const metrics = [
    { label: 'Book AUM', value: bookMillions(aum), change: `${clients.length} clients`, note: 'deterministic market value', icon: CircleDollarSign },
    { label: 'Protection In-Force', value: bookMillions(protection), change: 'Sum assured', note: 'life, CI and medical', icon: ShieldCheck },
    { label: 'Underwater Clients', value: String(underwater.length), change: underwater.length ? 'Need attention' : 'None', note: 'loss beyond 10%', icon: TrendingDown, alert: underwater.length > 0 },
    { label: 'Active Proposals', value: String(activeProposals), change: `${hot.length} hot inbound`, note: 'two-way drafts', icon: FileText },
  ]

  useEffect(() => {
    let cancelled = false
    async function loadHandoffs() {
      const targets = clients.slice(0, 16)
      const batches = await Promise.all(
        targets.map(async (client) => {
          try {
            const res = await fetch(`/api/timeline?clientId=${encodeURIComponent(client.id)}`)
            if (!res.ok) return [] as WarmHandoff[]
            const data = await res.json()
            return ((data.events || []) as WarmHandoff[]).filter((event) =>
              String(event.event_type || '') === 'ai_warm_handoff_to_advisor'
              || String(event.title || '').toLowerCase().includes('warm ai handoff'),
            ).map((event) => ({ ...event, client_id: event.client_id || client.id }))
          } catch {
            return [] as WarmHandoff[]
          }
        }),
      )
      if (cancelled) return
      const flat = batches.flat().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 8)
      setHandoffs(flat)
    }
    if (clients.length > 0) void loadHandoffs()
    return () => { cancelled = true }
  }, [clients])

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.location.hash === '#knowledge') setTab('knowledge')
  }, [])

  return <main className={`content dashboard-content overflow-x-hidden${embedStage ? ' embed-stage-workspace' : ''}`}>
    <div className={`page-heading${embedStage ? ' embed-compact-heading' : ''}`}><div><div className="eyebrow"><span /> ADVISOR WORKBENCH <span className="eyebrow-divider">/</span> {copy.navAdvisor.today.toUpperCase()}</div><h1 className={embedStage ? 'text-xl' : undefined}>Good morning, Alex.</h1><p>Here&apos;s what&apos;s happening across your client book today.</p></div><div className="heading-actions"><button type="button" className="outline-button xl:hidden" onClick={() => setQueueOpen(true)}><PanelLeft size={15}/> Today queue</button><button className="outline-button" onClick={() => window.print()}><Download size={15}/> Export overview</button><Link className="primary-button" href={`/advisor/clients/${selected}`}><PlusIcon/> Open client workspace</Link></div></div>
    {demo.error && <p className="empty-state">{demo.error}</p>}
    {!demo.loaded && <p className="empty-state">Loading the client book…</p>}

    {handoffs.length > 0 && (
      <div className="mb-5 space-y-2" aria-label="Client AI warm handoffs">
        {handoffs.map((event) => {
          const client = clients.find((row) => row.id === event.client_id)
          return (
            <Link
              key={event.id}
              href={`/advisor/clients/${event.client_id}`}
              className="flex flex-wrap items-center justify-between gap-3 border border-[#F5D3A1] bg-[#FFF6EB] px-4 py-3"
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

    <div className="section-topline"><div><h2>Book overview</h2><p>Your portfolio at a glance <span>•</span> Figures are calculated from the book</p></div><button className="period-button" onClick={() => refreshClients()}><CalendarDays size={15}/> Refresh <ChevronDown size={14}/></button></div>
    <div className="metric-grid">{metrics.map((metric) => <div className={`metric-card ${metric.alert ? 'alert-card' : ''}`} key={metric.label}><div className="metric-heading"><span>{metric.label}</span><div className={`metric-icon ${metric.alert ? 'alert-icon' : ''}`}><metric.icon size={17}/></div></div><div className="metric-value">{metric.value}</div><div className="metric-footer"><span className={metric.alert ? 'alert-text' : 'positive'}>{!metric.alert && <ArrowUpRight size={13}/>} {metric.change}</span><span>{metric.note}</span></div></div>)}</div>
    {queueOpen && (
      <div className="fixed inset-0 z-40 xl:hidden bg-[#282B3E]/45" onClick={() => setQueueOpen(false)}>
        <aside
          className="absolute left-0 top-0 bottom-0 w-[min(420px,92vw)] bg-white shadow-xl overflow-y-auto"
          onClick={(event) => event.stopPropagation()}
          aria-label="Today client queue"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E6EA]">
            <strong className="text-sm">Today client queue</strong>
            <button type="button" className="icon-button" aria-label="Close queue" onClick={() => setQueueOpen(false)}><X size={18}/></button>
          </div>
          <div className="p-3 space-y-2">
            {rows.map((client) => (
              <Link
                key={client.id}
                href={`/advisor/clients/${client.id}`}
                className="flex items-center gap-3 border border-[#E2E6EA] px-3 py-2.5"
                onClick={() => setQueueOpen(false)}
              >
                <span className={`avatar ${client.color}`}>{client.initials}</span>
                <span className="min-w-0">
                  <b className="block text-xs truncate">{client.full_name}</b>
                  <small className="text-[10px] text-[#8A969E]">{client.priority.urgencyTag}</small>
                </span>
                <span className="ml-auto text-xs font-bold tabular-nums">{client.priority.score}</span>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    )}

    <div className="workspace-grid"><div className="primary-column min-w-0">
      <section className="panel queue-panel"><div className="panel-title-row"><div><div className="title-with-icon"><span className="section-icon"><Users size={17}/></span><h2>Client prioritisation queue</h2></div><p>Focus your attention where it matters most.</p></div><button className="more-button" aria-label="More queue options"><MoreHorizontal size={19}/></button></div>
        <div className="tabs queue-tabs overflow-x-auto">
          <button className={tab === 'queue' ? 'active' : ''} onClick={() => setTab('queue')}>Priority queue <span>{clients.length}</span></button>
          <button className={tab === 'autopilot' ? 'active' : ''} onClick={() => setTab('autopilot')}>Long-tail autopilot</button>
          <button className={tab === 'knowledge' ? 'active' : ''} onClick={() => setTab('knowledge')}>{copy.navAdvisor.knowledge}</button>
        </div>
        {tab === 'queue' ? <><div className="table-toolbar"><div><strong>Clients requiring attention</strong><span>Prioritised by urgency, value and digital intent</span></div><div className="table-actions"><label className="search-box"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search clients" aria-label="Search clients"/></label><button className="filter-button" onClick={() => setSort(!sort)}><ArrowDownUp size={14}/> Sort <ChevronDown size={13}/></button><button className="filter-button" onClick={() => setQuery(query ? '' : 'drawdown')}><Filter size={14}/> Filter</button></div></div>
        <div className="table-scroll overflow-x-auto"><table><thead><tr><th>CLIENT</th><th>PRIORITY SCORE <button aria-label="Sort priority score" onClick={() => setSort(!sort)}><ArrowDownUp size={12}/></button></th><th>DIGITAL INTENT</th><th>KEY OPPORTUNITY</th><th>LAST ACTIVITY</th><th /></tr></thead><tbody>{rows.map((client) => <tr key={client.id}><td><Link href={`/advisor/clients/${client.id}`} className="client-cell"><span className={`avatar ${client.color}`}>{client.initials}</span><span><b>{client.full_name}</b><small>{client.cohort_label}</small></span></Link></td><td><div className="score-cell"><b>{client.priority.score}</b><span className="score-track"><i style={{ width: `${client.priority.score}%` }}/></span></div></td><td><span className={`intent-badge ${client.intent_label === 'High intent' ? 'high' : ''}`}><span />{client.intent_label}</span><small>{client.digital_intent_score}</small></td><td><strong>{client.priority.urgencyTag}</strong><small>{client.opportunity}</small></td><td><strong className="last-activity">{client.last_activity}</strong></td><td><Link href={`/advisor/clients/${client.id}`} aria-label={`Open ${client.full_name}`} className="row-arrow"><ArrowRight size={16}/></Link></td></tr>)}</tbody></table>{rows.length === 0 && <p className="empty-state">No clients match your search.</p>}</div><div className="table-footer"><span>Showing {rows.length} of {clients.length} clients</span><button onClick={() => setQuery('')}>View all clients <ArrowRight size={14}/></button></div></> : tab === 'autopilot' ? <div className="autopilot-content"><div className="autopilot-intro"><div><span className="eyebrow">AUTOMATED CAMPAIGNS</span><h3>Keep your whole book moving.</h3><p>Clients with unused tax headroom or more than one MPF account.</p></div><span className="intent-badge high">{hot.length} hot</span></div><div className="campaign-grid"><Campaign title="Q1 tax season check-in" text="QDAP, TVC and VHIS headroom still open" count={`${taxCount} clients`}/><Campaign title="MPF contribution review" text="Fragmented or fee-heavy MPF holdings" count={`${mpfCount} clients`}/></div><h3 className="subheading">Hot inbound leads</h3>{hot.length === 0 && <p className="empty-state">No client draft has crossed the inbound threshold yet.</p>}{hot.map((client) => <Link className="lead-row" href={`/advisor/clients/${client.id}`} key={client.id}><span className={`avatar ${client.color}`}>{client.initials}</span><div><b>{client.full_name}</b><small>Digital intent {client.digital_intent_score} · {client.proposals[0]?.title || client.opportunity}</small></div><ArrowRight size={16}/></Link>)}</div> : <div className="p-4 overflow-x-auto" id="knowledge"><HkFundCatalogPanel /></div>}
      </section>
    </div><aside className="insights-column min-w-0" id="insights"><section className="panel insight-panel"><div className="side-title"><div className="title-with-icon"><span className="section-icon"><Sparkles size={16}/></span><h2>Today&apos;s insights</h2></div><span className="live-badge">BOOK</span></div><p className="side-description">Ranked from the deterministic priority score.</p>
      {handoffs[0] ? (
        <div className="insight-card" style={{ borderLeftColor: '#E89B2D', background: '#FFF6EB' }}>
          <span className="insight-label" style={{ color: '#9A5B00' }}><span /> CLIENT AI HANDOFF</span>
          <h3>Context attached from Ask Manulife</h3>
          <p>{handoffs[0].title}</p>
          <Link href={`/advisor/clients/${handoffs[0].client_id}`}>Open handoff <ArrowRight size={14}/></Link>
        </div>
      ) : null}
      <div className="insight-card coral-insight"><span className="insight-label"><span /> NEEDS ATTENTION</span><h3>Drawdown conversations</h3><p>{underwater.length} clients are more than 10% below cost.</p><Link href={`/advisor/clients/${underwater[0]?.id || selected}`}>Review clients <ArrowRight size={14}/></Link></div><div className="insight-card green-insight"><span className="insight-label"><span /> OPPORTUNITY</span><h3>Tax season is here</h3><p>{taxCount} clients still have QDAP, TVC or VHIS headroom.</p><button onClick={() => setTab('autopilot')}>View opportunities <ArrowRight size={14}/></button></div><div className="insight-card blue-insight"><span className="insight-label"><span /> CLIENT ACTIVITY</span><h3>High digital engagement</h3><p>{hot.length} clients are at or above a digital intent of 80.</p><button onClick={() => setTab('queue')}>View activity <ArrowRight size={14}/></button></div></section>
      <section className="panel activity-panel" id="activity"><div className="side-title"><h2>Recent activity</h2><Clock3 size={16}/></div>{clients.slice(0, 2).map((client) => <div className="activity-row" key={client.id}><span className="activity-icon"><FileText size={14}/></span><div><b>{client.proposals[0]?.title || 'Review queued'}</b><p>{client.full_name} · {client.crm_notes[0]?.summary || client.opportunity}</p><small>{client.last_activity}</small></div></div>)}<Link className="activity-link" href={`/advisor/clients/${selected}`}>View client workspace <ArrowRight size={14}/></Link></section>
    </aside></div><div className="page-footnote"><ShieldCheck size={13}/> For advisor use only. Figures are calculated from the book, not by a model. <span>MANULIFE WEALTH ADVISORY</span></div>
  </main>
}

function PlusIcon() { return <span className="plus-icon">+</span> }
function Campaign({ title, text, count }: { title: string; text: string; count: string }) { return <div className="campaign"><Layers3 size={18}/><h4>{title}</h4><p>{text}</p><b>{count}</b><span>Scheduled · Q1</span></div> }

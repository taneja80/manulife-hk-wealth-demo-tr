'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Activity, BarChart3, ChevronDown, CircleHelp, LayoutDashboard, LogOut, MonitorPlay, Plus, RotateCcw, ScanSearch, ShieldCheck, Sparkles, Users, X } from 'lucide-react'
import { COHORTS, COHORT_LABELS } from '@/lib/types'
import { COHORT_ORDER } from '@/lib/format'
import { refreshClients, resetLocalDemo, selectPersona, setFallbackMode, useDemoState } from '@/lib/demo-state'
import { getActiveCase } from '@/lib/active-case'
import { queueClientSectionOpen, type AdvisorOpenSection } from '@/lib/open-client-section'
import { ManulifeLogo } from './manulife-logo'
import { LanguageAndA11yControls, useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'
import { AdvisorCopilotDrawer } from '@/components/one-manulife/AdvisorCopilotDrawer'
import { AdvisorNotificationsPopover } from '@/components/one-manulife/AdvisorNotificationsPopover'
import { AdvisorSettingsPopover } from '@/components/one-manulife/AdvisorSettingsPopover'
import { Scene12ImpactModal } from '@/components/one-manulife/Scene12ImpactModal'
import { SupportCentreModal } from '@/components/one-manulife/SupportCentreModal'

const ADVISOR_HASH_VIEWS = new Set(['#knowledge', '#cases', '#activity', '#policy-xray', '#protection-review'])

export function AppShell({
  children,
  selectedId,
  embed = null,
}: {
  children: React.ReactNode
  selectedId?: string
  embed?: 'mobile' | 'stage' | null
}) {
  const path = usePathname()
  const router = useRouter()
  const demo = useDemoState()
  const { copy } = useHkLocale()
  const [modal, setModal] = useState(false)
  const [name, setName] = useState('')
  const [age, setAge] = useState('45')
  const [cohort, setCohort] = useState<string>(COHORTS[1])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [copilotOpen, setCopilotOpen] = useState(false)
  const [impactOpen, setImpactOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [hash, setHash] = useState('')
  const coBrowse = path.includes('co-browse')
  const clientPortal = path === '/client'
  const routeId = path.match(/clients\/([^/]+)/)?.[1]
  const currentId = routeId || selectedId || demo.selected
  const current = demo.clients.find((client) => client.id === currentId || client.slug === currentId)
  const navId = current?.id || currentId || 'kenneth-wong'
  const activeCase = getActiveCase(current)
  const embedMobile = embed === 'mobile'
  const embedStage = embed === 'stage'
  const hideChrome = embedMobile || embedStage
  const showAdvisorCopilot = !coBrowse && !clientPortal && !embedMobile
  const nav = [
    { id: 'today', label: copy.navAdvisor.today, icon: LayoutDashboard, href: '/advisor' },
    { id: 'clients', label: copy.navAdvisor.clients, icon: Users, href: `/advisor/clients/${navId}` },
    { id: 'knowledge', label: copy.navAdvisor.knowledge, icon: BarChart3, href: '/advisor#knowledge' },
    { id: 'cases', label: copy.navAdvisor.cases, icon: Activity, href: '/advisor#cases' },
  ]
  const toolNav = [
    { id: 'policy-xray', label: copy.navAdvisor.policyXray, icon: ScanSearch },
    { id: 'protection', label: copy.navAdvisor.protectionReview, icon: ShieldCheck },
    { id: 'client-portal', label: copy.navAdvisor.clientPortal, icon: BarChart3 },
  ] as const
  // Hide the white AppShell chrome only on /advisor Today (compact header lives in AdvisorDashboard).
  // Keep it when a clientId query forces AdvisorHost into workspace mode (demo-stage embeds).
  const hideAdvisorChromeHeader = !clientPortal && !coBrowse && path === '/advisor' && !selectedId

  function isNavActive(id: string) {
    if (id === 'today') return path === '/advisor' && !ADVISOR_HASH_VIEWS.has(hash)
    if (id === 'clients') {
      return path.includes('/clients/') && !path.includes('co-browse')
    }
    if (id === 'knowledge') return path === '/advisor' && hash === '#knowledge'
    if (id === 'cases') return path === '/advisor' && (hash === '#cases' || hash === '#activity')
    if (id === 'policy-xray') return path === '/advisor' && hash === '#policy-xray'
    if (id === 'protection') return path === '/advisor' && hash === '#protection-review'
    if (id === 'client-portal') return clientPortal
    return false
  }

  function syncAdvisorHash(nextHash: string) {
    if (path === '/advisor') {
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash.replace(/^#/, '')
      } else {
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      }
      setHash(nextHash)
      return
    }
    router.push(`/advisor${nextHash}`)
    setHash(nextHash)
  }

  function openTool(id: (typeof toolNav)[number]['id']) {
    if (id === 'client-portal') {
      router.push(`/client?clientId=${encodeURIComponent(navId)}`)
      return
    }
    const nextHash = id === 'policy-xray' ? '#policy-xray' : '#protection-review'
    syncAdvisorHash(nextHash)
  }

  async function signOut() {
    try {
      await fetch('/api/auth', { method: 'DELETE' })
    } catch {
      // still redirect to login so the demo gate reappears
    }
    router.push('/login')
    router.refresh()
  }

  function openClientFromAlert(clientId: string, section: AdvisorOpenSection) {
    selectPersona(clientId)
    queueClientSectionOpen(clientId, section)
    router.push(`/advisor/clients/${clientId}`)
  }

  useEffect(() => {
    const surface = clientPortal ? 'client' : coBrowse ? 'co_browse' : 'advisor'
    void refreshClients(surface)
  }, [clientPortal, coBrowse])

  useEffect(() => {
    const syncHash = () => setHash(typeof window !== 'undefined' ? window.location.hash : '')
    syncHash()
    window.addEventListener('hashchange', syncHash)
    return () => window.removeEventListener('hashchange', syncHash)
  }, [path])

  useEffect(() => {
    const openCopilot = () => setCopilotOpen(true)
    window.addEventListener('one-manulife:open-copilot', openCopilot)
    return () => window.removeEventListener('one-manulife:open-copilot', openCopilot)
  }, [])

  async function createClient() {
    if (!name.trim()) return
    setBusy(true)
    setNotice('')
    const response = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: name.trim(), age: Number(age) || 45, cohort }),
    })
    const payload = await response.json()
    setBusy(false)
    if (!response.ok) {
      setNotice(payload.error || 'The client was not saved.')
      return
    }
    setName('')
    setNotice(`${payload.client.full_name} is on the live book.`)
    await refreshClients()
    selectPersona(payload.client.id)
    setModal(false)
    router.push(`/advisor/clients/${payload.client.id}`)
  }

  async function reset() {
    setBusy(true)
    await fetch('/api/clients/reset', { method: 'POST' })
    resetLocalDemo()
    await refreshClients()
    setBusy(false)
    router.push('/advisor')
    router.refresh()
  }

  return <div className={`app-frame${embedMobile ? ' embed-mobile' : ''}${embedStage ? ' embed-stage' : ''}`}>
    {!hideChrome && (
      <div className="demo-bar">
        <div className="demo-label"><span className="demo-dot" /> EXECUTIVE DEMO</div>
        <div className="surface-switcher" aria-label="Surface navigation">
          <Link className={!coBrowse && !clientPortal ? 'selected' : ''} href="/advisor">Advisor Workbench</Link>
          <Link className={coBrowse ? 'selected' : ''} href={`/advisor/clients/${navId}/co-browse`}>Presentation Mode</Link>
          <Link className={clientPortal ? 'selected' : ''} href={`/client?clientId=${navId}`}>Client 360° Portal</Link>
          <Link href="/demo-stage" className="inline-flex items-center gap-1">
            <MonitorPlay size={12} /> Split-Screen Stage
          </Link>
        </div>
        <div className="demo-controls">
          <label className="persona-select"><span className="sr-only">Select demo persona</span>
            <select value={current?.id || ''} onChange={(event) => {
              selectPersona(event.target.value)
              router.push(clientPortal ? `/client?clientId=${event.target.value}` : `/advisor/clients/${event.target.value}${coBrowse ? '/co-browse' : ''}`)
            }}>
              {demo.clients.length === 0 && <option value="">Loading personas</option>}
              {COHORT_ORDER.map((label) => {
                const group = demo.clients.filter((client) => client.cohort_label === label)
                if (group.length === 0) return null
                return <optgroup key={label} label={label}>{group.map((client) => <option key={client.id} value={client.id}>{client.full_name} ({client.age_label})</option>)}</optgroup>
              })}
            </select><ChevronDown size={13} /></label>
          <button onClick={() => { setNotice(''); setModal(true) }} className="demo-add"><Plus size={14} /> New Client</button>
          {!clientPortal && (
            <button type="button" className="demo-add" onClick={() => setImpactOpen(true)}>
              Scene 12: Impact
            </button>
          )}
          <button className="reset-button" onClick={reset} disabled={busy}><RotateCcw size={13} /> Reset Demo</button>
        </div>
      </div>
    )}
    <div className={`body-layout${embedStage ? ' embed-stage-body' : ''}${embedMobile ? ' embed-mobile-body' : ''}`}>
      {!coBrowse && !hideChrome && <aside className="sidebar">
        <Link href="/advisor" className="brand"><ManulifeLogo /><span className="brand-sub">WEALTH ADVISORY</span></Link>
        <div className="rail-label">WORKSPACE</div>
        <nav className="rail-nav">{nav.map((item) => <Link key={item.id} href={item.href} className={isNavActive(item.id) ? 'active' : ''} onClick={(event) => {
          // Same-route hash links do not fire hashchange; sync the advisor view explicitly.
          if (item.id === 'today' && path === '/advisor') {
            event.preventDefault()
            if (window.location.hash) {
              window.history.pushState(null, '', '/advisor')
              window.dispatchEvent(new HashChangeEvent('hashchange'))
            }
            setHash('')
            return
          }
          if (item.id === 'knowledge') {
            event.preventDefault()
            syncAdvisorHash('#knowledge')
            return
          }
          if (item.id === 'cases') {
            event.preventDefault()
            syncAdvisorHash('#cases')
          }
        }}><item.icon size={17} strokeWidth={1.7} />{item.label}</Link>)}</nav>
        <div className="rail-label rail-lower">ADVISORY TOOLS</div>
        <nav className="rail-nav">
          {toolNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={isNavActive(item.id) ? 'active' : ''}
              onClick={() => openTool(item.id)}
            >
              <item.icon size={17} strokeWidth={1.7} />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="rail-bottom">
          <button
            type="button"
            className="help-block w-full text-left cursor-pointer"
            onClick={() => setSupportOpen(true)}
          >
            <CircleHelp size={17}/>
            <div><b>Need help?</b><span>Visit the support centre</span></div>
          </button>
          <div className="advisor-profile">
            <div className="avatar avatar-small">AC</div>
            <div><b>Alex Cheung</b><span>Senior Wealth Advisor</span></div>
            <button type="button" aria-label="Sign out" onClick={() => { void signOut() }}>
              <LogOut size={15}/>
            </button>
          </div>
        </div>
      </aside>}
      <div className="main-column">
        {!coBrowse && !embedMobile && !hideAdvisorChromeHeader && (
          <header className={`app-header${embedStage ? ' embed-stage-header' : ''}`}>
            <div className="breadcrumb">{clientPortal ? 'Client Portal' : 'Advisor Workbench'} <span>/</span> <strong>{clientPortal ? 'Financial resilience' : 'Client workspace'}</strong></div>
            <div className="header-right">
              {!embedStage && <LanguageAndA11yControls />}
              {showAdvisorCopilot && (
                <button
                  type="button"
                  className={path.includes('/clients/') ? 'navy-button' : 'primary-button'}
                  style={
                    path.includes('/clients/')
                      ? { background: '#282B3E', color: '#fff', border: 'none' }
                      : undefined
                  }
                  onClick={() => setCopilotOpen(true)}
                >
                  <Sparkles size={15}/> {copy.navAdvisor.copilot}
                </button>
              )}
              {!clientPortal && (
                <AdvisorNotificationsPopover
                  clients={demo.clients.map((client) => ({ id: client.id, full_name: client.full_name }))}
                  onSelectAlert={openClientFromAlert}
                />
              )}
              {!embedStage && !clientPortal && (
                <AdvisorSettingsPopover
                  failSafeMode={demo.fallbackMode}
                  onToggleFailSafeMode={setFallbackMode}
                  onResetDemo={reset}
                />
              )}
              {!embedStage && <div className="avatar avatar-header">AC</div>}
            </div>
          </header>
        )}
        {children}
      </div>
    </div>
    {showAdvisorCopilot && (
      <AdvisorCopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        clientId={current?.id || demo.selected || demo.clients[0]?.id || ''}
        clientName={current?.full_name || demo.clients.find((c) => c.id === demo.selected)?.full_name || demo.clients[0]?.full_name || 'Selected Client'}
        caseId={activeCase?.id || null}
        failSafeMode={demo.fallbackMode}
      />
    )}
    {!hideChrome && (
      <Scene12ImpactModal open={impactOpen} onClose={() => setImpactOpen(false)} />
    )}
    <SupportCentreModal open={supportOpen} onClose={() => setSupportOpen(false)} />
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-client-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><h2 id="new-client-title">Add a new client</h2><button onClick={() => setModal(false)} aria-label="Close"><X size={20}/></button></div><p>This saves a live client with is_seed_data turned off. Reset Demo removes it.</p><label htmlFor="client-name">Client name</label><input id="client-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter full name"/><label htmlFor="client-age">Age</label><input id="client-age" value={age} onChange={(event) => setAge(event.target.value)} inputMode="numeric"/><label htmlFor="client-cohort">Client cohort</label><select id="client-cohort" className="demo-field" value={cohort} onChange={(event) => setCohort(event.target.value)}>{COHORTS.map((item) => <option key={item} value={item}>{COHORT_LABELS[item]}</option>)}</select><button className="primary-button" onClick={createClient} disabled={busy || !name.trim()}>Create live client</button>{notice && <p className="success-note">{notice}</p>}</div></div>}
  </div>
}

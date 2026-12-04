'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Activity, BarChart3, Bell, ChevronDown, CircleHelp, Clock3, LayoutDashboard, LogOut, Plus, RotateCcw, Settings, ShieldCheck, Users, X } from 'lucide-react'
import { COHORTS, COHORT_LABELS } from '@/lib/types'
import { COHORT_ORDER } from '@/lib/format'
import { refreshClients, resetLocalDemo, selectPersona, setFallbackMode, useDemoState } from '@/lib/demo-state'
import { ManulifeLogo } from './manulife-logo'

export function AppShell({ children, selectedId }: { children: React.ReactNode; selectedId?: string }) {
  const path = usePathname()
  const router = useRouter()
  const demo = useDemoState()
  const [modal, setModal] = useState(false)
  const [name, setName] = useState('')
  const [age, setAge] = useState('45')
  const [cohort, setCohort] = useState<string>(COHORTS[1])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const coBrowse = path.includes('co-browse')
  const clientPortal = path === '/client'
  const routeId = path.match(/clients\/([^/]+)/)?.[1]
  const currentId = routeId || selectedId || demo.selected
  const current = demo.clients.find((client) => client.id === currentId || client.slug === currentId)
  const navId = current?.id || currentId || 'kenneth-wong'
  const nav = [
    { label: 'Overview', icon: LayoutDashboard, href: '/advisor' },
    { label: 'Clients', icon: Users, href: `/advisor/clients/${navId}` },
    { label: 'Insights', icon: BarChart3, href: '/advisor#insights' },
    { label: 'Activity', icon: Activity, href: '/advisor#activity' },
  ]

  useEffect(() => {
    const surface = clientPortal ? 'client' : coBrowse ? 'co_browse' : 'advisor'
    void refreshClients(surface)
  }, [clientPortal, coBrowse])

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

  return <div className="app-frame">
    <div className="demo-bar">
      <div className="demo-label"><span className="demo-dot" /> EXECUTIVE DEMO</div>
      <div className="surface-switcher" aria-label="Surface navigation">
        <Link className={!coBrowse && !clientPortal ? 'selected' : ''} href="/advisor">Advisor Workbench</Link>
        <Link className={coBrowse ? 'selected' : ''} href={`/advisor/clients/${navId}/co-browse`}>F2F Co-Browse</Link>
        <Link className={clientPortal ? 'selected' : ''} href={`/client?persona=${navId}`}>Client 360° Portal</Link>
      </div>
      <div className="demo-controls">
        <label className="persona-select"><span className="sr-only">Select demo persona</span>
          <select value={current?.id || ''} onChange={(event) => {
            selectPersona(event.target.value)
            router.push(clientPortal ? `/client?persona=${event.target.value}` : `/advisor/clients/${event.target.value}${coBrowse ? '/co-browse' : ''}`)
          }}>
            {demo.clients.length === 0 && <option value="">Loading personas</option>}
            {COHORT_ORDER.map((label) => {
              const group = demo.clients.filter((client) => client.cohort_label === label)
              if (group.length === 0) return null
              return <optgroup key={label} label={label}>{group.map((client) => <option key={client.id} value={client.id}>{client.full_name} ({client.age_label})</option>)}</optgroup>
            })}
          </select><ChevronDown size={13} /></label>
        <button onClick={() => { setNotice(''); setModal(true) }} className="demo-add"><Plus size={14} /> New Client</button>
        <button type="button" className={`mode-pill${demo.fallbackMode ? '' : ' live'}`} aria-pressed={demo.fallbackMode} onClick={() => setFallbackMode(!demo.fallbackMode)}>
          <span /> {demo.fallbackMode ? 'Fail-Safe Mode' : 'Live Vertex AI'}
        </button>
        <button className="reset-button" onClick={reset} disabled={busy}><RotateCcw size={13} /> Reset Demo</button>
      </div>
    </div>
    <div className="body-layout">
      {!coBrowse && <aside className="sidebar">
        <Link href="/advisor" className="brand"><ManulifeLogo /><span className="brand-sub">WEALTH ADVISORY</span></Link>
        <div className="rail-label">WORKSPACE</div>
        <nav className="rail-nav">{nav.map((item) => <Link key={item.label} href={item.href} className={(item.label === 'Overview' && path === '/advisor') || (item.label === 'Clients' && path.includes('/clients/')) ? 'active' : ''}><item.icon size={17} strokeWidth={1.7} />{item.label}</Link>)}</nav>
        <div className="rail-label rail-lower">ADVISORY TOOLS</div>
        <nav className="rail-nav"><Link href={`/advisor/clients/${navId}`}><ShieldCheck size={17} strokeWidth={1.7} />Protection review</Link><Link href={`/client?persona=${navId}`}><BarChart3 size={17} strokeWidth={1.7} />Client portal</Link></nav>
        <div className="rail-bottom"><div className="help-block"><CircleHelp size={17}/><div><b>Need help?</b><span>Visit the support centre</span></div></div><div className="advisor-profile"><div className="avatar avatar-small">AC</div><div><b>Alex Cheung</b><span>Senior Wealth Advisor</span></div><LogOut size={15}/></div></div>
      </aside>}
      <div className="main-column">
        {!coBrowse && <header className="app-header"><div className="breadcrumb">{clientPortal ? 'Client Portal' : 'Advisor Workbench'} <span>/</span> <strong>{clientPortal ? 'Financial resilience' : path === '/advisor' ? 'Overview' : 'Client workspace'}</strong></div><div className="header-right"><span className="header-date"><Clock3 size={14}/> Illustrative demo snapshot</span><button aria-label="Notifications" className="icon-button"><Bell size={18}/><i /></button><button aria-label="Settings" className="icon-button"><Settings size={18}/></button><div className="avatar avatar-header">AC</div></div></header>}
        {children}
      </div>
    </div>
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-client-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><h2 id="new-client-title">Add a new client</h2><button onClick={() => setModal(false)} aria-label="Close"><X size={20}/></button></div><p>This saves a live client with is_seed_data turned off. Reset Demo removes it.</p><label htmlFor="client-name">Client name</label><input id="client-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter full name"/><label htmlFor="client-age">Age</label><input id="client-age" value={age} onChange={(event) => setAge(event.target.value)} inputMode="numeric"/><label htmlFor="client-cohort">Cohort</label><select id="client-cohort" className="demo-field" value={cohort} onChange={(event) => setCohort(event.target.value)}>{COHORTS.map((item) => <option key={item} value={item}>{COHORT_LABELS[item]}</option>)}</select><button className="primary-button" onClick={createClient} disabled={busy || !name.trim()}>Create live client</button>{notice && <p className="success-note">{notice}</p>}</div></div>}
  </div>
}

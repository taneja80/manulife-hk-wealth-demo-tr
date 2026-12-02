"use client"

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { Activity, BarChart3, Bell, ChevronDown, CircleHelp, Clock3, LayoutDashboard, LogOut, Plus, RotateCcw, Settings, ShieldCheck, Users, X } from 'lucide-react'
import { clients, cohorts } from '@/lib/demo-data'
import { resetDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { ManulifeLogo } from './manulife-logo'

export function AppShell({ children, selectedId }: { children: React.ReactNode; selectedId?: string }) {
  const path = usePathname()
  const router = useRouter()
  const [modal, setModal] = useState(false)
  const [name, setName] = useState('')
  const [created, setCreated] = useState('')
  const coBrowse = path.includes('co-browse')
  const client = path === '/client'
  const demo = useDemoState()
  const currentId = path.match(/clients\/([^/]+)/)?.[1] || selectedId || demo.selected
  const nav = [
    { label: 'Overview', icon: LayoutDashboard, href: '/advisor' },
    { label: 'Clients', icon: Users, href: `/advisor/clients/${currentId}` },
    { label: 'Insights', icon: BarChart3, href: '/advisor#insights' },
    { label: 'Activity', icon: Activity, href: '/advisor#activity' },
  ]
  return <div className="app-frame">
    <div className="demo-bar">
      <div className="demo-label"><span className="demo-dot" /> EXECUTIVE DEMO</div>
      <div className="surface-switcher" aria-label="Surface navigation">
        <Link className={!coBrowse && !client ? 'selected' : ''} href="/advisor">Advisor Workbench</Link>
        <Link className={coBrowse ? 'selected' : ''} href={`/advisor/clients/${currentId}/co-browse`}>F2F Co-Browse</Link>
        <Link className={client ? 'selected' : ''} href={`/client?persona=${currentId}`}>Client 360° Portal</Link>
      </div>
      <div className="demo-controls">
        <label className="persona-select"><span className="sr-only">Select demo persona</span><select value={clients.some(c => c.id === currentId) ? currentId : 'kenneth-wong'} onChange={e => { selectPersona(e.target.value); router.push(client ? `/client?persona=${e.target.value}` : `/advisor/clients/${e.target.value}${coBrowse ? '/co-browse' : ''}`) }}>{cohorts.map(cohort => <optgroup key={cohort} label={cohort}>{clients.filter(c => c.segment === cohort).map(c => <option key={c.id} value={c.id}>{c.name}{c.id === 'raymond-michelle-chan' ? ' (44/42)' : c.id === 'jason-sarah-lam' ? ' (34/33)' : ` (${c.age})`}</option>)}</optgroup>)}</select><ChevronDown size={13} /></label>
        <button onClick={() => setModal(true)} className="demo-add"><Plus size={14} /> New Client</button>
        <span className="mode-pill"><span /> Fail-Safe Mode</span>
        <button className="reset-button" onClick={() => { resetDemo(); router.push('/advisor'); router.refresh() }}><RotateCcw size={13} /> Reset Demo</button>
      </div>
    </div>
    <div className="body-layout">
      {!coBrowse && <aside className="sidebar">
        <Link href="/advisor" className="brand"><ManulifeLogo /><span className="brand-sub">WEALTH ADVISORY</span></Link>
        <div className="rail-label">WORKSPACE</div>
        <nav className="rail-nav">{nav.map(item => <Link key={item.label} href={item.href} className={(item.label === 'Overview' && path === '/advisor') || (item.label === 'Clients' && path.includes('/clients/')) ? 'active' : ''}><item.icon size={17} strokeWidth={1.7} />{item.label}</Link>)}</nav>
        <div className="rail-label rail-lower">ADVISORY TOOLS</div>
        <nav className="rail-nav"><Link href={`/advisor/clients/${currentId}`}><ShieldCheck size={17} strokeWidth={1.7} />Protection review</Link><Link href={`/client?persona=${currentId}`}><BarChart3 size={17} strokeWidth={1.7} />Client portal</Link></nav>
        <div className="rail-bottom"><div className="help-block"><CircleHelp size={17}/><div><b>Need help?</b><span>Visit the support centre</span></div></div><div className="advisor-profile"><div className="avatar avatar-small">AC</div><div><b>Alex Cheung</b><span>Senior Wealth Advisor</span></div><LogOut size={15}/></div></div>
      </aside>}
      <div className="main-column">
        {!coBrowse && <header className="app-header"><div className="breadcrumb">{client ? 'Client Portal' : 'Advisor Workbench'} <span>/</span> <strong>{client ? 'Financial resilience' : path === '/advisor' ? 'Overview' : 'Client workspace'}</strong></div><div className="header-right"><span className="header-date"><Clock3 size={14}/> Illustrative demo snapshot</span><button aria-label="Notifications" className="icon-button"><Bell size={18}/><i /></button><button aria-label="Settings" className="icon-button"><Settings size={18}/></button><div className="avatar avatar-header">AC</div></div></header>}
        {children}
      </div>
    </div>
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-client-title" onClick={e => e.stopPropagation()}><div className="modal-head"><h2 id="new-client-title">Add a new client</h2><button onClick={() => setModal(false)} aria-label="Close"><X size={20}/></button></div><p>This demo does not save client records. Enter a name to preview the workflow.</p><label htmlFor="client-name">Client name</label><input id="client-name" value={name} onChange={e => setName(e.target.value)} placeholder="Enter full name"/><button className="primary-button" onClick={() => { if (name.trim()) { setCreated(name.trim()); setName('') } }}>Create demo client</button>{created && <p className="success-note">{created} is ready for a demo conversation. No record was saved.</p>}</div></div>}
  </div>
}

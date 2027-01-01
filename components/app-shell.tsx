'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, BarChart3, BookOpen, ChevronDown, CircleHelp, LayoutDashboard, LogOut, MonitorPlay, Plus, RotateCcw, Users, X } from 'lucide-react'
import { COHORTS, COHORT_LABELS, type Cohort } from '@/lib/types'
import { COHORT_ORDER } from '@/lib/format'
import { refreshClients, resetLocalDemo, selectPersona, setFallbackMode, useDemoState } from '@/lib/demo-state'
import { getActiveCase } from '@/lib/active-case'
import { queueClientSectionOpen, type AdvisorOpenSection } from '@/lib/open-client-section'
import { broadcastOneManulifeSync } from '@/lib/types/one-manulife'
import { ManulifeLogo } from './manulife-logo'
import { LanguageAndA11yControls, useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'
import { AdvisorCopilotDrawer } from '@/components/one-manulife/AdvisorCopilotDrawer'
import { AdvisorNotificationsPopover } from '@/components/one-manulife/AdvisorNotificationsPopover'
import { AdvisorSettingsPopover } from '@/components/one-manulife/AdvisorSettingsPopover'
import { SupportCentreModal } from '@/components/one-manulife/SupportCentreModal'

const ADVISOR_HASH_VIEWS = new Set(['#knowledge', '#cases', '#activity', '#policy-xray', '#protection-review'])
const PRESENTER_ROSTER_KEY = 'one-manulife:presenter-roster'

interface PresenterRosterEntry {
  id: string
  full_name: string
  cohort: string
}

function readPresenterRoster(): PresenterRosterEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(PRESENTER_ROSTER_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is PresenterRosterEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as PresenterRosterEntry).id === 'string' &&
        typeof (item as PresenterRosterEntry).full_name === 'string' &&
        typeof (item as PresenterRosterEntry).cohort === 'string',
    )
  } catch {
    return []
  }
}

function clearPresenterRoster() {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(PRESENTER_ROSTER_KEY)
  } catch {
    // ignore storage errors
  }
}

interface AuthSessionState {
  loaded: boolean
  role: 'advisor' | 'client' | null
  clientId: string | null
  canSwitchSurface: boolean
  localBypass: boolean
}

function getInitials(fullName?: string): string {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'CL'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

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
  const [noticeIsError, setNoticeIsError] = useState(false)
  const [demoBarNotice, setDemoBarNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [copilotOpen, setCopilotOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [hash, setHash] = useState('')
  const [authState, setAuthState] = useState<AuthSessionState>({
    loaded: false,
    role: null,
    clientId: null,
    canSwitchSurface: false,
    localBypass: false,
  })
  const [cachedRoster, setCachedRoster] = useState<PresenterRosterEntry[]>([])
  const reconcileKeyRef = useRef<string | null>(null)
  const surfaceSwitchRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  const coBrowse = path.includes('co-browse')
  const clientPortal = path === '/client'
  const routeId = path.match(/clients\/([^/]+)/)?.[1]
  const currentId = routeId || selectedId || demo.selected
  const current = demo.clients.find((client) => client.id === currentId || client.slug === currentId)
  const defaultClientId =
    demo.clients.find((client) => client.full_name === 'Kelvin Wong')?.id || 'kelvin-wong'
  const navId = current?.id || currentId || defaultClientId
  const explicitClient = selectedId
    ? demo.clients.find((client) => client.id === selectedId || client.slug === selectedId)
    : undefined
  const clientPerson =
    explicitClient ||
    demo.clients.find((client) => client.full_name === 'Kelvin Wong') ||
    demo.clients.find((client) => client.slug === 'chloe-tam') ||
    current ||
    demo.clients[0]
  const clientDisplayName = clientPerson?.full_name || 'My Account'
  const clientInitials = getInitials(clientPerson?.full_name)
  const activeCase = getActiveCase(current)
  const embedMobile = embed === 'mobile'
  const embedStage = embed === 'stage'
  const hideChrome = embedMobile || embedStage
  const isDirectClient =
    authState.loaded &&
    !authState.canSwitchSurface &&
    !authState.localBypass &&
    authState.role === 'client'
  const hideDemoBar =
    hideChrome ||
    coBrowse ||
    isDirectClient ||
    (clientPortal && !authState.canSwitchSurface && !authState.localBypass)
  const hideSidebar = coBrowse || hideChrome || clientPortal
  const showAdvisorCopilot = !coBrowse && !clientPortal && !embedMobile
  const nav = [
    { id: 'today', label: copy.navAdvisor.today, icon: LayoutDashboard, href: '/advisor' },
    { id: 'clients', label: copy.navAdvisor.clients, icon: Users, href: `/advisor/clients/${navId}` },
    { id: 'actions', label: copy.navAdvisor.actions, icon: Activity, href: '/advisor#cases' },
    { id: 'library', label: copy.navAdvisor.library, icon: BarChart3, href: '/advisor#knowledge' },
  ]
  // Hide the white AppShell chrome only on /advisor Today (compact header lives in AdvisorDashboard).
  // Keep it when a clientId query forces AdvisorHost into workspace mode (demo-stage embeds).
  const hideAdvisorChromeHeader = !clientPortal && !coBrowse && path === '/advisor' && !selectedId

  function isNavActive(id: string) {
    if (id === 'today') return path === '/advisor' && !ADVISOR_HASH_VIEWS.has(hash)
    if (id === 'clients') {
      return path.includes('/clients/') && !path.includes('co-browse')
    }
    if (id === 'library') return path === '/advisor' && hash === '#knowledge'
    if (id === 'actions') {
      return (
        path === '/advisor' &&
        (hash === '#cases' ||
          hash === '#activity' ||
          hash === '#policy-xray' ||
          hash === '#protection-review')
      )
    }
    return false
  }

  function syncAdvisorHash(nextHash: string) {
    if (path === '/advisor') {
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', `/advisor${nextHash}`)
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      } else {
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      }
      setHash(nextHash)
      return
    }
    router.push(`/advisor${nextHash}`)
    setHash(nextHash)
  }

  async function signOut() {
    clearPresenterRoster()
    setCachedRoster([])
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
    let active = true
    async function loadAuth() {
      try {
        const response = await fetch('/api/auth', { cache: 'no-store' })
        if (!response.ok) {
          if (active) setAuthState((prev) => ({ ...prev, loaded: true }))
          return
        }
        const data = (await response.json()) as {
          role?: 'advisor' | 'client' | null
          clientId?: string | null
          canSwitchSurface?: boolean
          localBypass?: boolean
        }
        if (!active) return
        setAuthState({
          loaded: true,
          role: data.role === 'advisor' || data.role === 'client' ? data.role : null,
          clientId: typeof data.clientId === 'string' ? data.clientId : null,
          canSwitchSurface: Boolean(data.canSwitchSurface),
          localBypass: Boolean(data.localBypass),
        })
      } catch {
        if (!active) return
        setAuthState((prev) => ({ ...prev, loaded: true }))
      }
    }
    void loadAuth()
    return () => {
      active = false
    }
  }, [])

  const clientRefreshId = clientPortal ? selectedId : undefined

  useEffect(() => {
    const surface = clientPortal ? 'client' : coBrowse ? 'co_browse' : 'advisor'
    void refreshClients(surface)
  }, [clientPortal, coBrowse, clientRefreshId])

  useEffect(() => {
    const canCache = authState.canSwitchSurface || authState.localBypass
    if (!canCache) {
      if (authState.loaded) {
        clearPresenterRoster()
        setCachedRoster([])
      }
      return
    }
    if (demo.clients.length > 1) {
      const roster: PresenterRosterEntry[] = demo.clients.map((client) => ({
        id: client.id,
        full_name: client.full_name,
        cohort: client.cohort,
      }))
      try {
        window.sessionStorage.setItem(PRESENTER_ROSTER_KEY, JSON.stringify(roster))
      } catch {
        // ignore storage errors
      }
      setCachedRoster(roster)
      return
    }
    setCachedRoster(readPresenterRoster())
  }, [authState.canSwitchSurface, authState.localBypass, authState.loaded, demo.clients])

  useEffect(() => {
    const syncHash = () => setHash(typeof window !== 'undefined' ? window.location.hash : '')
    syncHash()
    window.addEventListener('hashchange', syncHash)
    return () => window.removeEventListener('hashchange', syncHash)
  }, [path])

  useEffect(() => {
    const openCopilot = () => setCopilotOpen(true)
    const closeCopilot = () => setCopilotOpen(false)
    const openSupport = () => setSupportOpen(true)
    window.addEventListener('one-manulife:open-copilot', openCopilot)
    window.addEventListener('one-manulife:close-copilot', closeCopilot)
    window.addEventListener('one-manulife:open-support', openSupport)
    return () => {
      window.removeEventListener('one-manulife:open-copilot', openCopilot)
      window.removeEventListener('one-manulife:close-copilot', closeCopilot)
      window.removeEventListener('one-manulife:open-support', openSupport)
    }
  }, [])

  useEffect(() => {
    if (!modal) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modal])

  const notifClients = useMemo(
    () => demo.clients.map((client) => ({ id: client.id, full_name: client.full_name })),
    [demo.clients],
  )

  const patchAuthRole = useCallback(async (role: 'advisor' | 'client', clientId?: string): Promise<boolean> => {
    setDemoBarNotice('')
    try {
      const response = await fetch('/api/auth', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(role === 'client' ? { role, clientId } : { role }),
      })
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          clearPresenterRoster()
          setCachedRoster([])
          setAuthState((prev) => ({ ...prev, canSwitchSurface: false }))
        }
        setDemoBarNotice('Unable to switch session view. Please try again.')
        return false
      }
      setAuthState((prev) => ({
        ...prev,
        role,
        clientId: role === 'client' ? (clientId ?? prev.clientId) : null,
      }))
      return true
    } catch {
      setDemoBarNotice('Unable to reach session switcher. Please try again.')
      return false
    }
  }, [])

  useEffect(() => {
    surfaceSwitchRef.current = false
  }, [path])

  useEffect(() => {
    if (hideChrome || !authState.loaded || !authState.canSwitchSurface || authState.localBypass) {
      return
    }
    // A presenter surface switch updates the session before the route changes.
    // Do not let the page being left write the previous role back over that switch.
    if (surfaceSwitchRef.current) {
      return
    }

    if (!clientPortal) {
      if (authState.role !== 'client') {
        reconcileKeyRef.current = null
        return
      }
      const desiredKey = 'advisor:'
      if (reconcileKeyRef.current === desiredKey) return
      reconcileKeyRef.current = desiredKey
      void (async () => {
        const ok = await patchAuthRole('advisor')
        if (ok && mountedRef.current) {
          await refreshClients('advisor')
        }
      })()
      return
    }

    const targetClientId = selectedId || defaultClientId
    if (authState.role === 'client') {
      if (!selectedId) {
        reconcileKeyRef.current = null
        return
      }
      const normalizedTarget = selectedId.toLowerCase()
      const normalizedAuth = authState.clientId?.toLowerCase() || ''
      const sameClient =
        Boolean(normalizedAuth) &&
        (normalizedAuth === normalizedTarget ||
          demo.clients.some(
            (client) =>
              (client.id.toLowerCase() === normalizedTarget ||
                client.slug?.toLowerCase() === normalizedTarget) &&
              (client.id.toLowerCase() === normalizedAuth ||
                client.slug?.toLowerCase() === normalizedAuth),
          ))
      if (sameClient) {
        reconcileKeyRef.current = null
        return
      }
      if (!demo.loaded) {
        return
      }
    }

    const desiredKey = `client:${targetClientId}`
    if (reconcileKeyRef.current === desiredKey) return
    reconcileKeyRef.current = desiredKey
    void (async () => {
      const ok = await patchAuthRole('client', targetClientId)
      if (ok && mountedRef.current) {
        await refreshClients('client')
        broadcastOneManulifeSync({ type: 'CLIENT_REFRESH', clientId: targetClientId })
      }
    })()
  }, [
    hideChrome,
    authState.loaded,
    authState.canSwitchSurface,
    authState.localBypass,
    authState.role,
    authState.clientId,
    clientPortal,
    selectedId,
    navId,
    demo.clients,
    demo.loaded,
    patchAuthRole,
  ])

  async function handleSurfaceSwitch(
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    targetRole: 'advisor' | 'client',
    targetClientId?: string,
  ) {
    if (!authState.canSwitchSurface || authState.localBypass) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    surfaceSwitchRef.current = true
    const ok = await patchAuthRole(targetRole, targetClientId)
    if (!ok) {
      surfaceSwitchRef.current = false
      return
    }
    const targetPath = new URL(href, window.location.origin).pathname
    if (targetPath === path) {
      surfaceSwitchRef.current = false
    }
    router.push(href)
    router.refresh()
  }

  async function handlePersonaChange(nextId: string) {
    if (!nextId) return
    setDemoBarNotice('')
    selectPersona(nextId)
    if (path === '/advisor' && !selectedId) {
      return
    }
    if (clientPortal) {
      if (authState.canSwitchSurface && !authState.localBypass) {
        const ok = await patchAuthRole('client', nextId)
        if (!ok) return
      }
      await refreshClients('client')
      router.push(`/client?clientId=${nextId}`)
      router.refresh()
      return
    }
    router.push(`/advisor/clients/${nextId}${coBrowse ? '/co-browse' : ''}`)
  }

  async function createClient() {
    if (!name.trim()) return
    setBusy(true)
    setNotice('')
    setNoticeIsError(false)
    try {
      if (authState.canSwitchSurface && !authState.localBypass && authState.role === 'client') {
        const switched = await patchAuthRole('advisor')
        if (!switched) {
          setNoticeIsError(true)
          setNotice('Unable to switch to advisor view to add a client. Please try again.')
          return
        }
      }
      const response = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: name.trim(), age: Number(age) || 45, cohort }),
      })
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string
        client?: { id: string; full_name: string }
      }
      if (!response.ok || !payload.client) {
        setNoticeIsError(true)
        setNotice(payload.error || 'The client could not be saved. Please try again.')
        return
      }
      setName('')
      setNoticeIsError(false)
      setNotice(`${payload.client.full_name} has been added to your book.`)
      await refreshClients('advisor')
      selectPersona(payload.client.id)
      setModal(false)
      router.push(`/advisor/clients/${payload.client.id}`)
    } catch {
      setNoticeIsError(true)
      setNotice('Unable to save the client right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    setBusy(true)
    setDemoBarNotice('')
    try {
      if (authState.canSwitchSurface && !authState.localBypass && authState.role === 'client') {
        const switched = await patchAuthRole('advisor')
        if (!switched) return
      }
      const response = await fetch('/api/clients/reset', { method: 'POST' })
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        setDemoBarNotice(payload.error || 'Unable to reset the book right now. Please try again.')
        return
      }
      resetLocalDemo()
      await refreshClients('advisor')
      router.push('/advisor')
      router.refresh()
    } catch {
      setDemoBarNotice('Unable to reset the book right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const useCachedRoster =
    clientPortal &&
    (authState.canSwitchSurface || authState.localBypass) &&
    cachedRoster.length > demo.clients.length
  const baseRoster = useCachedRoster
    ? cachedRoster.map((entry) => {
        const live = demo.clients.find((client) => client.id === entry.id)
        const label =
          live?.cohort_label ||
          (Object.prototype.hasOwnProperty.call(COHORT_LABELS, entry.cohort)
            ? COHORT_LABELS[entry.cohort as Cohort]
            : COHORT_LABELS.cross_sell)
        return {
          id: entry.id,
          full_name: entry.full_name,
          cohort_label: label,
          age_label: live?.age_label || '',
        }
      })
    : demo.clients.map((client) => ({
        id: client.id,
        full_name: client.full_name,
        cohort_label: client.cohort_label,
        age_label: client.age_label,
      }))
  const activePersona = current || (clientPortal ? clientPerson : undefined)
  const rosterOptions =
    activePersona && !baseRoster.some((entry) => entry.id === activePersona.id)
      ? [
          {
            id: activePersona.id,
            full_name: activePersona.full_name,
            cohort_label: activePersona.cohort_label,
            age_label: activePersona.age_label,
          },
          ...baseRoster,
        ]
      : baseRoster

  return <div className={`app-frame${embedMobile ? ' embed-mobile' : ''}${embedStage ? ' embed-stage' : ''}`}>
    {!hideDemoBar && (
      <div className="demo-bar">
        <div className="demo-label"><span className="demo-dot" /> Walkthrough</div>
        <div className="surface-switcher" aria-label="Surface navigation">
          <Link
            className={!coBrowse && !clientPortal ? 'selected' : ''}
            href="/advisor"
            onClick={(event) => { void handleSurfaceSwitch(event, '/advisor', 'advisor') }}
          >
            Advisor Workbench
          </Link>
          <Link
            className={coBrowse ? 'selected' : ''}
            href={`/advisor/clients/${navId}/co-browse`}
            onClick={(event) => { void handleSurfaceSwitch(event, `/advisor/clients/${navId}/co-browse`, 'advisor') }}
          >
            Presentation Mode
          </Link>
          <Link
            className={clientPortal ? 'selected' : ''}
            href={`/client?clientId=${navId}`}
            onClick={(event) => { void handleSurfaceSwitch(event, `/client?clientId=${navId}`, 'client', navId) }}
          >
            Client View
          </Link>
          <Link
            href="/demo-stage"
            className="inline-flex items-center gap-1"
            onClick={(event) => { void handleSurfaceSwitch(event, '/demo-stage', 'advisor') }}
          >
            <MonitorPlay size={12} /> Split-Screen Stage
          </Link>
        </div>
        <div className="demo-controls">
          <label className="persona-select"><span className="sr-only">Select persona</span>
            <select
              value={current?.id || (clientPortal ? clientPerson?.id || '' : '')}
              onChange={(event) => { void handlePersonaChange(event.target.value) }}
            >
              {rosterOptions.length === 0 && <option value="">Loading personas</option>}
              {COHORT_ORDER.map((label) => {
                const group = rosterOptions.filter((client) => client.cohort_label === label)
                if (group.length === 0) return null
                return (
                  <optgroup key={label} label={label}>
                    {group.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.age_label
                          ? `${client.full_name} (${client.age_label})`
                          : client.full_name}
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </select><ChevronDown size={13} /></label>
          <button onClick={() => { setName(''); setAge('45'); setCohort(COHORTS[1]); setNotice(''); setNoticeIsError(false); setModal(true) }} className="demo-add"><Plus size={14} /> New Client</button>
          <button className="reset-button" onClick={() => { void reset() }} disabled={busy}><RotateCcw size={13} /> Reset Demo</button>
        </div>
      </div>
    )}
    {demoBarNotice && !hideDemoBar && (
      <div
        role="alert"
        className="bg-[#FFF2F0] border-b border-[#F5C6C0] text-[#9E2A20] px-4 py-1.5 text-xs flex items-center justify-between gap-2"
      >
        <span>{demoBarNotice}</span>
        <button
          type="button"
          onClick={() => setDemoBarNotice('')}
          aria-label="Dismiss notice"
          className="text-[#9E2A20] hover:underline font-semibold cursor-pointer"
        >
          Dismiss
        </button>
      </div>
    )}
    <div className={`body-layout${embedStage ? ' embed-stage-body' : ''}${embedMobile ? ' embed-mobile-body' : ''}`}>
      {!hideSidebar && <aside className="sidebar">
        <Link href="/advisor" className="brand"><ManulifeLogo /><span className="brand-sub">WEALTH ADVISORY</span></Link>
        <div className="rail-label">WORKSPACE</div>
        <nav className="rail-nav">{nav.map((item) => <Link key={item.id} href={item.href} className={isNavActive(item.id) ? 'active' : ''} onClick={(event) => {
          // Same-route hash links do not fire hashchange; sync the advisor view explicitly.
          if (item.id === 'today' && path === '/advisor') {
            if (window.location.search) {
              return
            }
            event.preventDefault()
            if (window.location.hash) {
              window.history.pushState(null, '', '/advisor')
              window.dispatchEvent(new HashChangeEvent('hashchange'))
            }
            setHash('')
            return
          }
          if (item.id === 'library') {
            event.preventDefault()
            syncAdvisorHash('#knowledge')
            return
          }
          if (item.id === 'actions') {
            event.preventDefault()
            syncAdvisorHash('#cases')
          }
        }}><item.icon size={17} strokeWidth={1.7} />{item.label}</Link>)}</nav>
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
        {clientPortal && !embedMobile && (
          <header className="bg-white border-b border-[#E2E6EA] px-4 sm:px-7 py-2.5 min-h-[56px] flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href={`/client?clientId=${navId}`}
                className="cobrowse-brand inline-flex items-center shrink-0"
                aria-label="Manulife Client Home"
              >
                <ManulifeLogo />
              </Link>
              <span className="hidden sm:inline-block h-5 w-px bg-[#E2E6EA] shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2 min-w-0">
                <span className="avatar avatar-header shrink-0" aria-hidden="true">
                  {clientInitials}
                </span>
                <span className="text-xs font-semibold text-[#282B3E] truncate max-w-[140px] sm:max-w-none">
                  {clientDisplayName}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto">
              <LanguageAndA11yControls compact />
              <button
                type="button"
                onClick={() => setSupportOpen(true)}
                aria-label="Help and privacy information"
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded border border-[#E2E6EA] bg-white text-[#5B6172] hover:border-[#00A758] hover:text-[#282B3E] cursor-pointer"
              >
                <CircleHelp size={15} />
              </button>
              <button
                type="button"
                onClick={() => { void signOut() }}
                className="min-h-[34px] px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded border border-[#E2E6EA] bg-white text-xs font-semibold text-[#282B3E] hover:border-[#282B3E] cursor-pointer whitespace-nowrap"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </header>
        )}
        {!clientPortal && !coBrowse && !embedMobile && !hideAdvisorChromeHeader && (
          <header className={`app-header${embedStage ? ' embed-stage-header' : ''}`}>
            <div className="breadcrumb">
              Advisor Workbench <span>/</span>{' '}
              <strong>{path.includes('/clients/') ? (current?.full_name || 'Client File') : 'Client workspace'}</strong>
            </div>
            <div className="header-right">
              {!embedStage && <LanguageAndA11yControls />}
              {showAdvisorCopilot && (
                <button type="button" className="primary-button" onClick={() => setCopilotOpen(true)}>
                  <BookOpen size={15} /> {copy.navAdvisor.copilot}
                </button>
              )}
              <AdvisorNotificationsPopover
                clients={notifClients}
                onSelectAlert={openClientFromAlert}
              />
              {!embedStage && (
                <AdvisorSettingsPopover
                  failSafeMode={demo.fallbackMode}
                  onToggleFailSafeMode={setFallbackMode}
                  onResetDemo={reset}
                />
              )}
              {!embedStage && (
                <>
                  <button
                    type="button"
                    onClick={() => setSupportOpen(true)}
                    aria-label="Help and support"
                    className="min-[1001px]:hidden min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded border border-[#E2E6EA] bg-white text-[#5B6172] hover:border-[#00A758] hover:text-[#282B3E] cursor-pointer shrink-0"
                  >
                    <CircleHelp size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => { void signOut() }}
                    aria-label="Sign out"
                    className="min-[1001px]:hidden min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded border border-[#E2E6EA] bg-white text-[#5B6172] hover:border-[#282B3E] hover:text-[#282B3E] cursor-pointer shrink-0"
                  >
                    <LogOut size={15} />
                  </button>
                  <div className="avatar avatar-header">AC</div>
                </>
              )}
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
    <SupportCentreModal
      open={supportOpen}
      onClose={() => setSupportOpen(false)}
      surface={clientPortal ? 'client' : 'advisor'}
    />
    {modal && (
      <div className="modal-backdrop" onClick={() => setModal(false)}>
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-client-title" onClick={(event) => event.stopPropagation()}>
          <div className="modal-head">
            <h2 id="new-client-title">Add a new client</h2>
            <button type="button" onClick={() => setModal(false)} aria-label="Close"><X size={20}/></button>
          </div>
          <p>Adds a new client record to your book. Use Reset Demo to restore the default book.</p>
          <form onSubmit={(event) => { event.preventDefault(); void createClient() }}>
            <label htmlFor="client-name">Client name</label>
            <input id="client-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter full name" required/>
            <label htmlFor="client-age">Age</label>
            <input id="client-age" value={age} onChange={(event) => setAge(event.target.value)} inputMode="numeric"/>
            <label htmlFor="client-cohort">Client cohort</label>
            <select id="client-cohort" className="demo-field mb-3" value={cohort} onChange={(event) => setCohort(event.target.value)}>{COHORTS.map((item) => <option key={item} value={item}>{COHORT_LABELS[item]}</option>)}</select>
            <button type="submit" className="primary-button" disabled={busy || !name.trim()}>Create client</button>
            {notice && <p role={noticeIsError ? 'alert' : 'status'} className={noticeIsError ? 'text-xs font-medium text-[#C63D2F] mt-3' : 'success-note'}>{notice}</p>}
          </form>
        </div>
      </div>
    )}
  </div>
}

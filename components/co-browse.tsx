'use client'

import Link from 'next/link'
import { useCallback, useEffect } from 'react'
import { ArrowLeft, BadgeCheck } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { ManulifeLogo } from './manulife-logo'
import { LanguageAndA11yControls } from '@/components/one-manulife/LanguageAndA11yProvider'
import { CoBrowseChapterDeck } from '@/components/one-manulife/CoBrowseChapterDeck'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'

export function CoBrowse({ id }: { id: string }) {
  const demo = useDemoState()
  const person = demo.clients.find((client) => client.id === id || client.slug === id)
  const onSync = useCallback((msg: OneManulifeSyncMessage) => {
    if (
      msg.type === 'CONSENT_UPDATED' ||
      msg.type === 'HEALTH_CLAIM_UPDATED' ||
      msg.type === 'CLIENT_REFRESH' ||
      msg.type === 'STAGE_RESET_DEMO'
    ) {
      if (msg.type === 'STAGE_RESET_DEMO') resetLocalDemo()
      void refreshClients('co_browse')
    }
    if (msg.type === 'STAGE_SELECT_TAB' && msg.surface === 'advisor' && msg.tab !== 'cobrowse') {
      const targetId = msg.clientId || id
      const nextTab = msg.tab || 'today'
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search)
        const embed = params.get('embed')
        const query = new URLSearchParams({
          ...(embed ? { embed } : {}),
          clientId: targetId,
          tab: nextTab,
        })
        window.location.href = `/advisor?${query.toString()}`
      }
    }
  }, [id])
  useOneManulifeSync(onSync)
  useEffect(() => { if (person) selectPersona(person.id) }, [person?.id])
  if (!demo.loaded) return <main className="cobrowse"><p className="empty-state">Loading the presentation…</p></main>
  if (!person) return <main className="cobrowse"><p className="empty-state">{demo.error || 'This client is not on the book.'}</p></main>

  return (
    <main className="cobrowse">
      <div className="cobrowse-top">
        <Link href={`/advisor/clients/${person.id}`}><ArrowLeft size={15}/> Return to workspace</Link>
        <div className="cobrowse-brand"><ManulifeLogo/></div>
        <div className="flex items-center gap-3">
          <LanguageAndA11yControls compact />
          <span><BadgeCheck size={16}/> PRESENTATION MODE</span>
        </div>
      </div>
      <div className="cobrowse-content">
        <div className="eyebrow"><span/> YOUR FINANCIAL PICTURE</div>
        <h1>Let&apos;s plan for what matters, {person.full_name.split(' ')[0]}.</h1>
        <p>
          A shared view of the balance sheet, the paths, and any proposal. Internal scores and competitor notes stay with the advisor. Private health claim details never appear in this room.
        </p>
        <CoBrowseChapterDeck
          person={person}
          onRefresh={() => { void refreshClients('co_browse') }}
        />
        <p className="small-disclaimer">
          All figures are calculated from the client file. Investment values can fall as well as rise. Nothing is executed from this screen.
        </p>
      </div>
    </main>
  )
}

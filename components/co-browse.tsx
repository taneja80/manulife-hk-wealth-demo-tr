'use client'

import Link from 'next/link'
import { useCallback, useEffect } from 'react'
import { ArrowLeft, BadgeCheck } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { extractFirstName } from '@/lib/format'
import { ManulifeLogo } from './manulife-logo'
import { LanguageAndA11yControls, useHkLocale } from '@/components/one-manulife/LanguageAndA11yProvider'
import type { HkLocale } from '@/lib/i18n/hkCopy'
import { CoBrowseChapterDeck } from '@/components/one-manulife/CoBrowseChapterDeck'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'

const COBROWSE_COPY: Record<
  HkLocale,
  {
    loading: string
    notFound: string
    backToWorkspace: string
    badge: string
    eyebrow: string
    greeting: (firstName: string) => string
    intro: string
    disclaimer: string
  }
> = {
  en: {
    loading: 'Loading the presentation…',
    notFound: 'This client is not on the book.',
    backToWorkspace: 'Return to workspace',
    badge: 'PRESENTATION MODE',
    eyebrow: 'YOUR FINANCIAL PICTURE',
    greeting: (firstName) => `Let's plan for what matters, ${firstName}.`,
    intro:
      'A shared view of your accounts, goals, and proposed options. Private medical claim records are never shown here.',
    disclaimer:
      'All figures are calculated from the client file. Investment values can fall as well as rise. Nothing is executed from this screen.',
  },
  'zh-HK': {
    loading: '正在載入簡報畫面…',
    notFound: '客戶名單中未找到此客戶。',
    backToWorkspace: '返回工作台',
    badge: '簡報模式',
    eyebrow: '您的財務全貌',
    greeting: (firstName) => `${firstName}，讓我們一起規劃重要目標。`,
    intro:
      '與您共同檢視賬戶、目標及建議方案。私人醫療索償紀錄不會在此畫面顯示。',
    disclaimer:
      '所有數字均根據客戶檔案計算。投資價值可升可跌。此畫面不會執行任何交易。',
  },
  'yue-HK': {
    loading: '載入緊簡報畫面…',
    notFound: '客戶名單搵唔到呢位客戶。',
    backToWorkspace: '返去工作台',
    badge: '簡報模式',
    eyebrow: '你嘅財務全貌',
    greeting: (firstName) => `${firstName}，我哋一齊規劃最重要嘅目標。`,
    intro:
      '同你一齊睇賬戶、目標同建議方案。私人醫療索償紀錄唔會喺呢個畫面出現。',
    disclaimer:
      '所有數字都係根據客戶檔案計出嚟。投資價值可升可跌。呢個畫面唔會執行任何交易。',
  },
}

export function CoBrowse({ id, embedStage = false }: { id: string; embedStage?: boolean }) {
  const demo = useDemoState()
  const { locale } = useHkLocale()
  const t = COBROWSE_COPY[locale]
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
  if (!demo.loaded) return <main className="cobrowse"><p className="empty-state">{t.loading}</p></main>
  if (!person) return <main className="cobrowse"><p className="empty-state">{demo.error || t.notFound}</p></main>

  const returnHref = embedStage
    ? `/advisor?embed=stage&clientId=${person.id}`
    : `/advisor/clients/${person.id}`

  return (
    <main className="cobrowse">
      <div className="cobrowse-top">
        <Link href={returnHref}><ArrowLeft size={15}/> {t.backToWorkspace}</Link>
        <div className="cobrowse-brand"><ManulifeLogo/></div>
        <div className="flex items-center gap-3">
          <LanguageAndA11yControls compact />
          <span><BadgeCheck size={16}/> {t.badge}</span>
        </div>
      </div>
      <div className="cobrowse-content">
        <div className="eyebrow"><span/> {t.eyebrow}</div>
        <h1>{t.greeting(extractFirstName(person.full_name))}</h1>
        <p>{t.intro}</p>
        <CoBrowseChapterDeck
          person={person}
          onRefresh={() => { void refreshClients('co_browse') }}
        />
        <p className="small-disclaimer">{t.disclaimer}</p>
      </div>
    </main>
  )
}

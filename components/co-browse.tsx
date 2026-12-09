'use client'

import Link from 'next/link'
import { useCallback, useEffect } from 'react'
import { ArrowLeft, BadgeCheck } from 'lucide-react'
import { refreshClients, resetLocalDemo, selectPersona, useDemoState } from '@/lib/demo-state'
import { FinancialChart } from './financial-chart'
import { ManulifeLogo } from './manulife-logo'
import { HolisticSummaryStrip } from '@/components/one-manulife/HolisticSummaryStrip'
import { FourPillarGrid } from '@/components/one-manulife/FourPillarGrid'
import { LanguageAndA11yControls } from '@/components/one-manulife/LanguageAndA11yProvider'
import { SharedCaseBanner } from '@/components/one-manulife/EpistemicPrimitives'
import { Protection360Wheel } from '@/components/one-manulife/Protection360Wheel'
import { RetirementReadinessCard } from '@/components/one-manulife/RetirementReadinessCard'
import { ExternalPolicyXRayPanel } from '@/components/one-manulife/ExternalPolicyXRayPanel'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { getActiveCase, mpfSharedFromConsents } from '@/lib/active-case'
import { hkdMillions } from '@/lib/format'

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
  }, [])
  useOneManulifeSync(onSync)
  useEffect(() => { if (person) selectPersona(person.id) }, [person?.id])
  if (!demo.loaded) return <main className="cobrowse"><p className="empty-state">Loading the presentation…</p></main>
  if (!person) return <main className="cobrowse"><p className="empty-state">{demo.error || 'This client is not on the book.'}</p></main>
  const end = person.drawdown.projections[person.drawdown.projections.length - 1]
  const series = person.drawdown.projections.map((point) => ({ year: String(point.year), stay: point.pathA_HoldRebalance / 1_000_000, rebalance: point.pathB_PivotIncomeTotalWealth / 1_000_000, protect: point.pathC_PhasedDcaExit / 1_000_000 }))
  const holistic = person.computed?.holisticSummary
  const consents = person.consents || []
  const hasOpenHealthRequest = Boolean(person.hasOpenHealthRequest)
  const caseRecord = getActiveCase(person)
  const protection360 = person.computed?.protection360
  const mpfShared = mpfSharedFromConsents(consents, 'co_browse')

  return <main className="cobrowse"><div className="cobrowse-top"><Link href={`/advisor/clients/${person.id}`}><ArrowLeft size={15}/> Return to workspace</Link><div className="cobrowse-brand"><ManulifeLogo/></div><div className="flex items-center gap-3"><LanguageAndA11yControls compact /><span><BadgeCheck size={16}/> PRESENTATION MODE</span></div></div>
    <div className="cobrowse-content"><div className="eyebrow"><span/> YOUR FINANCIAL PICTURE</div><h1>Let&apos;s plan for what matters, {person.full_name.split(' ')[0]}.</h1><p>A shared view of the balance sheet, the paths, and any proposal. Internal scores and competitor notes stay with the advisor. Private health claim details never appear in this room.</p>
      {holistic ? (
        <div className="space-y-4 mb-6">
          <SharedCaseBanner
            caseRecord={caseRecord}
            clientName={person.full_name}
            riskProfile={person.risk_profile}
            surface="co_browse"
          />
          <HolisticSummaryStrip
            summary={holistic}
            surface="co_browse"
            hasOpenHealthRequest={hasOpenHealthRequest}
          />
          <FourPillarGrid
            clientId={person.id}
            pillars={holistic.pillars}
            consents={consents}
            surface="co_browse"
            onConsentMutated={() => { void refreshClients('co_browse') }}
          />
          {protection360 ? <Protection360Wheel report={protection360} /> : null}
          <ExternalPolicyXRayPanel
            clientId={person.id}
            clientName={person.full_name}
            caseId={caseRecord?.id}
            surface="co_browse"
            zeroManulifeProtection={person.policies.length === 0}
          />
          <RetirementReadinessCard
            clientId={person.id}
            caseId={caseRecord?.id}
            age={person.age}
            annualIncomeHkd={person.annual_income_hkd}
            holdings={person.holdings}
            mpfShared={mpfShared}
            surface="co_browse"
            onTimelineMutated={() => { void refreshClients('co_browse') }}
          />
        </div>
      ) : null}
      <section className="panel work-panel">
        <h2>Goal Monte Carlo chart</h2>
        <p className="side-description">1,000 illustrative simulations · 5% annual return, 12% volatility. Not a forecast.</p>
        <FinancialChart monte startAmount={person.health.totalAumHkd / 1_000_000}/>
      </section>
      <section className="panel work-panel">
        <h2>Three forward paths</h2>
        <p className="side-description">Illustrative values in HKD millions. Not a recommendation.</p>
        <FinancialChart series={series}/>
        <div className="paths-grid">
          {[['A', 'Hold & Rebalance', end?.pathA_HoldRebalance || 0], ['B', 'Pivot 40% to income', end?.pathB_PivotIncomeTotalWealth || 0], ['C', 'Phased exit', end?.pathC_PhasedDcaExit || 0]].map(([n, title, value]) => (
            <div className="path-card" key={String(n)}>
              <span>PATH {n}</span>
              <h3>{title}</h3>
              <strong>{hkdMillions(Number(value))}</strong>
              <small>Illustrative value in {end?.year}</small>
            </div>
          ))}
        </div>
      </section>
      <p className="small-disclaimer">All figures are calculated from the client file. Investment values can fall as well as rise. Nothing is executed from this screen.</p>
    </div></main>
}

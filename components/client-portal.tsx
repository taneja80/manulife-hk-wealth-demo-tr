'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, HeartPulse, Landmark, MessageCircle, Send, ShieldCheck, Sparkles, TrendingUp, X } from 'lucide-react'
import { modeLabel, postAi } from '@/lib/api-client'
import { approveProposal, refreshClients, selectPersona, useDemoState } from '@/lib/demo-state'
import { hkd } from '@/lib/format'
import { healthLabel } from '@/data/cached-ai-fallbacks'
import { openProposalPdf } from '@/lib/open-proposal-pdf'
import { FinancialChart } from './financial-chart'

const rates: Record<string, number> = { HKD: 1, USD: 1 / 7.8, CNY: 0.92 }

type Knowledge = { answer: string; citations: string[]; escalation: string }

export function ClientPortal({ id }: { id?: string }) {
  const demo = useDemoState()
  const person = id
    ? demo.clients.find((client) => client.id === id || client.slug === id)
    : demo.clients.find((client) => client.slug === 'chloe-tam') || demo.clients.find((client) => client.id === demo.selected) || demo.clients[0]
  useEffect(() => { if (person) selectPersona(person.id) }, [person?.id])
  const [scope, setScope] = useState('Individual')
  const [currency, setCurrency] = useState(person?.preferred_currency || 'HKD')
  const [equity, setEquity] = useState(60)
  const [market, setMarket] = useState(false)
  const [illness, setIllness] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<Knowledge | null>(null)
  const [mode, setMode] = useState('')
  const [shared, setShared] = useState(false)
  const wealth = person?.pillars.wealth || 0
  const money = (value: number) => {
    const scaled = value * (rates[currency] || 1) * (scope === 'Household' && person && !person.full_name.includes('&') ? 1.35 : 1)
    return `${currency} ${scaled.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
  }

  if (!demo.loaded || !person) return <main className="content"><p className="empty-state">{demo.error || 'Loading your financial picture…'}</p></main>

  async function shareDraft() {
    if (!person) return
    await fetch('/api/proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: person.id,
        title: 'Client portfolio draft',
        initiated_by: 'Client',
        status: 'Draft',
        recommended_actions: [{ actionType: 'Allocation', description: `${equity}% growth / ${100 - equity}% defensive. Please review this mix with me.`, amountHkd: 0 }],
        projected_impact: { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: person.tax.totalPotentialTaxSavingHkd, monthlyIncomeBoostHkd: 0 },
        advisor_suitability_rationale: 'Client-initiated draft. Advisor suitability sign-off is required before anything is recommended.',
        pdf_email_draft: `Dear ${person.full_name},\n\nThank you for sharing a draft. I will review it with you before any change.\n\nBest,\nAlex Cheung`,
      }),
    })
    setShared(true)
    await refreshClients()
  }

  async function ask(text: string) {
    if (!person) return
    const result = await postAi<Knowledge>('knowledge', { clientId: person.id, question: text })
    setAnswer(result.data)
    setMode(result.mode)
  }

  async function approve(proposalId: string) {
    await fetch('/api/proposals', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: proposalId, status: 'Approved for Execution', comment: { author_role: 'Client', message: 'I approve this proposal for a fulfillment handoff. I understand nothing trades until the formal documents are signed.' } }) })
    approveProposal(proposalId)
    await refreshClients()
  }

  const draft = person.proposals.find((proposal) => proposal.initiated_by === 'Client') || person.proposals[0]
  const shocked = Math.max(0, wealth * (market ? 0.75 : 1) - (illness ? 240000 : 0))

  return <main className="content portal-content"><div className="page-heading"><div><div className="eyebrow"><span/> YOUR FINANCIAL WELLBEING</div><h1>Welcome back, {person.full_name.replace(/^(Madam|Dr\.|Uncle)\s+/i, '').split(' ')[0]}.</h1><p>A clearer view of your finances. A more confident way forward.</p></div><div className="heading-actions"><div className="segmented">{['Individual', 'Household'].map((item) => <button className={scope === item ? 'active' : ''} onClick={() => setScope(item)} key={item}>{item}</button>)}</div><label className="currency-label"><span className="sr-only">Currency</span><select value={currency} onChange={(event) => setCurrency(event.target.value)}>{['HKD', 'USD', 'CNY'].map((item) => <option key={item}>{item}</option>)}</select></label></div></div>
    <div className="section-topline"><div><h2>Your financial resilience</h2><p>Four pillars. One complete picture.</p></div><span className="live-badge">FROM YOUR FILE</span></div>
    <div className="pillar-grid">{[{ icon: TrendingUp, label: 'Wealth', value: person.pillars.wealth, note: 'Investments & savings' }, { icon: Landmark, label: 'Retirement', value: person.pillars.retirement, note: 'MPF & retirement' }, { icon: HeartPulse, label: 'Health', value: person.pillars.health, note: 'Medical protection' }, { icon: ShieldCheck, label: 'Protection', value: person.pillars.protection, note: 'Life & critical illness' }].map((item) => <div className="pillar-card" key={item.label}><div className="pillar-top"><span className="section-icon"><item.icon size={17}/></span><ChevronRight size={15}/></div><span>{item.label}</span><strong>{money(item.value)}</strong><small>{item.note}</small></div>)}</div>
    <div className="portal-grid"><section className="panel work-panel"><div className="work-panel-heading"><div><h2>Portfolio health check</h2><p>A 0–100 X-Ray calculated from your holdings.</p></div><span className="live-badge">SCORE {person.health.overallScore}</span></div><div className="health-layout"><div className="health-score"><div className="score-ring"><strong>{person.health.overallScore}</strong><span>out of 100</span></div><b>{healthLabel(person.health.overallScore)}</b><small>{person.health.unrealizedPnlPct}% vs cost</small></div><div className="diagnostic-list">{person.health.diagnostics.map((item) => <div key={item.label}><div><span>{item.label}</span><strong>{item.score}/100</strong></div><div className="diagnostic-track"><i style={{ width: `${item.score}%`, background: item.status === 'Alert' ? '#EC6453' : '#00A758' }}/></div></div>)}</div></div></section>
      <section className="panel work-panel"><div className="work-panel-heading"><div><h2>Compound life-shock stress tester</h2><p>See how invested wealth might respond. Benefits are not included.</p></div><span className="section-icon"><HeartPulse size={17}/></span></div><div className="shock-box"><span>CHOOSE SCENARIOS</span><label className="shock-toggle"><input type="checkbox" checked={market} onChange={(event) => setMarket(event.target.checked)}/> 25% market crash</label><label className="shock-toggle"><input type="checkbox" checked={illness} onChange={(event) => setIllness(event.target.checked)}/> 12-month critical illness</label></div><div className="shock-result"><span>Illustrative invested wealth after selected shocks</span><strong>{money(shocked)}</strong><p>{illness ? 'Includes a hypothetical HK$240,000 income or cost impact. Cover is not deducted here.' : 'Select scenarios above to explore the effect.'} Not a forecast.</p></div></section></div>
    <div className="portal-grid"><section className="panel work-panel"><div className="work-panel-heading"><div><h2>Interactive portfolio builder</h2><p>Explore a mix, then share a draft. This is not a buy button.</p></div></div><div className="allocation"><div><span>Growth assets</span><strong>{equity}%</strong></div><input aria-label="Growth assets allocation" type="range" min="0" max="100" value={equity} onChange={(event) => { setEquity(Number(event.target.value)); setShared(false) }}/><div><span>Defensive assets</span><strong>{100 - equity}%</strong></div></div><p className="small-disclaimer">Educational illustration. Your advisor still has to sign off suitability.</p><button className="primary-button" onClick={shareDraft}>Share Draft with My Advisor <ArrowRight size={14}/></button>{shared && <p className="inline-notice">Draft shared. Your advisor will see digital intent at 96.</p>}</section><section className="panel work-panel"><div className="work-panel-heading"><div><h2>Your goals over time</h2><p>1,000 simulations · 5% annual return, 12% volatility.</p></div></div><FinancialChart monte startAmount={person.health.totalAumHkd / 1_000_000}/><p className="small-disclaimer">Illustrative scenarios only; not a forecast.</p></section></div>
    <section className="panel work-panel portal-proposal"><div><div className="eyebrow"><span/> YOUR NEXT STEP</div><h2>Proposal review & approval</h2>{draft ? <><p>{draft.title} · {draft.status}</p><p>{draft.recommended_actions.map((action) => action.description).join(' ')}</p><p>Illustrative tax figure {hkd(draft.projected_impact.estimatedTaxSavingHkd || 0)}.</p>{draft.comments?.map((item) => <p key={item.id}><b>{item.author_role}:</b> {item.message}</p>)}</> : <p>No proposal is waiting.</p>}</div><div><button className="outline-button" type="button" onClick={() => openProposalPdf(draft?.id, { proposalId: draft?.id, title: draft?.title || 'Client portfolio draft', status: draft?.status || 'Draft Preview', initiatedBy: 'Client', client: { fullName: person.full_name, age: person.age, occupation: person.occupation || undefined, householdSummary: person.household_summary || undefined, riskProfile: person.risk_profile, preferredCurrency: currency, totalInvestedHkd: person.health.totalAumHkd, unrealizedPnlPct: person.health.unrealizedPnlPct, healthScore: person.health.overallScore }, actions: draft?.recommended_actions || [{ actionType: 'Allocation', description: `${equity}% growth / ${100 - equity}% defensive.`, amountHkd: 0 }], projectedImpact: draft?.projected_impact || { annualFeeDeltaPct: 0, estimatedTaxSavingHkd: person.tax.totalPotentialTaxSavingHkd, monthlyIncomeBoostHkd: 0 }, suitabilityRationale: draft?.advisor_suitability_rationale || 'Client-initiated draft. Advisor suitability sign-off is required before anything is recommended.' })}>Download PDF</button>{draft && <button className="primary-button" onClick={() => approve(draft.id)} disabled={draft.status === 'Approved for Execution' || demo.approved[draft.id]}>{draft.status === 'Approved for Execution' || demo.approved[draft.id] ? 'Approved for handoff' : 'Approve & Proceed to Execution'}</button>}{(draft?.status === 'Approved for Execution' || (draft && demo.approved[draft.id])) && <p className="inline-notice">Approval records a fulfillment handoff. No order has been sent to a market.</p>}</div></section>
    <div className="page-footnote"><ShieldCheck size={13}/> Currency conversion uses illustrative rates. Health and tax figures are calculated, not generated.</div>
    <button className="bot-launcher" onClick={() => setDrawer(true)}><MessageCircle size={19}/> Ask a question</button>
    {drawer && <div className="drawer-overlay" onClick={() => setDrawer(false)}><aside className="bot-drawer" role="dialog" aria-modal="true" aria-labelledby="bot-title" onClick={(event) => event.stopPropagation()}><div className="drawer-header"><div><span className="section-icon"><Sparkles size={17}/></span><div><h2 id="bot-title">Your knowledge guide</h2><p>{modeLabel(mode)} · cites your file</p></div></div><button aria-label="Close knowledge guide" onClick={() => setDrawer(false)}><X size={19}/></button></div><div className="bot-body"><div className="bot-message"><b>Welcome.</b><p>Ask about VHIS, MPF or diversification. Answers use your holdings and public rules.</p></div><div className="bot-suggestions"><button onClick={() => { setQuestion('What is diversification?'); void ask('What is diversification?') }}>What is diversification?</button><button onClick={() => { setQuestion('How does VHIS work?'); void ask('How does VHIS work?') }}>How does VHIS work?</button></div>{answer && <div className="bot-message"><b>Guide</b><p>{answer.answer}</p><p>{answer.citations?.join(' · ')}</p></div>}<button className="outline-button" onClick={async () => { await postAi('knowledge', { clientId: person.id, escalate: true, question: 'Please call me' }); setAnswer({ answer: 'Your advisor has been asked to arrange an F2F or phone call.', citations: [], escalation: 'Requested' }) }}>Request F2F/Phone Call</button></div><form className="bot-form" onSubmit={(event) => { event.preventDefault(); if (question.trim()) void ask(question.trim()) }}><label className="sr-only" htmlFor="question">Your question</label><input id="question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about your finances..."/><button aria-label="Send question" disabled={!question.trim()}><Send size={17}/></button></form></aside></div>}</main>
}

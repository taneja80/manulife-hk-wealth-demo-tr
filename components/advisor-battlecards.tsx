'use client'

import { useEffect, useState } from 'react'
import { postAi } from '@/lib/api-client'
import type { Battlecard } from '@/lib/types'

type Coach = {
  openingReframe: string
  clientSpecificProofPoint: string
  twoDiagnosticQuestions: string[]
  complianceReminder: string
}

export function AdvisorBattlecards({ clientId }: { clientId: string }) {
  const [cards, setCards] = useState<Battlecard[]>([])
  const [error, setError] = useState('')
  const [coachError, setCoachError] = useState('')
  const [coachingId, setCoachingId] = useState<string | null>(null)
  const [coach, setCoach] = useState<Coach | null>(null)
  const [active, setActive] = useState<string>('')

  useEffect(() => {
    let cancel = false
    fetch('/api/battlecards', { headers: { 'x-demo-surface': 'advisor' } })
      .then(async (response) => {
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error || 'Battlecards are unavailable')
        if (!cancel) {
          setCards(payload.battlecards || [])
          setActive(payload.battlecards?.[0]?.id || '')
        }
      })
      .catch((reason: unknown) => {
        if (!cancel) setError(reason instanceof Error ? reason.message : 'Battlecards are unavailable')
      })
    return () => {
      cancel = true
    }
  }, [])

  async function coachCard(card: Battlecard) {
    setActive(card.id)
    setCoachError('')
    setCoachingId(card.id)
    try {
      const result = await postAi<Coach>('battlecard-coach', { clientId, battlecardId: card.id })
      setCoach(result.data)
    } catch {
      setCoach(null)
      setCoachError('Unable to prepare coaching notes right now. Please try again.')
    } finally {
      setCoachingId(null)
    }
  }

  return (
    <div className="explanation">
      <span className="internal-badge">INTERNAL ONLY</span>
      <h3>Competitive conversation guide</h3>
      <p>Advisor workbench only. These cards are not mounted in Presentation Mode.</p>
      {error && <p>{error}</p>}
      {cards.map((card) => (
        <div key={card.id} className="proposal-card" style={{ marginTop: 12 }}>
          <div className="proposal-top"><span className="intent-badge">INTERNAL</span><span>{card.last_verified_quarter}</span></div>
          <h3>{card.category}</h3>
          <p>{card.competitor_archetype}</p>
          <p><b>Where they win.</b> {card.where_they_win.join(' ')}</p>
          <p><b>Where Manulife wins.</b> {card.where_manulife_wins.join(' ')}</p>
          <p><b>Guardrail.</b> {card.compliance_guardrail}</p>
          <button
            type="button"
            className="outline-button"
            disabled={coachingId === card.id}
            onClick={() => { void coachCard(card) }}
          >
            {coachingId === card.id ? 'Preparing...' : 'Coach for this client'}
          </button>
        </div>
      ))}
      {coachError && <p role="alert" className="text-xs font-semibold text-[#C63D2F] mt-3">{coachError}</p>}
      {coach && active && (
        <div className="brief-highlight" style={{ marginTop: 12 }}>
          <div>
            <b>{coach.openingReframe}</b>
            <p>{coach.clientSpecificProofPoint}</p>
            <p>{coach.twoDiagnosticQuestions?.join(' ')}</p>
            <p>{coach.complianceReminder}</p>
            <p className="small-disclaimer">Prepared from verified client records.</p>
          </div>
        </div>
      )}
    </div>
  )
}

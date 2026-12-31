'use client'

import { useEffect, useRef, useState } from 'react'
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
  const activeClientIdRef = useRef(clientId)
  activeClientIdRef.current = clientId
  const coachSeqRef = useRef(0)

  useEffect(() => {
    coachSeqRef.current += 1
    setCoach(null)
    setCoachError('')
    setCoachingId(null)
    setActive(cards[0]?.id || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset coaching state only when client changes
  }, [clientId])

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
    const requestClientId = clientId
    const seq = ++coachSeqRef.current
    setActive(card.id)
    setCoachError('')
    setCoachingId(card.id)
    try {
      const result = await postAi<Coach>('battlecard-coach', { clientId: requestClientId, battlecardId: card.id })
      if (activeClientIdRef.current !== requestClientId || seq !== coachSeqRef.current) return
      setCoach(result.data)
    } catch {
      if (activeClientIdRef.current !== requestClientId || seq !== coachSeqRef.current) return
      setCoach(null)
      setCoachError('Unable to prepare coaching notes right now. Please try again.')
    } finally {
      if (activeClientIdRef.current === requestClientId && seq === coachSeqRef.current) {
        setCoachingId(null)
      }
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

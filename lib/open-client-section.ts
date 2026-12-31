export type AdvisorOpenSection = 'review' | 'builder' | 'rails' | 'xray' | 'protection'

const STORAGE_KEY = 'one-manulife:pending-open-section'

export function queueClientSectionOpen(clientId: string, section: AdvisorOpenSection) {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ clientId, section, at: Date.now() }))
  } catch {
    // ignore quota / private mode
  }
  window.dispatchEvent(
    new CustomEvent('one-manulife:open-client-section', {
      detail: { clientId, section },
    }),
  )
}

export function consumeClientSectionOpen(expectedClientId?: string): AdvisorOpenSection | null {
  if (typeof window === 'undefined') return null
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
  if (!raw) return null

  const clearStored = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore quota / private mode
    }
  }

  let parsed: { clientId?: string; section?: AdvisorOpenSection; at?: number } | null = null
  try {
    parsed = JSON.parse(raw) as { clientId?: string; section?: AdvisorOpenSection; at?: number }
  } catch {
    clearStored()
    return null
  }

  if (!parsed || typeof parsed !== 'object' || !parsed.section) {
    clearStored()
    return null
  }

  if (typeof parsed.at === 'number' && Date.now() - parsed.at > 60_000) {
    clearStored()
    return null
  }

  if (expectedClientId && parsed.clientId && parsed.clientId !== expectedClientId) {
    return null
  }

  clearStored()
  return parsed.section
}

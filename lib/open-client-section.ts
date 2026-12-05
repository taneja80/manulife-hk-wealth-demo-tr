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
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { clientId?: string; section?: AdvisorOpenSection; at?: number }
    sessionStorage.removeItem(STORAGE_KEY)
    if (!parsed.section) return null
    if (expectedClientId && parsed.clientId && parsed.clientId !== expectedClientId) return null
    if (parsed.at && Date.now() - parsed.at > 60_000) return null
    return parsed.section
  } catch {
    return null
  }
}

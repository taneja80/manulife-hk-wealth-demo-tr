'use client'

import { useSyncExternalStore } from 'react'
import type { DemoSurface } from '@/lib/demo-surface'
import type { EnrichedClient } from '@/lib/types'

type DemoState = {
  selected: string
  fallbackMode: boolean
  fallbackReady: boolean
  clients: EnrichedClient[]
  loaded: boolean
  error: string
  approved: Record<string, boolean>
  surface: DemoSurface
}

let state: DemoState = {
  selected: '',
  fallbackMode: false,
  fallbackReady: false,
  clients: [],
  loaded: false,
  error: '',
  approved: {},
  surface: 'advisor',
}
const listeners = new Set<() => void>()
function update(next: DemoState) {
  state = next
  listeners.forEach((listener) => listener())
}

export function useDemoState() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
    () => state,
  )
}

let refreshSeq = 0

export function getFallbackMode() {
  return state.fallbackMode
}

export function setFallbackDefault(value: boolean) {
  if (state.fallbackReady) return
  update({ ...state, fallbackMode: value, fallbackReady: true })
}

export function setFallbackMode(value: boolean) {
  update({ ...state, fallbackMode: value, fallbackReady: true })
}

export function selectPersona(id: string) {
  update({ ...state, selected: id })
}

export async function refreshClients(surface?: DemoSurface): Promise<EnrichedClient[]> {
  const seq = ++refreshSeq
  const nextSurface = surface || state.surface
  try {
    const response = await fetch('/api/clients', {
      cache: 'no-store',
      headers: { 'x-demo-surface': nextSurface },
    })
    if (seq !== refreshSeq) return state.clients

    const raw = await response.text()
    if (seq !== refreshSeq) return state.clients

    let json: { clients?: EnrichedClient[]; error?: string } | null = null
    if (raw) {
      try {
        json = JSON.parse(raw) as { clients?: EnrichedClient[]; error?: string }
      } catch {
        json = null
      }
    }

    if (!response.ok) {
      update({
        ...state,
        loaded: true,
        error: json?.error || `Unable to load the client book (HTTP ${response.status})`,
        surface: nextSurface,
      })
      return []
    }

    if (!json || typeof json !== 'object') {
      update({
        ...state,
        loaded: true,
        error: 'Unable to parse client book response',
        surface: nextSurface,
      })
      return []
    }

    const clients = Array.isArray(json.clients) ? json.clients : []
    const selected = clients.some((client) => client.id === state.selected)
      ? state.selected
      : clients.find((client) => client.full_name === 'Kelvin Wong')?.id
        || clients.find((client) => client.full_name === 'Kenneth Wong')?.id
        || clients[0]?.id
        || ''
    update({ ...state, clients, loaded: true, error: '', selected, surface: nextSurface })
    return clients
  } catch (err) {
    if (seq !== refreshSeq) return state.clients
    const message = err instanceof Error && err.message
      ? err.message
      : 'Unable to load the client book'
    update({ ...state, loaded: true, error: message, surface: nextSurface })
    return []
  }
}

export function resetLocalDemo() {
  update({ ...state, approved: {}, selected: '' })
}

'use client'

import { useEffect, useSyncExternalStore } from 'react'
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

export function getFallbackMode() {
  return state.fallbackMode
}

export function getDemoSurface() {
  return state.surface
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

export function approveProposal(id: string) {
  update({ ...state, approved: { ...state.approved, [id]: true } })
}

export async function refreshClients(surface?: DemoSurface) {
  const nextSurface = surface || state.surface
  const response = await fetch('/api/clients', {
    cache: 'no-store',
    headers: { 'x-demo-surface': nextSurface },
  })
  const json = await response.json()
  if (!response.ok) {
    update({ ...state, loaded: true, error: json.error || 'Unable to load the client book', surface: nextSurface })
    return [] as EnrichedClient[]
  }
  const clients = (json.clients || []) as EnrichedClient[]
  const selected = clients.some((client) => client.id === state.selected)
    ? state.selected
    : clients.find((client) => client.full_name === 'Kelvin Wong')?.id
      || clients.find((client) => client.full_name === 'Kenneth Wong')?.id
      || clients[0]?.id
      || ''
  update({ ...state, clients, loaded: true, error: '', selected, surface: nextSurface })
  return clients
}

export function resetLocalDemo() {
  update({ ...state, approved: {}, selected: '' })
}

/** Re-fetch /api/clients whenever another tab posts to BroadcastChannel('one-manulife-sync'). */
export function useOneManulifeSync(surface?: DemoSurface) {
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return
    const channel = new BroadcastChannel('one-manulife-sync')
    channel.onmessage = () => {
      void refreshClients(surface || state.surface)
    }
    return () => channel.close()
  }, [surface])
}

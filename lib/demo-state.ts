"use client"
import { useSyncExternalStore } from 'react'
type Draft = { equity: number; note: string }
type DemoState = { selected: string; drafts: Record<string, Draft>; approved: Record<string, boolean> }
let state: DemoState = { selected: 'kenneth-wong', drafts: {}, approved: {} }
const initial = state
const listeners = new Set<() => void>()
function update(next: DemoState) { state = next; listeners.forEach(listener => listener()) }
export function useDemoState() { return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => state, () => initial) }
export function selectPersona(id: string) { update({ ...state, selected: id }) }
export function shareDraft(id: string, draft: Draft) { update({ ...state, drafts: { ...state.drafts, [id]: draft } }) }
export function approveProposal(id: string) { update({ ...state, approved: { ...state.approved, [id]: true } }) }
export function resetDemo() { update(initial) }

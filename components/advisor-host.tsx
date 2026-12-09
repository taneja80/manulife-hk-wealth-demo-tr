'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AdvisorDashboard } from '@/components/advisor-dashboard'
import { ClientWorkspace } from '@/components/client-workspace'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { refreshClients, resetLocalDemo } from '@/lib/demo-state'

export type AdvisorReviewSection =
  | 'Health Check & Annual Review'
  | 'Portfolio Builder'
  | 'Orchestration & Timeline'
  | 'Policy X-Ray & Compare'
  | 'Specialized Tools'

interface AdvisorHostProps {
  embedStage?: boolean
  clientId?: string
}

export function AdvisorHost({ embedStage = false, clientId }: AdvisorHostProps) {
  const router = useRouter()
  const [view, setView] = useState<'today' | 'workspace'>(clientId ? 'workspace' : 'today')
  const [reviewTab, setReviewTab] = useState<AdvisorReviewSection>('Health Check & Annual Review')
  const [workspaceClientId, setWorkspaceClientId] = useState(clientId || '')
  const [forceOpenXray, setForceOpenXray] = useState(false)

  useEffect(() => {
    if (clientId) {
      setWorkspaceClientId(clientId)
      setView('workspace')
    }
  }, [clientId])

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ clientId?: string; section?: string }>).detail
      if (!detail?.clientId) return
      setWorkspaceClientId(detail.clientId)
      setView('workspace')
      setForceOpenXray(detail.section === 'xray')
      if (detail.section === 'builder') setReviewTab('Portfolio Builder')
      else if (detail.section === 'rails') setReviewTab('Orchestration & Timeline')
      else if (detail.section === 'xray') setReviewTab('Policy X-Ray & Compare')
      else setReviewTab('Health Check & Annual Review') // includes protection
    }
    window.addEventListener('one-manulife:open-client-section', onOpen as EventListener)
    return () => window.removeEventListener('one-manulife:open-client-section', onOpen as EventListener)
  }, [])

  const onSync = useCallback(
    (msg: OneManulifeSyncMessage) => {
      if (
        msg.type === 'CONSENT_UPDATED' ||
        msg.type === 'HEALTH_CLAIM_UPDATED' ||
        msg.type === 'CLIENT_REFRESH' ||
        msg.type === 'STAGE_RESET_DEMO'
      ) {
        if (msg.type === 'STAGE_RESET_DEMO') resetLocalDemo()
        void refreshClients('advisor')
      }

      if (msg.type === 'STAGE_SELECT_CLIENT' && msg.clientId) {
        setWorkspaceClientId(msg.clientId)
        setView('workspace')
      }

      if (msg.type === 'STAGE_SELECT_TAB' && msg.surface === 'advisor') {
        const tab = msg.tab || 'today'
        if (msg.clientId) setWorkspaceClientId(msg.clientId)
        if (tab === 'today') {
          setView('today')
          return
        }
        if (tab === 'copilot') {
          window.dispatchEvent(new CustomEvent('one-manulife:open-copilot'))
          return
        }
        if (tab === 'cobrowse') {
          const id = msg.clientId || workspaceClientId || clientId
          if (id) {
            router.push(
              `/advisor/clients/${id}/co-browse${embedStage ? '?embed=stage' : ''}`,
            )
          }
          return
        }
        if (tab === 'review') {
          setReviewTab('Health Check & Annual Review')
          setView('workspace')
          return
        }
        if (tab === 'builder') {
          setReviewTab('Portfolio Builder')
          setView('workspace')
          return
        }
        if (tab === 'rails') {
          setReviewTab('Orchestration & Timeline')
          setView('workspace')
        }
      }
    },
    [clientId, embedStage, router, workspaceClientId],
  )

  useOneManulifeSync(onSync)

  if (view === 'workspace' && workspaceClientId) {
    return (
      <ClientWorkspace
        key={`${workspaceClientId}:${reviewTab}:${forceOpenXray ? 'xray' : 'std'}`}
        id={workspaceClientId}
        embedStage={embedStage}
        forcedReviewTab={reviewTab}
        forceOpenXray={forceOpenXray}
        onReviewTabChange={setReviewTab}
      />
    )
  }

  return <AdvisorDashboard embedStage={embedStage} />
}

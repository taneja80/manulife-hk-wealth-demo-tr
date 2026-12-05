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

export type AdvisorReviewSection = 'Health Check & Annual Review' | 'Portfolio Builder' | 'Orchestration & Timeline'

interface AdvisorHostProps {
  embedStage?: boolean
  clientId?: string
}

export function AdvisorHost({ embedStage = false, clientId }: AdvisorHostProps) {
  const router = useRouter()
  const [view, setView] = useState<'today' | 'workspace'>(clientId ? 'workspace' : 'today')
  const [reviewTab, setReviewTab] = useState<AdvisorReviewSection>('Health Check & Annual Review')
  const [workspaceClientId, setWorkspaceClientId] = useState(clientId || '')

  useEffect(() => {
    if (clientId) {
      setWorkspaceClientId(clientId)
      setView('workspace')
    }
  }, [clientId])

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
        id={workspaceClientId}
        embedStage={embedStage}
        forcedReviewTab={reviewTab}
        onReviewTabChange={setReviewTab}
      />
    )
  }

  return <AdvisorDashboard embedStage={embedStage} />
}

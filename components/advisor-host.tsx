'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AdvisorDashboard } from '@/components/advisor-dashboard'
import { ClientWorkspace, type ProposalsMode, type ReviewTab } from '@/components/client-workspace'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { refreshClients, resetLocalDemo } from '@/lib/demo-state'

export type AdvisorReviewSection = ReviewTab

interface AdvisorHostProps {
  embedStage?: boolean
  clientId?: string
}

export function AdvisorHost({ embedStage = false, clientId }: AdvisorHostProps) {
  const router = useRouter()
  const [view, setView] = useState<'today' | 'workspace'>(clientId ? 'workspace' : 'today')
  const [reviewTab, setReviewTab] = useState<AdvisorReviewSection>('Overview')
  const [proposalsMode, setProposalsMode] = useState<ProposalsMode>('Build Proposal')
  const [workspaceClientId, setWorkspaceClientId] = useState(clientId || '')
  const [forceOpenXray, setForceOpenXray] = useState(false)

  useEffect(() => {
    if (clientId) {
      setWorkspaceClientId(clientId)
      setView('workspace')
    }
    if (typeof window !== 'undefined') {
      const urlTab = new URLSearchParams(window.location.search).get('tab')
      if (urlTab === 'today') {
        setView('today')
      } else if (urlTab === 'rails') {
        setReviewTab('Proposals & Tracking')
        setProposalsMode('Submission & Tracking')
        setView('workspace')
      } else if (urlTab === 'builder') {
        setReviewTab('Proposals & Tracking')
        setProposalsMode('Build Proposal')
        setView('workspace')
      } else if (urlTab === 'xray') {
        setReviewTab('Policy X-Ray')
        setForceOpenXray(true)
        setView('workspace')
      } else if (urlTab === 'review') {
        setReviewTab('Overview')
        setView('workspace')
      } else if (urlTab === 'copilot') {
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('one-manulife:open-copilot'))
        }, 80)
      }
    }
  }, [clientId])

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ clientId?: string; section?: string }>).detail
      if (!detail?.clientId) return
      setWorkspaceClientId(detail.clientId)
      setView('workspace')
      setForceOpenXray(detail.section === 'xray')
      if (detail.section === 'builder') {
        setReviewTab('Proposals & Tracking')
        setProposalsMode('Build Proposal')
      } else if (detail.section === 'rails') {
        setReviewTab('Proposals & Tracking')
        setProposalsMode('Submission & Tracking')
      } else if (detail.section === 'xray') {
        setReviewTab('Policy X-Ray')
      } else if (detail.section === 'protection') {
        setReviewTab('Diagnostics')
      } else {
        setReviewTab('Overview')
      }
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
          setReviewTab('Overview')
          setView('workspace')
          return
        }
        if (tab === 'builder') {
          setReviewTab('Proposals & Tracking')
          setProposalsMode('Build Proposal')
          setView('workspace')
          return
        }
        if (tab === 'rails') {
          setReviewTab('Proposals & Tracking')
          setProposalsMode('Submission & Tracking')
          setView('workspace')
          return
        }
        if (tab === 'xray') {
          setReviewTab('Policy X-Ray')
          setForceOpenXray(true)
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
        key={`${workspaceClientId}:${reviewTab}:${proposalsMode}:${forceOpenXray ? 'xray' : 'std'}`}
        id={workspaceClientId}
        embedStage={embedStage}
        forcedReviewTab={reviewTab}
        forcedProposalsMode={proposalsMode}
        forceOpenXray={forceOpenXray}
        onReviewTabChange={setReviewTab}
      />
    )
  }

  return <AdvisorDashboard embedStage={embedStage} />
}

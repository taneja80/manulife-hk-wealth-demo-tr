'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong'
import { AdvisorDashboard } from '@/components/advisor-dashboard'
import { ClientWorkspace, type ProposalsMode, type ReviewTab } from '@/components/client-workspace'
import {
  useOneManulifeSync,
  type OneManulifeSyncMessage,
} from '@/components/one-manulife/useOneManulifeSync'
import { refreshClients, resetLocalDemo } from '@/lib/demo-state'

export type AdvisorReviewSection = ReviewTab

const ADVISOR_HASH_VIEWS = new Set(['#knowledge', '#cases', '#activity', '#policy-xray', '#protection-review'])

interface AdvisorHostProps {
  embedStage?: boolean
  clientId?: string
}

export function AdvisorHost({ embedStage = false, clientId }: AdvisorHostProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlTab = searchParams.get('tab')
  const [view, setView] = useState<'today' | 'workspace'>(clientId ? 'workspace' : 'today')
  const [reviewTab, setReviewTab] = useState<AdvisorReviewSection>('Overview')
  const [proposalsMode, setProposalsMode] = useState<ProposalsMode>('Build Proposal')
  const [workspaceClientId, setWorkspaceClientId] = useState(clientId || '')
  const [forceOpenXray, setForceOpenXray] = useState(false)

  useEffect(() => {
    const resolvedClientId = clientId || workspaceClientId || KELVIN_WONG_ID
    if (urlTab === 'today') {
      setForceOpenXray(false)
      setView('today')
      return
    }
    if (urlTab === 'cobrowse') {
      setForceOpenXray(false)
      router.push(`/advisor/clients/${resolvedClientId}/co-browse${embedStage ? '?embed=stage' : ''}`)
      return
    }
    if (urlTab === 'rails') {
      setWorkspaceClientId(resolvedClientId)
      setForceOpenXray(false)
      setReviewTab('Proposals & Tracking')
      setProposalsMode('Submission & Tracking')
      setView('workspace')
      return
    }
    if (urlTab === 'builder') {
      setWorkspaceClientId(resolvedClientId)
      setForceOpenXray(false)
      setReviewTab('Proposals & Tracking')
      setProposalsMode('Build Proposal')
      setView('workspace')
      return
    }
    if (urlTab === 'xray') {
      setWorkspaceClientId(resolvedClientId)
      setReviewTab('Policy X-Ray')
      setForceOpenXray(true)
      setView('workspace')
      return
    }
    if (urlTab === 'review') {
      setWorkspaceClientId(resolvedClientId)
      setForceOpenXray(false)
      setReviewTab('Overview')
      setView('workspace')
      return
    }
    if (urlTab === 'copilot') {
      if (clientId) {
        setWorkspaceClientId(clientId)
        setView('workspace')
      }
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('one-manulife:open-copilot'))
      }, 80)
      return
    }
    if (clientId) {
      setWorkspaceClientId(clientId)
      setForceOpenXray(false)
      setView('workspace')
    } else {
      setWorkspaceClientId('')
      setForceOpenXray(false)
      setView('today')
    }
  }, [clientId, embedStage, router, urlTab]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onHashChange = () => {
      if (typeof window !== 'undefined' && ADVISOR_HASH_VIEWS.has(window.location.hash)) {
        setForceOpenXray(false)
        setView('today')
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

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
        setForceOpenXray(false)
        setView('workspace')
      }

      if (msg.type === 'STAGE_SELECT_TAB' && msg.surface === 'advisor') {
        const tab = msg.tab || 'today'
        if (tab !== 'copilot') {
          window.dispatchEvent(new CustomEvent('one-manulife:close-copilot'))
        }
        if (msg.clientId) setWorkspaceClientId(msg.clientId)
        if (tab === 'today') {
          setForceOpenXray(false)
          setView('today')
          return
        }
        if (tab === 'copilot') {
          if (msg.clientId) {
            setForceOpenXray(false)
            setReviewTab('Overview')
            setView('workspace')
          }
          window.dispatchEvent(new CustomEvent('one-manulife:open-copilot'))
          return
        }
        if (tab === 'cobrowse') {
          const id = msg.clientId || workspaceClientId || clientId || KELVIN_WONG_ID
          setForceOpenXray(false)
          router.push(
            `/advisor/clients/${id}/co-browse${embedStage ? '?embed=stage' : ''}`,
          )
          return
        }
        if (tab === 'review') {
          setForceOpenXray(false)
          setReviewTab('Overview')
          setView('workspace')
          return
        }
        if (tab === 'builder') {
          setForceOpenXray(false)
          setReviewTab('Proposals & Tracking')
          setProposalsMode('Build Proposal')
          setView('workspace')
          return
        }
        if (tab === 'rails') {
          setForceOpenXray(false)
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

  const handleReviewTabChange = useCallback((nextTab: AdvisorReviewSection) => {
    setReviewTab(nextTab)
    if (nextTab !== 'Policy X-Ray') {
      setForceOpenXray(false)
    }
  }, [])

  if (view === 'workspace' && workspaceClientId) {
    return (
      <ClientWorkspace
        key={workspaceClientId}
        id={workspaceClientId}
        embedStage={embedStage}
        forcedReviewTab={reviewTab}
        forcedProposalsMode={proposalsMode}
        forceOpenXray={forceOpenXray}
        onReviewTabChange={handleReviewTabChange}
      />
    )
  }

  return <AdvisorDashboard embedStage={embedStage} />
}

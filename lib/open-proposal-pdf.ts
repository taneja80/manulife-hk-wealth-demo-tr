'use client'

import type { ProposalPdfPayload } from '@/lib/pdf/ProposalPdfDocument'

export async function openProposalPdf(proposalId: string | undefined, draft: Partial<ProposalPdfPayload>) {
  if (proposalId) {
    window.open(`/api/proposals/${proposalId}/pdf`, '_blank', 'noopener,noreferrer')
    return
  }
  const response = await fetch('/api/proposals/draft/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
  if (!response.ok) return
  const url = URL.createObjectURL(await response.blob())
  window.open(url, '_blank', 'noopener,noreferrer')
}

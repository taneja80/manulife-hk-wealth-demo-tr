import React from 'react'
import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer'
import { ProposalPdfDocument, type ProposalPdfPayload } from '@/lib/pdf/ProposalPdfDocument'

export async function renderProposalPdf(payload: ProposalPdfPayload): Promise<Uint8Array> {
  const element = React.createElement(ProposalPdfDocument, { data: payload }) as unknown as React.ReactElement<DocumentProps>
  const buffer = await renderToBuffer(element)
  return new Uint8Array(buffer)
}

export function pdfFilename(fullName: string) {
  return `Manulife_Proposal_${fullName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`
}

export function draftPayload(id: string, body: Partial<ProposalPdfPayload>): ProposalPdfPayload {
  return {
    proposalId: body.proposalId || id || 'DRAFT-PREVIEW',
    title: body.title || 'Personalised Wealth & Protection Advisory Proposal',
    status: body.status || 'Draft Preview',
    initiatedBy: body.initiatedBy || 'Advisor',
    generatedDate:
      body.generatedDate ||
      new Date().toLocaleDateString('en-HK', { year: 'numeric', month: 'short', day: 'numeric' }),
    advisorName: body.advisorName,
    client: body.client || {
      fullName: 'Hong Kong Client',
      age: 45,
      riskProfile: 'Balanced',
      preferredCurrency: 'HKD',
      totalInvestedHkd: 0,
      unrealizedPnlPct: 0,
      healthScore: 70,
    },
    actions: body.actions || [],
    projectedImpact: body.projectedImpact || {},
    suitabilityRationale: body.suitabilityRationale || '',
    keyRisks: body.keyRisks,
  }
}

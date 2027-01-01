import { NextRequest, NextResponse } from 'next/server'
import React from 'react'
import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer'
import { apiErrorResponse } from '@/lib/api-helpers'
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { OneManulifeProposalPdf } from '@/lib/pdf/OneManulifeProposalPdf'
import { pdfFilename } from '@/lib/pdf/renderProposalPdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function pdfResponse(bytes: Uint8Array, filename: string) {
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const { id } = await context.params
    const supabase = getSupabaseAdmin()

    const { data: proposal, error: proposalError } = await supabase.from('proposals').select('*').eq('id', id).single()
    if (proposalError || !proposal) {
      return NextResponse.json({ error: 'Proposal not found.' }, { status: 404 })
    }

    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    if (!isClientAuthorizedForId(session, String(proposal.client_id), localBypass)) {
      return NextResponse.json({ error: 'Forbidden: cross-client proposal PDF access denied' }, { status: 403 })
    }

    const surface = await resolveDemoSurface(req)
    const railStatus = String(proposal.rail_status || proposal.status || 'Draft')
    if (
      (surface === 'client' || session?.role === 'client') &&
      railStatus === 'Draft' &&
      proposal.initiated_by === 'Advisor'
    ) {
      return NextResponse.json(
        { error: 'Forbidden: advisor draft proposals are not available to clients until sent' },
        { status: 403 },
      )
    }

    const [{ data: client, error: clientError }, { data: caseRows }] = await Promise.all([
      supabase.from('clients').select('*').eq('id', proposal.client_id).single(),
      proposal.case_id
        ? supabase.from('cases').select('*').eq('id', proposal.case_id).limit(1)
        : supabase.from('cases').select('*').eq('client_id', proposal.client_id).order('updated_at', { ascending: false }).limit(1),
    ])

    if (clientError || !client) {
      return NextResponse.json({ error: 'Associated client not found.' }, { status: 404 })
    }

    const caseRow = Array.isArray(caseRows) ? caseRows[0] : null
    const caseNumber = String(caseRow?.case_number || 'CASE-PENDING')
    const planVersion = Number(proposal.plan_version || caseRow?.plan_version || 1)
    const comparator =
      proposal.no_change_baseline && typeof proposal.no_change_baseline === 'object'
        ? proposal.no_change_baseline
        : {}

    const element = React.createElement(OneManulifeProposalPdf, {
      caseNumber,
      planVersion,
      clientName: client.full_name,
      riskProfile: client.risk_profile,
      proposalTitle: proposal.title,
      railStatus,
      rationale: proposal.advisor_suitability_rationale || 'Suitability rationale pending advisor confirmation.',
      customCoverNote: proposal.custom_cover_note ?? null,
      gl27Mode: proposal.gl27_mode ?? null,
      actions: Array.isArray(proposal.recommended_actions) ? proposal.recommended_actions : [],
      comparator,
      generatedAtIso: new Date().toISOString(),
    }) as unknown as React.ReactElement<DocumentProps>

    const pdfBuffer = new Uint8Array(await renderToBuffer(element))
    return pdfResponse(pdfBuffer, pdfFilename(client.full_name))
  } catch (error) {
    console.error('GET /api/proposals/[id]/pdf error:', error instanceof Error ? error.message : 'unknown')
    return apiErrorResponse(error, 'Failed to generate proposal PDF')
  }
}

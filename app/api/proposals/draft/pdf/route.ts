import { NextRequest, NextResponse } from 'next/server'
import { requireDemoMutationAccess } from '@/lib/demo-auth'
import type { ProposalPdfPayload } from '@/lib/pdf/ProposalPdfDocument'
import { draftPayload, pdfFilename, renderProposalPdf } from '@/lib/pdf/renderProposalPdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const body = (await req.json()) as Partial<ProposalPdfPayload>
    const payload = draftPayload('DRAFT-PREVIEW', body)
    const pdfBuffer = await renderProposalPdf(payload)
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${pdfFilename(payload.client.fullName)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('POST /api/proposals/draft/pdf error:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Failed to render draft PDF' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { calculatePortfolioHealth } from '@/lib/quant/healthScore'
import type { ProposalPdfPayload } from '@/lib/pdf/ProposalPdfDocument'
import { draftPayload, pdfFilename, renderProposalPdf } from '@/lib/pdf/renderProposalPdf'
import type { QuantHolding, QuantPolicy } from '@/lib/types'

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

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const supabase = getSupabaseAdmin()

    const { data: proposal, error: proposalError } = await supabase.from('proposals').select('*').eq('id', id).single()
    if (proposalError || !proposal) {
      return NextResponse.json({ error: 'Proposal not found.' }, { status: 404 })
    }

    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('*, holdings(*), policies(*)')
      .eq('id', proposal.client_id)
      .single()

    if (clientError || !client) {
      return NextResponse.json({ error: 'Associated client not found.' }, { status: 404 })
    }

    const health = calculatePortfolioHealth(
      (client.holdings || []) as QuantHolding[],
      (client.policies || []) as QuantPolicy[],
    )

    const payload: ProposalPdfPayload = {
      proposalId: proposal.id,
      title: proposal.title,
      status: proposal.status,
      initiatedBy: proposal.initiated_by === 'Client' ? 'Client' : 'Advisor',
      generatedDate: new Date().toLocaleDateString('en-HK', { year: 'numeric', month: 'short', day: 'numeric' }),
      client: {
        fullName: client.full_name,
        age: client.age,
        occupation: client.occupation,
        householdSummary: client.household_summary,
        riskProfile: client.risk_profile,
        preferredCurrency: client.preferred_currency || 'HKD',
        totalInvestedHkd: health.totalAumHkd,
        unrealizedPnlPct: health.unrealizedPnlPct,
        healthScore: health.overallScore,
      },
      actions: Array.isArray(proposal.recommended_actions) ? proposal.recommended_actions : [],
      projectedImpact: proposal.projected_impact || {},
      suitabilityRationale: proposal.advisor_suitability_rationale || '',
    }

    const pdfBuffer = await renderProposalPdf(payload)
    return pdfResponse(pdfBuffer, pdfFilename(client.full_name))
  } catch (error) {
    console.error('GET /api/proposals/[id]/pdf error:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Failed to generate proposal PDF' }, { status: 500 })
  }
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const body = (await req.json()) as Partial<ProposalPdfPayload>
    const payload = draftPayload(id, body)
    const pdfBuffer = await renderProposalPdf(payload)
    return pdfResponse(pdfBuffer, pdfFilename(payload.client.fullName))
  } catch (error) {
    console.error('POST /api/proposals/[id]/pdf error:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Failed to render draft PDF' }, { status: 500 })
  }
}

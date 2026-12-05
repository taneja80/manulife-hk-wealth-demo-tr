import { NextRequest, NextResponse } from 'next/server'
import { SAMPLE_COMPETITOR_POLICIES } from '@/data/sample-competitor-policies'
import {
  allowRateLimitedRequest,
  clientIpFromRequest,
  requireDemoMutationAccess,
} from '@/lib/demo-auth'
import { calculateExternalPolicyGap } from '@/lib/quant/externalPolicyGap'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { ExtractedPolicyTerms } from '@/lib/types'
import {
  extractVertexResponseText,
  getVertexClient,
  resolveVertexModel,
  VERTEX_FLASH_GENERATION,
  VERTEX_TIMEOUT_MS,
} from '@/lib/vertex'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const LIVE_XRAY_LIMIT = 5
const LIVE_XRAY_WINDOW_MS = 60_000

const XRAY_PROMPT = 'You are a Hong Kong insurance policy extraction specialist. Extract ONLY facts explicitly stated in the attached PDF schedule. Never guess or compute gaps; return null if absent. Output strict JSON with insurerName, planName, policyCategory, currency, annualLimitHkdEquiv, lifetimeLimitHkdEquiv, deductibleHkdEquiv, roomWardTier, hasSurgicalSubLimits, surgicalSubLimitNote, outpatientCancerCovered, outpatientCancerLimitHkdEquiv, earlyStageCiCovered, multiPayCiCount, nonGuaranteedRatioPct, keyExclusionsOrWaitingPeriods, citations[{ field, pageOrSection, verbatimSnippet }], and extractionConfidence.'

function sampleResponse(sampleKey: string | null, mode: 'fallback' | 'auto_recovered') {
  const sample = SAMPLE_COMPETITOR_POLICIES[sampleKey || 'legacy_vhis_sublimit'] || SAMPLE_COMPETITOR_POLICIES.legacy_vhis_sublimit
  return {
    mode,
    fileName: sample.fileName,
    sampleKey: sample.key,
    extractedTerms: sample.extractedTerms,
    deterministicGaps: calculateExternalPolicyGap(sample.extractedTerms),
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock

    const formData = await req.formData()
    const clientId = String(formData.get('clientId') || '')
    const fallbackMode = formData.get('fallbackMode') === 'true'
    const sampleKey = (formData.get('sampleKey') as string | null) || null
    const file = formData.get('file') as File | null

    if (fallbackMode || sampleKey) {
      if (sampleKey && !SAMPLE_COMPETITOR_POLICIES[sampleKey]) {
        return NextResponse.json({ error: 'Unknown sample policy' }, { status: 400 })
      }
      return NextResponse.json(sampleResponse(sampleKey, 'fallback'))
    }

    if (!file || file.type !== 'application/pdf' || file.size > 4 * 1024 * 1024) {
      return NextResponse.json({ error: 'Upload a valid PDF under 4 MB.' }, { status: 400 })
    }

    const ip = clientIpFromRequest(req)
    const limited = allowRateLimitedRequest(`policy-xray:${ip}`, LIVE_XRAY_LIMIT, LIVE_XRAY_WINDOW_MS)
    if (!limited.allowed) {
      return NextResponse.json(
        { error: 'Policy X-Ray rate limit exceeded. Please retry shortly.' },
        { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec) } },
      )
    }

    const pdfBase64 = Buffer.from(await file.arrayBuffer()).toString('base64')
    const ai = getVertexClient()
    const model = resolveVertexModel()
    let timer: ReturnType<typeof setTimeout> | undefined
    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } }, { text: 'Extract policy schedule terms and page citations.' }] }],
        config: {
          systemInstruction: XRAY_PROMPT,
          responseMimeType: 'application/json',
          temperature: 0.1,
          ...VERTEX_FLASH_GENERATION,
        },
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Vertex AI timeout')), VERTEX_TIMEOUT_MS)
      }),
    ]).finally(() => {
      if (timer) clearTimeout(timer)
    })
    const extractedTerms = JSON.parse(extractVertexResponseText(response) || '{}') as ExtractedPolicyTerms
    const deterministicGaps = calculateExternalPolicyGap(extractedTerms)
    if (clientId) {
      const supabase = getSupabaseAdmin()
      await supabase.from('external_policy_scans').insert({
        client_id: clientId,
        file_name: file.name,
        insurer_name: extractedTerms.insurerName || 'External Insurer',
        policy_category: extractedTerms.policyCategory || 'VHIS / Medical',
        extracted_terms: extractedTerms,
        deterministic_gaps: deterministicGaps,
        is_seed_data: false,
      })
    }
    return NextResponse.json({ mode: 'live_vertex_ai', fileName: file.name, extractedTerms, deterministicGaps })
  } catch (error) {
    console.error('[Policy X-Ray fallback]', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json(sampleResponse('legacy_vhis_sublimit', 'auto_recovered'))
  }
}

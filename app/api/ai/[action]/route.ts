import { NextRequest, NextResponse } from 'next/server'
import {
  battlecardCoachFallback,
  briefFallback,
  debriefFallback,
  drawdownFallback,
  knowledgeFallback,
  SAMPLE_TRANSCRIPTS,
  translateFallback,
} from '@/data/cached-ai-fallbacks'
import { checkDeterministicAiRefusal } from '@/lib/guardrails/aiContextFilter'
import { loadSanitizedAiContext, refusalSurface, vertexClientFacts } from '@/lib/guardrails/loadSanitizedContext'
import { getEnrichedClient } from '@/lib/enrich-client'
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers'
import {
  enforceAiRateLimit,
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import type { DemoSurface } from '@/lib/demo-surface'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { Battlecard } from '@/lib/types'
import { generateStructuredJson, resolveVertexModel } from '@/lib/vertex'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ACTIONS = ['brief', 'drawdown', 'translate', 'debrief', 'knowledge', 'battlecard-coach'] as const

async function resolveSurface(req: NextRequest, action: string): Promise<DemoSurface> {
  if (action === 'knowledge') return 'client'
  return resolveDemoSurface(req)
}

export async function POST(req: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params
  if (!ACTIONS.includes(action as (typeof ACTIONS)[number])) {
    return NextResponse.json({ error: 'Unknown AI action' }, { status: 404 })
  }
  try {
    const authBlock = await requireDemoMutationAccess(req)
    if (authBlock) return authBlock
    const rateLimited = enforceAiRateLimit(req)
    if (rateLimited) return rateLimited

    const surface = await resolveSurface(req, action)
    if (action !== 'knowledge' && surface !== 'advisor') {
      return NextResponse.json(
        {
          error:
            action === 'battlecard-coach'
              ? 'Forbidden: Internal Competitor Battlecards are restricted to Advisor Workbench.'
              : `Forbidden: AI action "${action}" is restricted to Advisor Workbench.`,
        },
        { status: 403 },
      )
    }

    const parsed = await readJsonBody(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const fallbackMode = Boolean(body.fallbackMode)
    const requestedClientId = body.clientId ? String(body.clientId) : ''
    if (!requestedClientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 })
    const session = await getDemoSession(req)
    const localBypass = localPinBypassEnabled(req)
    const client = await getEnrichedClient(requestedClientId)
    if (!client) {
      if (!isClientAuthorizedForId(session, requestedClientId, localBypass)) {
        return NextResponse.json({ error: 'Forbidden: cross-client AI access denied' }, { status: 403 })
      }
      return NextResponse.json({ error: 'Client not found' }, { status: 404 })
    }
    if (!isClientAuthorizedForId(session, client.id, localBypass, client.slug)) {
      return NextResponse.json({ error: 'Forbidden: cross-client AI access denied' }, { status: 403 })
    }
    const sanitized = await loadSanitizedAiContext(client, surface)
    const question = String(body.question || '')
    if (question) {
      const refusal = checkDeterministicAiRefusal({
        surface: refusalSurface(surface),
        question,
        excludedPillars: sanitized.excludedPillars,
      })
      if (refusal.refused) {
        return NextResponse.json({
          mode: 'fallback',
          guardrail: refusal.reason,
          suggestHumanHandoff: Boolean(refusal.suggestHumanHandoff),
          data: {
            answer: refusal.response,
            citations: ['Privacy guardrail'],
            escalation: refusal.suggestHumanHandoff ? 'Talk to my advisor' : 'Refused',
          },
        })
      }
    }
    const facts = JSON.stringify(vertexClientFacts(client, sanitized))

    if (action === 'brief') {
      const result = await generateStructuredJson({
        model: resolveVertexModel(),
        systemInstruction: 'You are a senior Hong Kong Wealth & Insurance Advisory Copilot for a Manulife advisor preparing for a face-to-face or telephone meeting. You receive verified JSON of Manulife-observable holdings, MPF, VHIS/CI policies, deterministic health score, and CRM/digital signals. NEVER invent or recalculate numbers—cite only provided figures. Never mention retail banking products. Return strict JSON: { "whatChanged": string[], "topOpportunities": string[], "riskAndLossSensitivity": string, "recommendedOpeningQuestion": string, "complianceFlags": string[] }.',
        userPrompt: facts,
        fallbackData: briefFallback(client),
        fallbackMode,
      })
      return NextResponse.json(result)
    }

    if (action === 'drawdown') {
      const result = await generateStructuredJson({
        model: resolveVertexModel(),
        systemInstruction: 'You are a behavioral finance coach helping a Hong Kong advisor conduct a difficult F2F conversation with an underwater client. Using verified P&L and deterministic 3-Path JSON, return strict JSON: { "empathyOpener": string, "behavioralAnchor": string, "pathComparisonNarrative": string, "deEscalationTips": string[] }. Never blame the client or use clichés like "just stay the course."',
        userPrompt: facts,
        fallbackData: drawdownFallback(client, client.drawdown),
        fallbackMode,
      })
      return NextResponse.json(result)
    }

    if (action === 'translate') {
      const result = await generateStructuredJson({
        model: resolveVertexModel(),
        systemInstruction: 'You are an investment specialist coaching a Hong Kong insurance agent strong on protection but less experienced pitching investment products. Translate the provided product and client JSON into strict JSON: { "oneSentenceEngine": string, "realisticDownside": string, "everydayAnalogy": string, "vsTimeDepositComparison": string, "top3Objections": [{ "objection": string, "compliantResponse": string }] }. For vsTimeDepositComparison, compare the product against MPF Conservative Fund (SHK125) and/or accumulated policy dividends — never against retail banking deposit products. Avoid jargon; never imply guaranteed returns on non-guaranteed funds; never mention retail banking products.',
        userPrompt: facts,
        fallbackData: translateFallback(client, client.tax),
        fallbackMode,
      })
      return NextResponse.json(result)
    }

    if (action === 'debrief') {
      const preset = SAMPLE_TRANSCRIPTS.find((item) => item.id === body.transcriptId)
      const transcript = String(body.transcript || preset?.text || '')
      if (!transcript) return NextResponse.json({ error: 'A transcript is required' }, { status: 400 })
      const result = await generateStructuredJson({
        model: resolveVertexModel(),
        systemInstruction: 'You are a Hong Kong financial advisory compliance assistant. From the provided F2F/phone transcript and client JSON, return strict JSON: { "crmSummary": string, "updatedGoalsOrLifeEvents": string[], "suitabilityAuditTrail": { "clientObjective": string, "riskAlignment": string, "alternativesConsidered": string, "advisorAccountabilityNote": string }, "clientFollowUpEmailEn": string, "clientFollowUpSummaryZhHK": string }. State clearly that no execution occurs without explicit client approval.',
        userPrompt: JSON.stringify({ transcript, facts: vertexClientFacts(client, sanitized) }),
        fallbackData: debriefFallback(client, transcript),
        fallbackMode,
      })
      if (!fallbackMode && result.mode === 'live_vertex_ai') {
        const supabase = getSupabaseAdmin()
        await supabase.from('crm_notes').insert({
          client_id: client.id,
          channel: preset?.channel || 'Face-to-Face',
          summary: result.data.crmSummary,
          suitability_audit_log: result.data.suitabilityAuditTrail,
        })
      }
      return NextResponse.json({ ...result, transcript })
    }

    if (action === 'knowledge') {
      if (body.escalate) {
        const supabase = getSupabaseAdmin()
        await supabase.from('crm_notes').insert({
          client_id: client.id,
          channel: 'Digital Signal',
          summary: 'Client requested an F2F or phone call from the knowledge guide.',
        })
        return NextResponse.json({ mode: 'fallback', data: { answer: 'Your advisor has been asked to call. Nothing will be executed from this chat.', citations: [], escalation: 'Requested' } })
      }
      const question = String(body.question || '')
      const result = await generateStructuredJson({
        model: resolveVertexModel(),
        systemInstruction: 'You are a grounded Hong Kong wealth education assistant. Answer only from the verified client JSON and general public rules for VHIS and diversification. Return strict JSON: { "answer": string, "citations": string[], "escalation": string }. Never tell the client to buy.',
        userPrompt: JSON.stringify({ question, facts: vertexClientFacts(client, sanitized) }),
        fallbackData: knowledgeFallback(question, client),
        fallbackMode,
      })
      return NextResponse.json(result)
    }

    const supabase = getSupabaseAdmin()
    const { data: cards, error: cardsError } = await supabase.from('competitor_battlecards').select('*').eq('is_active', true)
    if (cardsError) throw cardsError
    const card = ((cards || []) as Battlecard[]).find((item) => item.id === body.battlecardId) || ((cards || []) as Battlecard[])[0]
    const guardrail = card?.compliance_guardrail || 'Do not invent competitor pricing or clauses.'
    const result = await generateStructuredJson({
      model: resolveVertexModel(),
      systemInstruction: 'You are an internal Manulife HK sales-enablement coach. Adapt the provided compliance-approved Battlecard JSON to the active client\'s verified figures. NEVER invent competitor pricing or clauses. Obey compliance_guardrail strictly. Return strict JSON: { "openingReframe": string, "clientSpecificProofPoint": string, "twoDiagnosticQuestions": [string, string], "complianceReminder": string }.',
      userPrompt: JSON.stringify({ battlecard: card, facts: vertexClientFacts(client, sanitized) }),
      fallbackData: battlecardCoachFallback(client, guardrail),
      fallbackMode,
    })
    return NextResponse.json(result)
  } catch (error) {
    return apiErrorResponse(error, 'AI request failed')
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { buildSanitizedAiContext } from '@/lib/guardrails/aiContextFilter';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';
import {
  buildFallbackTalkingPoints,
  type VerbatimTalkingPointsPayload,
} from '@/lib/ai/talkingPointsBuilder';
import type { HkLocale } from '@/lib/i18n/hkCopy';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      clientId,
      locale = 'en',
      failSafeMode = false,
    } = body as {
      clientId: string;
      locale?: HkLocale;
      failSafeMode?: boolean;
    };

    if (!clientId) {
      return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const [clientRes, holdingsRes, policiesRes, goalsRes, consentsRes, caseRes, healthRes, scanRes] =
      await Promise.all([
        supabase.from('clients').select('*').eq('id', clientId).single(),
        supabase.from('holdings').select('*').eq('client_id', clientId),
        supabase.from('policies').select('*').eq('client_id', clientId),
        supabase.from('goals').select('*').eq('client_id', clientId),
        supabase.from('consents').select('*').eq('client_id', clientId),
        supabase.from('cases').select('*').eq('client_id', clientId).maybeSingle(),
        supabase
          .from('health_claims')
          .select('status, allow_status_flag_for_advisor')
          .eq('client_id', clientId),
        supabase.from('external_policy_scans').select('id').eq('client_id', clientId).limit(1),
      ]);

    if (clientRes.error || !clientRes.data) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    // Hard server-side privacy filter BEFORE any script generation
    const sanitized = buildSanitizedAiContext({
      surface: 'advisor',
      client: clientRes.data,
      holdings: holdingsRes.data || [],
      policies: policiesRes.data || [],
      goals: goalsRes.data || [],
      consents: consentsRes.data || [],
      healthClaims: healthRes.data || [],
      riskProfileExpiresAt: caseRes.data?.risk_profile_expires_at,
    });

    const priority = calculateClosingPriority({
      id: clientRes.data.id,
      full_name: clientRes.data.full_name,
      age: clientRes.data.age,
      annual_income_hkd: Number(clientRes.data.annual_income_hkd || 0),
      risk_profile: clientRes.data.risk_profile,
      digital_intent_score: clientRes.data.digital_intent_score,
      days_since_last_contact: clientRes.data.days_since_last_contact,
      holdings: sanitized.holdings,
      policies: sanitized.policies,
      consents: consentsRes.data || [],
      riskProfileExpiresAt: caseRes.data?.risk_profile_expires_at,
      hasExternalPolicyScan: Boolean(scanRes.data && scanRes.data.length > 0),
    });

    const fallback = buildFallbackTalkingPoints({ sanitized, priority, locale });

    const langDirective =
      locale === 'yue-HK'
        ? 'Write natural spoken Hong Kong Cantonese (香港口語粵語) that a top Hong Kong wealth advisor can read aloud naturally on a client call.'
        : locale === 'zh-HK'
        ? 'Write polished, natural Hong Kong Traditional Chinese (香港繁體中文) suitable for reading aloud to a client.'
        : 'Write warm, concise, natural Hong Kong advisory English that an advisor can read aloud verbatim—zero robotic jargon.';

    const systemInstruction = `You are a Hong Kong Wealth & Protection Advisory Coach for Manulife. ${langDirective}
STRICT COMPLIANCE RULES:
1. Return ONLY valid JSON matching the exact keys: openerSpoken, valueContrastSpoken, objections (array of 3 objects with id, stallLabel, counterSpoken), softCloseSpoken, whatsappDraft, emailSubject, emailBody.
2. NEVER mention retail banking products or unconsented pillars (${sanitized.excludedPillars.join(', ') || 'none'}). Compare only against Manulife-observable sleeves (MPF Conservative SHK125, policy dividends).
3. NEVER mention private health claims, hospital names, or diagnoses.
4. Always frame recommendations as compliant options compared against "No Change" (illustrations are non-guaranteed; follow HK IA GL27 when discussing existing policies).`;

    const userPrompt = `Generate a 4-part verbatim spoken closing script for this client:
PRIORITY_TRIGGER: ${JSON.stringify(priority)}
SANITIZED_CLIENT_CONTEXT: ${JSON.stringify(sanitized)}`;

    const aiRes = await generateGroundedVertexText({
      systemInstruction,
      userPrompt,
      fallbackText: JSON.stringify(fallback),
      failSafeMode,
      temperature: 0.35,
    });

    let script: VerbatimTalkingPointsPayload = fallback;
    let mode = aiRes.mode;

    if (aiRes.mode === 'live_vertex_ai') {
      try {
        const cleaned = aiRes.text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleaned) as Partial<VerbatimTalkingPointsPayload>;
        if (parsed.openerSpoken && parsed.valueContrastSpoken && parsed.softCloseSpoken && Array.isArray(parsed.objections)) {
          script = {
            openerSpoken: parsed.openerSpoken,
            valueContrastSpoken: parsed.valueContrastSpoken,
            objections: parsed.objections.slice(0, 3),
            softCloseSpoken: parsed.softCloseSpoken,
            whatsappDraft: parsed.whatsappDraft || fallback.whatsappDraft,
            emailSubject: parsed.emailSubject || fallback.emailSubject,
            emailBody: parsed.emailBody || fallback.emailBody,
          };
        } else {
          mode = 'auto_recovered_fallback';
        }
      } catch {
        mode = 'auto_recovered_fallback';
      }
    }

    return NextResponse.json({
      script,
      priority,
      mode,
      locale,
      auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate talking points';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

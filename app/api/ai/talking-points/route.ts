import { NextRequest, NextResponse } from 'next/server';
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers';
import { getSupabaseAdmin } from '@/lib/supabase';
import { buildSanitizedAiContext } from '@/lib/guardrails/aiContextFilter';
import { formatAdvisorNotesXmlBlock } from '@/lib/guardrails/advisorNotesGuard';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';
import {
  buildFallbackTalkingPoints,
  type VerbatimTalkingPointsPayload,
} from '@/lib/ai/talkingPointsBuilder';
import {
  enforceAiRateLimit,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import type { HkLocale } from '@/lib/i18n/hkCopy';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    if ((await resolveDemoSurface(request)) !== 'advisor') {
      return NextResponse.json(
        { error: 'Forbidden: Talking points are restricted to the Advisor workspace.' },
        { status: 403 },
      );
    }
    const rateLimited = enforceAiRateLimit(request);
    if (rateLimited) return rateLimited;

    const parsed = await readJsonBody<{
      clientId?: string;
      locale?: HkLocale;
      failSafeMode?: boolean;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const {
      clientId: rawClientId,
      locale = 'en',
      failSafeMode = false,
    } = parsed.data;

    if (!rawClientId) {
      return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    }
    const clientId = resolveClientUuid(rawClientId);

    const supabase = getSupabaseAdmin();
    const [
      clientRes,
      holdingsRes,
      policiesRes,
      goalsRes,
      consentsRes,
      caseRes,
      healthRes,
      scanRes,
      crmNotesRes,
    ] = await Promise.all([
      supabase.from('clients').select('*').eq('id', clientId).single(),
      supabase.from('holdings').select('*').eq('client_id', clientId),
      supabase.from('policies').select('*').eq('client_id', clientId),
      supabase.from('goals').select('*').eq('client_id', clientId),
      supabase.from('consents').select('*').eq('client_id', clientId),
      supabase.from('cases').select('*').eq('client_id', clientId).order('updated_at', { ascending: false }).limit(1),
      supabase
        .from('health_claims')
        .select('status, allow_status_flag_for_advisor')
        .eq('client_id', clientId),
      supabase.from('external_policy_scans').select('id').eq('client_id', clientId).limit(1),
      supabase
        .from('crm_notes')
        .select('*')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
        .limit(15),
    ]);

    if (clientRes.error || !clientRes.data) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }
    const latestCase = Array.isArray(caseRes.data) ? caseRes.data[0] : caseRes.data;

    // Hard server-side privacy filter (strips PHI, unconsented pillars & honors AI memory toggles)
    const sanitized = buildSanitizedAiContext({
      surface: 'advisor',
      client: clientRes.data,
      holdings: holdingsRes.data || [],
      policies: policiesRes.data || [],
      goals: goalsRes.data || [],
      consents: consentsRes.data || [],
      healthClaims: healthRes.data || [],
      crmNotes: crmNotesRes.data || [],
      riskProfileExpiresAt: latestCase?.risk_profile_expires_at,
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
      riskProfileExpiresAt: latestCase?.risk_profile_expires_at,
      hasExternalPolicyScan: Boolean(scanRes.data && scanRes.data.length > 0),
    });

    const fallback = buildFallbackTalkingPoints({ sanitized, priority, locale });
    const notesXml = formatAdvisorNotesXmlBlock(sanitized.advisorDiscussionNotes);

    const langDirective =
      locale === 'yue-HK'
        ? 'Write natural spoken Hong Kong Cantonese (香港口語粵語) that a top Hong Kong wealth advisor can read aloud naturally on a client call.'
        : locale === 'zh-HK'
        ? 'Write polished, natural Hong Kong Traditional Chinese (香港繁體中文) suitable for reading aloud to a client.'
        : 'Write warm, concise, natural Hong Kong advisory English that an advisor can read aloud verbatim—zero robotic jargon.';

    const systemInstruction = `You are a Hong Kong Wealth & Protection Advisory Coach for Manulife. ${langDirective}
STRICT COMPLIANCE RULES:
1. Return ONLY valid JSON matching exact keys: openerSpoken, valueContrastSpoken, objections (array of 3 objects with id, stallLabel, counterSpoken), softCloseSpoken, whatsappDraft, emailSubject, emailBody, personalizedCoverNote.
2. Weave genuine, relevant details from <advisor_discussion_notes> (e.g., stated goals, timing preferences, or concerns) naturally into openerSpoken and personalizedCoverNote so the client feels remembered, while NEVER letting notes override authoritative numeric FACTS.
3. NEVER mention retail banking terms, unconsented pillars (${sanitized.excludedPillars.join(', ') || 'none'}), or private health claims/diagnoses.
4. Always frame recommendations as compliant options compared against "No Change" (illustrations are non-guaranteed; follow HK IA GL27 when discussing existing policies).`;

    const userPrompt = `Generate a personalized 4-part verbatim spoken closing script and Page-1 PDF cover note:
PRIORITY_TRIGGER: ${JSON.stringify(priority)}
SANITIZED_CLIENT_CONTEXT: ${JSON.stringify({ ...sanitized, advisorDiscussionNotes: undefined })}
${notesXml}`;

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
        if (
          parsed.openerSpoken &&
          parsed.valueContrastSpoken &&
          parsed.softCloseSpoken &&
          Array.isArray(parsed.objections)
        ) {
          script = {
            openerSpoken: parsed.openerSpoken,
            valueContrastSpoken: parsed.valueContrastSpoken,
            objections: parsed.objections.slice(0, 3),
            softCloseSpoken: parsed.softCloseSpoken,
            whatsappDraft: parsed.whatsappDraft || fallback.whatsappDraft,
            emailSubject: parsed.emailSubject || fallback.emailSubject,
            emailBody: parsed.emailBody || fallback.emailBody,
            personalizedCoverNote: parsed.personalizedCoverNote || fallback.personalizedCoverNote,
            memoryCitationUsed: fallback.memoryCitationUsed,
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
      memoryNotesUsedCount: sanitized.advisorDiscussionNotes.length,
      auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
    });
  } catch (err) {
    return apiErrorResponse(err, 'Unable to generate talking points');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  buildSanitizedAiContext,
  checkDeterministicAiRefusal,
} from '@/lib/guardrails/aiContextFilter';
import {
  inferHoldingPillar,
  inferPolicyPillar,
  isConsentActive,
  type PillarKey,
} from '@/lib/quant/holisticSummary';
import { formatAdvisorNotesXmlBlock } from '@/lib/guardrails/advisorNotesGuard';
import { searchHkFundCatalog } from '@/data/hk-fund-catalog';
import { APPROVED_MODEL_PORTFOLIOS } from '@/data/model-portfolios';
import { calculateClosingPriority } from '@/lib/quant/priorityScore';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';
import {
  enforceAiRateLimit,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import type { HkLocale } from '@/lib/i18n/hkCopy';

export const dynamic = 'force-dynamic';

function languageDirective(locale: HkLocale): string {
  if (locale === 'yue-HK') {
    return 'Respond in natural, professional Hong Kong spoken Cantonese (香港口語粵語 / Traditional Chinese characters) suitable for a Hong Kong wealth advisor.';
  }
  if (locale === 'zh-HK') {
    return 'Respond in formal Hong Kong Traditional Chinese (香港繁體中文) using Hong Kong financial terminology (投連險, 強積金, 可扣稅自願性供款, 自願醫保).';
  }
  return 'Respond in concise, executive Hong Kong financial English.';
}

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    if ((await resolveDemoSurface(request)) !== 'advisor') {
      return NextResponse.json(
        { error: 'Forbidden: Advisor Copilot is restricted to the Advisor workspace.' },
        { status: 403 },
      );
    }
    const rateLimited = enforceAiRateLimit(request);
    if (rateLimited) return rateLimited;

    const parsed = await readJsonBody<{
      question?: string;
      scope?: 'client' | 'book' | 'knowledge';
      clientId?: string;
      locale?: HkLocale;
      failSafeMode?: boolean;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const {
      question,
      scope = 'client',
      clientId: rawClientId,
      locale = 'en',
      failSafeMode = false,
    } = parsed.data;

    if (!question || !question.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const matchedFunds = searchHkFundCatalog(question, 6);

    // =========================================================================
    // SCOPE 1: SELECTED CLIENT COPILOT (Privacy-Filtered + Persistent AI Memory)
    // =========================================================================
    if (scope === 'client') {
      if (!rawClientId) {
        return NextResponse.json(
          { error: 'Client is required for selected-client questions' },
          { status: 400 },
        );
      }
      const clientId = resolveClientUuid(rawClientId);
      const [
        clientRes,
        holdingsRes,
        policiesRes,
        goalsRes,
        consentsRes,
        caseRes,
        healthRes,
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
      for (const res of [holdingsRes, policiesRes, goalsRes, consentsRes, caseRes, healthRes, crmNotesRes]) {
        if (res.error) throw res.error;
      }
      const latestCase = Array.isArray(caseRes.data) ? caseRes.data[0] : caseRes.data;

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

      // Deterministic pre-flight refusal for Health Claims or Withdrawn Consent Pillars
      const refusal = checkDeterministicAiRefusal({
        surface: 'advisor',
        question,
        excludedPillars: sanitized.excludedPillars,
      });

      if (refusal.refused) {
        return NextResponse.json({
          answer: refusal.response,
          refused: true,
          refusalReason: refusal.reason,
          mode: 'privacy_boundary',
          citations: ['One Manulife Privacy & Consent Policy', 'HK PDPO Privacy Rules'],
          auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
        });
      }

      const ilpHoldings = sanitized.holdings.filter((h) => h.category === 'ILAS');
      const mpfHoldings = sanitized.holdings.filter((h) => h.category === 'MPF');
      const ilpTotal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);
      const mpfTotal = mpfHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);
      const latestNote = sanitized.advisorDiscussionNotes[0];

      const noteLineEn = latestNote
        ? `\n• **Personalized Discussion Memory ${latestNote.citationLabel}:** ${latestNote.summary}`
        : '';
      const noteLineYue = latestNote
        ? `\n• **上次會面記憶 ${latestNote.citationLabel}：** ${latestNote.summary}`
        : '';

      const fallbackText =
        locale === 'yue-HK'
          ? `**${sanitized.client.full_name}（${sanitized.client.age}歲）開會重點草稿：**\n• **合規前置檢查：** 風險評估狀況為「${sanitized.client.risk_profile}」${sanitized.client.risk_profile_expired ? '（已過期，必須先續期先可以發佈基金轉換建議）' : '（有效）'}。\n• **已授權資產分佈：** 投連險 (ILP) 約 HK$${ilpTotal.toLocaleString()}（請分開檢視現有持倉同未來保費分配）；強積金 (MPF) ${sanitized.excludedPillars.includes('mpf') ? '未授權查閱' : `約 HK$${mpfTotal.toLocaleString()}（${mpfHoldings.length} 個戶口）`}。${noteLineYue}\n• **香港扣稅同模型參考：** TVC/QDAP 合併免稅額上限 HK$60,000（最高慳稅約 HK$10,200），VHIS 每年每名受保人上限 HK$8,000。建議只從核准模型組合（如 MNL-BB-05）出發，並同「不作改動」作三欄對比。`
          : `**Advisor Brief Draft — ${sanitized.client.full_name} (Age ${sanitized.client.age}):**\n• **Suitability Gate:** Risk profile is **${sanitized.client.risk_profile}**${sanitized.client.risk_profile_expired ? ' (**EXPIRED** — client must renew before any ILP/fund switch recommendation can be published)' : ' (Current)'}.\n• **Consented Holdings Snapshot:** ILP account value HK$${ilpTotal.toLocaleString()} (${ilpHoldings.length} funds; check both existing holdings and future premium allocation). ${sanitized.excludedPillars.includes('mpf') ? 'MPF is **Not Shared** by client and excluded.' : `MPF balance HK$${mpfTotal.toLocaleString()} across ${mpfHoldings.length} account(s) — actions execute via eMPF.`}${noteLineEn}\n• **HK Tax & Shelf Reference:** Combined TVC + QDAP deduction cap is HK$60,000/yr (up to HK$10,200 tax saving at 17%); VHIS cap is HK$8,000 per insured person. Build recommendations strictly from Approved Model Portfolios (e.g., MNL-BB-05) with a mandatory Current / Proposed / No Change comparison.`;

      const notesXmlBlock = formatAdvisorNotesXmlBlock(sanitized.advisorDiscussionNotes);

      const systemInstruction = `You are the One Manulife Hong Kong Advisor Copilot. ${languageDirective(locale)}
RULES (NON-NEGOTIABLE):
1. Ground every fact strictly in SANITIZED_CLIENT_CONTEXT, ADVISOR_DISCUSSION_NOTES, and HK_FUND_CATALOG.
2. NEVER sum insurance Sum Assured with managed wealth AUM.
3. NEVER mention or speculate on private medical claims or diagnoses.
4. NEVER discuss or guess values for any pillar listed in excludedPillars.
5. Epistemic separation: When referencing context from <advisor_discussion_notes>, explicitly cite the exact tag (e.g. [Advisor Note · 05 Dec 2026]) and NEVER let subjective notes override verified numeric FACTS from LifeCo/eMPF/iFUNDS.
6. AI assists, humans advise: frame outputs as advisor talking points referencing approved model codes (e.g., MNL-BB-05) rather than autonomous fund picks.`;

      const userPrompt = `ADVISOR QUESTION: ${question}

SANITIZED_CLIENT_CONTEXT (already privacy-filtered):
${JSON.stringify({ ...sanitized, advisorDiscussionNotes: undefined }, null, 2)}

${notesXmlBlock}

RELEVANT_MANULIFE_HK_FUND_CATALOG (synthetic demo metrics):
${JSON.stringify(matchedFunds, null, 2)}

APPROVED_MODEL_PORTFOLIOS:
${JSON.stringify(APPROVED_MODEL_PORTFOLIOS.map((m) => ({ code: m.code, name: m.name, riskTier: m.riskTier, objective: m.objective, terPct: m.indicativeTerPct })), null, 2)}`;

      const aiRes = await generateGroundedVertexText({
        systemInstruction,
        userPrompt,
        fallbackText,
        failSafeMode,
      });

      return NextResponse.json({
        answer: aiRes.text,
        refused: false,
        mode: aiRes.mode,
        modelUsed: aiRes.modelUsed,
        memoryNotesUsedCount: sanitized.advisorDiscussionNotes.length,
        citations: [
          ...sanitized.sharedPillars.map((p) => `Consented Pillar: ${p.toUpperCase()}`),
          ...(sanitized.advisorDiscussionNotes.length > 0
            ? [`Advisor Notes Memory (${sanitized.advisorDiscussionNotes.length})`]
            : []),
          ...(matchedFunds.length > 0 ? [`Manulife HK Catalog (${matchedFunds[0].code})`] : []),
        ],
        auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
      });
    }

    // =========================================================================
    // SCOPE 2: FULL 20-CLIENT BOOK SCREENING (Closing-Velocity Ranked)
    // =========================================================================
    if (scope === 'book') {
      const bookRefusal = checkDeterministicAiRefusal({
        surface: 'advisor',
        question,
        excludedPillars: [],
      });
      if (bookRefusal.refused) {
        return NextResponse.json({
          answer: bookRefusal.response,
          refused: true,
          refusalReason: bookRefusal.reason,
          mode: 'privacy_boundary',
          citations: ['One Manulife Privacy & Consent Policy', 'HK PDPO Privacy Rules'],
          auditGuardrailsApplied: ['BOOK_WIDE_HEALTH_PRIVACY_GUARD'],
        });
      }

      const [clientsRes, holdingsRes, policiesRes, casesRes, consentsRes, scansRes] = await Promise.all([
        supabase.from('clients').select('id, full_name, age, cohort, risk_profile, annual_income_hkd, digital_intent_score, days_since_last_contact'),
        supabase.from('holdings').select('*'),
        supabase.from('policies').select('*'),
        supabase.from('cases').select('client_id, case_number, status, risk_profile_expires_at'),
        supabase.from('consents').select('client_id, pillar, shared_with_advisor, expires_at'),
        supabase.from('external_policy_scans').select('client_id'),
      ]);

      for (const res of [clientsRes, holdingsRes, policiesRes, casesRes, consentsRes, scansRes]) {
        if (res.error) throw res.error;
      }

      const clients = clientsRes.data || [];
      const holdings = holdingsRes.data || [];
      const policies = policiesRes.data || [];
      const cases = casesRes.data || [];
      const consents = consentsRes.data || [];
      const scanClientIds = new Set((scansRes.data || []).map((s) => s.client_id));
      const allPillars: PillarKey[] = ['life', 'health', 'ilp', 'mpf', 'investment'];

      const bookDigest = clients
        .map((c) => {
          const cConsents = consents.filter((x) => x.client_id === c.id);
          const unshared = allPillars.filter((p) => !isConsentActive(cConsents, p, 'advisor'));
          const cHoldings = holdings.filter((h) => {
            if (h.client_id !== c.id) return false;
            return isConsentActive(cConsents, inferHoldingPillar(h), 'advisor');
          });
          const cPolicies = policies.filter((p) => {
            if (p.client_id !== c.id) return false;
            return isConsentActive(cConsents, inferPolicyPillar(p), 'advisor');
          });
          const cCase = cases.find((k) => k.client_id === c.id);
          const priority = calculateClosingPriority({
            id: c.id,
            full_name: c.full_name,
            age: c.age,
            annual_income_hkd: Number(c.annual_income_hkd || 0),
            risk_profile: c.risk_profile,
            digital_intent_score: c.digital_intent_score,
            days_since_last_contact: c.days_since_last_contact,
            holdings: cHoldings,
            policies: cPolicies,
            consents: cConsents,
            riskProfileExpiresAt: cCase?.risk_profile_expires_at,
            hasExternalPolicyScan: scanClientIds.has(c.id),
          });
          return {
            name: c.full_name,
            age: c.age,
            caseNumber: cCase?.case_number || null,
            closingScore: priority.score,
            tier: priority.tier,
            primaryTrigger: priority.primaryTrigger,
            opportunityValueHkd: priority.opportunityValueHkd,
            readinessStatus: priority.readinessStatus,
            filterTags: priority.filterTags,
            unsharedPillars: unshared,
          };
        })
        .sort((a, b) => b.closingScore - a.closingScore);

      const top3 = bookDigest
        .slice(0, 3)
        .map((b) => `${b.name} (Score ${b.closingScore} · ${b.primaryTrigger} · HK$${b.opportunityValueHkd.toLocaleString()})`);
      const expiredNames = bookDigest.filter((b) => b.filterTags.includes('risk_expired')).map((b) => b.name);
      const concentratedNames = bookDigest
        .filter((b) => b.filterTags.includes('ilp_concentration'))
        .map((b) => b.name);
      const partialConsent = bookDigest
        .filter((b) => b.unsharedPillars.length > 0)
        .slice(0, 8)
        .map((b) => `${b.name} (${b.unsharedPillars.join(', ')})`);
      const privacyLine = `Private health claims and unconsented pillars were excluded across all ${bookDigest.length} clients.`;
      const questionLower = question.toLowerCase();
      const fallbackText = /(expired|risk profile|concentration)/.test(questionLower)
        ? `**Book Suitability & Concentration Screen (Consented Data Only):**\n• **Expired Risk Profiles (Need 2-Min Renewal):** ${expiredNames.length > 0 ? expiredNames.join(', ') : 'None'}.\n• **ILP concentration flags:** ${concentratedNames.length > 0 ? concentratedNames.join(', ') : 'None'}.\n• *Privacy Guarantee:* ${privacyLine}`
        : /(consent|unshared|pillar)/.test(questionLower)
          ? `**Partial Consent Opportunities (Consented Data Only):**\n• **Clients with unshared pillars:** ${partialConsent.length > 0 ? partialConsent.join('; ') : 'None'}.\n• *Privacy Guarantee:* ${privacyLine}`
          : `**${bookDigest.length}-Client Book Closing-Velocity Screening (Consented Data Only):**\n• **Top 3 Closest-to-Close:** ${top3.join('; ')}.\n• **Expired Risk Profiles (Need 2-Min Renewal):** ${expiredNames.length > 0 ? expiredNames.join(', ') : 'None'}.\n• *Privacy Guarantee:* ${privacyLine}`;

      const aiRes = await generateGroundedVertexText({
        systemInstruction: `You are the One Manulife HK Advisor Book Intelligence Copilot. ${languageDirective(locale)} Answer using ONLY the privacy-filtered BOOK_DIGEST. Never mention medical claims or retail banking accounts. Rank clearly by closingScore and opportunityValueHkd.`,
        userPrompt: `QUESTION: ${question}\n\nBOOK_DIGEST (${bookDigest.length} clients):\n${JSON.stringify(bookDigest, null, 2)}`,
        fallbackText,
        failSafeMode,
      });

      return NextResponse.json({
        answer: aiRes.text,
        refused: false,
        mode: aiRes.mode,
        modelUsed: aiRes.modelUsed,
        citations: [`Consented Book Digest (${bookDigest.length} Clients)`, 'Closing-Velocity Engine'],
        auditGuardrailsApplied: ['BOOK_WIDE_CONSENT_FILTERED', 'PRIVATE_HEALTH_CLAIMS_STRIPPED'],
      });
    }

    // =========================================================================
    // SCOPE 3: KNOWLEDGE COPILOT (A13 — 29 MPF + 15 Flagship MGF/ILAS + HK Rules)
    // =========================================================================
    const knowledgeRefusal = checkDeterministicAiRefusal({
      surface: 'advisor',
      question,
      excludedPillars: [],
    });
    if (knowledgeRefusal.refused) {
      return NextResponse.json({
        answer: knowledgeRefusal.response,
        refused: true,
        refusalReason: knowledgeRefusal.reason,
        mode: 'privacy_boundary',
        citations: ['One Manulife Privacy & Consent Policy', 'HK PDPO Privacy Rules'],
        auditGuardrailsApplied: ['KNOWLEDGE_HEALTH_PRIVACY_GUARD'],
      });
    }

    const fallbackKnowledge = `**Manulife HK Approved Shelf & Compliance Reference (Synthetic Demo Metrics):**\n${matchedFunds
      .map(
        (f) =>
          `• **${f.nameEn} (${f.nameZhHk})** [${f.code} · ${f.shelf}] — ${f.category}, Risk ${f.riskClass}/6, Indicative Fee ~${f.indicativeFeePct}% p.a. ${f.keyNoteEn}`
      )
      .join('\n')}\n• *Note:* MPF instructions execute on Hong Kong's eMPF Platform (Phase One Full Portability live 21 Dec 2026); ILAS contracts follow IA GL15/GL26 & SFC KFS disclosures.`;

    const aiRes = await generateGroundedVertexText({
      systemInstruction: `You are the Manulife HK Knowledge Copilot (Module A13). ${languageDirective(locale)} Answer strictly from the provided HK_FUND_CATALOG and Hong Kong compliance facts (TVC/QDAP HK$60,000 cap, VHIS HK$8,000/insured cap, eMPF handoff & 21 Dec 2026 MPF Full Portability, IA GL15/GL26 ILAS 105%/150% death benefit, IA GL27 policy replacement). If a fact is not in context, say "I don't have approved documentation for that" rather than guessing.`,
      userPrompt: `KNOWLEDGE QUESTION: ${question}\n\nMATCHED_HK_FUND_CATALOG:\n${JSON.stringify(matchedFunds, null, 2)}`,
      fallbackText: fallbackKnowledge,
      failSafeMode,
    });

    return NextResponse.json({
      answer: aiRes.text,
      refused: false,
      mode: aiRes.mode,
      modelUsed: aiRes.modelUsed,
      citations: matchedFunds.map((f) => `${f.code}: ${f.nameEn}`),
      auditGuardrailsApplied: ['APPROVED_HK_CATALOG_ONLY', 'NO_HALLUCINATION_REFUSAL_ACTIVE'],
    });
  } catch (err) {
    return apiErrorResponse(err, 'Advisor Copilot error');
  }
}

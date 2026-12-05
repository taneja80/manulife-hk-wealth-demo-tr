import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  buildSanitizedAiContext,
  checkDeterministicAiRefusal,
} from '@/lib/guardrails/aiContextFilter';
import { searchHkFundCatalog } from '@/data/hk-fund-catalog';
import { APPROVED_MODEL_PORTFOLIOS } from '@/data/model-portfolios';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';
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
    const body = await request.json();
    const {
      question,
      scope = 'client', // 'client' | 'book' | 'knowledge'
      clientId,
      locale = 'en',
      failSafeMode = false,
    } = body as {
      question: string;
      scope?: 'client' | 'book' | 'knowledge';
      clientId?: string;
      locale?: HkLocale;
      failSafeMode?: boolean;
    };

    if (!question || !question.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const matchedFunds = searchHkFundCatalog(question, 6);

    // =========================================================================
    // SCOPE 1: SELECTED CLIENT COPILOT (Privacy-Filtered + Hard Refusals)
    // =========================================================================
    if (scope === 'client' && clientId) {
      const [clientRes, holdingsRes, policiesRes, goalsRes, consentsRes, caseRes, healthRes] =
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
        ]);

      if (clientRes.error || !clientRes.data) {
        return NextResponse.json({ error: 'Client not found' }, { status: 404 });
      }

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
          mode: 'deterministic_guardrail',
          citations: ['One Manulife Privacy & Consent Policy', 'HK PDPO Guardrail Engine'],
          auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
        });
      }

      const ilpHoldings = sanitized.holdings.filter((h) => h.category === 'ILAS');
      const mpfHoldings = sanitized.holdings.filter((h) => h.category === 'MPF');
      const ilpTotal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);
      const mpfTotal = mpfHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);

      const fallbackText =
        locale === 'yue-HK'
          ? `**${sanitized.client.full_name}（${sanitized.client.age}歲）開會重點草稿：**\n• **合規前置檢查：** 風險評估狀況為「${sanitized.client.risk_profile}」${sanitized.client.risk_profile_expired ? '（已過期，必須先續期先可以發佈基金轉換建議）' : '（有效）'}。\n• **已授權資產分佈：** 投連險 (ILP) 約 HK$${ilpTotal.toLocaleString()}（請分開檢視現有持倉同未來保費分配）；強積金 (MPF) ${sanitized.excludedPillars.includes('mpf') ? '未授權查閱' : `約 HK$${mpfTotal.toLocaleString()}（${mpfHoldings.length} 個戶口）`}。\n• **香港扣稅同模型參考：** TVC/QDAP 合併免稅額上限 HK$60,000（最高慳稅約 HK$10,200），VHIS 每年每名受保人上限 HK$8,000。建議只從核准模型組合（如 MNL-BB-05）出發，並同「不作改動」作三欄對比。`
          : `**Advisor Brief Draft — ${sanitized.client.full_name} (Age ${sanitized.client.age}):**\n• **Suitability Gate:** Risk profile is **${sanitized.client.risk_profile}**${sanitized.client.risk_profile_expired ? ' (**EXPIRED** — client must renew before any ILP/fund switch recommendation can be published)' : ' (Current)'}.\n• **Consented Holdings Snapshot:** ILP account value HK$${ilpTotal.toLocaleString()} (${ilpHoldings.length} funds; check both existing holdings and future premium allocation). ${sanitized.excludedPillars.includes('mpf') ? 'MPF is **Not Shared** by client and excluded.' : `MPF balance HK$${mpfTotal.toLocaleString()} across ${mpfHoldings.length} account(s) — actions execute via eMPF.`}\n• **HK Tax & Shelf Reference:** Combined TVC + QDAP deduction cap is HK$60,000/yr (up to HK$10,200 tax saving at 17%); VHIS cap is HK$8,000 per insured person. Build recommendations strictly from Approved Model Portfolios (e.g., MNL-BB-05) with a mandatory Current / Proposed / No Change comparison.`;

      const systemInstruction = `You are the One Manulife Hong Kong Advisor Copilot. ${languageDirective(locale)}
RULES (NON-NEGOTIABLE):
1. Ground every fact strictly in the provided SANITIZED_CLIENT_CONTEXT and HK_FUND_CATALOG.
2. NEVER sum insurance Sum Assured with managed wealth AUM.
3. NEVER mention or speculate on private medical claims or diagnoses.
4. NEVER discuss or guess values for any pillar listed in excludedPillars.
5. AI assists, humans advise: frame outputs as advisor talking points referencing approved model codes (e.g., MNL-BB-05) rather than autonomous fund picks.
6. Cite source systems explicitly in brackets, e.g. [LifeCo ILAS], [HK Retirement / eMPF], [Deterministic HK Tax Rules].`;

      const userPrompt = `ADVISOR QUESTION: ${question}

SANITIZED_CLIENT_CONTEXT (already privacy-filtered):
${JSON.stringify(sanitized, null, 2)}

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
        citations: [
          ...sanitized.sharedPillars.map((p) => `Consented Pillar: ${p.toUpperCase()}`),
          ...(matchedFunds.length > 0 ? [`Manulife HK Catalog (${matchedFunds[0].code})`] : []),
        ],
        auditGuardrailsApplied: sanitized.auditGuardrailsApplied,
      });
    }

    // =========================================================================
    // SCOPE 2: FULL BOOK SCREENING (Closing-Velocity Digests)
    // =========================================================================
    if (scope === 'book') {
      const { calculateClosingPriority } = await import('@/lib/quant/priorityScore');
      const [clientsRes, holdingsRes, policiesRes, casesRes, consentsRes, scansRes, handoffRes] = await Promise.all([
        supabase.from('clients').select('id, full_name, age, cohort, risk_profile, annual_income_hkd, days_since_last_contact, digital_intent_score'),
        supabase.from('holdings').select('client_id, category, product_name, market_value_hkd, cost_basis_hkd, annual_fee_pct, asset_class, pillar'),
        supabase.from('policies').select('client_id, policy_type, plan_name, sum_assured_hkd, annual_premium_hkd, status, tax_deductible, pillar'),
        supabase.from('cases').select('client_id, case_number, status, risk_profile_expires_at'),
        supabase.from('consents').select('client_id, pillar, shared_with_advisor'),
        supabase.from('external_policy_scans').select('client_id'),
        supabase
          .from('case_timeline_events')
          .select('client_id, event_type, title')
          .or('event_type.eq.ai_warm_handoff_to_advisor,title.ilike.%warm ai handoff%'),
      ]);

      const clients = clientsRes.data || [];
      const holdings = holdingsRes.data || [];
      const policies = policiesRes.data || [];
      const cases = casesRes.data || [];
      const consents = consentsRes.data || [];
      const scanClientIds = new Set((scansRes.data || []).map((row) => row.client_id as string));
      const warmHandoffIds = new Set((handoffRes.data || []).map((row) => row.client_id as string));

      const bookDigest = clients.map((c) => {
        const cConsents = consents.filter((x) => x.client_id === c.id);
        const unshared = cConsents.filter((x) => !x.shared_with_advisor).map((x) => x.pillar);
        const cHoldings = holdings.filter((h) => {
          if (h.client_id !== c.id) return false;
          if (h.category === 'MPF' && unshared.includes('mpf')) return false;
          if (h.category === 'ILAS' && unshared.includes('ilp')) return false;
          if (h.category !== 'MPF' && h.category !== 'ILAS' && unshared.includes('investment')) return false;
          return true;
        });
        const cPolicies = policies.filter((p) => {
          if (p.client_id !== c.id) return false;
          if (p.policy_type === 'VHIS' && unshared.includes('health')) return false;
          if (p.policy_type !== 'VHIS' && unshared.includes('life')) return false;
          return true;
        });
        const total = cHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);
        const hkChina = cHoldings
          .filter((h) => h.asset_class === 'HK/China Equity')
          .reduce((s, h) => s + Number(h.market_value_hkd), 0);
        const cCase = cases.find((k) => k.client_id === c.id);
        const expired = Boolean(
          cCase?.risk_profile_expires_at && new Date(cCase.risk_profile_expires_at).getTime() < Date.now()
        );
        const closing = calculateClosingPriority({
          id: c.id,
          full_name: c.full_name,
          age: Number(c.age),
          annual_income_hkd: Number(c.annual_income_hkd),
          risk_profile: String(c.risk_profile || 'Moderate'),
          digital_intent_score: Number(c.digital_intent_score ?? 60),
          days_since_last_contact: Number(c.days_since_last_contact ?? 0),
          holdings: cHoldings.map((h) => ({
            category: String(h.category),
            product_name: String(h.product_name || ''),
            market_value_hkd: Number(h.market_value_hkd),
            cost_basis_hkd: Number(h.cost_basis_hkd || 0),
            annual_fee_pct: Number(h.annual_fee_pct || 0),
            asset_class: String(h.asset_class || ''),
            pillar: h.pillar ? String(h.pillar) : null,
          })),
          policies: cPolicies.map((p) => ({
            policy_type: String(p.policy_type),
            plan_name: String(p.plan_name || ''),
            sum_assured_hkd: Number(p.sum_assured_hkd),
            annual_premium_hkd: Number(p.annual_premium_hkd || 0),
            status: String(p.status || 'Active'),
            tax_deductible: Boolean(p.tax_deductible),
            pillar: p.pillar ? String(p.pillar) : null,
          })),
          consents: cConsents.map((row) => ({
            pillar: row.pillar as 'life' | 'health' | 'ilp' | 'mpf' | 'investment',
            shared_with_advisor: Boolean(row.shared_with_advisor),
          })),
          riskProfileExpiresAt: cCase?.risk_profile_expires_at || null,
          hasWarmHandoff: warmHandoffIds.has(c.id),
          hasExternalPolicyScan: scanClientIds.has(c.id),
        });
        return {
          name: c.full_name,
          age: c.age,
          cohort: c.cohort,
          consentedWealthHkd: total,
          hkChinaExposurePct: total > 0 ? Math.round((hkChina / total) * 100) : 0,
          riskProfileExpired: expired,
          unsharedPillars: unshared,
          caseNumber: cCase?.case_number || null,
          closingScore: closing.score,
          primaryTrigger: closing.primaryTrigger,
          opportunityValueHkd: closing.opportunityValueHkd,
          readinessStatus: closing.readinessStatus,
          filterTags: closing.filterTags,
          isReadyToClose: closing.isReadyToClose,
          tier: closing.tier,
        };
      });

      const ranked = [...bookDigest].sort((a, b) => b.closingScore - a.closingScore);
      const expiredNames = bookDigest.filter((b) => b.riskProfileExpired).map((b) => b.name);
      const concentrated = bookDigest.filter((b) => b.hkChinaExposurePct >= 50).map((b) => `${b.name} (${b.hkChinaExposurePct}%)`);
      const unsharedList = bookDigest.filter((b) => b.unsharedPillars.length > 0).map((b) => `${b.name} (${b.unsharedPillars.join(', ')})`);
      const topClose = ranked.slice(0, 3).map((b) => `${b.name} (score ${b.closingScore}: ${b.primaryTrigger})`);
      const maturing = bookDigest.filter((b) => b.filterTags.includes('maturing_policy')).map((b) => b.name);
      const stepUp = bookDigest.filter((b) => b.filterTags.includes('premium_step_up')).map((b) => b.name);
      const zeroProtection = bookDigest.filter((b) => b.filterTags.includes('zero_protection')).map((b) => b.name);

      const fallbackText = `**${bookDigest.length}-Client Book Screening Summary (Consented Data Only):**\n• **Top Closest-to-Close:** ${topClose.join('; ') || 'None'}.\n• **Maturing Policy / Age-50 Step-Up:** ${[...maturing, ...stepUp].join(', ') || 'None detected'}.\n• **Zero Manulife Protection (Investment-only):** ${zeroProtection.join(', ') || 'None detected'}.\n• **Expired Risk Profiles (Blocking Recommendations):** ${expiredNames.length > 0 ? expiredNames.join(', ') : 'None currently expired'}.\n• **High HK/China Concentration (>=50%):** ${concentrated.length > 0 ? concentrated.join(', ') : 'None detected'}.\n• **Partial Consent (Value-Exchange Opportunity):** ${unsharedList.length > 0 ? unsharedList.join(', ') : 'All pillars shared'}.\n• *Privacy Guarantee:* Private health claims and unconsented pillars were excluded across all ${bookDigest.length} clients.`;

      const aiRes = await generateGroundedVertexText({
        systemInstruction: `You are the One Manulife HK Advisor Book Intelligence Copilot. ${languageDirective(locale)} Answer using ONLY the privacy-filtered BOOK_DIGEST (includes closingScore, primaryTrigger, opportunityValueHkd, readinessStatus, filterTags). Prefer ranking by closingScore for "closest-to-close" questions. Never mention medical claims. Keep answers crisp with bullet points and numbers.`,
        userPrompt: `QUESTION: ${question}\n\nBOOK_DIGEST (${bookDigest.length} clients):\n${JSON.stringify(ranked, null, 2)}`,
        fallbackText,
        failSafeMode,
      });

      return NextResponse.json({
        answer: aiRes.text,
        refused: false,
        mode: aiRes.mode,
        modelUsed: aiRes.modelUsed,
        citations: [`Consented Book Digest (${bookDigest.length} Clients)`, 'Closing-Velocity Prioritisation Engine', 'One Manulife Consent Ledger'],
        auditGuardrailsApplied: ['BOOK_WIDE_CONSENT_FILTERED', 'PRIVATE_HEALTH_CLAIMS_STRIPPED', 'CLOSING_PRIORITY_DIGEST'],
      });
    }

    // =========================================================================
    // SCOPE 3: KNOWLEDGE COPILOT (A13 — 29 MPF + 15 Flagship MGF/ILAS + HK Rules)
    // =========================================================================
    const fallbackKnowledge = `**Manulife HK Approved Shelf & Compliance Reference (Synthetic Demo Metrics):**\n${matchedFunds
      .map(
        (f) =>
          `• **${f.nameEn} (${f.nameZhHk})** [${f.code} · ${f.shelf}] — ${f.category}, Risk ${f.riskClass}/6, Indicative Fee ~${f.indicativeFeePct}% p.a. ${f.keyNoteEn}`
      )
      .join('\n')}\n• *Note:* MPF instructions execute on Hong Kong's eMPF Platform; ILAS contracts follow IA GL15/GL26 & SFC KFS disclosures.`;

    const aiRes = await generateGroundedVertexText({
      systemInstruction: `You are the Manulife HK Knowledge Copilot (Module A13). ${languageDirective(locale)} Answer strictly from the provided HK_FUND_CATALOG and Hong Kong compliance facts (TVC/QDAP HK$60,000 cap, VHIS HK$8,000/insured cap, eMPF handoff, IA GL15/GL26 ILAS 105%/150% death benefit). If a fact is not in context, say "I don't have approved documentation for that" rather than guessing.`,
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
    const message = err instanceof Error ? err.message : 'Advisor Copilot error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

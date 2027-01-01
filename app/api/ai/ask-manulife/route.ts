import { NextRequest, NextResponse } from 'next/server';
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkDeterministicAiRefusal } from '@/lib/guardrails/aiContextFilter';
import { searchHkFundCatalog } from '@/data/hk-fund-catalog';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';
import {
  enforceAiRateLimit,
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
} from '@/lib/demo-auth';
import { HK_COPY, type HkLocale } from '@/lib/i18n/hkCopy';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    const rateLimited = enforceAiRateLimit(request);
    if (rateLimited) return rateLimited;

    const parsed = await readJsonBody<{
      question?: string;
      clientId?: string;
      locale?: HkLocale;
      failSafeMode?: boolean;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const {
      question,
      clientId: rawClientId,
      locale = 'en',
      failSafeMode = false,
    } = parsed.data;

    if (!question || !rawClientId) {
      return NextResponse.json({ error: 'question and clientId are required' }, { status: 400 });
    }
    const clientId = resolveClientUuid(rawClientId);

    const session = await getDemoSession(request);
    const localBypass = localPinBypassEnabled(request);
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client AI access denied' },
        { status: 403 },
      );
    }

    // 1. Hard Personal-Advice Refusal Guardrail (Journey J8)
    const refusal = checkDeterministicAiRefusal({
      surface: 'client',
      question,
      excludedPillars: [],
    });

    if (refusal.refused) {
      const localizedRefusal =
        locale === 'yue-HK'
          ? '我可以幫你解釋而家嘅基金持倉、收費同香港扣稅規則，但係我唔可以提供個人投資建議或者幫你揀基金。你可以㩒下面「預約同 Alex Cheung 通話（帶埋對話摘要）」，系統會將呢段對話摘要直接帶俾你嘅持牌顧問（Alex Cheung），你唔使再由頭講過。'
          : locale === 'zh-HK'
          ? '我可以為您解釋現有持倉、費用及香港稅務規則，但不能提供個人投資建議或替您挑選基金。請點擊下方「預約與 Alex Cheung 通話（附對話摘要）」，系統會自動把對話摘要轉交予您的持牌顧問（Alex Cheung），無須重複說明。'
          : refusal.response;

      return NextResponse.json({
        answer: localizedRefusal,
        refused: true,
        suggestHumanHandoff: true,
        mode: 'privacy_boundary',
        citations: ['SFC / IA Licensed Advice Boundary', 'One Manulife Privacy & Consent Policy'],
      });
    }

    const supabase = getSupabaseAdmin();
    const [clientRes, holdingsRes, policiesRes] = await Promise.all([
      supabase.from('clients').select('id, full_name, age, annual_income_hkd, risk_profile').eq('id', clientId).single(),
      supabase.from('holdings').select('*').eq('client_id', clientId),
      supabase.from('policies').select('*').eq('client_id', clientId),
    ]);

    if (clientRes.error || !clientRes.data) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const holdings = holdingsRes.data || [];
    const policies = policiesRes.data || [];
    const matchedFunds = searchHkFundCatalog(question, 4);

    // Deterministic HK Tax Calculation for TVC & VHIS
    const vhisAnnual = policies
      .filter((p) => p.policy_type === 'VHIS')
      .reduce((s, p) => s + Number(p.annual_premium_hkd), 0);
    const estTvcMaxSaving = Math.round(60000 * 0.17); // HK$10,200 at 17% top marginal rate

    const ilpHoldings = holdings.filter((h) => h.category === 'ILAS');
    const ilpVal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0);
    const ilpCost = ilpHoldings.reduce((s, h) => s + Number(h.cost_basis_hkd), 0);
    const ilpPnl = ilpVal - ilpCost;

    const focusHoldings = ilpHoldings.length > 0 ? ilpHoldings : holdings;
    const focusTotal = focusHoldings.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
    const focusLabel = ilpHoldings.length > 0 ? 'ILP' : 'wealth';
    const focusAsiaVal = focusHoldings
      .filter((h) => h.asset_class === 'HK/China Equity')
      .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
    const focusAsiaPct = focusTotal > 0 ? Math.round((focusAsiaVal / focusTotal) * 100) : 0;
    const focusWeightedFeePct =
      focusTotal > 0
        ? Number(
            focusHoldings
              .reduce(
                (s, h) =>
                  s + (Number(h.market_value_hkd || 0) / focusTotal) * Number(h.annual_fee_pct || 0),
                0,
              )
              .toFixed(2),
          )
        : 0;
    const focusValTotal = ilpHoldings.length > 0 ? ilpVal : focusTotal;
    const focusCostTotal =
      ilpHoldings.length > 0
        ? ilpCost
        : focusHoldings.reduce((s, h) => s + Number(h.cost_basis_hkd || 0), 0);
    const focusPnlTotal = focusValTotal - focusCostTotal;

    const isTvcQuery = /(tvc|tax|扣稅|稅|自願性供款)/i.test(question);

    const fallbackText = isTvcQuery
      ? locale === 'yue-HK'
        ? `**香港強積金可扣稅自願性供款 (TVC) 簡介：**\n• TVC 同合資格延期年金 (QDAP) 共用每年 **HK$60,000** 薪俸稅扣稅上限。\n• 按香港最高邊際稅率 17% 估算，供滿 HK$60,000 每年最多大約可以慳稅 **HK$10,200**（實際稅款視乎你嘅應課稅入息同埋係咪用標準稅率）。\n• 另外，你現有嘅自願醫保 (VHIS) 每名受保親屬亦有獨立 **HK$8,000** 扣稅上限（你目前 VHIS 保費約 HK$${vhisAnnual.toLocaleString()}/年）。\n• TVC 資金會保留至 65 歲，並透過積金易 (eMPF) 平台管理。如果想度身比較方案，可以一鍵預約你嘅持牌顧問。`
        : `**Hong Kong TVC (Tax-Deductible Voluntary Contributions) Explainer:**\n• TVC shares a combined **HK$60,000/year** Hong Kong salaries-tax deduction cap with Qualifying Deferred Annuity Policies (QDAP).\n• At Hong Kong's 17% top marginal tax bracket, contributing HK$60,000 can save up to **HK$${estTvcMaxSaving.toLocaleString()}/year** in salaries tax (actual savings depend on your assessment and whether standard rate applies).\n• This is separate from your **VHIS** tax deduction (up to HK$8,000 per insured person; your linked VHIS premium is HK$${vhisAnnual.toLocaleString()}/yr).\n• TVC balances are preserved until age 65 and administered via Hong Kong's **eMPF Platform**.`
      : locale === 'yue-HK'
      ? `**點解你嘅${ilpHoldings.length > 0 ? '投連險 (ILP)' : '投資組合'}價值有變動（根據你現有帳單事實）：**\n• 你目前總價值約 **HK$${focusValTotal.toLocaleString()}**，對比成本約 HK$${focusCostTotal.toLocaleString()}（帳面變動約 ${focusPnlTotal >= 0 ? '+' : ''}HK$${focusPnlTotal.toLocaleString()}）。\n• 按帳單分佈，約 **${focusAsiaPct}%** 持倉位於香港／大中華股票類別，加權年費約 **${focusWeightedFeePct.toFixed(2)}%**。${ilpHoldings.length > 0 ? '請同時留意保單未來保費分配設定。' : ''}\n• 呢個只係帳單事實解說，並非叫你即刻轉基金。如果你想睇「現有持倉 vs 建議方案 vs 不作改動」三欄對比，可以㩒下面搵你嘅持牌顧問傾。`
      : `**Why Your ${focusLabel === 'ILP' ? 'ILP Account' : 'Portfolio'} Value Moved (Grounded in Your Statement Facts):**\n• Your linked ${focusLabel} holdings currently total **HK$${focusValTotal.toLocaleString()}** against a cost basis of HK$${focusCostTotal.toLocaleString()} (${focusPnlTotal >= 0 ? '+' : ''}HK$${focusPnlTotal.toLocaleString()} unrealized).\n• Based on your statement breakdown, **${focusAsiaPct}%** of these holdings sit in HK/China equity sub-funds with a weighted annual fee of **${focusWeightedFeePct.toFixed(2)}%**.${ilpHoldings.length > 0 ? ' Future premium allocation should also be reviewed separately from existing units.' : ''}\n• This is a factual explanation only — not a recommendation to switch. Tap **"Book a Call with Alex Cheung (Share Chat Summary)"** below if you would like a licensed suitability review.`;

    const langGuide =
      locale === 'yue-HK'
        ? 'Answer in warm, clear Hong Kong Cantonese (香港廣東話口語).'
        : locale === 'zh-HK'
        ? 'Answer in clear Hong Kong Traditional Chinese (香港繁體中文).'
        : 'Answer in clear, plain Hong Kong English.';

    const aiRes = await generateGroundedVertexText({
      systemInstruction: `You are Ask Manulife (Client AI Assistant, Module C12). ${langGuide}
STRICT GUARDRAILS:
1. Explain facts from CLIENT_STATEMENTS and APPROVED_HK_CATALOG clearly with short bullets and citations.
2. NEVER give personal investment advice, NEVER recommend switching or buying a specific fund, and NEVER execute transactions.
3. Remind the client that licensed advice is available via "${HK_COPY[locale]?.askManulife.talkToAdvisor || HK_COPY.en.askManulife.talkToAdvisor}".`,
      userPrompt: `CLIENT QUESTION: ${question}

CLIENT_STATEMENTS (private to this client only):
${JSON.stringify({ client: clientRes.data, holdings, policies }, null, 2)}

APPROVED_HK_CATALOG:
${JSON.stringify(matchedFunds, null, 2)}`,
      fallbackText,
      failSafeMode,
    });

    return NextResponse.json({
      answer: aiRes.text,
      refused: false,
      suggestHumanHandoff: false,
      mode: aiRes.mode,
      citations: [
        'Your Verified Manulife Statements (FACT)',
        ...(isTvcQuery
          ? ['HK IRD TVC/QDAP (HK$60k) & VHIS (HK$8k) Rules']
          : ilpHoldings.length > 0
          ? ['Manulife ILAS Policy Admin']
          : []),
      ],
    });
  } catch (err) {
    return apiErrorResponse(err, 'Ask Manulife error');
  }
}

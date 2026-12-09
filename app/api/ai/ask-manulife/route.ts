import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkDeterministicAiRefusal } from '@/lib/guardrails/aiContextFilter';
import { searchHkFundCatalog } from '@/data/hk-fund-catalog';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';
import { enforceAiRateLimit, requireDemoMutationAccess } from '@/lib/demo-auth';
import type { HkLocale } from '@/lib/i18n/hkCopy';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    const rateLimited = enforceAiRateLimit(request);
    if (rateLimited) return rateLimited;

    const body = await request.json();
    const {
      question,
      clientId,
      locale = 'en',
      failSafeMode = false,
    } = body as {
      question: string;
      clientId: string;
      locale?: HkLocale;
      failSafeMode?: boolean;
    };

    if (!question || !clientId) {
      return NextResponse.json({ error: 'question and clientId are required' }, { status: 400 });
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
          ? '我可以幫你解釋而家嘅基金持倉、收費同香港扣稅規則，但係我唔可以提供個人投資建議或者幫你揀基金。你可以㩒下面「聯絡我嘅理財顧問」，系統會將呢段對話摘要直接帶俾你嘅持牌顧問（Alex Cheung），你唔使再由頭講過。'
          : locale === 'zh-HK'
          ? '我可以為您解釋現有持倉、費用及香港稅務規則，但不能提供個人投資建議或替您挑選基金。請點擊下方「聯絡我的理財顧問」，系統會自動把對話摘要轉交予您的持牌顧問（Alex Cheung），無須重複說明。'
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

    const isTvcQuery = /(tvc|tax|扣稅|稅|自願性供款)/i.test(question);

    const fallbackText = isTvcQuery
      ? locale === 'yue-HK'
        ? `**香港強積金可扣稅自願性供款 (TVC) 簡介：**\n• TVC 同合資格延期年金 (QDAP) 共用每年 **HK$60,000** 薪俸稅扣稅上限。\n• 按香港最高邊際稅率 17% 估算，供滿 HK$60,000 每年最多大約可以慳稅 **HK$10,200**（實際稅款視乎你嘅應課稅入息同埋係咪用標準稅率）。\n• 另外，你現有嘅自願醫保 (VHIS) 每名受保親屬亦有獨立 **HK$8,000** 扣稅上限（你目前 VHIS 保費約 HK$${vhisAnnual.toLocaleString()}/年）。\n• TVC 資金會保留至 65 歲，並透過積金易 (eMPF) 平台管理。如果想度身比較方案，可以一鍵預約你嘅持牌顧問。`
        : `**Hong Kong TVC (Tax-Deductible Voluntary Contributions) Explainer:**\n• TVC shares a combined **HK$60,000/year** Hong Kong salaries-tax deduction cap with Qualifying Deferred Annuity Policies (QDAP).\n• At Hong Kong's 17% top marginal tax bracket, contributing HK$60,000 can save up to **HK$${estTvcMaxSaving.toLocaleString()}/year** in salaries tax (actual savings depend on your assessment and whether standard rate applies).\n• This is separate from your **VHIS** tax deduction (up to HK$8,000 per insured person; your linked VHIS premium is HK$${vhisAnnual.toLocaleString()}/yr).\n• TVC balances are preserved until age 65 and administered via Hong Kong's **eMPF Platform**.`
      : locale === 'yue-HK'
      ? `**點解你份投連險 (ILP) 價值有變動（根據你現有帳單事實）：**\n• 你份投連險目前總價值約 **HK$${ilpVal.toLocaleString()}**，對比成本約 HK$${ilpCost.toLocaleString()}（帳面變動約 ${ilpPnl >= 0 ? '+' : ''}HK$${ilpPnl.toLocaleString()}）。\n• 主要原因係約 **70%** 持倉集中喺兩隻亞洲／大中華股票基金，而且你由 2018 年起嘅**未來保費分配**依然 100% 流入同一地區股票，加上平均年費約 2% 以上。\n• 呢個只係帳單事實解說，並非叫你即刻轉基金。如果你想睇「現有持倉 vs 建議方案 vs 不作改動」三欄對比，可以㩒下面搵你嘅持牌顧問傾。`
      : `**Why Your ILP Account Value Moved (Grounded in Your Statement Facts):**\n• Your linked ILP policy currently holds **HK$${ilpVal.toLocaleString()}** against a cost basis of HK$${ilpCost.toLocaleString()} (${ilpPnl >= 0 ? '+' : ''}HK$${ilpPnl.toLocaleString()} unrealized).\n• The main driver is regional concentration: ~70% of existing units sit in Asia/Greater China equity sub-funds, while your unchanged **future premium allocation** continues routing new premiums into those same funds, alongside ~2%+ weighted policy/fund charges.\n• This is a factual explanation only — not a recommendation to switch. Tap **"Talk to My Advisor"** below if you would like a licensed suitability review.`;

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
3. Remind the client that licensed advice is available via "Talk to My Advisor".`,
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
        ...(isTvcQuery ? ['HK IRD TVC/QDAP (HK$60k) & VHIS (HK$8k) Rules'] : ['LifeCo ILAS Policy Admin']),
      ],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ask Manulife error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

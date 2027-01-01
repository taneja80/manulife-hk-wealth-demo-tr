import type { HkLocale } from '@/lib/i18n/hkCopy';
import type { SanitizedAiClientContext } from '@/lib/guardrails/aiContextFilter';
import {
  repairCurrencyArtifacts,
  type SanitizedAdvisorNoteForAi,
} from '@/lib/guardrails/advisorNotesGuard';
import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';
import { formatHkdCompact } from '@/lib/types/one-manulife';

export interface VerbatimTalkingPointsPayload {
  openerSpoken: string;
  valueContrastSpoken: string;
  objections: Array<{
    id: string;
    stallLabel: string;
    counterSpoken: string;
  }>;
  softCloseSpoken: string;
  whatsappDraft: string;
  emailSubject: string;
  emailBody: string;
  personalizedCoverNote: string;
  memoryCitationUsed?: string | null;
}

/**
 * Build a readable, word-boundary-safe memory snippet for spoken scripts / PDF cover notes.
 * Prefers structured bullets when available so currency amounts and goals stay intact.
 */
export function formatMemorySnippet(
  note: SanitizedAdvisorNoteForAi | null | undefined,
  maxLen = 180,
): string | null {
  if (!note) return null;
  const fromBullets = (note.structuredBullets || [])
    .map((b) => repairCurrencyArtifacts(String(b || '').trim()))
    .filter(Boolean)
    .slice(0, 3)
    .join('; ');
  const raw = repairCurrencyArtifacts((fromBullets || note.summary || '').replace(/\s+/g, ' ').trim());
  if (!raw) return null;
  if (raw.length <= maxLen) return raw;

  const cut = raw.slice(0, maxLen);
  const breakAt = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf(', '), cut.lastIndexOf(' '));
  const clipped = (breakAt > maxLen * 0.55 ? cut.slice(0, breakAt) : cut).trim();
  return `${clipped.replace(/[;,:]+$/g, '')}…`;
}

/**
 * Pure deterministic builder for natural read-aloud advisor scripts and Page-1 PDF cover notes
 * in HK English, Traditional Chinese, and Spoken Cantonese (粵語口語).
 * Operates strictly on SanitizedAiClientContext (zero health claims, zero unconsented pillars,
 * zero retail-banking terms, and advisor-only memory notes).
 */
export function selectHumanDiscussionNoteForSpeech(
  notes?: SanitizedAiClientContext['advisorDiscussionNotes']
) {
  if (!Array.isArray(notes) || notes.length === 0) return null;
  return notes.find((n) => !/digital\s*signal|system/i.test(n.channel || '')) || null;
}

export function buildFallbackTalkingPoints(params: {
  sanitized: SanitizedAiClientContext;
  priority?: ClosingPriorityAssessment | null;
  locale: HkLocale;
}): VerbatimTalkingPointsPayload {
  const { sanitized, priority, locale } = params;
  const firstName = sanitized.client.full_name.split(' ')[0];
  const trigger = priority?.primaryTrigger || 'Annual Holistic Review';
  const oppVal = formatHkdCompact(priority?.opportunityValueHkd || 1000000);
  const riskExpired = sanitized.client.risk_profile_expired;

  const latestMemoryNote = selectHumanDiscussionNoteForSpeech(sanitized.advisorDiscussionNotes);
  const memorySnippet = formatMemorySnippet(latestMemoryNote);
  const memoryCitationUsed = latestMemoryNote ? latestMemoryNote.citationLabel : null;

  const mpfConsented = !sanitized.excludedPillars.includes('mpf');
  const isMaturity = /matur/i.test(trigger);
  const isStepUp = /step-up|age-50/i.test(trigger);
  const isPreRetire = /pre-retirement/i.test(trigger);
  const isZeroProt = /zero|hk\$0 protection/i.test(trigger);

  if (locale === 'yue-HK') {
    const baseOpener = isMaturity
      ? `「${firstName} 你好呀！先恭喜你先，你份 15 年宏利儲蓄保單仲有 28 日就期滿，會有大約 ${oppVal} 資金返到你手。我提早少少搵你，係想趁筆錢期滿前幫你睇定穩陣收息方案。」`
      : isStepUp
      ? `「${firstName} 你好呀！我見到你份定期人壽仲有 24 日就到 50 歲續保期，保費會由九千幾跳到兩萬二蚊以上。其實你份單有免體檢轉換權，我想趁未過生日截數日幫你鎖定保費同補返危疾保障。」`
      : isPreRetire
      ? mpfConsented
        ? `「${firstName} 你好呀！你仲有大約年半就退休，我幫你睇過而家強積金同投連險仲有超過六成放喺中港股票。退休前最怕撞正市況波動，我想用兩分鐘同你睇點樣逐步轉去穩健收息配置。」`
        : `「${firstName} 你好呀！你仲有大約年半就退休，我幫你睇過而家已授權嘅投連險仲有較高股票配置。退休前最怕撞正市況波動，我想用兩分鐘同你睇點樣逐步轉去穩健收息配置。」`
      : isZeroProt
      ? mpfConsented
        ? `「${firstName} 你好呀！你喺宏利嘅基金同強積金已經累積到超過兩百萬，打理得好好。不過我留意到你喺宏利仲未有醫療或危疾保障，加上你剛上載咗份現有保單，我已經做好一頁對比，完全唔使取消舊單都可以幫你補位。」`
        : `「${firstName} 你好呀！你喺宏利嘅基金組合打理得好好。不過我留意到你喺宏利仲未有醫療或危疾保障，加上你剛上載咗份現有保單，我已經做好一頁對比，完全唔使取消舊單都可以幫你補位。」`
      : `「${firstName} 你好呀！又到你嘅宏利年度檢討，我已經將你授權嘅保障、投連險同投資資料整理成一頁清楚嘅摘要，今日只需幾分鐘幫你睇清楚費用、風險集中度同埋今年嘅扣稅額。」`;

    const openerSpoken = memorySnippet
      ? `${baseOpener} 仲記得我哋上次傾過嘅重點（${memorySnippet}），今次嘅方案已經特登配合返你嘅需要。`
      : baseOpener;

    const valueContrastSpoken = isMaturity
      ? `如果唔作任何安排，${oppVal} 期滿金會失去複息增長機會；相反，轉入核准保守收息組合 (MNL-CI-01)，按模擬推算每月大約可以帶嚟 HK$6,400 非保證現金流，幫你守住本金之餘又對抗通脹。`
      : isStepUp
      ? `如果照舊自動續保，你未來十年要交高出超過一倍嘅續保保費，而且依然零危疾保障；趁 50 歲前行使轉換權唔需要重新核保，又避開轉單損失，一舉兩得。`
      : isZeroProt
      ? `我哋唔會叫你取消原本份舊單，免得損失年期同保單權益；只要喺上面加一層宏利自願醫保靈活計劃同多重危疾，仲有每年最高 HK$8,000 自願醫保扣稅額。`
      : `我已經將「現有持倉」、「核准均衡組合」同「不作改動」並列咗三欄對比，你可以一眼睇到點樣減低單一地區集中風險同每年管理費拖累。`;

    const softCloseSpoken = riskExpired
      ? `「我已經將呢份三欄對比草稿放上你個宏利 App。你只需喺手機用兩分鐘更新返過期嘅風險評估，確認啱心水就可以直接喺電話一撳電子簽署，唔使再填紙本表格。」`
      : `「我已經將個人化一頁方案傳送去你個宏利 App。我哋一齊望 60 秒，如果你滿意呢個穩健配置同收費對比，直接喺手機電子簽署，其餘行政手續我幫你跟足。」`;

    const personalizedCoverNote = memorySnippet
      ? `${firstName} 你好，多謝你上次同我分享最新想法（${memorySnippet}）。我已經按你嘅目標整理咗呢份清晰嘅「現有 vs 建議 vs 不作改動」三欄對比方案，方便你隨時喺 App 檢視。`
      : `${firstName} 你好，針對今次「${trigger}」，我已經為你整理咗一頁「現有 vs 建議 vs 不作改動」對比方案，歡迎隨時喺 App 檢視。`;

    return {
      openerSpoken,
      valueContrastSpoken,
      objections: [
        {
          id: 'wait',
          stallLabel: '「我諗多一兩個月先啦」',
          counterSpoken:
            '完全明白唔想急住決定！我發份一頁三欄對比俾你，入面已經標明「不作改動」嘅情況同截數日子，你得閒碌一分鐘睇下數字，隨時喺 App 撳掣或者搵我都得。',
        },
        {
          id: 'existing',
          stallLabel: '「我怕轉動舊單會蝕手續費／影響保障」',
          counterSpoken:
            '呢個考量好重要！所以我哋嘅方案預設係保留你原有保單權益或者用核准零轉換費模型，絕對唔會盲目建議你取消舊單，所有條款同風險都會喺方案寫得清清楚楚。',
        },
        {
          id: 'busy',
          stallLabel: '「我好忙，唔想填好多表格」',
          counterSpoken:
            '完全唔使重新填表！你已核實嘅個人資料已經自動預填好，喺 App 撳一下確認事實同電子簽署，三分鐘內就搞掂。',
        },
      ],
      softCloseSpoken,
      whatsappDraft: `${firstName} 你好，剛才按我哋傾過嘅重點幫你整理好一頁宏利方案摘要（${trigger}），入面有「現有 vs 建議 vs 不作改動」清楚對比。你可以隨時喺 One Manulife App 檢視！`,
      emailSubject: `宏利個人化理財及保障方案摘要 — ${trigger}`,
      emailBody: `${firstName} 您好，\n\n${personalizedCoverNote}\n\n請隨時於手機程式內查閱或預約簡短通話。\n\n祝 安康\nAlex Cheung\n宏利香港理財顧問`,
      personalizedCoverNote,
      memoryCitationUsed,
    };
  }

  if (locale === 'zh-HK') {
    const openerSpoken = memorySnippet
      ? `「${firstName} 您好，延續我們上次的交流重點（${memorySnippet}），我已就您近期的里程碑（${trigger}）整理了一份清晰的一頁式宏利方案摘要，方便您在數分鐘內評估最合適的下一步。」`
      : `「${firstName} 您好，就您近期的財務里程碑（${trigger}），我已為您整理一份清晰的一頁式宏利方案摘要，方便您在數分鐘內評估最合適的下一步。」`;

    const personalizedCoverNote = memorySnippet
      ? `${firstName} 您好，感謝您分享近期的規劃重點（${memorySnippet}）。本方案已為您並列「現有狀況」、「核准建議方案」及「不作改動」三欄對比，供您輕鬆審閱。`
      : `${firstName} 您好，我已針對「${trigger}」為您準備個人化三欄比較方案，並同步上載至您的 One Manulife 程式。`;

    return {
      openerSpoken,
      valueContrastSpoken: `方案以三欄並列「現有狀況」、「核准建議方案」及「不作改動」基準，清楚展示風險集中度、費用差異及預期現金流影響（模擬說明並非保證）。`,
      objections: [
        {
          id: 'wait',
          stallLabel: '「我想再觀察一段時間」',
          counterSpoken:
            '十分理解。方案中已清晰列出「不作改動」的基準及關鍵截數日期，您可先在程式內審閱比較數字，完全沒有壓力。',
        },
        {
          id: 'existing',
          stallLabel: '「擔心影響現有保單權益或產生額外費用」',
          counterSpoken:
            '我們嚴格遵守香港保監局 GL27 指引，優先採用保留舊單、疊加保障或合約轉換權方案，避免不必要的退保損失。',
        },
        {
          id: 'busy',
          stallLabel: '「工作繁忙，不想重複填寫申請表」',
          counterSpoken:
            '所有已核實資料均已自動預填，您只需在手機程式內一鍵確認及電子簽署，全程數分鐘即可完成。',
        },
      ],
      softCloseSpoken: riskExpired
        ? `「我已將方案發送至您的 One Manulife 程式。您只需花兩分鐘更新已過期的風險評估問卷，確認滿意後即可直接電子簽署。」`
        : `「方案已同步至您的 One Manulife 程式。我們只需 60 秒快速核對三欄比較，如符合您的目標，即可於手機直接完成電子簽署。」`,
      whatsappDraft: `${firstName} 您好，已為您準備好個人化宏利方案（${trigger}），包含「現有／建議／不作改動」三欄對比。歡迎隨時於 One Manulife 程式檢視。`,
      emailSubject: `宏利個人化方案摘要：${trigger}`,
      emailBody: `${firstName} 您好，\n\n${personalizedCoverNote}\n\n此致\nAlex Cheung\n宏利香港理財顧問`,
      personalizedCoverNote,
      memoryCitationUsed,
    };
  }

  // Default: Natural Hong Kong Advisory English
  const baseOpener = isMaturity
    ? `"Hi ${firstName}, congratulations—your 15-year Manulife savings plan matures in 28 days with ${oppVal} coming back to you. I'm reaching out early so we have a safe, steady monthly income home ready before the payout lands uninvested."`
    : isStepUp
    ? `"Hi ${firstName}, I'm calling ahead of your 50th birthday in 24 days because your 10-year renewable term life premium steps up 2.35x at renewal. Your policy has a contractual conversion privilege with zero medical re-underwriting, and we can lock in Critical Illness pricing before the age-50 band kicks in."`
    : isPreRetire
    ? mpfConsented
      ? `"Hi ${firstName}, with retirement now 18 months away, I ran a quick check and noticed over 60% of your MPF and ILP is still exposed to HK/China equities. Let's take two minutes to lock in a capital-preservation glidepath so a late market dip doesn't dent your monthly retirement income."`
      : `"Hi ${firstName}, with retirement now 18 months away, I ran a quick check on your shared ILP holdings and noticed elevated equity exposure. Let's take two minutes to review a capital-preservation glidepath so a late market dip doesn't dent your monthly retirement income."`
    : isZeroProt
    ? mpfConsented
      ? `"Hi ${firstName}, your Manulife iFUNDS and MPF portfolio has grown nicely to over HK$2.19M—great discipline. Since you don't hold medical or CI protection with us yet, I ran a clean side-by-side X-Ray on your existing schedule showing how we can layer Manulife VHIS Flexi and multi-stage CI without cancelling your original plan."`
      : `"Hi ${firstName}, your Manulife investment portfolio shows strong discipline. Since you don't hold medical or CI protection with us yet, I ran a clean side-by-side X-Ray on your existing schedule showing how we can layer Manulife VHIS Flexi and multi-stage CI without cancelling your original plan."`
    : `"Hi ${firstName}, your annual Manulife review is ready—I've pulled your consented protection, ILP, and wealth snapshot onto one clean page so we can review fees, diversification, and Hong Kong tax headroom in under five minutes."`;

  const openerSpoken = memorySnippet
    ? `${baseOpener} Keeping our last discussion in mind (${memorySnippet}), I tailored this walkthrough directly around your priorities.`
    : baseOpener;

  const valueContrastSpoken = isMaturity
    ? `Leaving ${oppVal} uninvested after maturity loses purchasing power, whereas deploying into our approved Conservative Income model (MNL-CI-01) targets roughly HK$6,400/month in illustrative non-guaranteed income while keeping equity volatility capped.`
    : isStepUp
    ? `Doing nothing means paying more than double on renewal while still carrying HK$0 Critical Illness cover; exercising your contractual conversion avoids medical underwriting and GL27 replacement friction while locking in level protection.`
    : isZeroProt
    ? `Rather than replacing your existing base policy, adding VHIS Flexi (up to HK$8,000 HK tax deduction) plus Multi-Stage CI closes hospital sub-limit and recurrence gaps immediately while preserving your original policy's tenure.`
    : `I've placed Current, Proposed, and No Change side by side so you can immediately see the lower annual fee drag, reduced regional concentration, and explicit assumptions before deciding.`;

  const softCloseSpoken = riskExpired
    ? `"I've sent this 1-page side-by-side comparison to your Manulife app. Tap the 2-minute risk profile renewal first, glance at the three columns, and if it fits your goals you can e-sign right on your phone."`
    : `"I've just pushed this tailored 1-page comparison to your Manulife app. Let's scan the three columns together for 60 seconds—if the fee and risk profile feel right, you can tap e-sign on your phone and I'll track the rest through to confirmation."`;

  const personalizedCoverNote = memorySnippet
    ? `Hi ${firstName}, following up on our recent conversation (${memorySnippet}), I have tailored this 1-page Manulife comparison for your ${trigger}—showing Current, Proposed, and No Change side by side with clear fees and assumptions.`
    : `Hi ${firstName}, following up on ${trigger}, I have prepared a concise, tailored comparison in your One Manulife portal laying out your current position, our approved Manulife option, and a clear "No Change" baseline.`;

  return {
    openerSpoken,
    valueContrastSpoken,
    objections: [
      {
        id: 'wait',
        stallLabel: '"Let me think about it for a few months"',
        counterSpoken:
          '"Completely fair—no rush at all. I\'ve included the exact \'No Change\' column and cutoff date right in your app so you can weigh the cost of waiting in 60 seconds and tap when ready."',
      },
      {
        id: 'existing',
        stallLabel: '"I don\'t want surrender penalties or to lose old policy benefits"',
        counterSpoken:
          '"That is our first rule too. Under HK IA GL27 guidelines we prioritize additive layering, zero-fee model switches, or contractual conversions so you keep existing policy tenure intact."',
      },
      {
        id: 'busy',
        stallLabel: '"I\'m too busy for paperwork and forms"',
        counterSpoken:
          '"Zero re-keying needed—your verified details are already pre-filled. It\'s a 1-tap fact confirmation and mobile e-signature taking under three minutes."',
      },
    ],
    softCloseSpoken,
    whatsappDraft: `Hi ${firstName}, I've prepared a tailored 1-page Manulife comparison for you (${trigger}) showing Current vs. Proposed vs. No Change side by side. It's ready in your One Manulife app whenever you have 60 seconds—happy to walk through it on a quick call!`,
    emailSubject: `Your Tailored Manulife Comparison — ${trigger}`,
    emailBody: `Hi ${firstName},\n\n${personalizedCoverNote}\n\nNo re-keying is required—you can review the branded PDF summary and e-sign directly in the app, or book a quick call if you have any questions.\n\nWarm regards,\nAlex Cheung\nManulife Hong Kong Wealth & Protection Advisor`,
    personalizedCoverNote,
    memoryCitationUsed,
  };
}

import type { DrawdownPathsResult, EnrichedClient, HkTaxOptimizationResult, PortfolioHealthResult } from '@/lib/types'

export type TranscriptPreset = {
  id: 'kenneth-f2f' | 'meiling-phone' | 'chloe-phone'
  channel: 'Face-to-Face' | 'Telephone'
  title: string
  personaName: string
  text: string
}

export const SAMPLE_TRANSCRIPTS: TranscriptPreset[] = [
  {
    id: 'kenneth-f2f',
    channel: 'Face-to-Face',
    title: 'Kenneth Wong — Central coffee, ILAS drawdown',
    personaName: 'Kenneth Wong',
    text: `Alex: Kenneth, before we open the statement, how has this year felt at home?
Kenneth: I stopped opening the ILAS letters. My wife saw the China fund and asked if we should just surrender it. The number on the page is about 28 percent down. I feel foolish.
Alex: You are not foolish for feeling that. The verified position is the ILAS sleeve, not your whole life. MPF is still there, and the VHIS is in force. I will not tell you to “stay the course.”
Kenneth: Then what are we deciding today?
Alex: Nothing is executed in this meeting. I want to walk through three paths with the figures we already have: hold and rebalance, move about 40 percent toward a global multi-asset income sleeve, or a 12-month phased exit. You can reject all three.
Kenneth: If I exit everything this week I lock the loss. If I do nothing I keep paying the ILAS fee. I need to see the income number in HKD, not a percentage.
Alex: We will look at that income as an illustration, not a guarantee. After you choose a direction I will write the suitability note and you will approve it before any form is signed.`,
  },
  {
    id: 'meiling-phone',
    channel: 'Telephone',
    title: 'Madam Mei-Ling Ho — phone, endowment in 38 days',
    personaName: 'Madam Mei-Ling Ho',
    text: `Alex: Mei-Ling, I am calling because the participating endowment matures in about 38 days. Do you have ten minutes?
Mei-Ling: Yes. The bank already asked me to roll it into another plan. The illustration has a big number and a small guaranteed number. I do not want another lecture about stocks.
Alex: We will not start with stocks. You also have about HK$3.4 million over-allocated in MPF Conservative Fund (SHK125). The useful comparison is what that sleeve yields for certain, versus what an income portfolio can distribute and what it can lose.
Mei-Ling: My daughter said if the bonus is not guaranteed I should ignore the pretty column. Is that right?
Alex: The non-guaranteed column is not a promise. We will read the guaranteed cash value first, then stress the bonus at a lower fulfillment. I can explain it the way I would explain it to your daughter, in one sentence, without a new contract today.
Mei-Ling: Good. Call me after you have the one-page comparison. I will not sign anything on the phone.`,
  },
  {
    id: 'chloe-phone',
    channel: 'Telephone',
    title: 'Chloe Tam — phone, MPF health-check draft',
    personaName: 'Chloe Tam',
    text: `Alex: Chloe, I can see the draft you sent from the MPF health check. You were not expecting a sales call, so I will keep this short.
Chloe: I have three MPF accounts and I do not know which funds overlap. There is also an old VHIS I barely remember buying. I put a draft in the portal because the email said I could.
Alex: That draft is not an order. It tells me you want the three MPF accounts looked at together, and that a TVC might be relevant before the tax year ends. Your SHK125 sleeve is part of the MPF book and can be reviewed under Phase One MPF Full Portability (21 Dec 2026 · eMPF).
Chloe: Can you just move it for me?
Alex: No. I need a proper conversation on your risk, the preserved-account rules, and the combined QDAP/TVC cap. If you want, we book a phone review this week. Until you approve a proposal, nothing is transferred and nothing is bought.
Chloe: Book the call. Leave the draft where it is so I can comment on it.`,
  },
]

type Brief = {
  whatChanged: string[]
  topOpportunities: string[]
  riskAndLossSensitivity: string
  recommendedOpeningQuestion: string
  complianceFlags: string[]
}

const hkd = (value: number) => `HK$${Math.round(value).toLocaleString('en-HK')}`

export function briefFallback(client: EnrichedClient): Brief {
  const health = client.health
  if (client.full_name === 'Kenneth Wong') {
    return {
      whatChanged: [
        `Legacy China Equity ILAS is HK$2,150,000, about 28.4% below its cost. The whole Manulife-observable book is ${hkd(health.totalAumHkd)} (${health.unrealizedPnlPct}% vs cost).`,
        client.crm_notes[0]?.summary || 'No new CRM note.',
      ],
      topOpportunities: [
        'Open the drawdown workbench and walk the three forward paths before any product name.',
        `Portfolio health is ${health.overallScore}/100. Weighted fee is ${health.weightedFeePct}% and HK/China concentration is ${health.hkChinaConcentrationPct}%.`,
      ],
      riskAndLossSensitivity: `HIGH SENSITIVITY: unrealized loss is ${hkd(Math.abs(health.totalUnrealizedPnlHkd))}. Lead with the family timeline, not the purchase price.`,
      recommendedOpeningQuestion: 'Before we look at any numbers, how are you feeling about the market volatility this year, and what matters most to your family timeline?',
      complianceFlags: [
        'Advisor suitability sign-off is required before a proposal is shared.',
        'ILAS fees and non-guaranteed fund returns must be disclosed. Nothing is executed in this meeting.',
      ],
    }
  }
  return {
    whatChanged: [
      `Manulife-observable book is ${hkd(health.totalAumHkd)} (${health.unrealizedPnlPct}% vs cost).`,
      client.crm_notes[0]?.summary || 'No new digital activity logged in the past 14 days.',
    ],
    topOpportunities: [
      `Portfolio health is ${health.overallScore}/100. HK/China concentration ${health.hkChinaConcentrationPct}%. Fee drag ${health.weightedFeePct}%.`,
      `QDAP/TVC headroom is ${hkd(client.tax.remainingQdapTvcCapHkd)} before the combined cap.`,
    ],
    riskAndLossSensitivity: health.isUnderwaterAlert
      ? `HIGH SENSITIVITY: unrealized loss ${hkd(Math.abs(health.totalUnrealizedPnlHkd))}. Use the three forward paths.`
      : `Risk profile is ${client.risk_profile}. Stay with the goals already on file.`,
    recommendedOpeningQuestion: health.isUnderwaterAlert
      ? 'Before we look at any numbers, how are you feeling about the market volatility this year and what matters most to your family timeline?'
      : 'With your upcoming milestones and tax year-end approaching, which financial priority feels most urgent to lock in first?',
    complianceFlags: [
      'Advisor-in-the-loop suitability verification is required before a formal proposal is shared.',
      'Confirm non-guaranteed return disclosures before discussing any unit trust or participating plan.',
    ],
  }
}

export function drawdownFallback(client: EnrichedClient, paths: DrawdownPathsResult) {
  const end = paths.projections[paths.projections.length - 1]
  return {
    empathyOpener: client.health.isUnderwaterAlert
      ? 'It makes sense to feel uneasy when a statement is the first thing you see. We can look at what this means for the goals you already named, and you can stop the conversation at any point.'
      : 'The book is not in a deep drawdown. We can still use the three paths as a planning picture, not as a reason to trade.',
    behavioralAnchor: `The original purchase price is not the household balance sheet. Retirement and protection still sit beside this sleeve. Path B’s illustrated cash distribution is about ${hkd(paths.pathBMonthlyIncomeHkd)} a month on the income portion, and it is not guaranteed.`,
    pathComparisonNarrative: `By ${end?.year ?? 2031}, the illustrative totals are Path A ${hkd(end?.pathA_HoldRebalance ?? 0)}, Path B ${hkd(end?.pathB_PivotIncomeTotalWealth ?? 0)} including cumulative cash income, and Path C ${hkd(end?.pathC_PhasedDcaExit ?? 0)}. These are deterministic illustrations, not forecasts.`,
    deEscalationTips: [
      'Let the client describe the loss before you name a product.',
      'Do not say “just stay the course.”',
      'Separate the decision to stop paying an unwanted fee from the decision to sell the whole sleeve.',
      'Write down that no switch happens without explicit approval.',
    ],
  }
}

export function translateFallback(client: EnrichedClient, tax: HkTaxOptimizationResult) {
  return {
    oneSentenceEngine: 'A global multi-asset income portfolio holds a mix of bonds and shares and tries to pay you a distribution from that mix.',
    realisticDownside: 'The distribution can be cut, and the value can fall. It is not MPF Conservative Fund (SHK125), not accumulated policy dividends, and it is not capital guaranteed.',
    everydayAnalogy: 'MPF Conservative Fund (SHK125) is a capital-preservation sleeve with a known fee and limited upside. A multi-asset income fund is a basket of IOUs and company shares that can pay you, and the basket itself can get lighter.',
    vsTimeDepositComparison: `${client.full_name.split(' ')[0]} can compare an SHK125 / policy-dividend sleeve with an illustrated multi-asset income target. Only guaranteed policy values are contractual. Household QDAP/TVC headroom is ${hkd(tax.remainingQdapTvcCapHkd)} at a ${tax.marginalTaxRatePct}% marginal salaries-tax band, worth about ${hkd(tax.potentialQdapTvcTaxSavingHkd)} of tax if the full headroom is used and qualifies.`,
    top3Objections: [
      { objection: 'I would rather keep the MPF Conservative Fund (SHK125). I know what I get.', compliantResponse: 'Then SHK125 stays the capital-preservation piece. Any income fund is an extra sleeve with a risk of loss, not a replacement promise.' },
      { objection: 'The illustrated payout looks higher, so it must be better.', compliantResponse: 'A higher illustration is not a higher guarantee. We read the guaranteed column first.' },
      { objection: 'Can you just move the maturity for me?', compliantResponse: 'No. You approve a written proposal after we record your objective, horizon and the fact that bonuses are not guaranteed.' },
    ],
  }
}

export function debriefFallback(client: EnrichedClient, transcript: string) {
  const channel = /phone/i.test(transcript) ? 'Telephone' : 'Face-to-Face'
  return {
    crmSummary: `${channel} with ${client.full_name}. Discussed ${client.opportunity}. No product was purchased and no switch was instructed.`,
    updatedGoalsOrLifeEvents: [client.goals[0]?.title || 'Review goals at the next meeting', client.next_action],
    suitabilityAuditTrail: {
      clientObjective: client.goals[0]?.title || client.opportunity,
      riskAlignment: `Recorded risk profile is ${client.risk_profile}. Alignment must be reconfirmed before a recommendation is signed.`,
      alternativesConsidered: 'Hold, rebalance, income sleeve, phased exit, and keeping MPF Conservative (SHK125) or policy dividend reserves were available as discussion paths.',
      advisorAccountabilityNote: 'Alex Cheung remains responsible for the suitability note. The system did not execute a transaction.',
    },
    clientFollowUpEmailEn: `Dear ${client.full_name},\n\nThank you for your time. We discussed ${client.opportunity.toLowerCase()}. Nothing will be bought, switched or surrendered unless you approve a written proposal.\n\nBest,\nAlex Cheung\nManulife Hong Kong`,
    clientFollowUpSummaryZhHK: `${client.full_name} 您好，感謝您今日的時間。我們討論了您的目標與風險，並未作出任何買賣或轉換。在您書面確認前，我們不會執行任何申請。\n\nAlex Cheung`,
  }
}

export function knowledgeFallback(question: string, client: EnrichedClient) {
  const q = question.toLowerCase()
  if (q.includes('vhis') || q.includes('tax') || q.includes('扣稅')) {
    return {
      answer: `VHIS is the Voluntary Health Insurance Scheme. Eligible certified-plan premiums may qualify for a salaries-tax deduction, generally capped at HK$8,000 per insured person. On the figures in your file, VHIS headroom is ${hkd(client.tax.remainingVhisCapHkd)}. This is education, not a tax ruling.`,
      citations: ['Hong Kong VHIS — tax deduction guidance', `${client.policies.find((policy) => policy.policy_type === 'VHIS')?.plan_name || 'No VHIS policy on file'}`],
      escalation: 'Request an F2F or phone call if you want this applied to your own policy.',
    }
  }
  if (q.includes('mpf') || q.includes('divers') || q.includes('fund')) {
    return {
      answer: `Diversification spreads a portfolio so one market has less influence. It does not remove losses. Your file shows HK/China concentration of ${client.health.hkChinaConcentrationPct}% and MPF holdings of ${hkd(client.pillars.retirement)}.`,
      citations: ['Investor and Financial Education Council — diversification', 'Holdings on this client record'],
      escalation: 'Request an F2F or phone call to review overlap before any transfer.',
    }
  }
  return {
    answer: `I can explain VHIS tax limits, MPF overlap and diversification using the holdings on your file. I cannot place a trade. Your portfolio health score is ${client.health.overallScore}/100.`,
    citations: ['Client holdings and policies on file'],
    escalation: 'Request an F2F or phone call for anything personal.',
  }
}

export function battlecardCoachFallback(client: EnrichedClient, guardrail: string) {
  return {
    openingReframe: `Stay on ${client.full_name}'s own schedule and goals. The internal card is a prompt, not a script to read aloud.`,
    clientSpecificProofPoint: `Verified book ${hkd(client.health.totalAumHkd)}, health ${client.health.overallScore}/100, unrealized ${client.health.unrealizedPnlPct}%. Use only these figures.`,
    twoDiagnosticQuestions: [
      'Which benefit on your current schedule would you rely on first?',
      'What would you want left unchanged even if we found a gap?',
    ] as [string, string],
    complianceReminder: guardrail,
  }
}

export function healthLabel(score: number) {
  if (score >= 80) return 'Looking steady'
  if (score >= 65) return 'Looking good'
  return 'Needs a closer look'
}

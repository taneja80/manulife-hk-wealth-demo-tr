import { deterministicUuid } from './ids'
import type { Battlecard } from '@/lib/types'

export const SEED_BATTLECARDS: Battlecard[] = [
  {
    id: deterministicUuid('battlecard:vhis-sublimits'),
    category: 'VHIS / Medical',
    competitor_archetype: 'Legacy bank ward-tier VHIS with itemized surgical sub-limits',
    last_verified_quarter: '2026 Q4',
    where_they_win: [
      'Lower headline premium when the client only expects a ward room.',
      'Simple enrolment through a bank relationship the client already trusts.',
    ],
    where_manulife_wins: [
      'Full-cover options without itemized surgical sub-limits.',
      'Semi-private room choices and cashless access at private hospitals.',
      'Higher outpatient cancer treatment limits on flexi schedules.',
    ],
    compliance_guardrail: 'Do not quote a competitor premium or claim every bank plan fails. Compare only features printed on the schedule the client brought. Confirm VHIS certification before any tax comment.',
    pivot_questions: [
      'If you needed a semi-private room tomorrow, which line on this schedule would pay?',
      'What happens to the bill if the surgery is capped per procedure rather than fully covered?',
    ],
    is_active: true,
  },
  {
    id: deterministicUuid('battlecard:single-pay-ci'),
    category: 'Critical Illness',
    competitor_archetype: 'Single-pay critical illness plan that ends at the first major claim',
    last_verified_quarter: '2026 Q4',
    where_they_win: [
      'A familiar lump-sum story that is easy to explain in one meeting.',
      'A lower starting premium when early-stage benefits are stripped out.',
    ],
    where_manulife_wins: [
      'Early-stage cancer and carcinoma-in-situ benefits that do not end the policy.',
      'Multi-pay relapse protection so a second diagnosis is not a new purchase.',
    ],
    compliance_guardrail: 'Never invent a competitor claim statistic. Read the early-stage and termination clauses from the client’s schedule before contrasting them.',
    pivot_questions: [
      'If the first claim is an early-stage diagnosis, does this contract stay in force?',
      'Who replaces your income if a relapse is excluded after the first payout?',
    ],
    is_active: true,
  },
  {
    id: deterministicUuid('battlecard:par-savings'),
    category: 'Savings / Participating',
    competitor_archetype: 'High illustrated IRR participating plan with a large non-guaranteed slice',
    last_verified_quarter: '2026 Q4',
    where_they_win: [
      'A headline illustrated rate that looks stronger than MPF Conservative (SHK125) on page one.',
      'A long premium holiday story for clients who focus on the best-case column.',
    ],
    where_manulife_wins: [
      'A clearer split between guaranteed cash value and non-guaranteed bonuses.',
      'Fulfillment-ratio stress tests the client can see before locking money away.',
    ],
    compliance_guardrail: 'Do not say a non-guaranteed bonus will be paid. Do not compare an illustrated IRR to an MPF Conservative or policy-dividend yield as if both were guaranteed.',
    pivot_questions: [
      'How much of the maturity figure on this illustration is guaranteed?',
      'What does the payout look like if fulfillment is 70 to 80 percent, not 100?',
    ],
    is_active: true,
  },
  {
    id: deterministicUuid('battlecard:fragmented-mpf'),
    category: 'MPF / Retirement',
    competitor_archetype: 'Fragmented preserved MPF accounts with overlapping equity funds and higher fees',
    last_verified_quarter: '2026 Q4',
    where_they_win: [
      'Inertia: the client does not have to fill in a transfer form.',
      'A default fund the employer already chose, so it feels “official”.',
    ],
    where_manulife_wins: [
      'One view of overlap, fees and the DIS / core accumulation alternative.',
      'A TVC conversation that sits next to the MPF balance instead of in a separate tax leaflet.',
    ],
    compliance_guardrail: 'MPF transfers and TVC are not automatic. Confirm preserved-account rules and the HK$60,000 combined QDAP/TVC cap before suggesting an amount.',
    pivot_questions: [
      'How many of these funds own the same Hong Kong equities?',
      'If you did nothing before 31 March, how much of the TVC cap would you leave unused?',
    ],
    is_active: true,
  },
]

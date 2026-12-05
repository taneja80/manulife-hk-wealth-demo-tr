export interface StoryboardScene {
  sceneNumber: number;
  title: string;
  durationHint: string;
  targetAdvisorTab: 'today' | 'review' | 'builder' | 'rails' | 'cobrowse' | 'copilot';
  targetClientTab: 'home' | 'plan' | 'activity' | 'ask' | 'profile';
  screensLabel: string;
  momentToLand: string;
  presenterCue: string;
  blueprintPrinciples: string[];
}

export const ONE_MANULIFE_STORYBOARD: StoryboardScene[] = [
  {
    sceneNumber: 1,
    title: 'Kelvin opens the app',
    durationHint: '1 min',
    targetAdvisorTab: 'today',
    targetClientTab: 'home',
    screensLabel: 'Client Home: Two-Headline Bar, 4 Pillar Cards & Action List',
    momentToLand:
      'Everything with Manulife in one place — with authoritative sources, as-of dates, and AUM kept strictly separate from Protection coverage.',
    presenterCue:
      'Point out the Two-Headline Bar (Liquid iFUNDS vs. Policy-Wrapped ILP vs. Preserved MPF) and how Life/CI/VHIS Protection is never summed into Net Worth.',
    blueprintPrinciples: ['P3 Federate', 'P4 Distinct Money Types'],
  },
  {
    sceneNumber: 2,
    title: 'Annual review nudge',
    durationHint: '1 min',
    targetAdvisorTab: 'today',
    targetClientTab: 'plan',
    screensLabel: 'Client: Confirm 3 pre-filled facts · Advisor: Shared case lights up',
    momentToLand:
      'Same shared case (CASE-2026-HK-0045), both sides, in real time — zero re-keying of verified data.',
    presenterCue:
      'Tap "Confirm All 3 Pre-Filled Facts" on the phone (right) and watch the shared case status and timeline update immediately on the Advisor screen (left).',
    blueprintPrinciples: ['P1 One Case', 'P11 Don’t Ask Twice'],
  },
  {
    sceneNumber: 3,
    title: 'Advisor prepares in 3 minutes',
    durationHint: '1 min',
    targetAdvisorTab: 'copilot',
    targetClientTab: 'home',
    screensLabel: 'Advisor AI Copilot Briefing + Holistic Health Check',
    momentToLand:
      'Prep drops from 45 minutes across 4 systems to under 3 minutes; every claim is cited and medical claims are physically excluded.',
    presenterCue:
      'Open Advisor AI Copilot and click "Prep Kelvin’s meeting (3 bullets)", then click "Health claim details? (Privacy Proof)" to show the live server-side refusal.',
    blueprintPrinciples: ['P9 Health Private', 'P10 AI Assists'],
  },
  {
    sceneNumber: 4,
    title: 'Explainable next best actions',
    durationHint: '1 min',
    targetAdvisorTab: 'review',
    targetClientTab: 'plan',
    screensLabel: 'NBA Queue: Expired Risk Profile → ILP Concentration → MPF → CI Gap → RSP',
    momentToLand:
      'Rules-first, explainable nudges with "Why am I seeing this?" — flags are diagnostics, never autonomous recommendations.',
    presenterCue:
      'Expand "Why am I seeing this?" on Kelvin’s ILP 70% concentration flag, then renew his expired risk profile in 2 taps on the Client phone to unlock Portfolio Builder.',
    blueprintPrinciples: ['P13 Explainable Nudges', 'P5 Fact ≠ Advice'],
  },
  {
    sceneNumber: 5,
    title: 'In the meeting (Client-safe)',
    durationHint: '1 min',
    targetAdvisorTab: 'cobrowse',
    targetClientTab: 'plan',
    screensLabel: 'Protection 360° Wheel & Retirement Readiness Index (0–100)',
    momentToLand:
      'Illustrations are clearly watermarked ("Not Guaranteed"); private advisor notes and internal battlecards are hidden.',
    presenterCue:
      'Walk through Kelvin’s Protection 360° gaps (CI & Life income shield after promotion) and slide the Retirement Readiness TVC slider to HK$60,000 to show HK$10,200 tax relief.',
    blueprintPrinciples: ['P2 Two Doors', 'P5 Watermarked Illustrations'],
  },
  {
    sceneNumber: 6,
    title: 'Build the ILP proposal',
    durationHint: '1.5 min',
    targetAdvisorTab: 'builder',
    targetClientTab: 'plan',
    screensLabel: 'Portfolio Builder: Dual ILP Views & Current / Proposed / No Change',
    momentToLand:
      'Approved Manulife model shelf only; existing holdings and future premium allocation handled as separate instructions alongside "No Change".',
    presenterCue:
      'Toggle between "1. ILP Existing Holdings" and "2. ILP Future Premiums" (100% legacy Asia mismatch), select MNL-BB-05, and review the 3-column No Change comparator.',
    blueprintPrinciples: ['P6 Compare No Change', 'P10 Approved Shelf'],
  },
  {
    sceneNumber: 7,
    title: 'Plan v2 published',
    durationHint: '1 min',
    targetAdvisorTab: 'rails',
    targetClientTab: 'activity',
    screensLabel: 'Client receives versioned Plan v2 & Branded A4 Suitability PDF',
    momentToLand:
      'One versioned plan across both apps; acknowledging the annual review is explicitly separated from signing a product order.',
    presenterCue:
      'Click "Publish Plan v2 to Client App" on Advisor, open the Branded PDF to show the 3-column table, and click "Acknowledge Annual Review" on the phone.',
    blueprintPrinciples: ['P1 Versioned Plan', 'P5 Fact ≠ Execution'],
  },
  {
    sceneNumber: 8,
    title: 'Kelvin approves on his phone',
    durationHint: '1 min',
    targetAdvisorTab: 'rails',
    targetClientTab: 'activity',
    screensLabel: 'Approvals Inbox → E-Sign → Supervisor A15 → "With LifeCo: Awaiting confirmation"',
    momentToLand:
      'Honest status at every handoff — next actor is always visible, and the app never says "Done" before a provider callback.',
    presenterCue:
      'Click "E-Sign & Approve" on the phone, then on Advisor run "Supervisor Sign-Off (A15)" and "Submit to LifeCo ILAS Policy Admin". Also show eMPF "Continue with provider".',
    blueprintPrinciples: ['P7 Honest Status', 'P3 Federated Rails'],
  },
  {
    sceneNumber: 9,
    title: 'Provider confirmation arrives',
    durationHint: '45 sec',
    targetAdvisorTab: 'rails',
    targetClientTab: 'activity',
    screensLabel: 'Timeline turns "Confirmed" simultaneously on both screens',
    momentToLand:
      'Federated product rails stay authoritative while delivering one seamless client and advisor experience.',
    presenterCue:
      'Click "Simulate Provider Callback: Confirmed" and watch both timelines flip to Confirmed in real time (mention Ops Exception routing with zero blind retries).',
    blueprintPrinciples: ['P3 Authoritative Rails', 'P7 Confirmed Callback'],
  },
  {
    sceneNumber: 10,
    title: 'Kelvin asks the AI (Cantonese / EN)',
    durationHint: '1 min',
    targetAdvisorTab: 'today',
    targetClientTab: 'ask',
    screensLabel: 'Ask Manulife (粵語/EN): TVC tax math + Refusal + Warm Handoff',
    momentToLand:
      'Grounded, cited education in Cantonese or English; personal fund-picking requests are refused and handed warmly to the human advisor.',
    presenterCue:
      'Switch the phone to 粵語, tap "TVC 可以幫我慳幾多香港稅？", then tap "我應唔應該轉基金？" and click "聯絡我嘅理財顧問" to light up Advisor’s Today queue.',
    blueprintPrinciples: ['P10 Human Advice', 'P12 Hong Kong First'],
  },
  {
    sceneNumber: 11,
    title: 'Trust & consent withdrawal moment',
    durationHint: '1 min',
    targetAdvisorTab: 'copilot',
    targetClientTab: 'profile',
    screensLabel: 'Consent Centre: Withdraw MPF → Advisor 360 & Copilot lock immediately',
    momentToLand:
      'Consent is a living feature, not a static form. Withdrawing MPF removes it from Advisor & AI instantly without breaking standalone eMPF access.',
    presenterCue:
      'On the phone Profile → Consent Centre, click "Withdraw Sharing" on MPF. Watch Advisor’s Retirement card lock and test Advisor Copilot "Check MPF fund fees" (refused).',
    blueprintPrinciples: ['P8 Consent Feature', 'P9 Privacy by Design'],
  },
  {
    sceneNumber: 12,
    title: 'Close: The One Manulife difference',
    durationHint: '45 sec',
    targetAdvisorTab: 'today',
    targetClientTab: 'home',
    screensLabel: 'Before / After Telemetry & Demo-vs-Production Boundary',
    momentToLand:
      'Quantified reduction in review prep time, app switches, and re-keyed fields — paired with an honest HK discovery roadmap.',
    presenterCue:
      'Click "Scene 12: One Manulife Impact" in the top bar to display this live session’s measured telemetry alongside the Legacy vs. Unified comparison.',
    blueprintPrinciples: ['P14 Measurable by Design'],
  },
];

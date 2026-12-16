export interface StoryboardScene {
  sceneNumber: number;
  title: string;
  durationHint: string;
  targetAdvisorTab: 'today' | 'review' | 'builder' | 'rails' | 'cobrowse' | 'copilot' | 'xray';
  targetClientTab: 'home' | 'wealth' | 'goals' | 'plan' | 'activity' | 'ask' | 'profile' | 'privacyHealth';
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

export const LEADERSHIP_9_SCENE_STORYBOARD: StoryboardScene[] = [
  {
    sceneNumber: 1,
    title: 'Consent & Single Client View',
    durationHint: '45 sec',
    targetAdvisorTab: 'today',
    targetClientTab: 'home',
    screensLabel: 'Client Home (1-Tap Consent) <-> Advisor Reconciled Scope',
    momentToLand:
      'Consent governs what enters the advisor view in real time. Unshared private health claims stay strictly isolated in the client Private Health Vault.',
    presenterCue:
      'In the phone frame, tap "Share MPF with Alex Cheung" on the Home consent strip and watch Advisor Today intelligence and holdings scope reconcile immediately.',
    blueprintPrinciples: ['Client Control', 'Consent Allowlist'],
  },
  {
    sceneNumber: 2,
    title: 'Four-Lane Today Intelligence',
    durationHint: '1 min',
    targetAdvisorTab: 'today',
    targetClientTab: 'home',
    screensLabel: 'Advisor Intelligence Cockpit -> Priority Signals & Market Exposure',
    momentToLand:
      'Advisors start with who needs help and why: goals at risk, house-view exposure across consented books, service exceptions, and review obligations.',
    presenterCue:
      'Walk across the 4 Intelligence Cockpit lanes, then expand the first Market Briefing to show affected consented clients with direct drill-in links.',
    blueprintPrinciples: ['Signal-to-Action', 'Suitability Scope'],
  },
  {
    sceneNumber: 3,
    title: 'Drillable Wealth & ILP Split',
    durationHint: '1 min',
    targetAdvisorTab: 'review',
    targetClientTab: 'wealth',
    screensLabel: 'My Wealth Drilldown <-> Advisor Holdings Composition',
    momentToLand:
      'Consented Manulife holdings reconcile cleanly across Asset Class, Product Type, Fund, Account, and Currency — surfacing ILP existing units vs. future premium drift.',
    presenterCue:
      'Switch breakdown dimensions on either pane and click an equity or ILP row to inspect underlying funds, cost basis movement, and future premium split.',
    blueprintPrinciples: ['Reconciled Totals', 'Honest Scope'],
  },
  {
    sceneNumber: 4,
    title: 'Persistent Goals & What-If',
    durationHint: '1 min',
    targetAdvisorTab: 'review',
    targetClientTab: 'goals',
    screensLabel: 'My Goals (Versioned Tracker) <-> Advisor Goal Plan Assumptions',
    momentToLand:
      'Financial goals persist across sessions with transparent fee and return assumptions, allowing client and advisor to test contribution or timeline changes without executing trades.',
    presenterCue:
      'Adjust Monthly Funding or Target Year on Kelvin Wong’s retirement goal to compare dashed vs. solid trajectory lines, then click "Save Goal Plan".',
    blueprintPrinciples: ['Goal Clarity', 'Illustration Boundary'],
  },
  {
    sceneNumber: 5,
    title: 'External Policy & Protection Gaps',
    durationHint: '45 sec',
    targetAdvisorTab: 'xray',
    targetClientTab: 'wealth',
    screensLabel: 'Protection & Policy Compare <-> External Policy X-Ray',
    momentToLand:
      'Side-by-side policy comparison reveals protection shortfalls and overlapping fees while keeping Manulife coverage boundaries explicit.',
    presenterCue:
      'Inspect the uploaded policy comparison in Advisor X-Ray alongside Kelvin’s Protection tab inside My Wealth.',
    blueprintPrinciples: ['Holistic Context', 'Explicit Scope'],
  },
  {
    sceneNumber: 6,
    title: 'Co-Browse Shared Decision Room',
    durationHint: '1 min',
    targetAdvisorTab: 'cobrowse',
    targetClientTab: 'wealth',
    screensLabel: '4-Chapter Co-Browse Deck (Client-Safe Projection)',
    momentToLand:
      'One calm shared presentation room covering reconciled wealth, goals against baseline, and model options — automatically stripping internal advisor scores and private health notes.',
    presenterCue:
      'Step through Chapters 1 to 4 in Co-Browse; point out the neutral baseline framing and verified privacy boundary banner.',
    blueprintPrinciples: ['Shared Transparency', 'Privacy by Design'],
  },
  {
    sceneNumber: 7,
    title: 'Approval & Closed-Loop Confirmation',
    durationHint: '1 min',
    targetAdvisorTab: 'rails',
    targetClientTab: 'activity',
    screensLabel: 'Client Approval -> Provider Submission -> Confirmed Shift',
    momentToLand:
      'From client sign-off to provider rail update and verified post-settlement change, both client Activity and advisor Submissions track the same live outcome.',
    presenterCue:
      'Publish or open an in-review proposal, approve it from the phone Activity tab, trigger the provider settlement update, and show the confirmed holding shift.',
    blueprintPrinciples: ['Closed-Loop Audit', 'Zero Re-Keying'],
  },
  {
    sceneNumber: 8,
    title: 'Bilingual Ask Manulife & Handoff',
    durationHint: '1 min',
    targetAdvisorTab: 'copilot',
    targetClientTab: 'ask',
    screensLabel: 'Ask Manulife (EN / 繁體 / 粵語) <-> Advisor Copilot',
    momentToLand:
      'Natural Hong Kong Cantonese, Traditional Chinese, and English answers grounded in statements — refusing personal fund picking and handing full context to the licensed advisor.',
    presenterCue:
      'Switch locale to 粵語 or 繁體中文, ask a TVC or ILP question, then trigger a personal fund-picking question to demonstrate the compliant guardrail and warm advisor handoff.',
    blueprintPrinciples: ['HK Trilingual First', 'Human-in-the-Loop'],
  },
  {
    sceneNumber: 9,
    title: 'Pilot Validation & Governance Close',
    durationHint: '45 sec',
    targetAdvisorTab: 'today',
    targetClientTab: 'home',
    screensLabel: 'Pilot Targets, Measured Session Telemetry & Production Boundary',
    momentToLand:
      'Clear separation between live prototype capabilities, pilot validation metrics to test with Manulife HK advisors, and phased enterprise integration milestones.',
    presenterCue:
      'Click "Pilot & Governance" in the top bar to review the measured session flow alongside the honest production architecture boundary.',
    blueprintPrinciples: ['Honest Framing', 'Measurable Pilot'],
  },
];

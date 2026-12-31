# Design Spec: One Manulife HK Unified Wealth Demo — Journey-First Polish, Reliability & Cleanup

**Date:** 2026-12-31  
**Repository:** `manulife-hk-wealth-demo-tr-main` (hosted on Vercel; GitHub: `https://github.com/taneja80/manulife-hk-wealth-demo-tr`)  
**Scope Size:** Full Project (Multi-surface UX simplification, bug & security remediation, de-AI copy pass, CSS cohesion, repo cleanup, and verification)

---

## 1. Intent & Why

This application is an **executive vision demo for senior leaders** showing how a unified wealth and protection platform can work for both Hong Kong advisors and clients. The stakeholder (who is the primary judge) will present it by **clicking directly through `/advisor` (including `/advisor/clients/[id]` and Presentation Mode) and `/client` as a natural walkthrough**, rather than relying on the split-screen `/demo-stage` storyboard.

The underlying Hong Kong domain capabilities (MPF/eMPF, VHIS, QDAP/TVC, ILP/iFUNDS, GL27 suitability, PDPO consent, proposal PDFs, and 20 synthetic HK personas) are already strong, but 15+ iterative PRs left behind:
- Confirmed broken client workflows (`POST /api/life-events` and `POST /api/external-policies` returning `403`, exposed advisor-only rail callbacks on `/client`, double-submit proposal bug, and surface chrome leaking the Advisor Sidebar onto desktop `/client` and the Demo Bar onto Presentation Mode).
- Layered, overlapping navigation and surprise auto-redirects that make a first-time executive walkthrough feel cluttered rather than intuitive.
- Pervasive "forced AI" and engineering copy (`Live Vertex AI`, `Advisor Copilot`, `AI Memory`, `Intelligence Cockpit`, `Autopilot`, `LIVE VERTEX`, `5-Second Boardroom Demo`, sparkle glyphs) that undermines credibility with Hong Kong wealth leadership.
- Unlayered legacy CSS in `app/globals.css` overriding Tailwind v4 utilities, mixed card radii, and low-contrast muted greys.
- Dead/duplicate files, unused scaffold dependencies, `ignoreBuildErrors: true`, and stale boilerplate documentation.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Zero broken flows or silent failures** across `/advisor`, `/advisor/clients/[id]`, `/advisor/clients/[id]/co-browse`, `/client`, and `/demo-stage`.
2. **Intuitive, authentic Hong Kong advisory journeys**: every Advisor and Client screen has a clear purpose, reflects real HK operations (MPF/eMPF, VHIS, QDAP/TVC, ILP/iFUNDS, GL27, PDPO consent, annual reviews), and leads cleanly to an actionable next step.
3. **Calm, quiet assistance (never forced AI)**: AI remains helpful on demand (drafting conversation prep, organizing meeting notes, plain-language explanations) with zero cloud-vendor names, tech jargon, or gimmicky AI branding in user-facing UI.
4. **Clean surface separation**: `/client` looks and feels like a genuine client app (no Advisor sidebar or `AC` advisor avatar); Presentation Mode (`co-browse`) looks client-ready (no dark `EXECUTIVE DEMO` chrome).
5. **Visual consistency & responsiveness**: clean Tailwind v4 cascade, unified card/button geometry, WCAG AA contrast, and complete mobile + tablet + desktop navigation.
6. **Hardened APIs & clean repository**: fix cross-client IDOR / privacy-boundary leaks, remove verified dead code and unused scaffold packages, enable TypeScript build enforcement, add linting, update documentation, and validate with automated tests.

### Non-Goals
- **Splitting into two separate apps/repositories** for Advisor and Client (decision: stay single-repo multi-surface for this demo).
- **Rewriting working domain quant engines** (`lib/quant/*`), Supabase schema migrations, or synthetic persona datasets (except fixing verified bugs/copy leaks).
- **Removing `/demo-stage` or breaking 9/12-scene storyboard support** — it stays functional as a companion view while `/advisor` and `/client` become the primary polished experience.
- **Adding new heavy third-party UI libraries or unnecessary dependencies**.

### Anti-Goals (Failure Modes to Avoid)
- **Feeling like a forced AI pitch**: any screen shouting "AI-Powered", "Copilot", "AI Memory", "Live Vertex AI", or scattering sparkle icons (`✦`, `✨`, `Sparkles`).
- **Breaking HK compliance or privacy guardrails**: zero-banking copy rule, Principle 9 private health vault isolation, PDPO expiry-aware consent filtering, GL27 suitability rules, and advisor-only notes confidentiality MUST remain intact and tested.
- **Regressing trilingual structure or test coverage**: EN, `zh-HK`, and `yue-HK` dictionary integrity and zero-banking tests must stay green.
- **Deleting uncertain files or breaking Vercel deployment assumptions**.

---

## 3. Constraints

- **Stack**: Next.js `16.4.6`, React `19`, TypeScript `5.7`, Tailwind CSS `v4`, Supabase (`@supabase/supabase-js`), Google Vertex AI (`@google/genai`), `@react-pdf/renderer`, Recharts, Vitest, Playwright, pnpm `12.3.4`.
- **Workspace Environment**: The local workspace (`C:\Users\abhis\Downloads\manulife-hk-wealth-demo\manulife-hk-wealth-demo-tr-main`) is an extracted zip with no `.git`, no `node_modules`, and no `.env`/`.env.local`.
  - Dependencies must be installed locally (`pnpm install`) before running `typecheck`, `test`, `build`, or Playwright.
  - Live Supabase/Vertex/PIN end-to-end tests require runtime secrets (`.env.local` or an external `PLAYWRIGHT_BASE_URL` + `DEMO_ACCESS_PIN`). Any scenario that cannot run against a live Supabase DB without credentials must be explicitly reported as untested against live DB, while all unit/mock/build/static checks and local no-DB smoke checks run cleanly.
- **Test Contract Synchronization**: Several existing unit/E2E tests (`tests/unit/pr14-language-and-polish.test.ts`, `tests/unit/wave2-ia-storyboard-i18n.test.ts`, `tests/unit/pr13-progressive-disclosure.test.ts`, `e2e/link-and-button-audit.spec.ts`, `e2e/pr14-polish-and-language.spec.ts`) assert specific labels (e.g., `formatAiModeLabel('live_vertex_ai')`, `Priority Client Queue`). Where copy is intentionally improved to remove forced-AI/engineering wording, update those tests in lockstep while keeping all compliance, security, and zero-banking assertions strictly enforced.

---

## 4. Approaches Considered

| Approach | Summary | Trade-Offs |
|---|---|---|
| **A — Surgical Fixes, Copy De-AI & Repo Cleanup** | Fix confirmed API/state bugs, purge AI/engineering jargon, remove dead files, fix `ignoreBuildErrors`. Leave current screens, chrome, and CSS layout as-is. | Lowest risk and fastest, **but** leaves Advisor Sidebar leaking onto `/client`, overlapping Advisor triage views, missing mobile Client nav items, and CSS cascade bugs intact. |
| **B — Journey-First Polish & Navigation Simplification *(Selected)*** | Everything in A, **plus** clean surface separation (Client & Co-Browse chrome), streamlined `/advisor` & `/client` walkthrough navigation, consolidated quiet advisor tools, CSS cascade + visual polish, and API security hardening. | Moderate scope and coordinated test updates, **in exchange for** an executive-ready natural walkthrough that feels like a real Hong Kong wealth platform without rewriting working quant/domain engines. |
| **C — Full Visual & IA Redesign** | Replace `globals.css` and rebuild all Advisor and Client pages from scratch with a new component architecture. | Cleanest CSS slate, **but** high regression risk across 19 Vitest compliance suites, 7 Playwright specs, PDF rendering, trilingual copy, and `/demo-stage` sync—unnecessary churn. |

**Decision:** **Approach B**, approved by stakeholder on 2026-12-31.

---

## 5. Detailed Design

### 5.1 Surface Separation & Navigation Architecture

#### A. AppShell, Walkthrough Session Switching & Surface Chrome (`components/app-shell.tsx`, `app/api/auth/route.ts`, `lib/demo-auth.ts`)
1. **Presenter session-switch on the walkthrough bar (Option 1 — Approved)**:
   - Direct logins at `/client` remain strictly bound to a single `client.<clientId>` cookie (cannot switch to Advisor Workbench or view other personas; hide Advisor/Stage links and cross-client persona switching in `AppShell` when signed in with a non-presenter `client` cookie).
   - Logging in via `/advisor` or `/demo-stage` with the demo PIN grants a presenter-capable session (encoded via HMAC-signed cookie/separate presenter marker cookie, never trusting client-supplied headers).
   - Add an authenticated `PATCH /api/auth` session-switch endpoint restricted strictly to presenter-capable sessions: clicking **Client View** (or selecting a persona while on `/client`) cleanly switches the active `manulife_demo_auth` cookie to `client.<clientId>` so **Private Health Vault** (`GET`/`POST /api/health-claims`) works end-to-end without 403s, and clicking **Advisor Workbench** / **Split-Screen Stage** switches back to `advisor` without re-entering the PIN.
   - **Privacy boundary preserved**: an `advisor` session cookie sending `x-demo-surface: client` to `/api/health-claims` STILL fails with `403`, keeping `hasClientPrivateAccess()` and every assertion in `tests/unit/wave0-trust-reconciliation.test.ts` 100% intact.
2. **Desktop `/client` isolation**:
   - Do **not** render the dark Advisor Workbench sidebar (`.sidebar`) when `clientPortal === true` (only render it on Advisor routes when `!coBrowse && !hideChrome && !clientPortal`).
   - On `/client`, render a clean, client-branded Manulife top header (logo + active client name/initials avatar + compact language/text-size switcher + subtle surface switcher in the slim utility bar). Never display `AC` or `Alex Cheung · Senior Wealth Advisor` as the logged-in user on `/client`.
3. **Presentation Mode (`co-browse`) isolation**:
   - Hide `.demo-bar` when `coBrowse === true` (as well as `embedMobile || embedStage`) so a client sitting next to an advisor never sees `EXECUTIVE DEMO`, `New Client`, `Pilot & Governance`, or `Reset Demo`.
   - Keep the clean `co-browse` top bar (`Return to workspace`, Manulife logo, language toggle, `PRESENTATION MODE` badge), localize its heading/intro/disclaimer via `useHkLocale()`, and remove internal phrasing (`"Internal scores and competitor notes stay with the advisor"` -> `"A shared view of your accounts, retirement and protection goals, and proposed options."`).
4. **Calmer Walkthrough Switcher Bar (`.demo-bar`)**:
   - Replace the loud `EXECUTIVE DEMO` badge with a quiet utility switcher strip (`Advisor Workbench` | `Client View` | `Split-Screen Stage`) + Client selector + compact utility links for `+ New Client` and `Reset Demo` (shown for presenter/advisor sessions only), moving `Pilot & Governance` into Settings / `/demo-stage` so it doesn't clutter the everyday walkthrough bar.
   - Fix persona dropdown behavior: on `/advisor` Today, selecting a client updates the active client (without hijacking away from Today); on `/advisor/clients/[id]`, `/client`, or `co-browse`, it switches cleanly to the chosen client (triggering presenter cookie re-binding when on `/client`).
   - Fix `Clients` sidebar navigation: default to the currently selected client (or hero client `Kelvin Wong`, matching `/client` and `/demo-stage`, rather than hardcoded `'kenneth-wong'`).
   - Fix breadcrumbs in `app-header` to show the active client's actual name on `/advisor/clients/[id]` and hide duplicate chrome cleanly.
   - Ensure tablet/mobile (`<=1000px`) retains access to Sign Out and Help (currently hidden with `.rail-bottom { display: none }`).

#### B. Advisor Workbench (`/advisor` — `components/advisor-dashboard.tsx`, `AdvisorCompactHeader.tsx`, `TodayIntelligenceCockpit.tsx`, `PriorityQueueTable.tsx`, `TodayActionQueueDrawer.tsx`)
1. **Eliminate overlapping triage confusion**:
   - Keep 2 crisp tabs on `/advisor` Today (plus a secondary `Client Check-Ins` tab for periodic nurture):
     - **Today's Focus** (renamed from `Intelligence Cockpit`): the 4 HK operational lanes (`1. Client Priorities`, `2. Market Views & Affected Clients`, `3. Service Follow-Ups`, `4. Meetings & Review Deadlines`), removing nested `max-h-[360px]` scroll traps where practical and applying `humanizeDisplayCopy` to every card.
     - **Client Queue** (`PriorityQueueTable`): full 20-client searchable/filterable prioritization book with localized action labels (`Request MPF`, `Policy X-Ray`, `Open Review`).
     - **Periodic Check-Ins** (renamed from `Long-tail autopilot`): make the 2 HK campaign cards interactive (e.g., filter or queue clients in that cohort) and ensure `Hot inbound leads` calls `queueClientSectionOpen` and runs titles through `humanizeDisplayCopy`.
   - Surface the **Urgent · Same-Day** strip (`Client Callback Requests` + `Client Approved Proposals`) above the tabs when non-empty so urgent client callbacks are never hidden behind the `Priority Queue` tab.
   - Keep the **Today Queue** drawer as a quick-jump checklist from the compact header (renaming eyebrow from `"Always Be Closing"` to `"Today's Priority Queue · Actionable Reviews"`), and remove the duplicate inline `<TodayActionQueueDrawer />` in `advisor-dashboard.tsx:552` (use `sharedDrawers` once).
   - Fix KPI card footers (`#1` and `#4`) to display clear labels (e.g., `20 clients`, `8 high-intent`) instead of bare trailing numbers, and replace the `-mx-7` negative-margin header hack with proper layout placement outside `.content` padding.
   - Make `Open Client File` and `Export CSV` accessible below `2xl`/`lg` (either visible or in a compact overflow menu in `AdvisorCompactHeader`).
   - On `/advisor#knowledge` (`HkFundCatalogPanel`), remove `"Synthetic Demo Reference Metrics"` and add an actionable `"Model for Client →"` link that opens the selected client's Proposal Builder.

#### C. Advisor Client Workspace (`/advisor/clients/[id]` — `components/client-workspace.tsx`, `ClientCommandHeader.tsx`, `AdvisorOverviewActionHooks.tsx`, `AdvisorCoachAndNotesDock.tsx`, `AdvisorCopilotDrawer.tsx`)
1. **Remove surprise tab hijack**:
   - Delete the `useEffect` (`client-workspace.tsx:236-243`) that silently overrides `reviewTab` to `Diagnostics → Drawdown & HK Tax` for underwater clients. Instead, keep the advisor on `Overview` with a clear, calm action banner (`"Portfolio is down X% — Open Drawdown & Options →"`) that navigates only when clicked.
2. **Consolidate overlapping assistant surfaces into 2 calm, on-demand tools**:
   - **Call Prep & Notes** slide-over dock (`AdvisorCoachAndNotesDock`): rename tabs to **Conversation Guide & Objections** and **Client Meeting Notes**; reachable cleanly from `ClientCommandHeader`. Remove the redundant duplicate `COACH` bar in `AdvisorOverviewActionHooks` that sat immediately below the header button (keep only the single contextual HK priority banner when relevant, e.g., expired risk profile, drawdown alert, or pending MPF consent).
   - **Advisor Reference** slide-over drawer (`AdvisorCopilotDrawer`): calm icon (no `Sparkles`/`✦`), accessible from header for quick client/book/fund lookups. Reset conversation `messages` whenever `clientId` changes. Fix `"Save to Private Notes"` so it posts to advisor-private `POST /api/crm-notes` (NOT client-visible `POST /api/timeline`) and checks `res.ok`.
   - Remove auto-fired `postAi('drawdown')` / `postAi('translate')` on tab mount; load deterministic/grounded explanations cleanly or on explicit advisor request so switching tabs is instantaneous and never spams AI endpoints.
3. **Eliminate duplicate sections & close HK workflow gaps**:
   - Remove duplicate `GoalsWorkspace` from `Diagnostics → Retirement & MPF` (keep the full actionable `GoalsWorkspace` with `onModelGoalProposal` on `Overview`, and link directly to it or show a compact summary in `Retirement & MPF`).
   - Add the interactive **HK Protection Needs & VHIS Tax Calculator** (currently only in `ProtectionReviewWorkbench`) to `Diagnostics → Protection 360°` inside the client workspace so an advisor reviewing a client file can size coverage on the spot.
   - Fix `MPF Separate · Request Access` header pill (`ClientCommandHeader`) to scroll smoothly to the MPF consent banner (`id="advisor-mpf-consent-banner"`) even when already on `Overview`.
   - Fix `Drawdown & HK Tax` sliders when QDAP/TVC or VHIS headroom is `HK$0`: show an explicit `"Annual HK tax deduction allowance fully utilized"` badge instead of a dead `min=0 max=0` range slider.
   - Fix `CustomizeAndSendProposalModal`: disable the Send button once `publishedProposalId` is set (prevent double-submit), replace `PLAN v{nextVersion}` with `formatPlanStageLabel`, and clarify WhatsApp/Email copy buttons as share drafts rather than auto-sent channels.
   - Deduplicate `CoBrowseChapterDeck` Snapshot chapter so wealth/protection totals aren't repeated 3 times vertically (keep `HolisticSummaryStrip` + `HoldingsDrilldownPanel` and place pillar detail cleanly without repeating summary cards).

#### D. Client Portal (`/client` — `components/client-portal.tsx`, `ClientHomeSummaryCard.tsx`, `ClientMobileBottomNav.tsx`)
1. **Fix mobile navigation completeness**:
   - Ensure **all** Client destinations are reachable on non-embed mobile (`<768px`) as well as desktop and `embedMobile`: add a clean top compact action bar on mobile `<768px` (mirroring `embedMobile`'s quick pills for **Ask Manulife** and **Privacy & Health** with unshared-pillar badge, plus currency switcher), and fix `portalToNavTab` so `ask`, `consent`, and `health` do NOT falsely highlight `Home` on the bottom tab bar (support `activeTab: ClientNavTab | null`).
2. **Fix broken CTA & remove duplicate vertical stacks**:
   - Fix `ClientHomeSummaryCard.tsx:290`: split or route `"Open Life Coverage"` -> `My Wealth → Protection` and `"Open Private Health Vault 🔒"` -> `Privacy & Health → Private Health Vault` so the button takes the client where it promises!
   - Deduplicate the double consent stack on `Home` *(Builder-settled call)*: keep the compact `InlineConsentStrip` (`Quick Sharing Controls` — required for 1-tap pillar toggling) at the top of `Home`, and only show the larger `ConsentValueExchangeNudge` when an advisor has actively requested access (`access_requested_at` set) or via a collapsible details expand, so wealth totals stay above the fold without losing 1-tap MPF opt-in.
   - Remove the duplicate `HoldingsDrilldownPanel` from `Home` (keep `ClientHomeSummaryCard` clean and scannable on `Home`, with a clear `"Explore Holdings & Allocations →"` link to `My Wealth` where `HoldingsDrilldownPanel` lives).
   - Sync `currency` state with `person?.preferred_currency` whenever `person?.id` loads/changes, and keep currency selector accessible on mobile/embedMobile too (or display clear HKD/USD/CNY basis consistently).

---

### 5.2 De-AI & Authentic Hong Kong Advisory Copy Standard

Apply across `lib/i18n/hkCopy.ts` (all 3 locales: `en`, `zh-HK`, `yue-HK`), `lib/ui/humanLanguage.ts`, `lib/api-client.ts`, `lib/quant/todayIntelligence.ts`, and all UI components:

- **Remove all cloud/AI infrastructure names from user-facing UI**:
  - Replace `Live Vertex AI`, `gemini-3.8-flash`, `LIVE VERTEX`, `AUTO-RECOVERED`, `FAIL-SAFE`, `Fail-Safe Cache`, `Recovered Cache`, `DEMO` badges with calm, non-technical status wording (e.g., `Verified Records`, `Offline Reference`, `Privacy Boundary`) — keep technical `/api/health` diagnostics tucked inside the Advisor Settings popover's Diagnostics panel only.
- **Replace forced-AI & demo-script phrasing**:
  - `Advisor Copilot` / `AI 顧問助手` -> `Advisor Reference` / `顧問參考助手` (or `顧問助手`)
  - `Intelligence Cockpit` / `智能行動中心` -> `Today's Focus` / `今日重點`
  - `Long-tail autopilot` -> `Periodic Check-Ins`
  - `AI Call Pitch & Objections` -> `Conversation Guide & Objections`
  - `Discussion Notes & AI Memory` -> `Client Meeting Notes`
  - `PRIVATE ADVISOR MEMORY` / `Active in AI Memory` / `AI Memory: ON/OFF` -> `PRIVATE ADVISOR NOTES` / `Included in Prep` / `Include in Prep: ON/OFF`
  - `Test PHI Auto-Blocker` / `Principle 9 Medical-PHI Auto-Blocker` -> `Check Medical Privacy Rule` / `Health Privacy Protection`
  - `Today's Closing Queue · Always Be Closing` -> `Today's Priority Queue · Actionable Reviews`
  - `Or Load 1-Click Synthetic HK Sample Schedule (5-Second Boardroom Demo)` -> `Or load a sample HK policy schedule`
  - `Ask Manulife (J8 Escalation)` -> `Ask Manulife`
  - `Licensed Advisor Handoff (Zero Context Lost)` -> `Connect with Your Licensed Advisor`
  - `test grounded explanations and our licensed-advice handoff boundary` -> `Select a question above or type in English, Traditional Chinese, or Cantonese.`
  - `Health claim details? (Privacy Proof)` / `Check MPF fund fees (Consent Proof)` -> `Check medical claim coverage` / `Review MPF fund fees`
  - `16-client book` -> `20-client book`
  - `This saves a live client with is_seed_data turned off. Reset Demo removes it.` -> `Adds a new client record to your book. Use Reset Demo to restore the default book.`
  - `+852 2108 1188 (Demo)` -> `+852 2108 1188`
  - `Synthetic Demo Reference Metrics` -> `Indicative HK Reference Figures`
  - `Provider rail exception` / `Provider Rail` / `authoritative settlement callback` / `Ops recovery runbook active — blind automated retry disabled` -> `Service follow-up needed` / `Manulife Processing` / `Awaiting confirmation from Manulife Processing` / `Service & Ops team reviewing — duplicate submission prevented.`
- **Remove decorative sparkle AI clichés**: replace `Sparkles` icons and `✦` / `✨` prefixes on buttons with functional icons (e.g., `BookOpen`, `MessageSquareText`, `FileEdit`, `ClipboardList`) or clean text.
- **Apply `humanizeDisplayCopy` + `formatProcessingChannelName` consistently** in `AdvisorNotificationsPopover`, `CasesHubView`, `ApprovalsAndRailsTimeline`, `TodayIntelligenceCockpit`, and `AdvisorDashboard`.

---

### 5.3 Confirmed Functional, State-Sync & Security Fixes

#### A. Broken Endpoints & UI Mismatches
1. **`POST /api/life-events` (`app/api/life-events/route.ts`)**: allow authorized client self-reporting (`isClientAuthorizedForId(session, clientId, localBypass)`) in addition to `advisor` surface, instead of blocking `surface !== 'advisor'` with `403`. Also remove `(Journey J3)` spec tags from the recorded `fact_find_snapshot` label and `source_system`.
2. **`POST /api/external-policies` (`app/api/external-policies/route.ts`)**: allow authorized `client` surface for their own `clientId` (`isClientAuthorizedForId`), while keeping internal competitor names and advisor battlecard points stripped from client responses. Also stop importing `SAMPLE_EXTERNAL_POLICIES` internal battlecards into client bundle (fetch presets from `GET /api/external-policies` or separate client-safe preset list from advisor battlecards).
3. **`ApprovalsAndRailsTimeline.tsx`**: gate `"Record Processing Confirmation"` and `"Flag Service Follow-Up"` buttons behind `surface === 'advisor'` (never render on `client` or `co_browse`), and wrap `callRailCallback` in `try/catch/finally` with clear inline error feedback.
4. **`POST /api/clients/reset` (`app/api/clients/reset/route.ts`)**: restore seeded `policies` (`payment_mode` etc.) alongside `holdings` and `goals` so `service_autopay` mutations reset cleanly.

#### B. Security & Privacy Hardening (Preserving All Existing Guardrails)
1. **Enforce `requireDemoMutationAccess` + `isClientAuthorizedForId` (or advisor-only) across missing routes**:
   - `GET /api/proposals/[id]/pdf`: require auth + verify `isClientAuthorizedForId(session, proposal.client_id, localBypass)`.
   - `GET /api/cases` & `PATCH /api/cases`: require auth; scope `GET` to authorized client(s); require `isClientAuthorizedForId` on `PATCH`; restrict `bump_plan_version` to `advisor`.
   - `GET /api/timeline` & `POST /api/timeline`: require auth; restrict book-wide `GET` (no `clientId`) to `advisor`; enforce `isClientAuthorizedForId` on `GET` with `clientId` and `POST`.
   - `POST /api/rails/submit`: add `.eq('client_id', client_id)` to every `proposals` update query so a client cannot mutate another client's proposal by ID.
   - `GET /api/external-policies`: require auth + `isClientAuthorizedForId`.
   - `POST /api/ai/[action]`: enforce `isClientAuthorizedForId` when `clientId` is supplied, and restrict advisor-only actions (`brief`, `drawdown`, `translate`, `debrief`, `battlecard-coach`) to `surface === 'advisor'`.
   - `GET /api/telemetry`: restrict to `advisor` surface.
   - `PATCH /api/consents`: reject `shared_with_advisor` toggle when `x-demo-surface === 'advisor'` (advisors may only `requestAccess`; clients toggle via `x-demo-surface: client`, keeping `/demo-stage` and E2E flows working) and record accurate `actor_role`.
   - `GET /api/clients?id=...`: resolve client first (or check both raw `id` and `client.slug`) before rejecting a slug-bound session requesting a dynamically created live client by UUID.
2. **PIN Auth & Export Hardening**:
   - Add rate limiting to `POST /api/auth` (e.g., 10 attempts per 5 minutes per IP) and prune expired entries in `rateBuckets`.
   - Use constant-time comparison (`crypto.timingSafeEqual` / constant-time byte XOR loop compatible with Edge runtime) for PIN verification in `app/api/auth/route.ts` and HMAC verification in `lib/demo-auth.ts`.
   - Neutralize CSV formula injection (`=`, `+`, `-`, `@` prefix) in `lib/export/bookOverviewCsv.ts`.
3. **API Error-Handling & Vertex Latency Fixes**:
   - Consistently return `400` on malformed JSON bodies (helper `readJsonBody(req)`) and `503` when `Missing runtime secret` is thrown across all API routes.
   - Check Supabase `.error` in `app/api/ai/advisor-chat/route.ts` (`scope === 'book'`), `app/api/ai/[action]/route.ts`, and `app/api/telemetry/route.ts` (fix `avgPrepSeconds` vs `prepSecondsObserved` mismatch and return proper error status).
   - Add bounds validation for numeric inputs (`health-claims` amount > 0, `clients` age/income bounds, `goals` targetYear bounds).
   - Short-circuit `generateStructuredJson` (`lib/vertex.ts`) immediately when `GCP_PROJECT_ID` or `GCP_SERVICE_ACCOUNT_B64` is unset (matching `lib/ai/vertexText.ts`) to eliminate 12-second timeouts in fallback/no-Vertex environments.

#### C. State Management & Sync Reliability
1. **`lib/demo-state.ts`**: add monotonic request counter / sequence guard and `try/catch` around `fetch` + `response.json()` in `refreshClients()` so out-of-order responses never clobber newer state and network failures set `loaded: true, error: ...` cleanly.
2. **`useOneManulifeSync.ts` & `EpistemicPrimitives.tsx` & `demo-stage/page.tsx`**:
   - Store `onMessage` in a ref inside `useOneManulifeSync` so `BroadcastChannel` isn't torn down/recreated on every render.
   - Deduplicate sync events (short message ID or `timestamp+type` dedupe window) so `/demo-stage` doesn't fire 2–3 redundant `/api/clients` fetches per mutation.
   - Filter messages in `AdvisorNotificationsPopover` so only data-mutating events trigger `/api/timeline` refresh.
3. **Fix state & error traps in UI**:
   - `lib/open-client-section.ts`: check `expectedClientId` match *before* calling `sessionStorage.removeItem`.
   - `lib/active-case.ts` (`mpfSharedFromConsents`) & `ConsentCentre.tsx`: align with fail-closed, expiry-aware `isConsentActive` semantics (default `false` when MPF consent row is missing or expired on advisor surface).
   - Add `try/catch/finally` + `res.ok` checks + safe JSON parsing in `lib/api-client.ts`, `ClientWorkspace` (`drawdown`, `translate`, `debrief`), `AdvisorBattlecards`, `AppShell` (`createClient`, `reset`), `AdvisorDashboard` (`handleResetDemo`), `PortfolioBuilderAndComparator`, and `CustomizeAndSendProposalModal`.

---

### 5.4 Visual Cohesion, CSS Cascade & Responsive Accessibility

1. **Fix Tailwind v4 Cascade in `app/globals.css`**:
   - Wrap legacy base element selectors (`h1`, `h2`, `h3`, `h4`, `p`, `table`, `th`, `td`, `textarea`, `button`, `a`, `body`) inside `@layer base { ... }` (and scope legacy table/heading overrides cleanly) so Tailwind utility classes (`text-base`, `text-xs`, `whitespace-normal`, `py-2`, etc.) apply reliably across all `components/one-manulife/*` components.
2. **Unified Geometry, Contrast & Polish**:
   - Standardize card radius (`rounded-md` / `6px`), button radius (`rounded` / `5px`), subtle borders (`#E2E6EA`), and calm hover/focus transitions across both legacy `.panel` containers and Tailwind components.
   - Upgrade muted text colors in `app/globals.css` (`#8a969e`, `#929ba3`, `#9aa5ac`, `#a1aab1`, `#adb6bb`) to WCAG AA-compliant `#5B6172` (and `#667080` for tertiary labels).
   - Convert key hardcoded `px` body/table font sizes in `app/globals.css` to `rem` equivalents so the `A / A+ / A++` accessibility text-scale switcher works uniformly across legacy and new components.
   - Verify smooth responsive layouts at Desktop (`1440x900`), Tablet (`1024x768`), and Mobile (`390x844`) with zero horizontal overflow.

---

### 5.5 Repository Cleanup, Dependencies & Documentation

1. **Remove verified dead/unreferenced files**:
   - `lib/open-proposal-pdf.ts`
   - `components/ui/button.tsx` and `lib/utils.ts`
   - `app/api/models/route.ts`
   - `lib/pdf/ProposalPdfDocument.tsx`, `app/api/proposals/draft/pdf/route.ts`, and unused `POST` handler in `app/api/proposals/[id]/pdf/route.ts` (keep `pdfFilename` in `lib/pdf/renderProposalPdf.ts` or inline/move cleanly)
   - `public/placeholder-logo.png`, `public/placeholder-logo.svg`, `public/placeholder-user.jpg`, `public/placeholder.jpg`, `public/placeholder.svg`
   - `README_PR7.txt`, `README_PR9.txt`
2. **Remove dead exports & stale mock data**:
   - Strip unused `cohorts` and `clients` (containing stale `"Viewed deposit rates"` banking copy) from `lib/demo-data.ts` (keep `projection` or inline in `components/financial-chart.tsx`).
   - Remove unused `demoSurface` in `lib/demo-surface.ts`, unused `getDemoSurface`/`approveProposal` in `lib/demo-state.ts` (and unused `approved` map if replaced by live proposal status), and deprecated `PRIMARY_MODEL` in `lib/vertex.ts`.
3. **Dependencies & Config Hygiene**:
   - Remove unused dependencies from `package.json`: `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge` (verify zero imports before removing; keep `shadcn`/`tw-animate-css` only if `globals.css` still needs them, or remove those two imports + packages if unused after CSS cleanup).
   - Set `"name": "manulife-hk-wealth-demo"` in `package.json` and remove `generator: 'v0.app'` from `app/layout.tsx`.
   - Set `typescript: { ignoreBuildErrors: false }` (or remove `ignoreBuildErrors`) in `next.config.mjs` so `pnpm build` enforces type safety.
   - Check Next.js 16 `middleware.ts` vs `proxy.ts` behavior during `pnpm build` and migrate to `proxy.ts` if Next 16 warns/deprecates `middleware.ts` (ensuring `tests/unit/demo-auth-security.test.ts` and Vercel deployment stay 100% compatible).
   - Fix `scripts/seed-velocity-personas.ts` schema column drift (`external_policy_scans`) and env loading (`SUPABASE_URL` + `.env.local`) or delegate directly to `lib/seed/ensure-velocity-personas.ts`.
   - Add a lightweight `lint` script (or verify ESLint setup cleanly without heavy churn).
4. **Update `README.md`**:
   - Replace the boilerplate v0 template with an accurate, concise README covering: product overview, surfaces (`/advisor`, `/advisor/clients/[id]`, `/advisor/clients/[id]/co-browse`, `/client`, `/demo-stage`), environment variables, Supabase seeding, local development, testing commands, and HK compliance/privacy guardrails.

---

## 6. Verification & Regression Strategy

1. **Automated Checks (Local)**:
   - Install dependencies (`pnpm install`).
   - Run `pnpm typecheck` (`tsc --noEmit`) — must pass with 0 errors.
   - Run `pnpm test` (Vitest) — all existing compliance/quant/security suites pass, plus **new unit tests** covering:
     - `POST /api/life-events` and `POST /api/external-policies` client-surface authorization
     - Cross-client IDOR blocks on `GET /api/proposals/[id]/pdf`, `GET/PATCH /api/cases`, `GET/POST /api/timeline`, `POST /api/rails/submit`, `POST /api/ai/[action]`
     - `POST /api/auth` rate limiting, constant-time comparison, and presenter session switching (`PATCH /api/auth` allowed only for presenter-capable sessions; direct `/client` cookies cannot escalate to `advisor`)
     - `bookOverviewCsv` formula-injection neutralization
     - `refreshClients` race-condition & error handling
     - Updated calm/non-AI copy & zero-banking checks across EN/zh-HK/yue-HK
   - Run `pnpm build` (`next build` with TypeScript errors enforced) — must succeed cleanly.
2. **End-to-End & UI Verification**:
   - Start local production server (`pnpm start`) and run Playwright verification (including desktop `1440x900`, tablet `1024x768`, and mobile `390x844` checks) across routes and interactions that work without live Supabase credentials, plus full E2E specs if Supabase env vars / Vercel target URL are provided.
   - Explicitly report passed, failed, and untested (env-gated) scenarios in the final report—never claim verification without running it.

---

## 7. What's Left to the Builder

The builder has freedom to decide:
- Exact component decomposition, helper module names, and CSS class structure when refactoring `app/globals.css` into `@layer base` and unifying card/button polish.
- Exact wording nuances within the de-AI guidelines above (as long as EN/zh-HK/yue-HK remain natural HK advisory language with zero banking terms and zero engineering/AI-hype leakage).
- Whether to add ESLint (`eslint` + `eslint-config-next`) or rely on `tsc` + custom guardrail tests if adding ESLint introduces noisy legacy warnings—prioritizing signal over lint churn.
- Exact ordering and batching of implementation tasks in the implementation plan.

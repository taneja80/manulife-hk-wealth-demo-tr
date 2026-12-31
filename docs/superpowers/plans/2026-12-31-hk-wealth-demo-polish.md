# One Manulife HK Unified Wealth Demo — Polish, Reliability & Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the One Manulife HK Wealth & Protection demo bug-free, visually cohesive, cleanly separated between Advisor and Client surfaces, free of forced-AI/engineering jargon, and thoroughly verified for a natural senior-leadership `/advisor` and `/client` walkthrough.

**Architecture:** Preserve the single-repo Next.js 16 + React 19 + Tailwind v4 + Supabase + Vertex AI architecture, all 4 surfaces (`/advisor`, `/advisor/clients/[id]`, `/advisor/clients/[id]/co-browse`, `/client`), `/demo-stage` as a companion, and all HK domain engines (`lib/quant/*`). Fix broken client APIs and IDOR/privacy boundaries first, stabilize client-server state and sync, purge forced-AI copy across EN/`zh-HK`/`yue-HK`, simplify walkthrough chrome and navigation, fix the Tailwind v4 CSS cascade, and clean out verified dead code and unused dependencies.

**Tech Stack:** Next.js 16.4.6, React 19, TypeScript 5.7, Tailwind CSS v4, Supabase (`@supabase/supabase-js`), `@google/genai`, `@react-pdf/renderer`, Recharts, Vitest 5.1, Playwright 1.65, pnpm 12.3.4.

**Spec:** `docs/superpowers/specs/2026-12-31-hk-wealth-demo-polish-design.md`

## Global Constraints

- Stay single-repo multi-surface (no split into separate Advisor and Client apps/repos).
- Keep `/demo-stage` and 9/12-scene storyboard working as a companion while optimizing standalone `/advisor`, `/advisor/clients/[id]`, `/advisor/clients/[id]/co-browse`, and `/client`.
- Preserve every Hong Kong compliance and privacy guardrail: zero-banking copy rule (`findProhibitedBankingTerms`), Principle 9 private health vault isolation (`hasClientPrivateAccess()` rejects advisor cookies even with `x-demo-surface: client`), PDPO fail-closed expiry-aware consent filtering, GL27 suitability rules, and advisor-private notes confidentiality.
- Maintain trilingual integrity across `en`, `zh-HK`, and `yue-HK` in `lib/i18n/hkCopy.ts` with zero banned/banking/engineering terms.
- Never surface cloud vendor or AI-hype wording (`Live Vertex AI`, `gemini-3.8-flash`, `LIVE VERTEX`, `FAIL-SAFE`, `Advisor Copilot`, `AI Memory`, `Intelligence Cockpit`, `Autopilot`, `Always Be Closing`, `5-Second Boardroom Demo`, `J8 Escalation`, `Journey J3`, `is_seed_data`, `Sparkles`, `✦`, `✨`) in normal Advisor or Client UI.
- Local workspace has no `.git`, no `node_modules`, and no `.env`/`.env.local` (run `pnpm install` with `BypassSandbox: true` on Windows; report any Supabase/Vertex live-credential-gated E2E tests transparently rather than fabricating results).
- Do not add heavy new UI libraries or rewrite working `lib/quant/*` calculation engines.

## Review Focus

1. **Direct `/client` cookie escalating via `PATCH /api/auth`**: A non-presenter `client.<clientId>` session calling `PATCH /api/auth` to switch to `advisor` or another `clientId` must receive `403` and keep its existing cookie unchanged. *(Pinned in Task 2)*
2. **Malformed JSON or missing Supabase secrets on API routes**: Sending invalid JSON to POST/PATCH routes must return `400` (not `500`), and missing `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` must return `503` consistently without raw stack leakage. *(Pinned in Task 3)*
3. **Out-of-order `refreshClients()` calls or HTML 502 error responses**: An older fetch resolving after a newer one must not overwrite state, and a network/non-JSON failure must set `loaded: true` with a readable `error` instead of hanging forever. *(Pinned in Task 4)*
4. **Advisor clicking "Save to Private Notes" in Advisor Reference drawer**: Must post to advisor-private `/api/crm-notes` (never client-visible `/api/timeline`) and show an inline error if the request fails. *(Pinned in Task 7)*
5. **Non-embed mobile `/client` (`390x844`) navigating to `Ask Manulife` or `Privacy & Health`**: Both destinations must be 1 tap away from mobile header controls, and the bottom nav must NOT falsely highlight `Home` (`aria-current="page"`) when those views are active. *(Pinned in Task 8)*

---

## File Structure Map

- **Auth & API Helpers:** `lib/demo-auth.ts`, `lib/api-helpers.ts` (new), `app/api/auth/route.ts`
- **API Routes Hardening:** `app/api/life-events/route.ts`, `app/api/external-policies/route.ts`, `app/api/proposals/[id]/pdf/route.ts`, `app/api/cases/route.ts`, `app/api/timeline/route.ts`, `app/api/rails/submit/route.ts`, `app/api/ai/[action]/route.ts`, `app/api/ai/advisor-chat/route.ts`, `app/api/ai/ask-manulife/route.ts`, `app/api/ai/talking-points/route.ts`, `app/api/consents/route.ts`, `app/api/clients/route.ts`, `app/api/clients/reset/route.ts`, `app/api/crm-notes/route.ts`, `app/api/health-claims/route.ts`, `app/api/goals/route.ts`, `app/api/rails/callback/route.ts`, `app/api/telemetry/route.ts`, `lib/vertex.ts`, `lib/export/bookOverviewCsv.ts`
- **State & Sync:** `lib/demo-state.ts`, `lib/api-client.ts`, `lib/active-case.ts`, `lib/open-client-section.ts`, `components/one-manulife/useOneManulifeSync.ts`, `components/one-manulife/EpistemicPrimitives.tsx`, `app/demo-stage/page.tsx`
- **Copy & Localization:** `lib/i18n/hkCopy.ts`, `lib/ui/humanLanguage.ts`, `lib/quant/todayIntelligence.ts`
- **Shell & Co-Browse:** `components/app-shell.tsx`, `components/co-browse.tsx`, `components/one-manulife/CoBrowseChapterDeck.tsx`, `components/one-manulife/SupportCentreModal.tsx`
- **Advisor Surfaces:** `components/advisor-dashboard.tsx`, `components/client-workspace.tsx`, `components/advisor-battlecards.tsx`, `components/one-manulife/AdvisorCompactHeader.tsx`, `components/one-manulife/AdvisorSettingsPopover.tsx`, `components/one-manulife/AdvisorNotificationsPopover.tsx`, `components/one-manulife/TodayIntelligenceCockpit.tsx`, `components/one-manulife/PriorityQueueTable.tsx`, `components/one-manulife/TodayActionQueueDrawer.tsx`, `components/one-manulife/CasesHubView.tsx`, `components/one-manulife/HkFundCatalogPanel.tsx`, `components/one-manulife/PolicyXRayWorkbench.tsx`, `components/one-manulife/ProtectionNeedsCalculatorCard.tsx` (new, extracted from `ProtectionReviewWorkbench.tsx`), `components/one-manulife/ProtectionReviewWorkbench.tsx`, `components/one-manulife/ClientCommandHeader.tsx`, `components/one-manulife/AdvisorOverviewActionHooks.tsx`, `components/one-manulife/AdvisorCoachAndNotesDock.tsx`, `components/one-manulife/AdvisorCopilotDrawer.tsx`, `components/one-manulife/AdvisorNotesMemoryPanel.tsx`, `components/one-manulife/VerbatimTalkingPointsCard.tsx`, `components/one-manulife/CustomizeAndSendProposalModal.tsx`, `components/one-manulife/PortfolioBuilderAndComparator.tsx`
- **Client Surface:** `components/client-portal.tsx`, `components/one-manulife/ClientHomeSummaryCard.tsx`, `components/one-manulife/ClientMobileBottomNav.tsx`, `components/one-manulife/ApprovalsAndRailsTimeline.tsx`, `components/one-manulife/ExternalPolicyXRayPanel.tsx`, `components/one-manulife/AskManulifePanel.tsx`, `components/one-manulife/ConsentCentre.tsx`, `components/one-manulife/PrivateHealthVault.tsx`, `components/one-manulife/RetirementReadinessCard.tsx`, `components/one-manulife/ClientDocumentsVault.tsx`
- **Styling, Cleanup & Docs:** `app/globals.css`, `styles/pr14-polish.css`, `app/layout.tsx`, `next.config.mjs`, `package.json`, `middleware.ts` (or `proxy.ts` if Next 16 requires), `scripts/seed-velocity-personas.ts`, `README.md`, dead file deletions, updated unit & E2E tests.

---

### Task 1: Workspace Dependency Install & Baseline Verification

**Files:**
- Inspect: `package.json`, `pnpm-lock.yaml`

**Interfaces:**
- Produces: Installed `node_modules` enabling `pnpm typecheck`, `pnpm test`, and `pnpm build`.

- [ ] **Step 1: Install workspace dependencies**

Run (on Windows with `BypassSandbox: true` per pnpm rule): `pnpm install --frozen-lockfile`
Expected: Exits 0, creates `node_modules`.

- [ ] **Step 2: Run baseline typecheck and unit tests**

Run: `pnpm typecheck; pnpm test`
Expected: Both exit 0 (record exact test count and any pre-existing warnings so we can compare at the end).

---

### Task 2: Auth Hardening & Presenter Session-Switch (Option 1)

**Files:**
- Modify: `lib/demo-auth.ts`
- Modify: `app/api/auth/route.ts`
- Test: `tests/unit/demo-auth-security.test.ts`

**Interfaces:**
- Produces in `lib/demo-auth.ts`:
  - `DEMO_PRESENTER_COOKIE = 'manulife_demo_presenter'`
  - `constantTimeEqual(a: string, b: string): boolean`
  - `createPresenterCookieValue(pin: string): Promise<string>`
  - `hasValidPresenterSession(req: NextRequest): Promise<boolean>`
  - `enforceAuthRateLimit(req: NextRequest): NextResponse | null` (10 attempts / 5 min per IP, pruning expired buckets in `allowRateLimitedRequest`)
- Produces in `app/api/auth/route.ts`:
  - `GET /api/auth` -> `{ authenticated: boolean, role: DemoAuthRole | null, clientId: string | null, canSwitchSurface: boolean, localBypass: boolean }`
  - `POST /api/auth` -> rate-limited, constant-time PIN check; sets `DEMO_AUTH_COOKIE`, and sets `DEMO_PRESENTER_COOKIE` **only** when `role === 'advisor'` (never on direct `client` login).
  - `PATCH /api/auth` -> requires `hasValidPresenterSession(req)` (or `localPinBypassEnabled(req)`); accepts `{ role: 'advisor' | 'client', clientId?: string }`, re-issues `DEMO_AUTH_COOKIE` for the requested role/client while keeping `DEMO_PRESENTER_COOKIE` intact; returns `403` for non-presenter `client` cookies.
  - `DELETE /api/auth` -> clears both `DEMO_AUTH_COOKIE` and `DEMO_PRESENTER_COOKIE`.

- [ ] **Step 1: Write failing tests in `tests/unit/demo-auth-security.test.ts`**

Add tests asserting:
1. `constantTimeEqual('abc', 'abc') === true`, `constantTimeEqual('abc', 'abd') === false`, `constantTimeEqual('abc', 'ab') === false`.
2. `POST /api/auth` sets `manulife_demo_presenter` for `role: 'advisor'` and does NOT set it for `role: 'client'`.
3. `PATCH /api/auth` with an advisor-issued presenter cookie switches `manulife_demo_auth` to `client.<clientId>` (which passes `hasClientPrivateAccess`) and can switch back to `advisor`.
4. *(Review Focus #1)* `PATCH /api/auth` with a direct `client` cookie (no presenter cookie) attempting `{ role: 'advisor' }` or `{ role: 'client', clientId: 'patrick-cheung' }` returns `403` and sets no cookie.
5. `POST /api/auth` returns `429` with `Retry-After` after 10 failed PIN attempts from the same IP.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm exec vitest run tests/unit/demo-auth-security.test.ts`
Expected: FAIL (missing `PATCH`, `GET`, `constantTimeEqual`, `DEMO_PRESENTER_COOKIE`).

- [ ] **Step 3: Implement auth hardening and presenter session-switch in `lib/demo-auth.ts` and `app/api/auth/route.ts`**

Use a constant-time XOR byte loop (Edge-runtime safe for `middleware.ts` and Node route handlers) for both PIN comparison and HMAC token comparison in `parseDemoAuthCookie`. Prune expired entries in `rateBuckets` whenever `rateBuckets.size > 500`. Keep `hasClientPrivateAccess` strictly requiring `session?.role === 'client'` so `tests/unit/wave0-trust-reconciliation.test.ts` stays 100% green.

- [ ] **Step 4: Run auth & Wave 0 security tests**

Run: `pnpm exec vitest run tests/unit/demo-auth-security.test.ts tests/unit/wave0-trust-reconciliation.test.ts`
Expected: PASS.

---

### Task 3: Fix Broken Client APIs, Cross-Client IDOR, Error Codes & CSV Injection

**Files:**
- Create: `lib/api-helpers.ts`
- Modify: `app/api/life-events/route.ts`
- Modify: `app/api/external-policies/route.ts`
- Modify: `app/api/proposals/[id]/pdf/route.ts`
- Modify: `app/api/cases/route.ts`
- Modify: `app/api/timeline/route.ts`
- Modify: `app/api/rails/submit/route.ts`
- Modify: `app/api/ai/[action]/route.ts`
- Modify: `app/api/ai/advisor-chat/route.ts`
- Modify: `app/api/ai/ask-manulife/route.ts`
- Modify: `app/api/ai/talking-points/route.ts`
- Modify: `app/api/consents/route.ts`
- Modify: `app/api/clients/route.ts`
- Modify: `app/api/clients/reset/route.ts`
- Modify: `app/api/crm-notes/route.ts`
- Modify: `app/api/health-claims/route.ts`
- Modify: `app/api/goals/route.ts`
- Modify: `app/api/rails/callback/route.ts`
- Modify: `app/api/telemetry/route.ts`
- Modify: `lib/vertex.ts`
- Modify: `lib/export/bookOverviewCsv.ts`
- Create Test: `tests/unit/api-security-and-bugs.test.ts`

**Interfaces:**
- Produces in `lib/api-helpers.ts`:
  - `readJsonBody<T = Record<string, unknown>>(req: NextRequest): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }>` (returns `400` `{ error: 'Invalid JSON request body' }` on malformed JSON)
  - `apiErrorResponse(error: unknown, fallback: string): NextResponse` (returns `503` when message starts with `'Missing runtime secret'`, else `500` with safe message)

- [ ] **Step 1: Write failing tests in `tests/unit/api-security-and-bugs.test.ts`**

Test:
1. `readJsonBody` returns `400` on invalid JSON; `apiErrorResponse(new Error('Missing runtime secret: SUPABASE_URL'), 'fail')` returns `503`. *(Review Focus #2)*
2. `buildBookOverviewCsv` neutralizes leading `=`, `+`, `-`, `@` in `full_name` / `primaryTrigger` (prefixes with `'` inside CSV cell).
3. `generateStructuredJson` in `lib/vertex.ts` immediately returns `{ mode: 'auto_recovered', data: fallbackData }` in `< 50ms` when `GCP_PROJECT_ID` / `GCP_SERVICE_ACCOUNT_B64` are unset (no 12s timeout).
4. Route authorization checks (mocking `@/lib/supabase` where needed, with `DEMO_ACCESS_PIN` set and a `client.kelvin-wong` cookie):
   - `POST /api/life-events` allows `client` surface for `kelvin-wong` (does NOT return `403`), and rejects `patrick-cheung` with `403`.
   - `POST /api/external-policies` allows `client` surface for `kelvin-wong` (masks competitor names & strips battlecards), and rejects `patrick-cheung` with `403`.
   - `GET /api/proposals/[id]/pdf` returns `403` when Kelvin requests Patrick's proposal PDF.
   - `GET /api/cases` scopes to Kelvin's cases only; `PATCH /api/cases` rejects `bump_plan_version` from a `client` session with `403` and rejects cross-client updates with `403`.
   - `GET /api/timeline` without `clientId` rejects `client` session with `403`; with `clientId=patrick-cheung` rejects with `403`; `POST /api/timeline` rejects cross-client `client_id` with `403`.
   - `GET /api/telemetry` rejects `client` session with `403`.
   - `POST /api/ai/brief` and `POST /api/ai/debrief` reject `client` session with `403`; `POST /api/ai/knowledge` rejects cross-client `clientId` with `403`.
   - `PATCH /api/consents` rejects `shared_with_advisor: true` when `x-demo-surface: advisor` (`403`), while still allowing `requestAccess: true` on `advisor` and `shared_with_advisor` toggle on `x-demo-surface: client`.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm exec vitest run tests/unit/api-security-and-bugs.test.ts`
Expected: FAIL on broken `403`s and missing IDOR guards.

- [ ] **Step 3: Implement `lib/api-helpers.ts`, route fixes, `lib/vertex.ts` short-circuit, and CSV escaping**

Key concrete fixes:
- `app/api/life-events/route.ts`: replace `surface !== 'advisor'` gate with `isClientAuthorizedForId(session, client_id, localBypass)`; strip `(Journey J3)` from `fact_find_snapshot` label (`'Client Reported Life Event'`) and `source_system` (`'One Manulife Client App'`).
- `app/api/external-policies/route.ts`: in `GET` and `POST`, enforce `requireDemoMutationAccess` + `isClientAuthorizedForId`; allow `client` surface to scan/upload for their own `client_id` (matching opaque `preset-external-N` IDs by index) and always return `maskExternalPolicyForSurface(..., surface)`.
- `app/api/proposals/[id]/pdf/route.ts`: add `requireDemoMutationAccess(req)` + `isClientAuthorizedForId(session, proposal.client_id, localBypass)` in `GET`; remove unused `POST` handler (Task 10 removes `ProposalPdfDocument.tsx`).
- `app/api/rails/submit/route.ts`: add `.eq('client_id', client_id)` to every `proposals` `.update(...)` call (`client_esign`, `supervisor_approve`, `submit_to_rail`) and verify a row matched.
- `app/api/cases/route.ts`, `app/api/timeline/route.ts`, `app/api/ai/[action]/route.ts`, `app/api/telemetry/route.ts`, `app/api/consents/route.ts`: enforce exact auth & surface rules from Step 1.
- `app/api/clients/route.ts`: on `GET ?id=`, fetch client then check `isClientAuthorizedForId(session, client.id, localBypass, client.slug)` (and return `403` if unauthorized, `404` if missing for advisors, `403` if unauthorized for clients) so dynamically created clients work with slug-bound sessions; validate `age` (18–110) and `annual_income_hkd` (>= 0) on `POST`.
- `app/api/clients/reset/route.ts`: also restore `policies` for `SEED_PERSONAS` and `KELVIN_WONG_PERSONA` (`payment_mode` etc.) so `service_autopay` resets cleanly.
- `app/api/health-claims/route.ts` & `app/api/goals/route.ts`: validate `amount > 0` and `targetYear` in `[2025, 2100]`.
- `app/api/ai/advisor-chat/route.ts` (`scope === 'book'`), `app/api/ai/[action]/route.ts` (`battlecards`), `app/api/telemetry/route.ts`: check `.error` on Supabase queries; align `telemetry` field name (`prepSecondsObserved`) and return `500`/`503` on DB error.
- Use `readJsonBody` and `apiErrorResponse` across all API routes so malformed JSON returns `400` and missing secrets return `503`.
- `lib/vertex.ts`: short-circuit immediately in `generateStructuredJson` when `!process.env.GCP_PROJECT_ID || !process.env.GCP_SERVICE_ACCOUNT_B64`.
- `lib/export/bookOverviewCsv.ts`: neutralize leading `=`, `+`, `-`, `@` in `csvEscape` by prefixing `'`.

- [ ] **Step 4: Run all API & unit tests**

Run: `pnpm exec vitest run tests/unit/api-security-and-bugs.test.ts tests/unit/wave0-trust-reconciliation.test.ts tests/unit/pr9-zero-banking-and-consent.test.ts tests/unit/pr10-life-events-i18n-portability.test.ts`
Expected: PASS.

---

### Task 4: Client-Server State, Sync Deduplication & Error Resilience

**Files:**
- Modify: `lib/demo-state.ts`
- Modify: `lib/api-client.ts`
- Modify: `lib/active-case.ts`
- Modify: `lib/open-client-section.ts`
- Modify: `components/one-manulife/useOneManulifeSync.ts`
- Modify: `components/one-manulife/EpistemicPrimitives.tsx`
- Modify: `app/demo-stage/page.tsx`
- Create Test: `tests/unit/state-and-sync-resilience.test.ts`

**Interfaces:**
- Produces in `lib/demo-state.ts`: `refreshClients(surface?: DemoSurface): Promise<EnrichedClient[]>` (monotonic sequence guard + `try/catch`, never leaves `loaded === false` on network/JSON error).
- Produces in `lib/api-client.ts`: `postAi<T>(action, body)` (safe JSON parse, includes `'x-demo-surface': 'advisor'` for advisor actions `brief`/`drawdown`/`translate`/`debrief`/`battlecard-coach`); `modeLabel(mode?: string)` returning calm labels (`'Verified Records'`, `'Reference Cache'`).
- Produces in `lib/active-case.ts`: `mpfSharedFromConsents(consents, surface, nowMs?)` delegating to fail-closed expiry-aware `isConsentActive`.
- Produces in `lib/open-client-section.ts`: `consumeClientSectionOpen(expectedClientId?: string)` only removes `STORAGE_KEY` when `expectedClientId` matches (or is omitted) or entry is expired.

- [ ] **Step 1: Write failing tests in `tests/unit/state-and-sync-resilience.test.ts`**

Test:
1. *(Review Focus #3)* Two concurrent `refreshClients()` calls where request #1 resolves after request #2: state retains request #2's `clients` and `surface`.
2. *(Review Focus #3)* `refreshClients()` when `fetch` rejects or returns `502` HTML body: sets `loaded: true` and non-empty `error` without throwing an unhandled rejection.
3. `mpfSharedFromConsents([], 'advisor') === false` and expired MPF consent returns `false` on `'advisor'`/`'co_browse'`, `true` on `'client'`.
4. `consumeClientSectionOpen('client-a')` when `sessionStorage` holds an intent for `'client-b'` returns `null` AND preserves `'client-b'` for the subsequent `consumeClientSectionOpen('client-b')` call.
5. `modeLabel('live_vertex_ai')` does NOT contain `VERTEX` and `modeLabel('fallback')` does NOT contain `FAIL-SAFE`.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm exec vitest run tests/unit/state-and-sync-resilience.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement state, sync, and helper fixes**

- `lib/demo-state.ts`: add `let refreshSeq = 0`, guard state updates with `if (seq !== refreshSeq) return ...`, wrap `fetch` + `response.text()`/`JSON.parse` in `try/catch`, and remove unused `getDemoSurface` / `approveProposal` / `approved` map.
- `lib/api-client.ts`: send `'x-demo-surface': 'advisor'` for advisor-only actions (`brief`, `drawdown`, `translate`, `debrief`, `battlecard-coach`); parse response safely without unhandled `SyntaxError`; return calm labels from `modeLabel`.
- `lib/active-case.ts`: delegate `mpfSharedFromConsents` to `isConsentActive(consents || [], 'mpf', surface, nowMs)`.
- `lib/open-client-section.ts`: move `sessionStorage.removeItem(STORAGE_KEY)` below the `expectedClientId` mismatch check (still removing if malformed or expired > 60s).
- `components/one-manulife/useOneManulifeSync.ts`: store `onMessage` in a `useRef` so `useEffect` has `[]` dependencies (zero `BroadcastChannel` thrash) and deduplicate identical `(type, clientId, tab, timestamp)` messages arriving within 250ms across `BroadcastChannel` + `postMessage`.
- `components/one-manulife/EpistemicPrimitives.tsx` & `app/demo-stage/page.tsx`: include a consistent `timestamp` on emitted sync messages and avoid double-echoing `postMessage` back to the sending iframe in `demo-stage/page.tsx`.

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run tests/unit/state-and-sync-resilience.test.ts`
Expected: PASS.

---

### Task 5: De-AI & Authentic Hong Kong Advisory Copy Pass (EN / `zh-HK` / `yue-HK`)

**Files:**
- Modify: `lib/i18n/hkCopy.ts`
- Modify: `lib/ui/humanLanguage.ts`
- Modify: `lib/quant/todayIntelligence.ts`
- Modify: `tests/unit/pr14-language-and-polish.test.ts`
- Modify: `tests/unit/wave2-ia-storyboard-i18n.test.ts`

**Interfaces:**
- Produces in `lib/ui/humanLanguage.ts`:
  - `formatAiModeLabel(mode?: string | null): string` returning `'Privacy Boundary'`, `'Verified Records'`, or `'Offline Reference'` (never `'Live Vertex AI'`, `'Fail-Safe Cache'`, or `'Recovered Cache'`).
  - `humanizeDisplayCopy(text?: string | null): string` extended to strip `(Journey J3)`, `(J8 Escalation)`, `Provider rail exception`, and `AI Memory`.
- Produces in `lib/i18n/hkCopy.ts`: calm HK advisory labels across `en`, `zh-HK`, `yue-HK` (e.g., `copilot: 'Advisor Reference'` / `'顧問參考'` / `'顧問參考'`, `tabTitle: "Today's Focus"` / `'今日重點'` / `'今日重點'`, replace `->` with `·`, replace `rail` with `submission`).

- [ ] **Step 1: Update assertions in `tests/unit/pr14-language-and-polish.test.ts` and add forced-AI regression check**

Assert:
1. `formatAiModeLabel('live_vertex_ai') === 'Verified Records'`, `formatAiModeLabel('fail_safe_fallback') === 'Offline Reference'`, `formatAiModeLabel('deterministic_guardrail') === 'Privacy Boundary'`.
2. `humanizeDisplayCopy('Ask Manulife (J8 Escalation) · Journey J3')` strips `(J8 Escalation)` and `Journey J3`.
3. Serialized `HK_COPY` across all 3 locales contains zero matches for `/Live Vertex|Advisor Copilot|Intelligence Cockpit|智能行動中心|AI 顧問助手|->|rail status/i` and still has `findProhibitedBankingTerms(serialized) === []`.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm exec vitest run tests/unit/pr14-language-and-polish.test.ts tests/unit/wave2-ia-storyboard-i18n.test.ts`
Expected: FAIL on old AI/engineering strings.

- [ ] **Step 3: Update `lib/i18n/hkCopy.ts`, `lib/ui/humanLanguage.ts`, and `lib/quant/todayIntelligence.ts`**

Apply every copy replacement specified in Spec §5.2 (`Provider rail exception:` -> `Service follow-up needed:`, `owner: 'Provider Rail'` -> `owner: 'Manulife Processing'`, trilingual calm labels, etc.), keeping `HK_COPY.*.advisorOverview.filterPills.mpf_consent_needed` intact for `pr15-mpf-consent-visibility.test.ts`.

- [ ] **Step 4: Run copy, i18n, and Wave 1/2 tests**

Run: `pnpm exec vitest run tests/unit/pr14-language-and-polish.test.ts tests/unit/wave2-ia-storyboard-i18n.test.ts tests/unit/pr15-mpf-consent-visibility.test.ts tests/unit/wave1-northstar-capabilities.test.ts`
Expected: PASS.

---

### Task 6: Clean Surface Separation, Walkthrough Switcher & Co-Browse Polish

**Files:**
- Modify: `components/app-shell.tsx`
- Modify: `components/co-browse.tsx`
- Modify: `components/one-manulife/CoBrowseChapterDeck.tsx`
- Modify: `components/one-manulife/SupportCentreModal.tsx`

**Interfaces:**
- Consumes: `GET /api/auth`, `PATCH /api/auth` from Task 2; `refreshClients` from Task 4.

- [ ] **Step 1: Update `components/app-shell.tsx` for clean surface separation and presenter switching**

Concrete changes:
1. Fetch `GET /api/auth` on mount to learn `{ role, clientId, canSwitchSurface, localBypass }`.
2. **Never render Advisor `.sidebar` or `AC` advisor avatar on `/client`** (`!coBrowse && !hideChrome && !clientPortal`). On `/client`, render a clean Manulife client top bar with logo, active client name & initials avatar (e.g. `KW`), and `<LanguageAndA11yControls compact />` (plus Sign Out).
3. **Never render `.demo-bar` on Presentation Mode (`co-browse`)** (`!hideChrome && !coBrowse`).
4. **Calmer Walkthrough Switcher Bar**: replace `EXECUTIVE DEMO` with a subtle `Walkthrough` switcher (`Advisor Workbench` | `Client View` | `Split-Screen Stage`); if `!canSwitchSurface && !localBypass && authRole === 'client'`, hide Advisor/Stage links, persona switcher, `+ New Client`, and `Reset Demo`. For presenter sessions, clicking **Client View** calls `PATCH /api/auth` with `{ role: 'client', clientId: navId }` before navigating to `/client?clientId=...`, clicking **Advisor Workbench** / **Split-Screen Stage** calls `PATCH /api/auth` with `{ role: 'advisor' }`, and switching persona while on `/client` calls `PATCH /api/auth` with `{ role: 'client', clientId: nextId }` before refreshing.
5. Move `Pilot & Governance` out of `.demo-bar` (keep it in `/demo-stage` and Settings); remove `Sparkles` icon on the Advisor Reference header button; default `navId` to Kelvin Wong (matching `/client` & `/demo-stage`, not `'kenneth-wong'`); show actual `current.full_name` in breadcrumbs; keep persona dropdown on `/advisor` Today from unexpectedly navigating away (update selected client cleanly); add Sign Out & Help access on tablet/mobile (`<=1000px`); replace raw `is_seed_data turned off` copy in Add Client modal; wrap `createClient()` and `reset()` in `try/catch/finally` with `res.ok` checks and visible error state.

- [ ] **Step 2: Clean up `components/co-browse.tsx`, `components/one-manulife/CoBrowseChapterDeck.tsx`, and `components/one-manulife/SupportCentreModal.tsx`**

- `co-browse.tsx`: localize heading, intro, and disclaimer via `useHkLocale()` (remove `"Internal scores and competitor notes stay with the advisor"`).
- `CoBrowseChapterDeck.tsx`: deduplicate Snapshot chapter so the 4 wealth/protection totals are shown cleanly once (`HolisticSummaryStrip` + `HoldingsDrilldownPanel`, without stacking a redundant third `FourPillarGrid` summary right below).
- `SupportCentreModal.tsx`: keep `/demo-stage` and `/api/health` links advisor-only (never visible on client surface).

- [ ] **Step 3: Verify typecheck and unit tests**

Run: `pnpm typecheck; pnpm exec vitest run tests/unit/pr13-progressive-disclosure.test.ts`
Expected: PASS.

---

### Task 7: Advisor Workbench & Client Workspace Journey Simplification

**Files:**
- Create: `components/one-manulife/ProtectionNeedsCalculatorCard.tsx`
- Modify: `components/one-manulife/ProtectionReviewWorkbench.tsx`
- Modify: `components/advisor-dashboard.tsx`
- Modify: `components/one-manulife/AdvisorCompactHeader.tsx`
- Modify: `components/one-manulife/AdvisorSettingsPopover.tsx`
- Modify: `components/one-manulife/AdvisorNotificationsPopover.tsx`
- Modify: `components/one-manulife/TodayIntelligenceCockpit.tsx`
- Modify: `components/one-manulife/PriorityQueueTable.tsx`
- Modify: `components/one-manulife/TodayActionQueueDrawer.tsx`
- Modify: `components/one-manulife/CasesHubView.tsx`
- Modify: `components/one-manulife/HkFundCatalogPanel.tsx`
- Modify: `components/one-manulife/PolicyXRayWorkbench.tsx`
- Modify: `components/client-workspace.tsx`
- Modify: `components/one-manulife/ClientCommandHeader.tsx`
- Modify: `components/one-manulife/AdvisorOverviewActionHooks.tsx`
- Modify: `components/one-manulife/AdvisorCoachAndNotesDock.tsx`
- Modify: `components/one-manulife/AdvisorCopilotDrawer.tsx`
- Modify: `components/one-manulife/AdvisorNotesMemoryPanel.tsx`
- Modify: `components/one-manulife/VerbatimTalkingPointsCard.tsx`
- Modify: `components/one-manulife/CustomizeAndSendProposalModal.tsx`
- Modify: `components/one-manulife/PortfolioBuilderAndComparator.tsx`
- Modify: `components/advisor-battlecards.tsx`
- Create Test: `tests/unit/advisor-workspace-fixes.test.ts`

**Interfaces:**
- Produces in `components/one-manulife/ProtectionNeedsCalculatorCard.tsx`: reusable interactive HK Protection Needs & VHIS Tax Calculator props `{ clientName, annualIncomeHkd, policies, ilpAccountValueHkd, onBuildProposal?: (seed: XRayProposalSeed) => void }` used in both `ProtectionReviewWorkbench` and `ClientWorkspace` (`Diagnostics → Protection 360°`).
- Produces in `components/one-manulife/AdvisorCopilotDrawer.tsx`: `saveAdvisorReferenceNote(clientId: string, text: string)` helper (exported for unit testing) posting strictly to `POST /api/crm-notes` with `'x-demo-surface': 'advisor'`, checking `res.ok`, and never calling `/api/timeline`.

- [ ] **Step 1: Write failing test in `tests/unit/advisor-workspace-fixes.test.ts`**

Test *(Review Focus #4)*:
1. `saveAdvisorReferenceNote` sends `POST /api/crm-notes` (never `/api/timeline`) with `'x-demo-surface': 'advisor'` and throws/returns `{ ok: false, error }` when the server responds with `500`.
2. Verify `components/client-workspace.tsx` source does NOT contain auto-tab-hijack (`setOpenedDrawdown`) and does NOT auto-fire `postAi('drawdown')` on mount; verify `CustomizeAndSendProposalModal.tsx` disables the submit button when `publishedProposalId` is set.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm exec vitest run tests/unit/advisor-workspace-fixes.test.ts`
Expected: FAIL.

- [ ] **Step 3: Refactor Advisor Workbench (`/advisor`) components**

- `advisor-dashboard.tsx`: render `compactHeader` outside `.content` padding (remove `-mx-7` hacks); remove duplicate inline `<TodayActionQueueDrawer />`; surface `Urgent · Same-Day` callbacks/approvals bar above the tabs when non-empty; label KPI `#1` (`20 clients`) and `#4` (`X high-intent`) clearly; rename `Long-tail autopilot` tab to `Periodic Check-Ins`, make the 2 campaign cards interactive (apply matching queue filter or jump to review), apply `humanizeDisplayCopy` + `queueClientSectionOpen` on hot inbound leads; wrap `handleResetDemo` in `try/catch` with `res.ok` check.
- `AdvisorCompactHeader.tsx` & `AdvisorSettingsPopover.tsx`: drop `✦` glyph; keep `Export CSV` & `Open Client File` reachable below `lg`/`2xl`; replace `Live Vertex AI · gemini-3.8-flash` with `Live Advisory Assist` (keeping `/api/health` diagnostics inside Diagnostics button).
- `AdvisorNotificationsPopover.tsx`: stabilize `useOneManulifeSync` callback to only reload on data-mutating sync events (`CONSENT_UPDATED`, `CLIENT_REFRESH`, `STAGE_RESET_DEMO`), and apply `humanizeDisplayCopy` to `ev.title` and `ev.next_actor`.
- `TodayIntelligenceCockpit.tsx`, `PriorityQueueTable.tsx`, `TodayActionQueueDrawer.tsx`, `CasesHubView.tsx`, `HkFundCatalogPanel.tsx`, `PolicyXRayWorkbench.tsx`: apply `humanizeDisplayCopy` + `formatProcessingChannelName`, relax nested `max-h` scroll traps, localize action buttons in `PriorityQueueTable`, replace `"Always Be Closing"` & `"Ops recovery runbook active — blind automated retry disabled"` & `"Synthetic Demo Reference Metrics"`, add `"Model for Client →"` CTA in `HkFundCatalogPanel`, and remove hardcoded `"20-client book"` -> dynamic `${clients.length}-client book`.

- [ ] **Step 4: Refactor Advisor Client Workspace (`/advisor/clients/[id]`) components**

- Extract `ProtectionNeedsCalculatorCard.tsx` from `ProtectionReviewWorkbench.tsx` and mount it inside `ClientWorkspace` (`Diagnostics → Protection 360°`).
- `client-workspace.tsx`: remove underwater auto-tab-hijack `useEffect` (show a calm inline action banner on `Overview` instead); stop auto-firing `postAi('drawdown')`/`postAi('translate')` on tab mount (trigger on explicit button click with `try/catch/finally` and inline error display); remove duplicate `GoalsWorkspace` from `Diagnostics → Retirement & MPF` (link cleanly to `Overview` goals); smooth-scroll `onJumpToMpfConsent` to `#advisor-mpf-consent-banner`; render a clear `"Annual HK tax deduction allowance fully utilized"` state when QDAP/TVC or VHIS headroom is `HK$0`; remove `<Sparkles />` icons and raw `modeLabel` engineering badges.
- `AdvisorOverviewActionHooks.tsx`: keep the single contextual HK priority banner (and External Policy X-Ray alert when relevant) without duplicating the header's `Call Pitch & Notes` buttons; keep `buildAmbientCoachingHint` return contract passing `pr13-progressive-disclosure.test.ts`.
- `AdvisorCoachAndNotesDock.tsx`, `AdvisorCopilotDrawer.tsx`, `AdvisorNotesMemoryPanel.tsx`, `VerbatimTalkingPointsCard.tsx`: apply de-AI labels (`Conversation Guide & Objections`, `Client Meeting Notes`, `Advisor Reference`, `Included in Prep`, `Health Privacy Protection`), reset `AdvisorCopilotDrawer` `messages` on `clientId` change, fix `"16-client book"` -> `"20-client book"`, remove `(Privacy Proof)`/`(Consent Proof)` test-harness labels, and wire `saveAdvisorReferenceNote` to `POST /api/crm-notes`.
- `CustomizeAndSendProposalModal.tsx`: disable send button when `Boolean(publishedProposalId)`, replace `PLAN v{nextVersion}` with `formatPlanStageLabel`, check `res.ok` on follow-up `PATCH /api/cases`, clarify WhatsApp/Email copy drafts.
- `PortfolioBuilderAndComparator.tsx` & `advisor-battlecards.tsx`: add `res.ok` check on `PATCH /api/cases`, `try/catch/finally` around `postAi('battlecard-coach')`, and calm copy (`"Prepared from verified client records."`).

- [ ] **Step 5: Run tests & typecheck**

Run: `pnpm typecheck; pnpm exec vitest run tests/unit/advisor-workspace-fixes.test.ts tests/unit/pr11-advisor-notes-memory.test.ts tests/unit/pr13-progressive-disclosure.test.ts`
Expected: PASS.

---

### Task 8: Client Portal Mobile Completeness, CTA Fixes & Actionable Polish

**Files:**
- Modify: `components/client-portal.tsx`
- Modify: `components/one-manulife/ClientHomeSummaryCard.tsx`
- Modify: `components/one-manulife/ClientMobileBottomNav.tsx`
- Modify: `components/one-manulife/ApprovalsAndRailsTimeline.tsx`
- Modify: `components/one-manulife/ExternalPolicyXRayPanel.tsx`
- Modify: `components/one-manulife/AskManulifePanel.tsx`
- Modify: `components/one-manulife/ConsentCentre.tsx`
- Modify: `components/one-manulife/PrivateHealthVault.tsx`
- Modify: `components/one-manulife/RetirementReadinessCard.tsx`
- Modify: `components/one-manulife/ClientDocumentsVault.tsx`
- Create Test: `tests/unit/client-portal-navigation.test.ts`

**Interfaces:**
- Produces in `components/one-manulife/ClientMobileBottomNav.tsx`: `activeTab: ClientNavTab | null` (when `null`, no bottom tab sets `aria-current="page"`).
- Produces in `components/client-portal.tsx`: `portalToNavTab(tab: PortalTab): ClientNavTab | null` returning `null` for `'ask'`, `'consent'`, and `'health'`.

- [ ] **Step 1: Write failing test in `tests/unit/client-portal-navigation.test.ts`**

Test *(Review Focus #5)*:
1. `portalToNavTab('ask') === null`, `portalToNavTab('consent') === null`, `portalToNavTab('health') === null`, while `'home' | 'wealth' | 'goals' | 'activity'` map 1:1.
2. Verify `ApprovalsAndRailsTimeline.tsx` gates `callRailCallback` buttons strictly on `surface === 'advisor'` and handles fetch errors inside `try/catch`.
3. Verify `ExternalPolicyXRayPanel.tsx` does NOT import `SAMPLE_EXTERNAL_POLICIES` internal battlecards directly (loads surface-masked presets from `GET /api/external-policies`).

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm exec vitest run tests/unit/client-portal-navigation.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement Client Portal & component fixes**

- `ClientMobileBottomNav.tsx` & `client-portal.tsx`:
  - Update `activeTab: ClientNavTab | null` and export `portalToNavTab` returning `null` for `ask`/`consent`/`health`.
  - Render compact quick-access pills (`Ask Manulife`, `Privacy & Health` with badge, and currency selector) on non-embed mobile (`<768px`) as well as `embedMobile` so every destination is 1 tap away on phones.
  - Sync `currency` via `useEffect` whenever `person?.id` / `person?.preferred_currency` changes.
  - Remove duplicate `HoldingsDrilldownPanel` from `Home` (keep clear CTA to `My Wealth`).
  - Deduplicate Home consent cards: always keep compact `InlineConsentStrip` (`Quick Sharing Controls`), and show `ConsentValueExchangeNudge` on `Home` only when an advisor actively requested access (`access_requested_at` set) so wealth totals stay above the fold.
- `ClientHomeSummaryCard.tsx`: separate `"Open Life & Protection →"` (routes to `My Wealth → Protection`) from `"Private Health Vault 🔒 →"` (routes to `Privacy & Health → Private Health Vault`), adding `onOpenPrivateHealthVault` prop.
- `ApprovalsAndRailsTimeline.tsx`: gate `"Record Processing Confirmation"` and `"Flag Service Follow-Up"` behind `surface === 'advisor'`, wrap `callRailCallback` in `try/catch/finally` with inline error display, and apply `humanizeDisplayCopy` to timeline `source_system` and `title`.
- `ExternalPolicyXRayPanel.tsx`: consume masked `presets` returned by `GET /api/external-policies` instead of importing `SAMPLE_EXTERNAL_POLICIES` into the client bundle; replace `"Or Load 1-Click Synthetic HK Sample Schedule (5-Second Boardroom Demo)"` with `"Or load a sample HK policy schedule"`.
- `AskManulifePanel.tsx`, `ConsentCentre.tsx`, `PrivateHealthVault.tsx`, `RetirementReadinessCard.tsx`, `ClientDocumentsVault.tsx`: remove `✦` sparkles, `(J8 Escalation)`, `(Demo)`, demo-script empty states, and align `ConsentCentre` fail-closed default with `isConsentActive`.

- [ ] **Step 4: Run tests & typecheck**

Run: `pnpm typecheck; pnpm exec vitest run tests/unit/client-portal-navigation.test.ts tests/unit/wave2-ia-storyboard-i18n.test.ts`
Expected: PASS.

---

### Task 9: CSS Cascade Fix, Visual Cohesion & Responsive Accessibility

**Files:**
- Modify: `app/globals.css`
- Modify: `styles/pr14-polish.css`

**Interfaces:**
- Ensures Tailwind v4 `@layer utilities` always take precedence over legacy element styles in `app/globals.css`.

- [ ] **Step 1: Refactor `app/globals.css` and `styles/pr14-polish.css`**

Concrete changes:
1. Unminify and format `app/globals.css` cleanly, wrapping base element selectors (`*`, `body`, `h1`, `h2`, `h3`, `h4`, `p`, `button`, `input`, `select`, `textarea`, `a`, `table`, `th`, `td`) inside `@layer base { ... }` so Tailwind utility classes (`text-base`, `text-xs`, `whitespace-normal`, `py-2`, `m-0`) win cleanly across all `components/one-manulife/*` components.
2. Upgrade low-contrast muted greys (`#8a969e`, `#929ba3`, `#9aa5ac`, `#a1aab1`, `#adb6bb`) to WCAG AA `#5B6172` (and `#667080` for subtle captions).
3. Convert base body/table/heading `px` font sizes in `app/globals.css` to `rem` (`0.8125rem` body, `0.75rem` table cells, etc.) so `A / A+ / A++` scaling applies uniformly across legacy and Tailwind views.
4. Standardize border-radius (`6px` cards/panels/drawers, `5px` buttons) and clean subtle hover/focus micro-transitions in `styles/pr14-polish.css` without fragile `!important` overrides where `@layer base` makes them unnecessary.
5. Ensure tablet/mobile breakpoints (`1000px`, `650px`) keep `.content` padding consistent and zero horizontal overflow.

- [ ] **Step 2: Verify build compiles Tailwind v4 CSS cleanly**

Run: `pnpm typecheck; pnpm test`
Expected: PASS.

---

### Task 10: Repository Cleanup, Config Hardening, Documentation & Final Regression Verification

**Files:**
- Delete: `lib/open-proposal-pdf.ts`, `components/ui/button.tsx`, `lib/utils.ts`, `app/api/models/route.ts`, `lib/pdf/ProposalPdfDocument.tsx`, `app/api/proposals/draft/pdf/route.ts`, `public/placeholder-logo.png`, `public/placeholder-logo.svg`, `public/placeholder-user.jpg`, `public/placeholder.jpg`, `public/placeholder.svg`, `README_PR7.txt`, `README_PR9.txt`
- Modify: `lib/pdf/renderProposalPdf.ts`, `lib/demo-data.ts`, `lib/demo-surface.ts`, `lib/vertex.ts`, `app/layout.tsx`, `next.config.mjs`, `package.json`, `scripts/seed-velocity-personas.ts`, `README.md`
- Modify (if needed for Next 16 build warning): `middleware.ts` -> `proxy.ts`
- Modify (sync copy/nav selectors): `e2e/demo-stage.spec.ts`, `e2e/link-and-button-audit.spec.ts`, `e2e/pr13-ux-density-audit.spec.ts`, `e2e/pr14-polish-and-language.spec.ts`, `e2e/pr15-mpf-consent-flow.spec.ts`, `e2e/full-navigation-audit.spec.ts`

- [ ] **Step 1: Verify zero remaining imports of dead files, then delete them**

Run search across `app/`, `components/`, `lib/`, `data/`, `tests/`, `e2e/`, `scripts/` to confirm 0 remaining references before deleting each file. Trim `lib/pdf/renderProposalPdf.ts` to keep only `pdfFilename` (removing `ProposalPdfDocument` import). Strip unused `cohorts`/`clients` from `lib/demo-data.ts`, unused `demoSurface` from `lib/demo-surface.ts`, and deprecated `PRIMARY_MODEL` from `lib/vertex.ts`.

- [ ] **Step 2: Clean `package.json`, `app/layout.tsx`, `next.config.mjs`, `scripts/seed-velocity-personas.ts`, and `README.md`**

- `package.json`: rename `"name": "manulife-hk-wealth-demo"`; remove unused `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge` (re-run `pnpm install` outside sandbox to update `pnpm-lock.yaml`).
- `app/layout.tsx`: remove `generator: 'v0.app'`.
- `next.config.mjs`: remove `typescript: { ignoreBuildErrors: true }` so `pnpm build` strictly enforces TypeScript.
- `scripts/seed-velocity-personas.ts`: load `.env.local`, accept `SUPABASE_URL || NEXT_PUBLIC_SUPABASE_URL`, and delegate to `ensureVelocityPersonas(supabase)` from `lib/seed/ensure-velocity-personas.ts` (eliminating schema drift).
- `README.md`: replace v0 boilerplate with accurate setup, architecture, surfaces, env vars, seeding, test commands, and HK compliance guardrails.

- [ ] **Step 3: Sync E2E test selectors with updated calm copy & nav**

Update affected selectors in `e2e/*.spec.ts` (e.g., `Review MPF fund fees`, `Client Meeting Notes`, `Open Call Pitch` / `Conversation Guide`, `Client View` mobile header controls) while preserving all zero-banking, zero-4xx/5xx, privacy-wall, and zero-overflow assertions.

- [ ] **Step 4: Run full verification suite (typecheck, Vitest, production build, and local Playwright verification)**

Run:
1. `pnpm typecheck` -> Expected: 0 errors.
2. `pnpm test` -> Expected: 100% of Vitest suites pass.
3. `pnpm build` -> Expected: clean Next.js 16 production build with zero TS errors (if Next 16 warns on `middleware.ts`, migrate cleanly to `proxy.ts` and re-run `pnpm typecheck; pnpm test; pnpm build`).
4. Start local production server and run Playwright smoke & viewport checks (`1440x900`, `1024x768`, `390x844`) against `/login`, `/advisor`, `/client`, `/demo-stage`, and `/api/health` in a single command (per Windows sandbox rule), clearly recording which Supabase/Vertex-dependent E2E flows require live env credentials.

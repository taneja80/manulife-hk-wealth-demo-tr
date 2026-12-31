# One Manulife HK — Detailed Development & Enhancement Plan

**Status:** Longer-horizon / production-path reference  
**Date:** 13 December 2026 (Asia/Hong_Kong)  
**Basis:** Unified App Demo Blueprint (4 Dec 2026), leadership decks, current Next.js demo codebase, Asia/HK competitive research  
**Decision asked:** Clean rebuild vs enhance existing app  

> **For the current demo stage:** Prefer [`DEMO_UX_ENHANCEMENT_PLAN.md`](./DEMO_UX_ENHANCEMENT_PLAN.md). That plan focuses on design, journeys, and insight→action clarity. This document remains the reference for a later production/Tranche-1 path — **not** the immediate backlog.

---

## 1. Executive recommendation

### Recommendation: **Enhance the existing app (strangler pattern). Do not clean-rebuild.**

Keep the current Next.js dual-door prototype as the product base. Extract production seams (identity, rails, channels, household) behind interfaces. Grow progressive advisor modes and outcome UX on top of the proven `lib/quant`, guardrails, consent, and `components/one-manulife/` keep-set.

| Option | Verdict | Why |
|---|---|---|
| **A. Enhance + strangle (recommended)** | **Do this** | ~90% of demo-scoped capability already ships; domain engines and privacy UX are the hard-won assets; rebuild would re-spend months reimplementing what already works |
| B. Clean rebuild (greenfield) | Reject for V1–V2 | Loses `lib/quant`, guardrails CI, PDF/AI, dual-door sync, and boardroom proof with little architectural gain |
| C. Freeze demo + build parallel production app | Only if org politics force a second stack | Doubles cost; drift between demo narrative and production; only justified if host decision forces AISalesPro/ManuTouch rewrite in another runtime |

### One-line decision rule

> If the asset is **domain truth, privacy, or journey UX** → keep and harden.  
> If the asset is **PIN auth, mock rails, synthetic documents, or demo-stage choreography** → replace behind an adapter — do not rewrite the whole app to do that.

---

## 2. What we are building toward

### North-star (from first principles)

An **Outcome Operating System** for Hong Kong wealth & protection:

- One household plan, two role-based doors (advisor + client), federated product rails  
- AI multiplies licensed human advice — never replaces it  
- Progressive advisor modes so rookies and MDRT producers both succeed  
- Clients act without re-keying; consent withdrawal is real; status never lies  

### Competitive whitespace (why enhance, not abandon)

| Competitor pattern | Gap Manulife can own |
|---|---|
| DBS digibank / RM cockpit | Wealth + banking strength; weak life/CI/VHIS/ILP shared case |
| Endowus HK | Goals + hybrid advice; no protection/ILP/MPF depth |
| AIA Connect / iFHC | Strong protection gap; fragmented advisor tool stack |
| eMPF | Admin consolidation; advice layer still open |

The existing demo already occupies that whitespace narratively. Enhancement turns narrative into production capability without discarding the spine.

---

## 3. Current app — fitness assessment

### Keep-set (high reuse value)

| Asset | Path | Why keep |
|---|---|---|
| Outcome engines | `lib/quant/*` | Priority score, Protection 360, retirement readiness, HK tax, life events, holistic summary, banking scrub |
| Privacy / AI guardrails | `lib/guardrails/*`, `lib/health-claim-privacy.ts` | PHI strip, notes isolation, AI context sanitization — hard to rebuild safely |
| Federated consent view | `lib/federated-view.ts` | Pillar sharing rules already product-shaped |
| Feature widgets | `components/one-manulife/*` (~43) | Consent, rails timeline, Protection 360, Portfolio Builder, Ask Manulife, Co-browse, etc. |
| API surface | `app/api/*` (~23 routes) | Clear dual-door contracts; surface-aware |
| Proposal PDF | `lib/pdf/*` | Branded A4 + No Change table |
| Tests encoding invariants | `tests/unit/*`, `e2e/*` | Zero-banking, consent, auth cookie, language, storyboard integrity |
| Stack | Next.js 16, React 19, Supabase, Vertex AI, Playwright/Vitest | Modern; no forced platform rewrite |

### Replace / strangle-set (demo-shaped)

| Asset | Path | Replace with |
|---|---|---|
| PIN demo auth | `lib/demo-auth.ts`, `middleware.ts`, `app/api/auth` | Enterprise SSO (Azure AD / Manulife ID) + RBAC claims → surfaces |
| Service-role-only data plane | `lib/supabase.ts` | Per-user RLS or BFF identity + scoped policies |
| Mock rails | `app/api/rails/submit`, `callback` | `RailAdapter` interface → LifeCo / iFUNDS / eMPF |
| WhatsApp “copy draft” | talking-points UI | WhatsApp Business channel adapter + audit |
| Household as free text | `clients.household_summary` | Verified household graph + multi-party consent |
| Documents stubs | `ClientDocumentsVault` | Blob/DMS + real tax/policy artifacts |
| Demo stage entanglement | `app/demo-stage`, Scene12, storyboard | Keep as **demo package**; quarantine from production builds |

### Coupling risks to manage during enhancement

1. God hosts: `client-workspace.tsx`, `advisor-dashboard.tsx`, `client-portal.tsx` — decompose while adding modes  
2. Demo-stage baked into journeys — isolate behind `features/demo`  
3. No adapter seams today — introduce interfaces before live connectors  
4. Two roles only (`advisor` \| `client`) — extend to supervisor / ops / entity licences  

---

## 4. Rebuild vs enhance — detailed rationale

### Why enhance wins

1. **Feature parity is already high** for blueprint Core modules (shared case, priority queue, Presentation Mode, consent, Ask Manulife, shelf proposals, honest status simulation).  
2. **Riskiest product logic already exists** (privacy walls, epistemic labels, No Change, suitability gate, federated pillars). Greenfield would reintroduce privacy bugs.  
3. **Boardroom and pilot continuity** — leadership decks and `/demo-stage` proof stay live while production seams land.  
4. **Cost / time** — strangling auth + rails + modes is months of focused engineering; rebuild is a multi-quarter reimplementation of known UX.  
5. **Test assets** — ~60 unit cases + Playwright storyboard encode compliance stance worth preserving.

### When a clean rebuild *would* be justified (not today)

- Host mandate forces a non-Next runtime (e.g. must be native AISalesPro module with incompatible stack) **and** no embedding path exists  
- Security review declares the codebase unsalvageable (current assessment: opposite — keep-set is strong)  
- Product scope flips to banking aggregation + full brokerage (explicitly out of scope V1)

### Hybrid compromise if needed

Ship **production app = this repo’s enhance path**; keep `/demo-stage` as an optional package. Do **not** fork a second product UI.

---

## 5. Target architecture (evolution of current app)

```text
┌─────────────────────────────────────────────────────────────┐
│  Experience skins (progressive disclosure)                  │
│  Client Calm Home · Advisor Guided · Power · Supervisor ·   │
│  Ops · Presentation Mode · (optional Demo Stage package)    │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│  Application APIs (Next.js App Router — keep)               │
│  /api/clients · consents · cases · proposals · timeline ·   │
│  ai/* · documents · channels · households                   │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│  Domain services (extract/harden from lib/)                 │
│  Case · Consent · PlanVersion · OutcomeEngines (quant) ·    │
│  Suitability · AI Assist (guardrailed) · Notifications      │
└───┬─────────────────┬─────────────────┬─────────────────────┘
    │                 │                 │
┌───▼──────┐   ┌──────▼──────┐   ┌──────▼──────────┐
│ Identity │   │ RailAdapter │   │ ChannelAdapter  │
│ SSO/RBAC │   │ LifeCo      │   │ In-app · WA Biz │
│          │   │ iFUNDS      │   │ Video / CoBrowse│
│          │   │ eMPF handoff│   └─────────────────┘
└──────────┘   └─────────────┘
        │
┌───────▼────────┐
│ Postgres       │  Supabase → harden RLS / audit tables
│ (evolve schema)│
└────────────────┘
```

### New seams to introduce (before live connectors)

```ts
// Conceptual contracts — implement in lib/adapters/

interface IdentityProvider {
  resolveSession(req): Promise<Principal>; // userId, roles, entityLicences, clientScope
}

interface RailAdapter {
  submit(instruction): Promise<{ externalRef; nextActor }>;
  parseCallback(payload): Promise<RailStatusEvent>;
}

interface ChannelAdapter {
  send(templateId, party, deepLink): Promise<{ messageId }>;
}

interface HouseholdRepository {
  getHousehold(id): Promise<Household>; // verified linked parties + consents
}
```

Keep mock implementations for demo; swap production implementations without rewriting UI.

---

## 6. Enhancement roadmap (phased)

Priorities map to: Blueprint Core → Tranche 1 production → aspirational Outcome OS → Tranche 2.

### Phase 0 — Foundation hardening (2–4 engineering increments)

**Goal:** Make the repo safe to grow without demo residue poisoning production paths.

| Work item | Detail | Success signal |
|---|---|---|
| Quarantine demo package | Move storyboard/stage/PIN bypass behind `DEMO_MODE` / `features/demo` | Production build can exclude `/demo-stage` |
| Document keep/replace map | This plan + ADR in `docs/` | Team aligned |
| Introduce adapter interfaces | Identity, Rail, Channel stubs with current mock backends | UI still works; mocks behind interface |
| Decompose god hosts | Split `client-workspace` / `advisor-dashboard` into route segments + mode providers | Files <300 LOC average for hosts |
| Instrumentation spine | Keep Scene12 metrics concept; rename to product analytics events | Prep time, re-keys, switches measurable outside demo |

**Out of scope in Phase 0:** Live SSO, live rails.

---

### Phase 1 — Progressive advisor modes + Outcome Home (core UX enhancement)

**Goal:** Same app, better fit across advisor tenure and client segments — without new cores.

#### 1A. Advisor Guided Mode (rookies)

Build on existing J2 / storyboard flow:

- Step rail overlay on client workspace: Prep → Facts → Diagnostics → Meeting → Proposal → Rails  
- Default Call Pitch + NBA order; hide Knowledge/Battlecards until unlocked  
- Inline coach tips from existing talking-points / copilot APIs  

**Base components:** `AdvisorCopilotDrawer`, `AnnualReviewAndFactFind`, `PortfolioBuilderAndComparator`, `CoBrowseChapterDeck`

#### 1B. Advisor Power Cockpit (producing / MDRT)

- Elevate existing `PriorityQueueTable` + filters as default landing  
- Fast-Track packs (maturity, Age-50, zero-cover) already scored in `lib/quant/priorityScore.ts`  
- Batch prep for Top-8; denser keyboard/ shortcuts later  

#### 1C. Supervisor / Ops modes

- Promote `CasesHubView` from simulated buttons to role-gated queues  
- Requires Phase 2 identity roles; until then keep simulate + feature flag  

#### 1D. Client Outcome Home

Enhance `ClientHomeSummaryCard` / Plan tabs:

- Goal progress as first-class object (education / retirement) using existing goals table  
- Life-stage home variants (young family / mid-career / pre-retiree / self-directed) via config, not forks  
- Stronger Direct Advisor Reach (already partially present)

**Success (Phase 1):** Usability test — rookies complete Guided Review without training deck; MDRT triage book in &lt;30s; clients ≥80% correctly separate wealth vs protection.

---

### Phase 2 — Tranche 1 production seams (make it real)

**Goal:** What leadership decks call Tranche 1 — without rebuilding UX.

| Workstream | Enhancement on existing | Production requirement |
|---|---|---|
| **SSO / RBAC** | Replace PIN middleware; map claims → `DemoSurface` generalization (`advisor`, `client`, `supervisor`, `ops`, `co_browse`) | Azure AD / Manulife ID |
| **CRM write-back** | Extend `crm-notes` + timeline events to bi-directional CRM adapter | Approved CRM system of record |
| **Live rails** | Implement `RailAdapter` for LifeCo ILAS, iFUNDS; keep timeline UX | Authoritative callbacks; no blind retry |
| **eMPF honesty** | Keep handoff banner pattern; deep-link + referral tracking | No fake Confirmed |
| **Audit log** | Persist consent_events + proposal suitability trail immutably | SFC / IA / PDPO evidence |
| **Data trust** | Move off pure service-role; RLS or identity-scoped BFF | PDPO purpose + lineage (Gate 1) |

**Four discovery gates (still required — not skipped by enhancement):**

1. PDPO / entity rights / certified data lineage  
2. MPF Ordinance s.41 trustee clearance  
3. LifeCo ILAS e-auth + status return  
4. Joint AI evaluation + Cantonese QA  

**Success (Phase 2):** Pilot advisors complete a real (or UAT) annual review without opening four legacy portals for prep; Confirmed only from provider callback.

---

### Phase 3 — Always-on operating rhythm

**Goal:** Move from anniversary demo to continuous book coverage.

| Enhancement | Base today | Build |
|---|---|---|
| Life-event driven queue | `LifeEventSimulatorCard`, `/api/life-events` | Production event intake + advisor alert |
| Cognitive / time-critical alerts | Priority score inputs | Rule engine + notification service |
| Ask → warm handoff quality | Ask Manulife + timeline handoff | Attach transcript, intent, suggested next action |
| Documents vault | Stub list + real proposal PDF | Object storage; tax/policy docs; AI explain cited |
| Policy X-Ray intake | Sample presets | Real OCR/extraction pipeline with GL27 framing |

---

### Phase 4 — Tranche 2 expansion

| Capability | Approach on existing app |
|---|---|
| Verified household / family view | New schema + UI; stop using free-text `household_summary` as source of truth |
| WhatsApp Business | Channel adapter; deep link into review / e-sign; audit |
| Approved-content RAG + eval | Replace ad-hoc grounding with indexed corpus + golden-question harness (blueprint §9) |
| Offline PDF packs | Extend `lib/pdf` generation jobs |
| Advisor host embedding | Decide AISalesPro vs ManuTouch module; embed Next surfaces or micro-frontend — **do not rewrite domain** |

---

## 7. Mapping: Blueprint modules → existing app → enhancement

### Client app (Blueprint §4)

| Module | Demo treatment | In app today | Enhancement |
|---|---|---|---|
| C1 Onboarding / linking | Core | Thin (PIN + persona pick) | SSO + purpose-based linking (Phase 2) |
| C2 Home | Core | Strong | Outcome/life-stage variants (Phase 1) |
| C3–C7 Pillars | Core | Strong | Harden live data contracts (Phase 2) |
| C8 Goals / life planner | Core | Partial | First-class goals UX (Phase 1–3) |
| C9 Annual review | Core | Strong | Guided client steps polish |
| C10 Approvals | Core | Strong | Live e-sign / rails (Phase 2) |
| C11 Activity | Core | Strong | Richer service events |
| C12 Ask Manulife | Core | Strong | RAG + eval (Phase 4) |
| C13 Advisor connect | Plus | Partial (callback request) | Booking + secure messaging |
| C14 Documents | Plus | Thin | DMS (Phase 3) |
| C15 Consent | Core | Strong | Immutable audit (Phase 2) |
| C16 Learn / nudges | Vision | Minimal | Content later |

### Advisor app (Blueprint §5)

| Module | In app today | Enhancement |
|---|---|---|
| A1 Today queue | Strong | Power vs Guided skins |
| A2 Book of business | Partial | Segments + export harden |
| A3 Client 360 | Strong | Household graph later |
| A4 Holistic Health Check | Strong | Keep engines; improve narrative packaging |
| A5 NBA | Strong | Rules registry |
| A6 Meeting briefing | Strong | Mode-aware |
| A7 Fact-find / risk | Strong | Full KYC only if J1 funded |
| A8 Needs analysis | Strong | Keep; version assumptions |
| A9 Portfolio Builder | Strong | Live eligibility from shelf |
| A10–A11 Proposal / rails | Demo-complete | Live adapters |
| A12 Service desk | Thin | Ops mode |
| A13 Knowledge Copilot | Strong | RAG |
| A14 Compliant comms | Partial | WhatsApp channel |
| A15 Supervisor | Simulated | RBAC queue |
| A16 Practice insights | Vision | After Phase 2 telemetry |

---

## 8. Engineering standards for the enhancement path

1. **No second UI** — demo and production share components; differ by adapters + feature flags.  
2. **Adapter before integration** — every external system gets an interface + mock + contract test first.  
3. **Preserve invariant tests** — banking scrub, PHI non-leakage, notes 403, consent withdraw, language parity must stay green.  
4. **Decompose, don’t dump** — new features land as `components/one-manulife/*` or `lib/*` modules; shrink god hosts each PR.  
5. **HK-first** — EN / 繁體 / 粵語 + A/A+/A++ remain non-negotiable for every new surface.  
6. **Honest status** — never add a “Done” state that bypasses SoR callback.  
7. **Measure like the prototype** — prep time, app switches, re-keyed fields, task completion, trust.  

### Suggested ADR log

Create `docs/adr/` as decisions land:

- ADR-001: Enhance existing app (this document)  
- ADR-002: Identity provider choice  
- ADR-003: Advisor host (standalone vs AISalesPro vs ManuTouch)  
- ADR-004: Rail adapter strategy per SoR  
- ADR-005: Household data model  

---

## 9. Pilot & success measures

### Lane 1 — continue PIN-gated pilot in parallel

Keep current demo for 15–25 advisor usability while Phase 0–1 land.

| Metric | Target (from blueprint / decks) |
|---|---|
| Annual-review prep | &lt;5 min (demo proof ~2m48s) |
| Morning triage | &lt;30 s to ranked next action |
| Logins / review | 0 extra product portals for prep |
| Re-keyed fields | 0 verified fields retyped |
| Usability / trust | ≥80% task completion, comprehension, consent clarity |

### Lane 2 — production readiness

Phase 2 gates must be green before calling the enhanced app “production.”

---

## 10. Team topology (suggested)

| Stream | Owns | Starts |
|---|---|---|
| Experience | Progressive modes, Client Outcome Home, Presentation Mode | Phase 1 |
| Platform | Identity, adapters, schema/RLS, audit | Phase 0–2 |
| AI / Knowledge | Guardrails, RAG, eval harness, Cantonese QA | Phase 1–4 |
| Rails / Integrations | LifeCo, iFUNDS, eMPF handoff | Phase 2 |
| Compliance liaison | Four discovery gates, suitability evidence | Continuous |

---

## 11. Explicit non-goals (remain out of scope)

- Retail banking / time-deposit aggregation  
- Real medical PHI into advisor or AI views  
- Unsupervised fund picking / straight-through trading without client e-sign + licensed advice  
- Replacing eMPF / LifeCo / iFUNDS as systems of record  
- Clean-room rewrite of Next.js app for aesthetics alone  

---

## 12. Immediate next actions (first 30 days)

1. **Approve this recommendation** — enhance + strangle; no greenfield.  
2. **Phase 0 kickoff** — demo quarantine + adapter interfaces + host decomposition backlog.  
3. **Choose first UX wedge** (one of):  
   - Guided Review Mode (rookies), or  
   - Power Cockpit defaults (MDRT), or  
   - Client Outcome Home  
4. **Stand up ADR-002/003 workshops** — SSO + advisor host decision (blocks Phase 2).  
5. **Keep `/demo-stage` green** — every enhancement must pass existing Playwright storyboard until demo package is optionally split.

---

## 13. Summary answer

**Should we clean-rebuild or build on the existing app?**

**Build on the existing app.** Use a strangler pattern: keep the dual-door UX, outcome engines, consent/privacy, and AI guardrails; replace PIN auth, mock rails, thin documents, and household text with production adapters and progressive modes. A clean rebuild would discard the assets that already make the leadership story credible, and would not accelerate Tranche 1 (SSO, CRM, live rails, audit) — those were never going to come from a new UI alone.

---

*Document owner: Product / Engineering working draft for Abhishek Taneja · GWAM Asia AI context · Internal*

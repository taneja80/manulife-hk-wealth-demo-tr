# One Manulife HK — Demo UX Enhancement Plan

**Status:** Recommended path while the app remains a **demo / executive prototype**  
**Date:** 13 December 2026 (Asia/Hong_Kong)  
**Scope:** Design, journeys, insight→action clarity, missing *demo* functionality  
**Out of scope:** SSO, live rails, RLS, CRM write-back, enterprise hardening  

> **Recalibration:** The earlier `ONE_MANULIFE_ENHANCEMENT_PLAN.md` correctly said “don’t rebuild.” For the current stage, we also should **not** treat the next work as enterprise hardening. Most Core functionality already exists. The highest leverage is making the demo **obvious, actionable, and easy to follow** in under a few seconds per beat.

---

## 1. Recommendation (demo stage)

### Keep the existing app. Do not rebuild. Do not enterprise-harden yet.

Invest the next increments in **demo product quality**:

1. **One insight → one action** everywhere (queue, overview, header, home)  
2. **Simpler journeys** that match the 12-scene storyboard language  
3. **Meeting → close bridge** (Presentation Mode currently ends without a send CTA)  
4. **Less density** so rookies and exec audiences can follow without a narrator script  
5. **Only the missing demo beats** that strengthen the story (not production plumbing)

### Decision rule for this phase

| If the idea is… | Do it now? |
|---|---|
| Makes “what do I do next?” obvious in 1 click | **Yes** |
| Cuts cognitive load / competing CTAs | **Yes** |
| Completes a storyboard beat that currently dies | **Yes** |
| SSO / live LifeCo / audit / RLS / CRM | **No — later** |
| New product pillar not in Kelvin story | **Only if it lands in &lt;1 scene** |

---

## 2. What’s already strong (don’t rebuild)

- Shared case + dual-door sync  
- Priority / Closing Score + Fast-Track lenses  
- Consent + Health Vault privacy proof  
- Copilot prep + Ask Manulife refusal/handoff  
- Portfolio Builder + Current / Proposed / No Change  
- Co-browse 4 chapters + `/demo-stage` storyboard  
- Scene 12 impact narrative (needs polish, not replacement)

The gap is **clarity and actionability**, not missing enterprise platforms.

---

## 3. Design principle for the next demos

### Insight → Action Loop

Every screen should answer three questions in under 5 seconds:

1. **What changed / what’s wrong?** (insight)  
2. **Why does it matter?** (one line)  
3. **What’s the one next click?** (action)

If a screen has two green buttons, it fails this test.

### Progressive disclosure by audience

| Audience | Default |
|---|---|
| Boardroom / rookie advisor | Guided: one next step, collapsed detail |
| MDRT / power user | Same data, denser filters available behind “More” |
| Client (26–68+) | One priority banner; wealth vs protection; Ask / human reach |

---

## 4. Prioritized demo enhancements

### P0 — Must do (insight→action + journey close)

#### D1. One CTA per Priority Queue row
- **Problem:** `Fast-Track` / `Unblock` **and** `Open →` compete; insight doesn’t dictate the click.  
- **Where:** `components/one-manulife/PriorityQueueTable.tsx`  
- **Change:** Single primary verb matching the blocker (`Request MPF`, `Renew & Unblock`, `Fast-Track Proposal`, `Open Policy X-Ray`). Name click = open file. One-line “why this action” under score.  
- **Demo win:** Morning triage reads as “always be closing.”

#### D2. Today Queue as the green primary (not Copilot)
- **Problem:** Story is “what to do today”; UI elevates Copilot. Drawer CTAs say generic `Open & Act →`.  
- **Where:** `AdvisorCompactHeader.tsx`, `TodayActionQueueDrawer.tsx`  
- **Change:** Primary = `Today’s closes (N)`. Drawer buttons name the destination (`Open Builder`, `Open X-Ray`, `Renew Suitability`) + short trigger teaser.  
- **Demo win:** Beat 1 lands without presenter apology.

#### D3. Header / Overview CTA mirrors the real blocker
- **Problem:** Sticky header still pushes `Send Proposal` / `Call Pitch` when suitability expired or MPF unshared. Ambient coach almost always opens Call Pitch.  
- **Where:** `ClientCommandHeader.tsx`, `AdvisorOverviewActionHooks.tsx`  
- **Change:** Green CTA cascade: `Renew Suitability` → `Request MPF` → `Open X-Ray` → `Send Proposal`. Coach CTA jumps to the blocker, not only the pitch dock.  
- **Demo win:** Same next step from queue and client file.

#### D4. Co-Browse Chapter 4 → “Send what we showed”
- **Problem:** Meeting ends on Monte Carlo + X-Ray with disabled Next; no close bridge.  
- **Where:** `CoBrowseChapterDeck.tsx`  
- **Change:** Chapter 4 highlights one path; collapse X-Ray as optional; footer primary `Send what we showed →` opens customize/proposal.  
- **Demo win:** Meeting → close is the money beat — currently missing.

#### D5. Client Home: one job above the fold
- **Problem:** Consent strips + wealth/protection + milestones + upload + reach compete; “Up to Date” CTA is weak; no Ask path from confusion.  
- **Where:** `ClientHomeSummaryCard.tsx`, `client-portal.tsx` Home  
- **Change:** Above fold = one priority banner + wealth vs protection. Consent as chip unless pending. Tertiary `Ask about this →` seeds Ask tab. Life/CI tiles open Plan → Protection.  
- **Demo win:** Phone story readable in &lt;5 seconds.

### P1 — Should do (journey clarity + density)

#### D6. Flatten advisor workspace tabs to storyboard language
- **Where:** `client-workspace.tsx`  
- **Change:** Tabs closer to `Prep · Diagnostics · Propose · Track · X-Ray` (or collapse Diagnostics into Prep sections). Overview hero = one next-step card; pillars collapsed by default.  
- **Demo win:** Narration matches UI labels.

#### D7. Copilot answers deep-link into the workspace
- **Where:** `AdvisorCopilotDrawer.tsx`  
- **Change:** After prep chips: `Start Co-Browse`, `Unblock Suitability`, `Open Builder`. Soften tech-forward header to meeting-outcome copy; mark privacy chips as “Demo proof.”  
- **Demo win:** Scene 3 feeds Scene 5 instead of dead-ending in chat.

#### D8. Demo beat strip on `/demo-stage` (and embed)
- **Where:** `app/demo-stage/page.tsx` (+ optional embed strip)  
- **Change:** Persistent `Morning → Meeting → Close` chips synced to scene; show one-line `momentToLand`.  
- **Demo win:** Exec audience always knows the beat.

#### D9. Scene 12 leads with live wow
- **Where:** `Scene12ImpactModal.tsx`  
- **Change:** Bind KPIs to live session summary; first screen = 4 KPIs + Before/After only; discovery gates behind toggle.  
- **Demo win:** Applause beat in &lt;5s; governance available on demand.

#### D10. Fewer default filter pills
- **Where:** `PriorityQueueTable.tsx`  
- **Change:** Default 3 story lenses (`Ready to close`, `MPF consent`, `Maturing / step-up`) + `More`.  
- **Demo win:** Score story isn’t drowned by chrome.

### P2 — Nice demo functionality still thin (only if it strengthens a scene)

| Gap | Why it matters in demo | Suggested treatment |
|---|---|---|
| **Guided Review Mode toggle** | Rookies / boardroom need rails; MDRT need density | Simple `Guided / Power` switch — same screens, different defaults (not a new app) |
| **NBA → single hero** on Overview | Scene 4 is a wall of highlights | One “Next best action” card + collapsed “Why” |
| **Ask seeded from Home/Plan** | Client journey home→act→ask incomplete | Pre-fill Ask with context (“Why is my ILP down?”) |
| **Documents “explain” path** | Vault feels empty | Keep stubs but one-tap “Explain in Ask Manulife” on each row (partially exists — make obvious) |
| **Supervisor as separate demo login role** | Optional ops story | Only if you want a 30s governance beat — not required for Kelvin flagship |

Still **not** recommended for this stage: SSO, live rails, household graph, WhatsApp Business API, RAG platform, RLS redesign.

---

## 5. Suggested demo journey targets (after P0)

### Advisor (easy to follow)
1. Today’s closes → one CTA  
2. Client file opens on the **blocker**  
3. Prep (Copilot) → Co-Browse  
4. Chapter 4 → Send proposal  
5. Client e-sign → Confirmed (keep simulate)  
6. Scene 12 wow numbers  

### Client (easy to follow)
1. One priority on Home  
2. Confirm / renew / e-sign  
3. Ask (seeded) or Message Alex  
4. Consent withdraw proof (keep as trust beat)  

---

## 6. Implementation shape (still the same codebase)

- Small PRs against existing `components/one-manulife/*` and hosts  
- Prefer changing **defaults and CTAs** over new modules  
- Keep `/demo-stage` green; each P0 item should show up in a storyboard beat  
- No parallel “enterprise” branch required  

### Suggested PR slices
1. Queue + Today primary CTA (D1, D2, D10)  
2. Header/Overview blocker CTAs (D3)  
3. Co-Browse close bridge (D4)  
4. Client Home declutter + Ask seed (D5)  
5. Tab rename / Overview hero (D6)  
6. Copilot deep-links (D7)  
7. Stage beat strip + Scene 12 (D8, D9)  

---

## 7. Success criteria (demo, not enterprise)

| Signal | Target |
|---|---|
| Time for a new presenter to run Scenes 1–9 without a script | Noticeably less coaching |
| Clicks from Top-1 queue row to correct workspace action | **1** primary click |
| Client Home: users can state the one needed action | ≥80% in hallway test |
| Meeting ends with a proposal send | Every dry-run |
| Scene 12 first screen | Understood in &lt;5 seconds |

---

## 8. Bottom line

**Most functionality is already there.** For a demo app, the right investment is not enterprise hardening and not a rebuild — it is making insights **impossible to miss** and actions **impossible to confuse**, especially on the morning queue, client Home, and the Presentation Mode → proposal close.

Start with **P0 items D1–D5**; that is the highest demo ROI.

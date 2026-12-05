One Manulife Unified Platform - PR 9 Drop-In Bundle
====================================================

Scope: Zero-Banking Scrub (DB + Seeds + Quant + CI Guardrail), Frictionless 3-Moment Consent UX,
       Unwired Control Fixes (Settings Gear, Export CSV, Refresh, Insights Filter Links, + New Client),
       & Playwright Full-Site Link/Button/Zero-Banking Audit Crawler.

Files Included:
1. supabase/migration_pr9_scrub_banking.sql             - Idempotent SQL scrubbing legacy time-deposit/cash rows in Supabase.
2. lib/quant/bankingScrubGuard.ts                       - Shared zero-banking regex guardrail + Dec 21, 2026 MPF Full Portability notice.
3. components/one-manulife/InlineConsentStrip.tsx       - 1-tap inline consent pill strip below Client Header (no Profile hunting).
4. components/one-manulife/ConsentRequestToast.tsx      - Live floating approval banner on /client when Advisor clicks Request Access.
5. components/one-manulife/ConsentCentre.tsx            - Upgraded Consent Centre with 1-tap Annual Review Smart Bundle + collapsible overrides.
6. components/one-manulife/AdvisorSettingsPopover.tsx   - Functional Settings Gear popover (Fail-Safe AI, /api/health diagnostics, prep timer).
7. lib/export/bookOverviewCsv.ts                        - Privacy-safe 20-client Book Prioritization CSV exporter for "Export overview".
8. tests/unit/pr9-zero-banking-and-consent.test.ts      - Vitest guardrail failing CI if ANY banking/time-deposit term exists across 20 personas.
9. e2e/link-and-button-audit.spec.ts                    - Playwright full-site crawler verifying working controls, zero 4xx/5xx & zero banking copy.

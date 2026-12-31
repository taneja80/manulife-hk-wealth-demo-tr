# Manulife HK Wealth Advisory Demo

An illustrative **Next.js 16 + TypeScript + Supabase + Vertex AI** wealth and insurance advisory experience built for Hong Kong (synthetic data only). It brings together client wealth, ILP, MPF/TVC, and protection views under strict **consent-first privacy boundaries** without a core-system migration.

## Surfaces

| Route | Purpose |
| --- | --- |
| `/login` | PIN-gated session sign-in (`DEMO_ACCESS_PIN`). Bypassed only on local dev when the PIN is unset. |
| `/advisor` | Advisor workbench: Today's focus queue, Actions (`Submissions & Cases`, `Policy X-Ray`, `Protection Review`), and Library (`Fund & Rule Shelf`). |
| `/advisor/clients/[id]` | Shared client file with Overview, Diagnostics (`Protection 360°`, `Retirement & MPF`, `Drawdown & HK Tax`), Proposals & Tracking, and External Policy Compare. |
| `/advisor/clients/[id]/co-browse` | Client-safe Presentation Mode (internal advisor notes, call scripts, and competitor battlecards are never mounted). |
| `/client` | Mobile-first Client Portal: Home, My Wealth, My Goals, Activity (Approvals & Documents/Tax), Ask Manulife, Sharing & Consent, and Private Health Vault. |
| `/demo-stage` | Split-screen stage pairing `/advisor` and `/client` with 9-Scene Leadership and 12-Scene Full storyboards, live sync, and reset controls. |

Key APIs include `/api/clients` (+ `/reset`), `/api/cases`, `/api/consents`, `/api/health-claims`, `/api/proposals/[id]/pdf`, `/api/rails/submit`, `/api/rails/callback`, `/api/ai/*`, and config-only liveness at `/api/health`.

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

- `DEMO_ACCESS_PIN` — Required in published/production environments to gate all routes and APIs (except `/login`, `/api/auth`, `/api/health`).
- `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL (`SUPABASE_URL` takes precedence in scripts/server runtimes).
- `SUPABASE_SERVICE_ROLE_KEY` — Server-side service role key (never expose to browser code).
- `GCP_PROJECT_ID`, `GCP_SERVICE_ACCOUNT_B64` — Optional Vertex AI credentials for live generation; when omitted, routes gracefully return grounded offline references.
- `GCP_LOCATION` — Defaults to `global` (used for Gemini 3.x global endpoint).
- `VERTEX_AI_MODEL` — Defaults to `gemini-3.8-flash`.

## Database Setup & Seeding

Apply the SQL schemas in `supabase/` (`schema.sql`, `migration_one_manulife.sql`, and any newer migration files) to your Supabase project, then seed the synthetic Hong Kong personas:

```bash
pnpm exec tsx scripts/seed.ts
pnpm exec tsx scripts/seed-one-manulife.ts
pnpm exec tsx scripts/seed-velocity-personas.ts
```

`scripts/seed-velocity-personas.ts` loads `.env.local`, accepts `SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL`, and delegates to `ensureVelocityPersonas(supabase)` (`lib/seed/ensure-velocity-personas.ts`) so CLI seeding and `POST /api/clients/reset` share one schema path.

## Local Development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) (or go straight to `/advisor`, `/client`, or `/demo-stage`).

## Verification & Testing

```bash
pnpm typecheck   # Strict TypeScript check (also enforced during next build)
pnpm test        # Run all Vitest unit suites
pnpm build       # Production Next.js build (requires placeholder or real Supabase env vars)
pnpm test:e2e    # Playwright end-to-end suites (requires running app + Supabase + DEMO_ACCESS_PIN if set)
```

For offline builds (no live Supabase required at build time):

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
$env:SUPABASE_SERVICE_ROLE_KEY = 'build-placeholder'
pnpm build
```

## Hong Kong Compliance & Privacy Guardrails

- **Zero retail-banking copy**: Strictly Manulife-observable HK wealth, ILP, MPF/TVC, and insurance data (no time-deposit or retail bank account data). Enforced by unit tests (`bankingScrubGuard`) and E2E audits.
- **Unbundled PDPO consent**: MPF and wealth pillars are gated per pillar (`lib/active-case.ts`, `lib/federated-view.ts`). Withdrawing MPF removes it from both advisor views and AI context immediately.
- **Private Health Vault**: Medical claims, diagnoses, and receipts are restricted to authenticated client sessions and stripped server-side from advisor views, AI prompts, and Presentation Mode.
- **Suitability & IA guidelines**: Approved Manulife model portfolios only, mandatory "No Change" comparisons, expired risk-profile blocks, and HK IA GL27 replacement framing.
- **Client-facing calm language**: Trilingual dictionary (`en`, `zh-HK`, `yue-HK`) free of internal engineering jargon or forced-AI labels.
- **Illustrative data only**: All client records, projections, fee figures, and processing callbacks are synthetic for demonstration purposes.

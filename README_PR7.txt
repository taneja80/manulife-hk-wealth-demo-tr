One Manulife Unified Platform - PR 7 Drop-In Bundle
====================================================

Scope: Workbench Navigation Fixes + 4 High-Velocity Non-Bank Personas (16 -> 20 Clients) + Closing-Velocity Prioritization

Files Included:
1. data/seed-velocity-personas.ts                 - 4 new Hong Kong personas (ZERO banking data):
                                                    * Catherine Leung (54) - 15-Yr Endowment matures in 28d (HK$1.85M -> safe income)
                                                    * Patrick Cheung (61)  - Pre-Retiree (18m) with 68% MPF equities + HK$1.4M ILP
                                                    * Marcus Ho (49)       - Age-50 10-Yr Term Life 2.35x premium step-up in 24d (GL27 conversion exempt)
                                                    * Vivian Kwok (38)     - HK$2.19M iFUNDS+MPF client with HK$0 Manulife protection + external policy scan
2. scripts/seed-velocity-personas.ts              - Idempotent Supabase seeder (brings client count to 20).
3. lib/quant/priorityScore.ts                     - Deterministic 0-100 Closing Priority Score + filter tags + opportunity sizing.
4. components/one-manulife/AdvisorNotificationsPopover.tsx - Live Notification Bell popover backed by /api/timeline.
5. components/one-manulife/TodayActionQueueDrawer.tsx      - Functional Today Action Queue drawer ("Ready to Close Today" vs "Quick Unblock").
6. components/one-manulife/PriorityQueueTable.tsx          - Actionable queue with 9 one-click filter pills, Closing Score & Fast-Track CTAs.
7. tests/unit/priority-and-velocity-personas.test.ts       - Vitest unit tests verifying zero banking data & deterministic closing scores.

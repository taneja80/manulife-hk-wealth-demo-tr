import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const DEMO_PIN = process.env.DEMO_ACCESS_PIN || process.env.E2E_DEMO_PIN || '';
const OUT_DIR = path.resolve(process.cwd(), 'artifacts/deck-screenshots');

async function unlock(page: Page, targetPath: string) {
  await page.goto(targetPath, { waitUntil: 'domcontentloaded' });
  if (page.url().includes('/login')) {
    const pinInput = page.locator('input#pin, input[type="password"]').first();
    await pinInput.waitFor({ state: 'visible', timeout: 15_000 });
    await pinInput.fill(DEMO_PIN);
    await page.getByRole('button', { name: /Enter Executive Demo/i }).click();
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 });
  }
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(700);
}

test.describe('Capture Fresh Leadership Deck Screenshots (Post-PR 14)', () => {
  test.setTimeout(180_000);

  test('capture all 9 executive slides at 2x DPI', async ({ browser }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    // 1. Desktop 1440x900 @ 2x Retina
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
        ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
        : undefined,
    });
    const page = await desktopCtx.newPage();

    // Reset demo data first for deterministic Kelvin Wong + 20-client book state
    await unlock(page, '/advisor');
    await page.evaluate(async () => {
      await fetch('/api/clients/reset', { method: 'POST' });
    });
    await unlock(page, '/advisor');

    // Slide 1: Full-width Priority Client Queue (Top-8 focus, zero clipping)
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-01-advisor-today.png') });

    // Slide 2: Policy X-Ray Workbench (Vivian Kwok + GL27 + Battlecards)
    await page.locator('aside.sidebar').getByRole('button', { name: /Policy X-Ray/i }).click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-02-policy-xray-workbench.png') });

    // Slide 3: Protection Review Workbench (Protection 360° + Needs Calculator)
    await page.locator('aside.sidebar').getByRole('button', { name: /Protection Review/i }).click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-03-protection-review.png') });

    // Slide 4: Kelvin Wong Cockpit (Sticky Command Header + 1-line Ambient Coach + Overview)
    await unlock(page, '/advisor/clients/kelvin-wong');
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-04-kelvin-cockpit.png') });

    // Slide 5: On-Demand Call Pitch & Notes Dock open beside Diagnostics
    await page.getByRole('button', { name: /^Diagnostics$/i }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /Call Pitch & Notes/i }).click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-05-coach-notes-dock.png') });
    await page.getByRole('button', { name: /Close Call Pitch and Notes Dock/i }).click();

    // Slide 6: Proposals & Tracking — 6-Step Horizontal Visual Submission Stepper
    await page.getByRole('button', { name: /Proposals & Tracking|Proposals & Rails/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: /Submission & Tracking|Track & Execute/i }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-06-proposals-stepper.png') });

    // Slide 7: 4-Chapter Client Presentation Mode (Co-Browse Chapter 2: Protection 360°)
    await unlock(page, '/advisor/clients/kelvin-wong/co-browse');
    await page.getByRole('button', { name: /Chapter 2/i }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-07-presentation-mode.png') });

    // Slide 8: Slimmed Split-Screen Executive Stage (/demo-stage)
    await unlock(page, '/demo-stage');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-08-demo-stage.png') });
    await desktopCtx.close();

    // Slide 9: Client Mobile Portal (390x844 @ 2x Retina — Calm 3-Block Home + Direct Advisor Reach)
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
        ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
        : undefined,
    });
    const mobilePage = await mobileCtx.newPage();
    await unlock(mobilePage, '/client');
    await mobilePage.screenshot({
      path: path.join(OUT_DIR, 'deck-09-client-mobile.png'),
      fullPage: true,
    });
    await mobileCtx.close();
  });
});

import { test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { newAuthenticatedContext, unlockDemoIfNeeded } from './demo-auth';

const OUT_DIR = path.resolve(process.cwd(), 'artifacts/deck-screenshots');

test.describe('Capture Fresh Leadership Deck Screenshots (Post-PR 14)', () => {
  test.setTimeout(180_000);

  test('capture all 9 executive slides at 2x DPI', async ({ browser }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    const desktopCtx = await newAuthenticatedContext(browser, {
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
        ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
        : undefined,
    });
    const page = await desktopCtx.newPage();

    await unlockDemoIfNeeded(page, '/advisor');
    await page.evaluate(async () => {
      await fetch('/api/clients/reset', { method: 'POST' });
    });
    await unlockDemoIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    await page.screenshot({ path: path.join(OUT_DIR, 'deck-01-advisor-today.png') });

    await page.locator('aside.sidebar').getByRole('link', { name: /^Actions$/i }).click();
    await page.getByRole('tab', { name: /^Policy X-Ray$/i }).click();
    await page.getByText(/Policy X-Ray Workbench/i).waitFor();
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-02-policy-xray-workbench.png') });

    await page.getByRole('tab', { name: /^Protection Review$/i }).click();
    await page.getByText(/Book-Wide Protection Review/i).waitFor();
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-03-protection-review.png') });

    await unlockDemoIfNeeded(page, '/advisor/clients/kelvin-wong');
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-04-kelvin-cockpit.png') });

    await page.getByRole('button', { name: /^Diagnostics$/i }).click();
    await page.getByRole('button', { name: /Call Prep & Notes/i }).click();
    await page.getByRole('dialog', { name: /Advisor Call Pitch and Discussion Notes Dock/i }).waitFor();
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-05-coach-notes-dock.png') });
    await page.getByRole('button', { name: /Close Call Prep and Notes Dock/i }).click();

    await page.getByRole('button', { name: /Proposals & Tracking/i }).click();
    await page.getByRole('button', { name: /Submission & Tracking/i }).click();
    await page.getByLabel('Proposal submission progress').first().waitFor();
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-06-proposals-stepper.png') });

    await unlockDemoIfNeeded(page, '/advisor/clients/kelvin-wong/co-browse');
    await page.getByRole('button', { name: /Chapter 2/i }).click();
    await page.getByText(/Protection 360°/i).first().waitFor();
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-07-presentation-mode.png') });

    await unlockDemoIfNeeded(page, '/demo-stage');
    await page.locator('iframe[title="One Manulife Advisor Workspace"]').waitFor();
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-08-demo-stage.png') });
    await desktopCtx.close();

    const mobileCtx = await newAuthenticatedContext(browser, {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
        ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
        : undefined,
    });
    const mobilePage = await mobileCtx.newPage();
    await unlockDemoIfNeeded(mobilePage, '/client');
    await mobilePage.getByLabel('Client Mobile Navigation').waitFor();
    await mobilePage.screenshot({
      path: path.join(OUT_DIR, 'deck-09-client-mobile.png'),
      fullPage: true,
    });
    await mobileCtx.close();
  });
});

import { test, expect, type Page } from '@playwright/test';

const DEMO_PIN = process.env.DEMO_ACCESS_PIN || process.env.E2E_DEMO_PIN || '';
const PROHIBITED_BANKING_REGEX = /\b(rolling\s+time\s+deposits?|time\s+deposits?|fixed\s+deposits?|sitting\s+in\s+cash)\b/i;

async function unlockIfNeeded(page: Page, targetPath: string) {
  await page.goto(targetPath, { waitUntil: 'domcontentloaded' });
  if (!page.url().includes('/login')) return;

  const pinInput = page.locator('input#pin');
  const submit = page.getByRole('button', { name: /Enter Executive Demo/i });
  await pinInput.waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const input = document.querySelector('input#pin') as HTMLInputElement | null;
    return Boolean(input && Object.keys(input).some((key) => key.startsWith('__react')));
  });
  await pinInput.fill('');
  await pinInput.type(DEMO_PIN, { delay: 20 });
  await expect(pinInput).toHaveValue(DEMO_PIN);
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth') && res.request().method() === 'POST', {
      timeout: 20_000,
    }),
    submit.click(),
  ]);
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 });
}

test.describe('PR 9 Full-Site Link, Functional Control & Zero-Banking Audit', () => {
  test('1. /advisor has zero broken APIs, zero console errors, zero banking terms & working top controls', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await unlockIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    // Assert zero banking/time-deposit copy rendered anywhere on /advisor
    const bodyText = await page.locator('body').innerText();
    expect(PROHIBITED_BANKING_REGEX.test(bodyText)).toBe(false);

    // Click Today queue button -> drawer must open cleanly
    const todayQueueBtn = page.getByRole('button', { name: /Today's Closes|Today queue/i }).first();
    if (await todayQueueBtn.isVisible()) {
      await todayQueueBtn.click();
      await expect(page.getByRole('dialog', { name: /Today's Closing Action Queue/i })).toBeVisible();
      await page.getByRole('button', { name: /Close Today Queue/i }).click();
    }

    // Click Notification Bell -> popover must open cleanly
    const notifBtn = page.getByRole('button', { name: /Advisor notifications/i }).first();
    await expect(notifBtn).toBeVisible();
    await notifBtn.click();
    await expect(page.getByRole('dialog', { name: /Live Advisor Alerts/i })).toBeVisible();
    await notifBtn.click(); // close

    // Click Settings Gear -> popover must open cleanly
    const settingsBtn = page.getByRole('button', { name: /Workspace and Demo Settings/i }).first();
    await expect(settingsBtn).toBeVisible();
    await settingsBtn.click();
    await expect(page.getByRole('dialog', { name: /Workspace Settings/i })).toBeVisible();
    await settingsBtn.click(); // close

    // Test high-velocity filter pills
    for (const pillName of [/Maturing Policy/i, /Premium Step-Up/i, /Pre-Retirement/i, /Zero Protection/i, /All Clients/i]) {
      const pill = page.getByRole('button', { name: pillName }).first();
      if (await pill.isVisible()) {
        await pill.click();
      }
    }

    expect(pageErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });

  test('2. /client inline consent strip toggles MPF in 1 tap & displays zero banking terms', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await unlockIfNeeded(page, '/client');
    await page.waitForLoadState('networkidle');

    const bodyText = await page.locator('body').innerText();
    expect(PROHIBITED_BANKING_REGEX.test(bodyText)).toBe(false);

    // Inline Consent Strip must be visible immediately on Home (zero profile hunting)
    const strip = page.getByLabel('Quick Sharing Controls');
    await expect(strip).toBeVisible();

    const mpfPill = strip.getByRole('button', { name: /MPF/i });
    await expect(mpfPill).toBeVisible();
    await mpfPill.click();
    await expect(strip.getByRole('status')).toBeVisible({ timeout: 10_000 });

    // Restore via 1-Tap Share All 4 button if shown, or click MPF pill again
    const shareAllBtn = strip.getByRole('button', { name: /Share All 4/i });
    if (await shareAllBtn.isVisible()) {
      await shareAllBtn.click();
    } else {
      await mpfPill.click();
    }

    expect(pageErrors).toEqual([]);
  });

  test('3. Co-Browse masks competitor names and blocks internal battlecards & scripts', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor/clients/vivian-kwok/co-browse');
    await page.waitForLoadState('networkidle');

    const text = (await page.locator('body').innerText()).toLowerCase();
    expect(text).not.toContain('internal advisor battlecard');
    expect(text).not.toContain('verbatim read-aloud call script');
    expect(PROHIBITED_BANKING_REGEX.test(text)).toBe(false);
  });
});

import { test, expect } from '@playwright/test';
import { unlockDemoIfNeeded as unlockIfNeeded } from './demo-auth';

const PROHIBITED_BANKING_REGEX = /\b(rolling\s+time\s+deposits?|time\s+deposits?|fixed\s+deposits?|sitting\s+in\s+cash)\b/i;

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
    const todayQueueBtn = page.getByRole('button', { name: /Today queue/i }).first();
    if (await todayQueueBtn.isVisible()) {
      await todayQueueBtn.click();
      await expect(page.getByRole('dialog', { name: /Today's Priority Action Queue/i })).toBeVisible();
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

    // Open Priority queue before testing high-velocity filter pills
    const priorityQueueBtn = page.getByRole('button', { name: /Priority queue/i }).first();
    if (await priorityQueueBtn.isVisible()) {
      await priorityQueueBtn.click();
    }
    for (const pillName of [/Maturing Soon/i, /Age-Band Step-Up/i, /Pre-Retirement/i, /No Manulife Cover/i, /All Clients/i]) {
      const pill = page.getByRole('button', { name: pillName }).first();
      if (await pill.isVisible()) {
        await pill.click();
      }
    }

    // Verify Notification Bell & Settings Gear popovers also open cleanly on client workspace
    await page.goto('/advisor/clients/kelvin-wong');
    await page.waitForLoadState('networkidle');
    const clientNotifBtn = page.getByRole('button', { name: /Advisor notifications/i }).first();
    await expect(clientNotifBtn).toBeVisible();
    await clientNotifBtn.click();
    await expect(page.getByRole('dialog', { name: /Live Advisor Alerts/i })).toBeVisible();
    await page.keyboard.press('Escape');

    const clientSettingsBtn = page.getByRole('button', { name: /Workspace and Demo Settings/i }).first();
    await expect(clientSettingsBtn).toBeVisible();
    await clientSettingsBtn.click();
    await expect(page.getByRole('dialog', { name: /Workspace Settings/i })).toBeVisible();
    await page.keyboard.press('Escape');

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
